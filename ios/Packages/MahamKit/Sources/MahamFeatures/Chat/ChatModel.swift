import Foundation
import Observation
import MahamCore

/// The chat (Flutter `ChatFlowView` and `ChatCubit`): the inbox, starting a conversation,
/// one-to-one and group conversations with files, replies, edits and positions, and the
/// groups' own screens. Everything travels over the socket through `ChatHub`; an answer
/// that does not come within twelve seconds shows the section's error state.
///
/// One instance lives as long as the chat screen. The screen calls `start()` when it
/// appears and `close()` when it is taken off the navigation stack.
@MainActor
@Observable
public final class ChatModel {
    // Flutter's limits.
    public static let messageMaxLength = 2000
    public static let maxFiles = 5
    public static let groupNameMin = 3
    public static let groupNameMax = 100
    public static let groupDescriptionMax = 500
    static let inboxPageSize = 20
    static let contactPageSize = 20
    static let eligiblePageSize = 50
    static let messagePageSize = 50
    static let responseTimeout: Duration = .seconds(12)
    static let searchPause: Duration = .milliseconds(350)
    static let highlightDuration: Duration = .milliseconds(1600)
    static let chatFolder = "chat"
    static let groupImageFolder = "profile"

    // MARK: State

    public internal(set) var pane: ChatPane = .inbox
    public internal(set) var inboxStatus: ChatSectionStatus = .loading
    public internal(set) var contactsStatus: ChatSectionStatus = .loading
    public internal(set) var messagesStatus: ChatSectionStatus = .loading

    public internal(set) var threads: [ChatThread] = []
    public internal(set) var inboxPage = 1
    public internal(set) var inboxHasMore = true
    public internal(set) var inboxLoadingMore = false

    public internal(set) var contacts: [ChatContact] = []
    public internal(set) var contactsPage = 1
    public internal(set) var contactsHasMore = true
    public internal(set) var contactsLoadingMore = false

    public internal(set) var messages: [ChatMessage] = []
    public internal(set) var filter: ChatInboxFilter = .all
    public internal(set) var inboxQuery = ""
    public internal(set) var contactQuery = ""

    /// The open conversation; nil for a new one-to-one conversation until its first
    /// message is sent.
    public internal(set) var activeCommonID: String?
    public internal(set) var activePeer: ChatContact?
    public internal(set) var activeGroup: ChatGroup?
    public internal(set) var isGroupAdmin = false
    public internal(set) var isStopped = false
    public internal(set) var stopReason: String?
    public internal(set) var editWindowMinutes = 15
    public internal(set) var editingID: String?
    public internal(set) var replyTo: ChatMessage?
    public internal(set) var pendingMedia: [PendingChatMedia] = []
    public internal(set) var pendingLocation: ChatPendingLocation?
    public internal(set) var isUploading = false
    public internal(set) var highlightedMessageID: String?
    /// Changes whenever the conversation should scroll: to a message, or to the end.
    public internal(set) var scrollRequest = ChatScrollRequest(messageID: nil, tick: 0)

    public internal(set) var eligibleContacts: [ChatContact] = []
    public internal(set) var eligibleStatus: ChatSectionStatus = .loading
    public internal(set) var eligibleQuery = ""
    public internal(set) var eligiblePage = 1
    public internal(set) var eligibleHasMore = true
    public internal(set) var eligibleLoadingMore = false
    public internal(set) var selectedMemberIDs: [String] = []
    public internal(set) var groupMembers: [ChatContact] = []
    public internal(set) var groupMembersStatus: ChatSectionStatus = .loading
    public internal(set) var isSubmittingGroup = false
    public internal(set) var groupNameError: ChatGroupError?
    public internal(set) var groupMembersError: ChatGroupError?
    /// A tap on "Create Group", "Add Members" or "Save" while something is missing: the
    /// form scrolls to it and the phone gives the warning tap.
    public internal(set) var groupCheck = FormCheck<ChatGroupField>()
    /// The group's stored picture while the group is edited; nil once it is taken away.
    public internal(set) var groupImagePath: String?
    /// A new picture for the group, not stored yet.
    public internal(set) var groupImageFile: PickedFile?

    /// The composer's text.
    public var messageText = ""
    public var groupName = ""
    public var groupDescription = ""

    // MARK: Dependencies

    @ObservationIgnored let hub: ChatHub
    @ObservationIgnored let session: SessionStore
    @ObservationIgnored let messageCenter: MessageCenter
    @ObservationIgnored let uploads: any UploadRepository
    @ObservationIgnored let shrinker: any ChatImageShrinking
    @ObservationIgnored let configuration: AppConfiguration?
    @ObservationIgnored let timekeeper: Timekeeper
    @ObservationIgnored let initial: ChatOpenArguments?
    /// The device's own calendar: the chat shows times as the phone reads them.
    @ObservationIgnored public let clock: CompanyClock

    @ObservationIgnored var listenerToken: UUID?
    @ObservationIgnored var connectToken: UUID?
    @ObservationIgnored var hasStarted = false
    @ObservationIgnored var isClosed = false
    @ObservationIgnored var timeouts: [ChatTimeout: Task<Void, Never>] = [:]
    @ObservationIgnored var searchTask: Task<Void, Never>?
    @ObservationIgnored var highlightTask: Task<Void, Never>?
    @ObservationIgnored var contactRequests: [ChatPageRequest] = []
    @ObservationIgnored var eligibleRequests: [ChatPageRequest] = []
    @ObservationIgnored var contactGeneration = 0
    @ObservationIgnored var eligibleGeneration = 0
    /// Where "back" leads from a conversation opened from a group's member list.
    @ObservationIgnored var groupReturn: ChatGroupReturn?
    /// The group picture replaced by an edit, removed from storage once the edit is saved.
    @ObservationIgnored var replacedGroupImage: String?
    @ObservationIgnored var localMessageCounter = 0

    public init(
        initial: ChatOpenArguments? = nil,
        hub: ChatHub,
        session: SessionStore,
        messages: MessageCenter,
        uploads: any UploadRepository,
        shrinker: any ChatImageShrinking,
        configuration: AppConfiguration?,
        clock: CompanyClock,
        timekeeper: Timekeeper = .system
    ) {
        self.initial = initial
        self.hub = hub
        self.session = session
        self.messageCenter = messages
        self.uploads = uploads
        self.shrinker = shrinker
        self.configuration = configuration
        self.clock = clock
        self.timekeeper = timekeeper
    }

    var myID: String { session.user?.id ?? "" }

    var myType: AccountType { session.accountType }

    public var isGroupChat: Bool {
        activeGroup != nil || ChatText.isGroupCommonID(activeCommonID)
    }

    public var unreadTotal: Int {
        threads.reduce(0) { $0 + $1.unreadCount }
    }

    /// The owner, company staff, site supervisors, site management and admins start groups.
    public var canCreateGroup: Bool {
        [.admin, .subAdmin, .company, .companyRole, .siteManagement, .siteSupervisor].contains(myType)
    }

    /// Guards and site supervisors do not see the admin filters.
    public var inboxFilters: [ChatInboxFilter] {
        let hidesAdmin = myType == .guard || myType == .siteSupervisor
        return ChatInboxFilter.allCases.filter { !hidesAdmin || ($0 != .admin && $0 != .subAdmin) }
    }

    // MARK: Life cycle

    /// Listens to the hub, asks for the inbox and opens the conversation of a notification.
    public func start() async {
        guard !hasStarted else { return }
        hasStarted = true
        listenerToken = hub.addListener { [weak self] event, payload in
            self?.received(event, payload: payload)
        }
        connectToken = hub.addConnectObserver { [weak self] in
            self?.restoreConnection()
        }
        hub.addScreen(self)
        loadInbox()
        openInitialConversation()
        await hub.ensureConnected()
    }

    /// The screen came back to the front, or the app did: the connection is made again if
    /// it was lost, and the open conversation is joined again.
    public func becameActive() async {
        guard hasStarted, !isClosed else { return }
        await hub.ensureConnected()
        restoreConnection()
    }

    /// The screen was taken off the stack: the open conversation is left and files that
    /// were stored for a message never sent are removed.
    public func close() {
        guard hasStarted, !isClosed else { return }
        isClosed = true
        hub.removeScreen(self)
        if let listenerToken { hub.removeListener(listenerToken) }
        if let connectToken { hub.removeListener(connectToken) }
        deleteUnsentUploads(pendingMedia)
        leaveActive()
        for task in timeouts.values { task.cancel() }
        timeouts = [:]
        searchTask?.cancel()
        highlightTask?.cancel()
    }

    func restoreConnection() {
        guard !isClosed, let commonID = activeCommonID, !commonID.isEmpty, hub.isConnected else { return }
        // A conversation opened before the socket was up, as from a notification that
        // launched the app, never got its messages: they are asked for now.
        if messages.isEmpty && messagesStatus != .ready {
            messagesStatus = .loading
            requestMessages(commonID)
        } else {
            hub.emit(ChatClientEvent.join, ["commonId": .string(commonID)])
        }
    }

    private func openInitialConversation() {
        guard let initial else { return }
        openConversation(initial)
    }

    /// Whether a conversation from a notification may be opened here.
    var takesConversations: Bool { hasStarted && !isClosed }

    /// Opens the conversation a notification names, in place of what the screen shows;
    /// the conversation that was open is left.
    public func openConversation(_ arguments: ChatOpenArguments) {
        let commonID = arguments.commonID.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !commonID.isEmpty else { return }
        let isGroup = ChatText.isGroupCommonID(commonID)
        let sender = arguments.senderID?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        openThread(ChatThread(
            commonID: commonID,
            conversationType: isGroup ? "group" : "direct",
            peer: !isGroup && !sender.isEmpty ? ChatContact(id: sender, name: "") : nil
        ))
    }

    // MARK: Inbox

    public func loadInbox() {
        if threads.isEmpty { inboxStatus = .loading }
        inboxPage = 1
        inboxHasMore = true
        inboxLoadingMore = false
        requestInbox(page: 1)
    }

    public func loadMoreInbox() {
        guard !inboxLoadingMore, inboxHasMore, inboxStatus == .ready else { return }
        inboxLoadingMore = true
        requestInbox(page: inboxPage + 1)
    }

    func requestInbox(page: Int) {
        arm(.inbox)
        hub.emit(ChatClientEvent.getInbox, ["page": .int(page), "limit": .int(Self.inboxPageSize)])
    }

    public func setInboxQuery(_ text: String) {
        inboxQuery = text
    }

    public func setFilter(_ filter: ChatInboxFilter) {
        self.filter = filter
    }

    /// The inbox as shown: conversations with something in them (and every group) that
    /// pass the filter and the search, newest first.
    public func visibleThreads() -> [ChatThread] {
        let query = inboxQuery.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        let kept = threads.filter { thread in
            if !thread.isGroup && !thread.hasMessage { return false }
            guard matches(thread, filter) else { return false }
            guard !query.isEmpty else { return true }
            let name = (thread.isGroup ? thread.group?.name : thread.peer?.name) ?? ""
            let preview = thread.lastMessage?.text ?? ""
            let extra = thread.isGroup
                ? (thread.group?.description ?? "")
                : "\(thread.peer?.email ?? "") \(thread.peer?.mobile ?? "")"
            return name.lowercased().contains(query) || preview.lowercased().contains(query) || extra.lowercased().contains(query)
        }
        // A stable sort keeps the server's order among conversations of the same moment.
        return kept.enumerated().sorted { first, second in
            let firstTime = first.element.lastMessage?.createdAt ?? .distantPast
            let secondTime = second.element.lastMessage?.createdAt ?? .distantPast
            if firstTime != secondTime { return firstTime > secondTime }
            return first.offset < second.offset
        }.map(\.element)
    }

    private func matches(_ thread: ChatThread, _ filter: ChatInboxFilter) -> Bool {
        switch filter {
        case .all: return true
        case .unread: return thread.unreadCount > 0
        case .groups: return thread.isGroup
        case .employee, .supervisor, .management, .admin, .subAdmin:
            return !thread.isGroup && thread.peer?.userType == filter.peerType?.serverValue
        }
    }

    // MARK: Contacts

    public func openNewChat() {
        pane = .contacts
        contactQuery = ""
        loadContacts("")
    }

    public func loadContacts(_ search: String? = nil) {
        let query = search ?? contactQuery
        contactGeneration += 1
        contactRequests.append(ChatPageRequest(generation: contactGeneration, page: 1, query: query.trimmingCharacters(in: .whitespacesAndNewlines)))
        contactQuery = query
        contactsStatus = .loading
        contacts = []
        contactsPage = 1
        contactsHasMore = true
        contactsLoadingMore = false
        requestContacts(page: 1, query: query)
    }

    public func loadMoreContacts() {
        guard !contactsLoadingMore, contactsHasMore, contactsStatus == .ready, contactRequests.isEmpty else { return }
        let page = contactsPage + 1
        contactRequests.append(ChatPageRequest(generation: contactGeneration, page: page, query: contactQuery))
        contactsLoadingMore = true
        requestContacts(page: page, query: contactQuery)
    }

    private func requestContacts(page: Int, query: String) {
        arm(.contacts)
        let trimmed = query.trimmingCharacters(in: .whitespacesAndNewlines)
        hub.emit(ChatClientEvent.getContacts, [
            "search": trimmed.isEmpty ? nil : .string(trimmed),
            "page": .int(page),
            "limit": .int(Self.contactPageSize),
        ])
    }

    /// The search field of the contacts: applied once typing pauses.
    public func contactSearchChanged(_ text: String) {
        debounce { [weak self] in self?.loadContacts(text) }
    }

    /// The people to start a conversation with: the server's contacts without the ones
    /// already in a conversation, and the peers of conversations that never got a message.
    public func visibleContacts() -> [ChatContact] {
        let query = contactQuery.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        var inConversation = Set<String>()
        for thread in threads where thread.hasMessage {
            if let id = thread.peer?.id, !id.isEmpty { inConversation.insert(id) }
        }
        var ordered: [ChatContact] = []
        var seen = Set<String>()
        for contact in contacts where !contact.id.isEmpty && !inConversation.contains(contact.id) {
            if let index = ordered.firstIndex(where: { $0.id == contact.id }) {
                ordered[index] = contact
            } else {
                ordered.append(contact)
                seen.insert(contact.id)
            }
        }
        for thread in threads {
            guard let peer = thread.peer, !peer.id.isEmpty, !thread.hasMessage, !seen.contains(peer.id) else { continue }
            if !query.isEmpty && !Self.contact(peer, matches: query) { continue }
            ordered.append(peer)
            seen.insert(peer.id)
        }
        return ordered
    }

    private static func contact(_ contact: ChatContact, matches query: String) -> Bool {
        contact.name.lowercased().contains(query)
            || (contact.email ?? "").lowercased().contains(query)
            || (contact.mobile ?? "").lowercased().contains(query)
    }

    /// Contacts grouped by account type in the lists' order; types the app does not know
    /// are left out.
    public static func sections(of contacts: [ChatContact]) -> [ChatContactSection] {
        var groups: [AccountType: [ChatContact]] = [:]
        for contact in contacts {
            let type = AccountType(serverValue: contact.userType)
            guard type != .unknown else { continue }
            groups[type, default: []].append(contact)
        }
        return ChatFormat.contactGroupOrder.compactMap { type in
            guard let members = groups[type], !members.isEmpty else { return nil }
            return ChatContactSection(type: type, contacts: members)
        }
    }

    // MARK: Back

    /// The back button of every part but the inbox, whose back button leaves the chat.
    public func back() {
        switch pane {
        case .thread:
            if groupReturn != nil {
                restoreGroupInfo()
            } else {
                closeThread()
            }
        case .addMembers:
            searchTask?.cancel()
            pane = .groupMembers
            selectedMemberIDs = []
            groupMembersError = nil
        case .groupMembers, .editGroup:
            pane = .thread
            groupNameError = nil
            groupMembersError = nil
        case .createGroup:
            searchTask?.cancel()
            groupName = ""
            groupDescription = ""
            pane = .inbox
            selectedMemberIDs = []
            isSubmittingGroup = false
            groupNameError = nil
            groupMembersError = nil
        case .contacts:
            searchTask?.cancel()
            pane = .inbox
            contactQuery = ""
        case .inbox:
            break
        }
    }

    // MARK: Helpers

    /// Waits out the search pause; a newer keystroke cancels the wait.
    func debounce(_ action: @escaping @MainActor @Sendable () -> Void) {
        searchTask?.cancel()
        let sleep = timekeeper.sleep
        searchTask = Task { [weak self] in
            do {
                try await sleep(Self.searchPause)
            } catch {
                return
            }
            guard let self, !self.isClosed, !Task.isCancelled else { return }
            action()
        }
    }

    /// Starts the twelve-second wait for an answer, replacing an earlier one of the same
    /// section.
    func arm(_ timeout: ChatTimeout) {
        timeouts[timeout]?.cancel()
        let sleep = timekeeper.sleep
        timeouts[timeout] = Task { [weak self] in
            do {
                try await sleep(Self.responseTimeout)
            } catch {
                return
            }
            guard let self, !Task.isCancelled else { return }
            self.timeouts[timeout] = nil
            self.timedOut(timeout)
        }
    }

    func disarm(_ timeout: ChatTimeout) {
        timeouts[timeout]?.cancel()
        timeouts[timeout] = nil
    }

    private func timedOut(_ timeout: ChatTimeout) {
        guard !isClosed else { return }
        switch timeout {
        case .inbox:
            if threads.isEmpty { inboxStatus = .error }
            inboxLoadingMore = false
        case .contacts:
            let request = contactRequests.isEmpty ? nil : contactRequests.removeFirst()
            if let request, request.generation != contactGeneration { return }
            if contacts.isEmpty { contactsStatus = .error }
            contactsLoadingMore = false
        case .eligible:
            let request = eligibleRequests.isEmpty ? nil : eligibleRequests.removeFirst()
            if let request, request.generation != eligibleGeneration { return }
            if eligibleContacts.isEmpty { eligibleStatus = .error }
            eligibleLoadingMore = false
        case .members:
            if groupMembersStatus == .loading { groupMembersStatus = .error }
        case .messages:
            if messagesStatus == .loading && messages.isEmpty { messagesStatus = .error }
        }
    }

    /// Shows one of the chat's own notices.
    func notify(_ text: LKey, _ arguments: [String] = [], kind: AppMessage.Kind = .error) {
        messageCenter.show(.key(text, arguments), kind: kind)
    }

    /// Removes stored files of a message that will not be sent. A failure leaves them;
    /// nothing else depends on it.
    func deleteUnsentUploads(_ items: [PendingChatMedia]) {
        var keys: [String] = []
        for item in items {
            for key in [item.uploadedPath, item.thumbnail] {
                let trimmed = key?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
                if !trimmed.isEmpty && !keys.contains(trimmed) { keys.append(trimmed) }
            }
        }
        guard !keys.isEmpty else { return }
        let uploads = uploads
        Task {
            try? await uploads.delete(keys: keys)
        }
    }

    func leaveActive() {
        guard let commonID = activeCommonID, !commonID.isEmpty else { return }
        hub.emit(ChatClientEvent.leave, ["commonId": .string(commonID)])
    }
}

/// The sections that wait for a socket answer.
enum ChatTimeout: Hashable {
    case inbox
    case contacts
    case eligible
    case members
    case messages
}

/// A page of contacts asked for: answers for an older search are dropped.
struct ChatPageRequest: Hashable {
    let generation: Int
    let page: Int
    let query: String
}

/// The group whose details a conversation was opened from.
struct ChatGroupReturn: Hashable {
    let commonID: String
    let group: ChatGroup?
    let isGroupAdmin: Bool
}

/// The account types of a contact list, each with its people.
public struct ChatContactSection: Sendable, Hashable, Identifiable {
    public let type: AccountType
    public let contacts: [ChatContact]

    public var id: AccountType { type }
    public var title: LKey { ChatFormat.groupTitle(type) }
}

/// A request to scroll the conversation: to a message, or to the newest one.
public struct ChatScrollRequest: Sendable, Hashable {
    public let messageID: String?
    public let tick: Int
}
