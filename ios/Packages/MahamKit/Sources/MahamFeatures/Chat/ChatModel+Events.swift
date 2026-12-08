import Foundation
import MahamCore

extension ChatModel {
    /// Every chat event, as the hub hands it over.
    func received(_ event: ChatServerEvent, payload: JSONValue) {
        guard !isClosed else { return }
        switch event {
        case .inbox: inboxArrived(payload)
        case .contacts: contactsArrived(payload)
        case .messages: messagesArrived(payload)
        case .message: messageArrived(payload)
        case .messageEdited: messageEdited(payload)
        case .messageDeleted: messageDeleted(payload)
        case .inboxUpdated: inboxUpdated(payload)
        case .conversationStopped: conversationStopped(payload)
        case .conversationResumed: conversationResumed(payload)
        case .cleared: conversationCleared(payload)
        case .conversationDeleted: conversationDeleted(payload)
        case .error: refused(payload)
        case .groupEligibleContacts: eligibleArrived(payload)
        case .groupMembers: groupMembersArrived(payload)
        case .groupCreated: groupCreated(payload)
        case .groupUpdated: groupUpdated(payload)
        case .groupDeleted: closeRemovedGroup(ChatPayload.text(payload["commonId"]))
        case .groupRemoved:
            closeRemovedGroup(ChatPayload.text(payload["commonId"]))
            if ChatPayload.isTrue(payload["left"]) { notify(.chatGroupLeft, kind: .success) }
        case .groupMembersUpdated: groupMembersUpdated(payload)
        case .readDone: break
        }
    }

    // MARK: Inbox

    private func inboxArrived(_ payload: JSONValue) {
        disarm(.inbox)
        let incoming = ChatPayload.list(of: ChatThread.self, payload["data"]).filter { !$0.commonID.isEmpty }
        let meta = ChatPayload.object(ChatListMeta.self, payload["meta"]) ?? ChatListMeta()
        let page = meta.page ?? 1
        let limit = meta.limit ?? Self.inboxPageSize
        let total = meta.total ?? incoming.count
        let activeID = activeCommonID
        let normalized = incoming.map { row -> ChatThread in
            guard let activeID, row.commonID == activeID else { return row }
            var read = row
            read.unreadCount = 0
            return read
        }
        if page <= 1 {
            threads = normalized
        } else {
            let known = Set(threads.map(\.commonID))
            threads += normalized.filter { !known.contains($0.commonID) }
        }
        inboxStatus = .ready
        inboxPage = page
        inboxHasMore = !incoming.isEmpty && page * limit < total
        inboxLoadingMore = false
        guard let activeID, let active = incoming.first(where: { $0.commonID == activeID }) else { return }
        let isGroup = active.isGroup
        if isGroup {
            activePeer = nil
            activeGroup = active.group ?? activeGroup
            isGroupAdmin = active.isGroupAdmin || isCreator(active.group)
            isStopped = false
            stopReason = nil
        } else {
            activePeer = active.peer ?? activePeer
            activeGroup = nil
            isGroupAdmin = false
            isStopped = active.isStopped
            stopReason = active.stopReason
        }
        if active.unreadCount > 0 {
            hub.emit(ChatClientEvent.read, ["commonId": .string(activeID)])
        }
    }

    private func inboxUpdated(_ payload: JSONValue) {
        let commonID = ChatPayload.text(payload["commonId"])
        if let commonID, commonID == activeCommonID {
            setUnreadZero(commonID)
            hub.emit(ChatClientEvent.read, ["commonId": .string(commonID)])
        }
        if pane == .contacts { loadContacts(contactQuery) }
    }

    private func setUnreadZero(_ commonID: String) {
        threads = threads.map { row in
            guard row.commonID == commonID else { return row }
            var read = row
            read.unreadCount = 0
            return read
        }
    }

    // MARK: Contacts

    private func contactsArrived(_ payload: JSONValue) {
        disarm(.contacts)
        let request = contactRequests.isEmpty ? nil : contactRequests.removeFirst()
        if let request, request.generation != contactGeneration { return }
        let page = request?.page ?? 1
        let incoming = ChatPayload.list(of: ChatContact.self, payload["data"]).filter { !$0.id.isEmpty }
        let meta = ChatPayload.object(ChatListMeta.self, payload["meta"]) ?? ChatListMeta()
        let total = meta.total ?? incoming.count
        let limit = meta.limit ?? Self.contactPageSize
        if page <= 1 {
            contacts = incoming
        } else {
            let known = Set(contacts.map(\.id))
            contacts += incoming.filter { !known.contains($0.id) }
        }
        contactsStatus = .ready
        contactsPage = page
        contactsHasMore = !incoming.isEmpty && page * limit < total
        contactsLoadingMore = false
    }

    // MARK: Messages

    private func messagesArrived(_ payload: JSONValue) {
        let conversation = payload["conversation"]?.objectValue ?? [:]
        let commonID = ChatPayload.text(conversation["commonId"])
        guard let activeID = activeCommonID, !activeID.isEmpty, commonID == activeID else { return }
        disarm(.messages)
        let rows = ChatPayload.list(of: ChatMessage.self, payload["data"]).filter { !$0.id.isEmpty && !$0.isDeleted }
        let meta = ChatPayload.object(ChatListMeta.self, payload["meta"]) ?? ChatListMeta()
        let isGroupID = ChatText.isGroupCommonID(commonID)
        let stopped = isGroupID ? false : ChatPayload.isTrue(conversation["isStopped"])
        let reason = isGroupID ? nil : ChatPayload.text(conversation["stopReason"])
        let group = ChatPayload.object(ChatGroup.self, conversation["group"])
        let groupChat = isGroupID || ChatPayload.text(conversation["conversationType"]) == "group" || group != nil
        let serverSaysAdmin = ChatPayload.isTrue(conversation["isGroupAdmin"])

        messages = rows
        messagesStatus = .ready
        editWindowMinutes = meta.editWindowMinutes ?? editWindowMinutes
        if !conversation.isEmpty {
            isStopped = stopped
            stopReason = groupChat ? nil : reason
        }
        if let group { activeGroup = group }
        if !conversation.isEmpty && !groupChat { activeGroup = nil }
        isGroupAdmin = groupChat && (serverSaysAdmin || isCreator(group))
        threads = threads.map { row in
            guard row.commonID == activeID else { return row }
            var updated = row
            updated.isStopped = stopped
            updated.stopReason = reason
            if let group { updated.group = group }
            updated.isGroupAdmin = serverSaysAdmin || isCreator(group)
            return updated
        }
    }

    private func messageArrived(_ payload: JSONValue) {
        guard let message = payload.decoded(as: ChatMessage.self), !message.commonID.isEmpty, !message.isDeleted else { return }
        let peerID = activePeer?.id
        let activeID = activeCommonID
        let opensNew = (activeID ?? "").isEmpty
            && !(peerID ?? "").isEmpty
            && !ChatText.isGroupCommonID(message.commonID)
            && (message.from == myID || message.to == myID)
            && (message.from == peerID || message.to == peerID)
        guard opensNew || activeID == message.commonID else { return }

        var withoutLocal: [ChatMessage] = []
        var droppedLocal = false
        for item in messages {
            if !droppedLocal && item.id != message.id && Self.isSameOutgoing(item, message) {
                droppedLocal = true
                continue
            }
            withoutLocal.append(item)
        }
        if let index = withoutLocal.firstIndex(where: { $0.id == message.id }) {
            withoutLocal[index] = message
        } else {
            withoutLocal.append(message)
        }

        if threads.contains(where: { $0.commonID == message.commonID }) {
            threads = threads.map { row in
                guard row.commonID == message.commonID else { return row }
                var updated = row
                updated.unreadCount = 0
                updated.lastMessage = message
                updated.updatedAt = message.createdAt ?? row.updatedAt
                return updated
            }
        } else {
            let thread = ChatThread(
                commonID: message.commonID,
                conversationType: ChatText.isGroupCommonID(message.commonID) ? "group" : "direct",
                peer: activePeer,
                group: activeGroup,
                isGroupAdmin: isGroupAdmin,
                lastMessage: message,
                updatedAt: message.createdAt
            )
            threads.insert(thread, at: 0)
        }
        if opensNew { activeCommonID = message.commonID }
        messages = withoutLocal
        messagesStatus = .ready
        if opensNew {
            hub.emit(ChatClientEvent.join, ["commonId": .string(message.commonID)])
            requestMessages(message.commonID)
        } else if message.from != myID {
            hub.emit(ChatClientEvent.read, ["commonId": .string(message.commonID)])
        }
    }

    /// Whether a message the server sent is the copy of one shown before it was sent.
    static func isSameOutgoing(_ local: ChatMessage, _ incoming: ChatMessage) -> Bool {
        guard local.id.hasPrefix("local-"), local.from == incoming.from, local.type == incoming.type else { return false }
        if !local.media.isEmpty || !incoming.media.isEmpty {
            let localKeys = local.media.map { storedKey($0.media) }.sorted()
            let incomingKeys = incoming.media.map { storedKey($0.media) }.sorted()
            return !localKeys.isEmpty && localKeys == incomingKeys
        }
        if local.type == .location {
            return local.latitude == incoming.latitude && local.longitude == incoming.longitude
        }
        return local.text.trimmingCharacters(in: .whitespacesAndNewlines) == incoming.text.trimmingCharacters(in: .whitespacesAndNewlines)
    }

    private static func storedKey(_ value: String) -> String {
        let trimmed = value.trimmingCharacters(in: .whitespacesAndNewlines)
        return trimmed.hasPrefix("/") ? String(trimmed.dropFirst()) : trimmed
    }

    private func messageEdited(_ payload: JSONValue) {
        guard let message = payload.decoded(as: ChatMessage.self) else { return }
        if message.isDeleted {
            messages.removeAll { $0.id == message.id }
            return
        }
        messages = messages.map { $0.id == message.id ? message : $0 }
    }

    private func messageDeleted(_ payload: JSONValue) {
        guard let message = payload.decoded(as: ChatMessage.self) else { return }
        messages.removeAll { $0.id == message.id }
        if editingID == message.id { editingID = nil }
        if replyTo?.id == message.id { replyTo = nil }
    }

    // MARK: Conversation state

    private func conversationStopped(_ payload: JSONValue) {
        let commonID = ChatPayload.text(payload["commonId"])
        guard !ChatText.isGroupCommonID(commonID) else { return }
        guard let commonID, commonID == activeCommonID else { return }
        isStopped = true
        stopReason = ChatPayload.text(payload["stopReason"]) ?? ChatFormat.defaultStopReason
    }

    private func conversationResumed(_ payload: JSONValue) {
        let commonID = ChatPayload.text(payload["commonId"])
        if let commonID, commonID == activeCommonID {
            isStopped = false
            stopReason = nil
        }
        threads = threads.map { row in
            guard row.commonID == commonID else { return row }
            var resumed = row
            resumed.isStopped = false
            resumed.stopReason = nil
            return resumed
        }
    }

    private func conversationCleared(_ payload: JSONValue) {
        guard let commonID = ChatPayload.text(payload["commonId"]), commonID == activeCommonID else { return }
        messages = []
        messagesStatus = .ready
    }

    private func conversationDeleted(_ payload: JSONValue) {
        guard let commonID = ChatPayload.text(payload["commonId"]) else { return }
        if commonID == activeCommonID {
            messageText = ""
            deleteUnsentUploads(pendingMedia)
            pane = .inbox
            resetConversation()
        }
        threads.removeAll { $0.commonID == commonID }
    }

    // MARK: Refusals

    /// A request the server refused: the waiting section shows its error, an optimistic
    /// message is taken back, and the server's text is shown.
    private func refused(_ payload: JSONValue) {
        let event = ChatPayload.text(payload["event"]) ?? ""
        let message = ChatPayload.text(payload["message"])
        switch event {
        case ChatClientEvent.getInbox where threads.isEmpty:
            disarm(.inbox)
            inboxStatus = .error
        case ChatClientEvent.getContacts:
            disarm(.contacts)
            let request = contactRequests.isEmpty ? nil : contactRequests.removeFirst()
            if request == nil || request?.generation == contactGeneration {
                if contacts.isEmpty { contactsStatus = .error }
                contactsLoadingMore = false
            }
        case ChatClientEvent.getMessages where messages.isEmpty:
            disarm(.messages)
            messagesStatus = .error
        case ChatClientEvent.getGroupEligibleContacts:
            disarm(.eligible)
            let request = eligibleRequests.isEmpty ? nil : eligibleRequests.removeFirst()
            if request == nil || request?.generation == eligibleGeneration {
                if eligibleContacts.isEmpty { eligibleStatus = .error }
                eligibleLoadingMore = false
            }
        case ChatClientEvent.getGroupMembers:
            disarm(.members)
            groupMembersStatus = .error
        case ChatClientEvent.createGroup, ChatClientEvent.updateGroup, ChatClientEvent.addGroupMembers:
            replacedGroupImage = nil
            isSubmittingGroup = false
        default:
            break
        }
        if event == ChatClientEvent.send || event == ChatClientEvent.reply {
            messages.removeAll { $0.id.hasPrefix("local-") }
        }
        if let message, !message.isEmpty {
            messageCenter.show(.verbatim(message), kind: .error)
        }
    }

    func isCreator(_ group: ChatGroup?) -> Bool {
        guard let group, !myID.isEmpty else { return false }
        return group.createdBy == myID
    }
}
