import Foundation
import MahamCore

extension ChatModel {
    // MARK: Opening

    /// Opens a conversation from the inbox, a notification or a group's member list.
    public func openThread(_ thread: ChatThread) {
        groupReturn = nil
        if let current = activeCommonID, current != thread.commonID {
            hub.emit(ChatClientEvent.leave, ["commonId": .string(current)])
        }
        messageText = ""
        deleteUnsentUploads(pendingMedia)
        let isGroup = thread.isGroup
        pane = .thread
        activeCommonID = thread.commonID
        activePeer = isGroup ? nil : thread.peer
        activeGroup = isGroup ? thread.group : nil
        isGroupAdmin = thread.isGroupAdmin || (thread.group?.createdBy == myID && !myID.isEmpty)
        isStopped = isGroup ? false : thread.isStopped
        stopReason = isGroup ? nil : thread.stopReason
        messages = []
        messagesStatus = .loading
        editingID = nil
        replyTo = nil
        pendingMedia = []
        threads = threads.map { row in
            guard row.commonID == thread.commonID else { return row }
            var read = row
            read.unreadCount = 0
            return read
        }
        requestMessages(thread.commonID)
    }

    /// Starts a conversation with a contact, or opens the one that exists.
    public func startWithContact(_ contact: ChatContact) {
        guard !contact.id.isEmpty, contact.id != myID else { return }
        let fromGroupInfo = pane == .groupMembers
        let saved = fromGroupInfo
            ? ChatGroupReturn(commonID: activeCommonID ?? activeGroup?.commonID ?? "", group: activeGroup, isGroupAdmin: isGroupAdmin)
            : nil
        if let existing = threads.first(where: { !$0.isGroup && $0.peer?.id == contact.id && !$0.commonID.isEmpty }) {
            openThread(existing)
            if let saved, !saved.commonID.isEmpty { groupReturn = saved }
            return
        }
        if let saved, !saved.commonID.isEmpty {
            groupReturn = saved
        } else if !fromGroupInfo && pane != .thread {
            groupReturn = nil
        }
        leaveActive()
        messageText = ""
        deleteUnsentUploads(pendingMedia)
        disarm(.messages)
        pane = .thread
        activePeer = contact
        activeCommonID = nil
        activeGroup = nil
        isGroupAdmin = false
        isStopped = false
        stopReason = nil
        messages = []
        messagesStatus = .ready
        editingID = nil
        replyTo = nil
        pendingMedia = []
        contacts.removeAll { $0.id == contact.id }
    }

    public func retryMessages() {
        guard let commonID = activeCommonID else {
            if let peer = activePeer { startWithContact(peer) }
            return
        }
        messagesStatus = .loading
        messages = []
        requestMessages(commonID)
    }

    func requestMessages(_ commonID: String) {
        arm(.messages)
        hub.emit(ChatClientEvent.join, ["commonId": .string(commonID)])
        hub.emit(ChatClientEvent.getMessages, ["commonId": .string(commonID), "page": .int(1), "limit": .int(Self.messagePageSize)])
        hub.emit(ChatClientEvent.read, ["commonId": .string(commonID)])
    }

    /// Back from a conversation to the inbox.
    func closeThread() {
        groupReturn = nil
        leaveActive()
        messageText = ""
        deleteUnsentUploads(pendingMedia)
        pane = .inbox
        resetConversation()
        pendingLocation = nil
        messagesStatus = .loading
    }

    /// Back from a conversation opened from a group's members to that group.
    func restoreGroupInfo() {
        guard let saved = groupReturn else { return }
        groupReturn = nil
        if let current = activeCommonID, !current.isEmpty, current != saved.commonID {
            hub.emit(ChatClientEvent.leave, ["commonId": .string(current)])
        }
        messageText = ""
        deleteUnsentUploads(pendingMedia)
        pane = .groupMembers
        activeCommonID = saved.commonID
        activeGroup = saved.group
        activePeer = nil
        isGroupAdmin = saved.isGroupAdmin
        isStopped = false
        stopReason = nil
        messages = []
        messagesStatus = .loading
        editingID = nil
        replyTo = nil
        pendingMedia = []
        pendingLocation = nil
        requestMessages(saved.commonID)
    }

    /// Forgets the open conversation.
    func resetConversation() {
        activeCommonID = nil
        activePeer = nil
        activeGroup = nil
        isGroupAdmin = false
        isStopped = false
        stopReason = nil
        messages = []
        editingID = nil
        replyTo = nil
        pendingMedia = []
    }

    // MARK: Files

    /// Room for more files in the next message.
    public var remainingFileSlots: Int { max(0, Self.maxFiles - pendingMedia.count) }

    /// Files and positions can be added while the conversation is open, nothing is being
    /// stored and no message is being edited.
    public var canAttach: Bool {
        !isStopped && editingID == nil && !isUploading
    }

    /// Whether the picker of a source may open. A video picker opened without room tells
    /// the user so, as in the Flutter app.
    public func mayPick(from source: ChatAttachmentSource) -> Bool {
        guard canAttach else { return false }
        if source == .video && remainingFileSlots <= 0 {
            notify(.chatMaxFiles)
            return false
        }
        return true
    }

    /// Checks the picked files, makes large pictures smaller, and stores them for the next
    /// message (Flutter `_pickByFilter` and `_uploadPicked`).
    public func attach(_ files: [PickedFile], from source: ChatAttachmentSource) async {
        guard canAttach, !files.isEmpty else { return }
        if let accepted = source.acceptedExtensions {
            let allMatch = files.allSatisfy { accepted.contains($0.fileExtension) }
            guard allMatch else {
                notify(source == .pdf ? .chatInvalidPdf : .chatInvalidDocument)
                return
            }
        }
        guard files.count <= remainingFileSlots else {
            notify(.chatMaxFiles)
            return
        }
        var staged: [(file: PickedFile, kind: ChatAttachmentKind)] = []
        for file in files {
            guard let kind = ChatAttachmentKind.of(fileName: file.fileName, contentType: file.contentType) ?? source.fallbackKind else {
                notify(.chatInvalidMedia)
                return
            }
            var prepared = file
            if kind == .image && file.data.count > kind.maxBytes,
               let smaller = await shrinker.shrink(file.data, toFit: kind.maxBytes) {
                prepared = PickedFile(id: file.id, fileName: Self.jpegName(file.fileName), contentType: "image/jpeg", data: smaller)
            }
            guard prepared.data.count <= kind.maxBytes else {
                notify(.chatFileTooLarge, [String(kind.maxBytes / (1024 * 1024))])
                return
            }
            staged.append((file: prepared, kind: kind))
        }
        isUploading = true
        defer { isUploading = false }
        var stored: [PendingChatMedia] = []
        do {
            for item in staged {
                let saved = try await uploads.upload(
                    item.file.data,
                    fileName: item.file.fileName,
                    contentType: item.file.contentType,
                    folder: Self.chatFolder
                )
                stored.append(PendingChatMedia(
                    id: item.file.id,
                    name: item.file.fileName,
                    kind: item.kind,
                    imageData: item.kind == .image ? item.file.data : nil,
                    uploadedPath: saved.key,
                    thumbnail: saved.thumbnailKey
                ))
            }
        } catch {
            deleteUnsentUploads(stored)
            notify(.chatUploadFailed)
            return
        }
        guard !isClosed else {
            deleteUnsentUploads(stored)
            return
        }
        if let address = pendingLocation?.address.trimmingCharacters(in: .whitespacesAndNewlines),
           messageText.trimmingCharacters(in: .whitespacesAndNewlines) == address {
            messageText = ""
        }
        pendingLocation = nil
        pendingMedia.append(contentsOf: stored)
    }

    private static func jpegName(_ name: String) -> String {
        guard let dot = name.lastIndex(of: "."), dot > name.startIndex else { return name + ".jpg" }
        return String(name[..<dot]) + ".jpg"
    }

    public func removePending(id: PendingChatMedia.ID) {
        guard let index = pendingMedia.firstIndex(where: { $0.id == id }) else { return }
        let removed = pendingMedia.remove(at: index)
        deleteUnsentUploads([removed])
    }

    // MARK: Position

    /// Sends the device's position as a message (Flutter `shareLocation`).
    public func shareLocation(_ location: ChatPendingLocation) {
        messageText = location.address
        deleteUnsentUploads(pendingMedia)
        pendingLocation = location
        editingID = nil
        pendingMedia = []
        send()
    }

    public func clearPendingLocation() {
        if let address = pendingLocation?.address.trimmingCharacters(in: .whitespacesAndNewlines),
           messageText.trimmingCharacters(in: .whitespacesAndNewlines) == address {
            messageText = ""
        }
        pendingLocation = nil
    }

    // MARK: Reply and edit

    public var canReply: Bool { !isStopped }

    public func beginReply(_ message: ChatMessage) {
        guard !isStopped, !message.isSystem else { return }
        messageText = ""
        replyTo = message
        editingID = nil
    }

    public func beginEdit(_ message: ChatMessage) {
        guard canEdit(message) else { return }
        messageText = message.text
        deleteUnsentUploads(pendingMedia)
        editingID = message.id
        replyTo = nil
        pendingMedia = []
        pendingLocation = nil
    }

    public func cancelComposeExtra() {
        if editingID != nil { messageText = "" }
        editingID = nil
        replyTo = nil
    }

    /// Own text messages can be edited for the server's edit window after sending.
    public func canEdit(_ message: ChatMessage) -> Bool {
        if message.isSystem || isStopped || message.isDeleted || message.from != myID { return false }
        if message.canEdit == false { return false }
        guard message.type == .text, let createdAt = message.createdAt else { return false }
        return timekeeper.now().timeIntervalSince(createdAt) <= Double(editWindowMinutes * 60)
    }

    /// What a long press on a message offers (Flutter `_messageMenu`).
    public func actions(for message: ChatMessage) -> [ChatMessageAction] {
        guard !message.isSystem else { return [] }
        let isMine = message.from == myID
        var actions: [ChatMessageAction] = []
        if canReply { actions.append(.reply) }
        if isMine && canEdit(message) { actions.append(.edit) }
        if isMine { actions.append(.delete) }
        return actions
    }

    // MARK: Sending

    /// The send button works once there is someone to send to and nothing is being stored.
    public var canSend: Bool {
        !isUploading && (activePeer != nil || isGroupChat)
    }

    /// Sends the composer's text, files or position; or saves an edit.
    public func send() {
        let peer = activePeer
        let group = activeGroup
        let groupChat = isGroupChat
        let text = messageText.trimmingCharacters(in: .whitespacesAndNewlines)
        guard groupChat || peer != nil, !isStopped, !isUploading else { return }

        if let editingID {
            guard !text.isEmpty else { return }
            guard text.utf16.count <= Self.messageMaxLength else {
                notify(.chatMessageTooLong)
                return
            }
            hub.emit(ChatClientEvent.edit, ["messageId": .string(editingID), "msg": .string(text)])
            messageText = ""
            self.editingID = nil
            replyTo = nil
            return
        }

        let location = pendingLocation
        let outgoing = location.map { $0.address.trimmingCharacters(in: .whitespacesAndNewlines) } ?? text
        if outgoing.isEmpty && location == nil && pendingMedia.isEmpty { return }
        guard text.utf16.count <= Self.messageMaxLength else {
            notify(.chatMessageTooLong)
            return
        }
        if location == nil && pendingMedia.contains(where: { ($0.uploadedPath ?? "").isEmpty }) {
            notify(.chatUploadFailed)
            return
        }

        let media: [ChatMediaItem] = location != nil ? [] : pendingMedia.map { item in
            let thumbnail = item.thumbnail?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
            return ChatMediaItem(media: item.uploadedPath ?? "", name: item.sentName, thumbnail: thumbnail.isEmpty ? nil : thumbnail, caption: "")
        }
        let type: ChatMessageType
        if location != nil {
            type = .location
        } else if media.count > 1 {
            type = .multiple
        } else if let first = pendingMedia.first, media.count == 1 {
            type = first.kind.messageType
        } else {
            type = .text
        }
        var messageData: [String: JSONValue] = [
            "msg": .string(outgoing),
            "msgType": .int(type.rawValue),
            "media": .array(media.map(\.payload)),
        ]
        if let location {
            messageData["latitude"] = .double(location.latitude)
            messageData["longitude"] = .double(location.longitude)
        }
        let recipient: String? = groupChat ? (group.map(\.id).flatMap { $0.isEmpty ? nil : $0 }) : peer?.id
        let payload: [String: JSONValue?] = [
            "to": recipient.map { JSONValue.string($0) },
            "commonId": activeCommonID.map { JSONValue.string($0) },
            "messageData": .object(messageData),
            "replyMsgId": replyTo.map { JSONValue.string($0.id) },
        ]
        localMessageCounter += 1
        let optimistic = ChatMessage(
            id: "local-\(localMessageCounter)-\(Int(timekeeper.now().timeIntervalSince1970 * 1_000_000))",
            from: myID,
            to: groupChat ? (group?.id ?? "") : (peer?.id ?? ""),
            commonID: activeCommonID ?? "",
            text: outgoing,
            type: type,
            media: media,
            latitude: location?.latitude,
            longitude: location?.longitude,
            createdAt: timekeeper.now()
        )
        hub.emit(replyTo == nil ? ChatClientEvent.send : ChatClientEvent.reply, payload)
        messageText = ""
        replyTo = nil
        pendingMedia = []
        pendingLocation = nil
        messages.append(optimistic)
        messagesStatus = .ready
        requestScroll(to: nil)
    }

    public func deleteMessage(id: String) {
        hub.emit(ChatClientEvent.deleteMessage, ["messageId": .string(id)])
    }

    /// Empties the conversation for the viewer, after they confirmed.
    public func clearChat() {
        guard let commonID = activeCommonID else { return }
        hub.emit(ChatClientEvent.clear, ["commonId": .string(commonID)])
        messages = []
        messagesStatus = .ready
    }

    /// Deletes the one-to-one conversation for the viewer, after they confirmed.
    public func deleteConversation() {
        guard let commonID = activeCommonID else { return }
        hub.emit(ChatClientEvent.deleteConversation, ["commonId": .string(commonID)])
        hub.emit(ChatClientEvent.leave, ["commonId": .string(commonID)])
        deleteUnsentUploads(pendingMedia)
        pane = .inbox
        resetConversation()
        threads.removeAll { $0.commonID == commonID }
        messageText = ""
        hub.refreshInbox()
    }

    // MARK: Scrolling

    /// Shows the message a reply quotes, marked for a moment.
    public func focusMessage(_ id: String?) {
        guard let id, !id.isEmpty else { return }
        guard messages.contains(where: { $0.id == id && !$0.isDeleted }) else {
            notify(.chatOriginalUnavailable, kind: .info)
            return
        }
        highlightTask?.cancel()
        highlightedMessageID = id
        requestScroll(to: id)
        let sleep = timekeeper.sleep
        highlightTask = Task { [weak self] in
            do {
                try await sleep(Self.highlightDuration)
            } catch {
                return
            }
            guard let self, !Task.isCancelled else { return }
            self.highlightedMessageID = nil
        }
    }

    func requestScroll(to messageID: String?) {
        scrollRequest = ChatScrollRequest(messageID: messageID, tick: scrollRequest.tick + 1)
    }
}

/// What can be done with a message.
public enum ChatMessageAction: Sendable, Hashable, CaseIterable {
    case reply
    case edit
    case delete

    public var title: LKey {
        switch self {
        case .reply: return .chatReply
        case .edit: return .edit
        case .delete: return .delete
        }
    }
}
