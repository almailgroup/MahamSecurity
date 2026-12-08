import Foundation
import MahamCore

extension ChatModel {
    // MARK: Creating a group

    public func openCreateGroup() {
        guard canCreateGroup else { return }
        groupName = ""
        groupDescription = ""
        pane = .createGroup
        eligibleQuery = ""
        eligibleContacts = []
        eligibleStatus = .loading
        eligiblePage = 1
        eligibleHasMore = true
        selectedMemberIDs = []
        isSubmittingGroup = false
        groupNameError = nil
        groupMembersError = nil
        groupCheck.reset()
        loadEligibleContacts("")
    }

    /// The member search of the group forms: applied once typing pauses.
    public func eligibleSearchChanged(_ text: String) {
        debounce { [weak self] in self?.loadEligibleContacts(text) }
    }

    public func loadEligibleContacts(_ search: String? = nil) {
        let query = search ?? eligibleQuery
        eligibleGeneration += 1
        eligibleRequests.append(ChatPageRequest(generation: eligibleGeneration, page: 1, query: query.trimmingCharacters(in: .whitespacesAndNewlines)))
        eligibleQuery = query
        eligibleStatus = .loading
        eligibleContacts = []
        eligiblePage = 1
        eligibleHasMore = true
        eligibleLoadingMore = false
        requestEligible(page: 1, query: query)
    }

    public func loadMoreEligibleContacts() {
        guard !eligibleLoadingMore, eligibleHasMore, eligibleStatus == .ready, eligibleRequests.isEmpty else { return }
        let page = eligiblePage + 1
        eligibleRequests.append(ChatPageRequest(generation: eligibleGeneration, page: page, query: eligibleQuery.trimmingCharacters(in: .whitespacesAndNewlines)))
        eligibleLoadingMore = true
        requestEligible(page: page, query: eligibleQuery)
    }

    private func requestEligible(page: Int, query: String) {
        arm(.eligible)
        let trimmed = query.trimmingCharacters(in: .whitespacesAndNewlines)
        hub.emit(ChatClientEvent.getGroupEligibleContacts, [
            "search": trimmed.isEmpty ? nil : .string(trimmed),
            "page": .int(page),
            "limit": .int(Self.eligiblePageSize),
        ])
    }

    public func toggleMember(_ id: String) {
        guard !id.isEmpty else { return }
        if let index = selectedMemberIDs.firstIndex(of: id) {
            selectedMemberIDs.remove(at: index)
        } else {
            selectedMemberIDs.append(id)
        }
        groupMembersError = nil
    }

    /// The people the group forms offer: never the viewer, and when adding members not
    /// those already in the group.
    public func visibleEligibleContacts() -> [ChatContact] {
        let current = Set(groupMembers.map(\.id))
        let hidesCurrent = pane == .addMembers
        return eligibleContacts.filter { contact in
            !contact.id.isEmpty && contact.id != myID && (!hidesCurrent || !current.contains(contact.id))
        }
    }

    public func submitCreateGroup() {
        let name = groupName.trimmingCharacters(in: .whitespacesAndNewlines)
        let description = groupDescription.trimmingCharacters(in: .whitespacesAndNewlines)
        var nameError = Self.nameError(name)
        let membersError: ChatGroupError? = selectedMemberIDs.isEmpty ? .noMembers : nil
        if description.utf16.count > Self.groupDescriptionMax && nameError == nil {
            nameError = .descriptionTooLong
        }
        let invalid = FormCheck<ChatGroupField>.failing((.name, nameError != nil), (.members, membersError != nil))
        guard groupCheck.attempt(invalid) else {
            groupNameError = nameError
            groupMembersError = membersError
            return
        }
        isSubmittingGroup = true
        groupNameError = nil
        groupMembersError = nil
        hub.emit(ChatClientEvent.createGroup, [
            "name": .string(name),
            "description": description.isEmpty ? nil : .string(description),
            "memberIds": .array(selectedMemberIDs.map { JSONValue.string($0) }),
        ])
    }

    static func nameError(_ name: String) -> ChatGroupError? {
        if name.isEmpty { return .nameRequired }
        let length = name.utf16.count
        if length < groupNameMin { return .nameTooShort }
        if length > groupNameMax { return .nameTooLong }
        return nil
    }

    // MARK: A group's details

    public func openGroupMembers() {
        guard let commonID = activeCommonID, isGroupChat else { return }
        pane = .groupMembers
        groupMembersStatus = .loading
        requestGroupMembers(commonID)
    }

    func requestGroupMembers(_ commonID: String) {
        arm(.members)
        hub.emit(ChatClientEvent.getGroupMembers, ["commonId": .string(commonID)])
    }

    public func openAddMembers() {
        guard isGroupAdmin else { return }
        pane = .addMembers
        eligibleQuery = ""
        eligibleContacts = []
        eligibleStatus = .loading
        selectedMemberIDs = []
        isSubmittingGroup = false
        groupMembersError = nil
        groupCheck.reset()
        loadEligibleContacts("")
    }

    public func submitAddMembers() {
        guard let commonID = activeCommonID, !selectedMemberIDs.isEmpty else {
            groupMembersError = .noMembers
            groupCheck.attempt([.members])
            return
        }
        isSubmittingGroup = true
        groupMembersError = nil
        hub.emit(ChatClientEvent.addGroupMembers, [
            "commonId": .string(commonID),
            "memberIds": .array(selectedMemberIDs.map { JSONValue.string($0) }),
        ])
    }

    /// The group's admin takes someone out, after confirming.
    public func removeGroupMember(_ memberID: String) {
        guard let commonID = activeCommonID, !memberID.isEmpty, isGroupAdmin else { return }
        hub.emit(ChatClientEvent.removeGroupMember, ["commonId": .string(commonID), "memberId": .string(memberID)])
    }

    /// A member who is not the admin leaves, after confirming.
    public func leaveGroup() {
        guard let commonID = activeCommonID, !isGroupAdmin else { return }
        hub.emit(ChatClientEvent.leaveGroup, ["commonId": .string(commonID)])
    }

    /// The admin deletes the group, after confirming.
    public func deleteGroup() {
        guard let commonID = activeCommonID, isGroupAdmin else { return }
        hub.emit(ChatClientEvent.deleteGroup, ["commonId": .string(commonID)])
    }

    /// How a member of the open group is shown.
    public func memberRole(_ member: ChatContact) -> ChatMemberRole {
        let isMe = member.id == myID
        let isCreator = member.isAdmin || member.id == activeGroup?.createdBy
        let canRemove = isGroupAdmin && !isMe && member.id != activeGroup?.createdBy
        return ChatMemberRole(isMe: isMe, isAdmin: isCreator, canRemove: !isCreator && canRemove, opensChat: !isMe && !member.id.isEmpty)
    }

    // MARK: Editing a group

    public func openEditGroup() {
        guard let group = activeGroup, isGroupAdmin else { return }
        groupName = group.name
        groupDescription = group.description ?? ""
        pane = .editGroup
        groupImagePath = group.image
        groupImageFile = nil
        isSubmittingGroup = false
        groupNameError = nil
        groupCheck.reset()
    }

    /// A new picture from the library; one over 5 MB is refused.
    public func setGroupImage(_ file: PickedFile) {
        let limit = ChatAttachmentKind.image.maxBytes
        guard file.data.count <= limit else {
            notify(.chatFileTooLarge, [String(limit / (1024 * 1024))])
            return
        }
        groupImageFile = file
    }

    public func clearGroupImage() {
        groupImagePath = nil
        groupImageFile = nil
    }

    public var hasGroupImage: Bool {
        groupImageFile != nil || !(groupImagePath ?? "").isEmpty
    }

    public func submitEditGroup() async {
        guard let commonID = activeCommonID else { return }
        let name = groupName.trimmingCharacters(in: .whitespacesAndNewlines)
        let description = groupDescription.trimmingCharacters(in: .whitespacesAndNewlines)
        let error = Self.nameError(name) ?? (description.utf16.count > Self.groupDescriptionMax ? .descriptionTooLong : nil)
        if let error {
            groupNameError = error
            groupCheck.attempt([.name])
            return
        }
        isSubmittingGroup = true
        groupNameError = nil
        var image = groupImagePath
        if let file = groupImageFile {
            do {
                let saved = try await uploads.upload(file.data, fileName: file.fileName, contentType: file.contentType, folder: Self.groupImageFolder)
                image = saved.key
            } catch {
                notify(.chatUploadFailed)
                isSubmittingGroup = false
                return
            }
        }
        let previous = (activeGroup?.image ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        let next = (image ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        if !previous.isEmpty && previous != next {
            replacedGroupImage = previous
        }
        hub.emit(ChatClientEvent.updateGroup, [
            "commonId": .string(commonID),
            "name": .string(name),
            "description": .string(description),
            "image": .string(image ?? ""),
        ])
    }

    // MARK: Group events

    func eligibleArrived(_ payload: JSONValue) {
        disarm(.eligible)
        let request = eligibleRequests.isEmpty ? nil : eligibleRequests.removeFirst()
        let incomingSearch = ChatPayload.text(payload["search"])?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        if let request, request.generation != eligibleGeneration || request.query != incomingSearch { return }
        let page = request?.page ?? 1
        let incoming = ChatPayload.list(of: ChatContact.self, payload["data"]).filter { !$0.id.isEmpty }
        let meta = ChatPayload.object(ChatListMeta.self, payload["meta"]) ?? ChatListMeta()
        let total = meta.total ?? incoming.count
        let limit = meta.limit ?? Self.eligiblePageSize
        if page <= 1 {
            eligibleContacts = incoming
        } else {
            let known = Set(eligibleContacts.map(\.id))
            eligibleContacts += incoming.filter { !known.contains($0.id) }
        }
        eligibleStatus = .ready
        eligiblePage = page
        eligibleHasMore = !incoming.isEmpty && page * limit < total
        eligibleLoadingMore = false
    }

    func groupMembersArrived(_ payload: JSONValue) {
        disarm(.members)
        let group = ChatPayload.object(ChatGroup.self, payload["group"]) ?? activeGroup
        activeGroup = group
        isGroupAdmin = ChatPayload.isTrue(payload["isGroupAdmin"]) || isCreator(group)
        groupMembers = ChatPayload.list(of: ChatContact.self, payload["members"]).filter { !$0.id.isEmpty }
        groupMembersStatus = .ready
        patchGroup(ChatPayload.text(payload["commonId"]) ?? group?.commonID, group)
    }

    /// Every member hears of a new group; only its creator, or the user whose form is
    /// waiting for it, leaves for the inbox with the notice. The hub asks for the inbox
    /// again for everyone, so the others stay where they are.
    func groupCreated(_ payload: JSONValue) {
        let group = ChatPayload.object(ChatGroup.self, payload["group"])
        guard isCreator(group) || isSubmittingGroup else { return }
        groupName = ""
        groupDescription = ""
        pane = .inbox
        isSubmittingGroup = false
        selectedMemberIDs = []
        groupNameError = nil
        groupMembersError = nil
        notify(.chatGroupCreated, kind: .success)
        loadInbox()
    }

    func groupUpdated(_ payload: JSONValue) {
        guard let group = ChatPayload.object(ChatGroup.self, payload["group"]) else { return }
        let commonID = ChatPayload.text(payload["commonId"]) ?? group.commonID
        let isActive = activeCommonID == commonID
        if ChatPayload.isTrue(payload["saved"]) {
            if isActive && pane == .editGroup { pane = .thread }
            isSubmittingGroup = false
            if isActive { activeGroup = group }
            groupNameError = nil
            patchGroup(commonID, group)
            notify(.chatGroupUpdated, kind: .success)
            deleteReplacedGroupImage(keeping: group.image)
            return
        }
        if isActive { activeGroup = group }
        patchGroup(commonID, group)
    }

    func groupMembersUpdated(_ payload: JSONValue) {
        let commonID = ChatPayload.text(payload["commonId"])
        if let group = ChatPayload.object(ChatGroup.self, payload["group"]) {
            if let commonID, commonID == activeCommonID { activeGroup = group }
            patchGroup(commonID, group)
        }
        isSubmittingGroup = false
        guard let commonID, commonID == activeCommonID else { return }
        if pane == .addMembers {
            pane = .groupMembers
            selectedMemberIDs = []
            requestGroupMembers(commonID)
        } else if pane == .groupMembers {
            requestGroupMembers(commonID)
        }
    }

    /// The viewer is no longer in a group: deleted, removed, or left.
    func closeRemovedGroup(_ commonID: String?) {
        guard let commonID, !commonID.isEmpty else { return }
        if activeCommonID == commonID {
            messageText = ""
            deleteUnsentUploads(pendingMedia)
            pane = .inbox
            resetConversation()
            groupMembers = []
            isSubmittingGroup = false
        }
        threads.removeAll { $0.commonID == commonID }
    }

    private func patchGroup(_ commonID: String?, _ group: ChatGroup?) {
        guard let commonID, !commonID.isEmpty, let group else { return }
        threads = threads.map { row in
            guard row.commonID == commonID else { return row }
            var updated = row
            updated.group = group
            updated.isGroupAdmin = isCreator(group)
            return updated
        }
    }

    /// Removes the group picture an edit replaced, and its small copy.
    private func deleteReplacedGroupImage(keeping image: String?) {
        let previous = (replacedGroupImage ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        replacedGroupImage = nil
        guard !previous.isEmpty, previous != (image ?? "").trimmingCharacters(in: .whitespacesAndNewlines) else { return }
        var keys = [previous]
        if let thumbnail = ChatMedia.thumbnailPath(for: previous), thumbnail != previous {
            keys.append(thumbnail)
        }
        let uploads = uploads
        Task {
            try? await uploads.delete(keys: keys)
        }
    }
}

/// How one member of a group is shown on the group's details.
public struct ChatMemberRole: Sendable, Hashable {
    public let isMe: Bool
    /// The group's creator, marked "Admin".
    public let isAdmin: Bool
    /// The admin may take this member out.
    public let canRemove: Bool
    /// A tap starts or opens a conversation with the member.
    public let opensChat: Bool
}
