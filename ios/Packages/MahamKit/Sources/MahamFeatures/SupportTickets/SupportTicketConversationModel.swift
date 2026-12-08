import Foundation
import Observation
import MahamCore

/// The socket events of a ticket's conversation (`backend/src/socket/supporChatHandler.ts`
/// and the support controller).
public enum SupportTicketEvent {
    /// A message on a ticket whose room the app joined: `{ ticketObj }`.
    public static let newMessage = "supportSendMessage"
    /// The ticket was closed: `{ ticketId, message }`.
    public static let closed = "closeTicket"
    public static let join = "joinSupportChat"
    public static let leave = "leaveSupportChat"
}

/// One message as the conversation shows it.
public struct SupportMessageRow: Sendable, Hashable, Identifiable {
    public let id: String
    /// Drawn on the viewer's side, without the sender's picture.
    public let isOnViewerSide: Bool
    /// The day's header above the oldest message of each day.
    public let dayHeader: DisplayText?
    public let text: String?
    public let attachments: [TaskAttachment]
    public let time: String
    public let senderName: String
    public let senderImageURL: URL?
}

/// A support ticket's conversation (Flutter `TicketConversationView` and
/// `TicketConversationCubit`): the messages, newest last on screen, live messages over the
/// socket, replying with text and files, closing the ticket and opening it again.
@MainActor
@Observable
public final class SupportTicketConversationModel {
    public static let pageSize = 50

    public private(set) var messages: [SupportMessage] = []
    public private(set) var isLoading = true
    public private(set) var reachedEnd = false
    public private(set) var subject: String?
    public private(set) var status: SupportTicketStatus?
    /// The account type of whoever raised the ticket, as the server's number.
    public private(set) var creatorType: Int?
    /// The viewer may write (Flutter `isChat`).
    public private(set) var mayWrite: Bool
    public private(set) var mayClose: Bool
    /// Whether the viewer's rights on the ticket are known: a notification names the
    /// ticket only, so the ticket is fetched first.
    public private(set) var accessReady: Bool
    public var text = ""
    public private(set) var files: [PickedFile] = []
    public private(set) var isSending = false
    public private(set) var isClosing = false

    public let ticketID: String

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let messageCenter: MessageCenter
    @ObservationIgnored private let tickets: any SupportTicketRepository
    @ObservationIgnored private let uploads: any UploadRepository
    @ObservationIgnored private let realtime: RealtimeSession
    @ObservationIgnored private let counts: PendingCounts
    @ObservationIgnored private let changes: SupportTicketChangeLog
    @ObservationIgnored private let configuration: AppConfiguration?
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private var hasStarted = false
    @ObservationIgnored private var isClosed = false
    @ObservationIgnored private var watchesConnection = false

    /// Opened from a list, which knows the ticket.
    public convenience init(
        ticket: SupportTicket,
        session: SessionStore,
        messages: MessageCenter,
        tickets: any SupportTicketRepository,
        uploads: any UploadRepository,
        realtime: RealtimeSession,
        counts: PendingCounts,
        changes: SupportTicketChangeLog,
        configuration: AppConfiguration?,
        timekeeper: Timekeeper = .system
    ) {
        let viewer = SupportTicketRules.Viewer(
            type: session.accountType,
            id: session.user?.id,
            roleID: session.user?.roleID,
            access: session.access
        )
        self.init(
            ticketID: ticket.ticketID ?? "",
            subject: ticket.subject,
            status: ticket.status,
            creatorType: ticket.userType,
            mayWrite: SupportTicketRules.canSend(ticket, viewer: viewer),
            mayClose: SupportTicketRules.canClose(ticket, viewer: viewer),
            session: session,
            messages: messages,
            tickets: tickets,
            uploads: uploads,
            realtime: realtime,
            counts: counts,
            changes: changes,
            configuration: configuration,
            timekeeper: timekeeper
        )
    }

    /// Opened from a notification, which names the ticket only. A guard may answer an open
    /// ticket at once, as the Flutter notification handlers decide; anyone else's rights
    /// are read from the ticket.
    public convenience init(
        arguments: SupportTicketArguments,
        session: SessionStore,
        messages: MessageCenter,
        tickets: any SupportTicketRepository,
        uploads: any UploadRepository,
        realtime: RealtimeSession,
        counts: PendingCounts,
        changes: SupportTicketChangeLog,
        configuration: AppConfiguration?,
        timekeeper: Timekeeper = .system
    ) {
        let guardMayReply = session.accountType == .guard && arguments.status != SupportTicketStatus.closed.rawValue
        self.init(
            ticketID: arguments.ticketID ?? "",
            subject: arguments.subject,
            status: arguments.status,
            creatorType: arguments.requesterType,
            mayWrite: guardMayReply,
            mayClose: false,
            session: session,
            messages: messages,
            tickets: tickets,
            uploads: uploads,
            realtime: realtime,
            counts: counts,
            changes: changes,
            configuration: configuration,
            timekeeper: timekeeper
        )
    }

    init(
        ticketID: String,
        subject: String?,
        status: Int?,
        creatorType: Int?,
        mayWrite: Bool,
        mayClose: Bool,
        session: SessionStore,
        messages: MessageCenter,
        tickets: any SupportTicketRepository,
        uploads: any UploadRepository,
        realtime: RealtimeSession,
        counts: PendingCounts,
        changes: SupportTicketChangeLog,
        configuration: AppConfiguration?,
        timekeeper: Timekeeper
    ) {
        self.ticketID = ticketID
        self.subject = subject
        self.status = status.flatMap(SupportTicketStatus.init(rawValue:))
        self.creatorType = creatorType
        self.mayWrite = mayWrite
        self.mayClose = mayClose
        self.accessReady = mayWrite || ticketID.isEmpty
        self.session = session
        self.messageCenter = messages
        self.tickets = tickets
        self.uploads = uploads
        self.realtime = realtime
        self.counts = counts
        self.changes = changes
        self.configuration = configuration
        self.timekeeper = timekeeper
    }

    private var viewerType: AccountType { session.accountType }

    private var clock: CompanyClock { session.companyClock(now: timekeeper.now) }

    // MARK: What the screen shows

    /// A Company role reads conversations with `supervisor_support_ticket_view_chat` only.
    public var canView: Bool {
        viewerType != .companyRole || session.access.allows(.supervisorSupportTicketViewChat)
    }

    public var title: String { TaskText.capitalized(subject) ?? "" }

    /// The status chip, once there are messages.
    public var shownStatus: SupportTicketStatus? {
        messages.isEmpty ? nil : status
    }

    public var showsCloseAction: Bool {
        status != .closed && mayClose
    }

    /// What sits below the messages (Flutter `bottomNavigationBar`).
    public enum Footer: Sendable, Hashable {
        case none
        case openAgain
        case viewOnly
        case composer
    }

    public var footer: Footer {
        if isLoading && messages.isEmpty { return .none }
        let isClosedTicket = status == .closed
        let guardMayReply = viewerType == .guard && !isClosedTicket
        let maySend = mayWrite || guardMayReply
        if !accessReady && !maySend { return .none }
        if isClosedTicket && viewerType == .guard { return .openAgain }
        if !maySend { return isClosedTicket ? .none : .viewOnly }
        return .composer
    }

    /// The messages oldest first, with a day's header above the first of each day.
    public var rows: [SupportMessageRow] {
        let ordered = Array(messages.reversed())
        let viewer = viewerType.serverValue
        var previousDay: String?
        return ordered.enumerated().map { index, message in
            let day = message.createdAt.map { clock.dayText($0) }
            var header: DisplayText?
            if let created = message.createdAt, day != previousDay {
                header = clock.dayText(created) == clock.today ? .key(.today) : .verbatim(clock.text(created, pattern: "MMMM d, yyyy"))
            }
            previousDay = day
            let attachments = message.mediaMessage.enumerated().map { offset, path in
                TaskAttachment.make(id: "\(message.id)-\(offset)", reference: path, name: nil, thumbnail: nil, configuration: configuration)
            }
            let trimmed = message.message.trimmingCharacters(in: .whitespacesAndNewlines)
            return SupportMessageRow(
                id: message.id + "-\(index)",
                isOnViewerSide: SupportTicketRules.isOnViewerSide(
                    messageUserType: message.sender?.userType,
                    viewerUserType: viewer,
                    ticketCreatorUserType: creatorType
                ),
                dayHeader: header,
                text: trimmed.isEmpty ? nil : message.message,
                attachments: attachments,
                time: message.createdAt.map { clock.text($0, pattern: "hh:mm a") } ?? "",
                senderName: message.sender?.name ?? "",
                senderImageURL: configuration?.mediaURL(forPath: message.sender?.profileImage)
            )
        }
    }

    // MARK: Loading

    /// Joins the ticket's room and loads the first page, and the ticket itself when the
    /// viewer's rights are not known yet.
    public func start() async {
        guard !hasStarted else { return }
        hasStarted = true
        joinRoom()
        await loadPage()
    }

    /// Loads older messages once the oldest is reached.
    public func loadMore() async {
        guard !isLoading, !reachedEnd else { return }
        await loadPage()
    }

    private func loadPage() async {
        isLoading = true
        defer { isLoading = false }
        let page = messages.count / Self.pageSize + 1
        do {
            let answer = try await tickets.messages(ticketID: ticketID, page: page, limit: Self.pageSize)
            if !accessReady { await resolveAccess() }
            let fresh = answer.messages.filter { !isShowing($0) }
            messages.append(contentsOf: fresh)
            reachedEnd = answer.messages.count < Self.pageSize
        } catch {
            if !accessReady { await resolveAccess() }
            TaskErrors.report(error, to: messageCenter)
        }
        accessReady = true
    }

    /// A notification does not say who the ticket is assigned to: the ticket is read, and
    /// the assignee may answer (Flutter `_resolveTicketAccess`).
    private func resolveAccess() async {
        guard !ticketID.isEmpty, let ticket = try? await tickets.ticket(id: ticketID) else { return }
        let viewer = SupportTicketRules.Viewer(
            type: viewerType,
            id: session.user?.id,
            roleID: session.user?.roleID,
            access: session.access
        )
        if let value = ticket.ticketStatus { status = value }
        subject = ticket.subject ?? subject
        creatorType = ticket.userType ?? creatorType
        mayWrite = SupportTicketRules.canSend(ticket, viewer: viewer)
        mayClose = SupportTicketRules.canClose(ticket, viewer: viewer)
    }

    // MARK: Socket

    private func joinRoom() {
        realtime.on(SupportTicketEvent.newMessage) { [weak self] payload in
            self?.received(payload)
        }
        realtime.on(SupportTicketEvent.closed) { [weak self] payload in
            guard !payload.isNull else { return }
            self?.setStatus(.closed)
        }
        realtime.emit(SupportTicketEvent.join, payload: ["ticketId": .string(ticketID)])
        guard !watchesConnection else { return }
        watchesConnection = true
        // A room is joined per connection: after a reconnect, or when the socket was not
        // up yet, the ticket's room is joined again.
        realtime.whenConnected { [weak self] in
            guard let self, !self.isClosed else { return }
            self.realtime.emit(SupportTicketEvent.join, payload: ["ticketId": .string(self.ticketID)])
        }
    }

    /// The screen was taken off the stack.
    public func close() {
        guard hasStarted, !isClosed else { return }
        isClosed = true
        realtime.emit(SupportTicketEvent.leave, payload: ["ticketId": .string(ticketID)])
        realtime.off(SupportTicketEvent.newMessage)
        realtime.off(SupportTicketEvent.closed)
    }

    private func received(_ payload: JSONValue) {
        guard !isClosed, let message = payload["ticketObj"]?.decoded(as: SupportMessage.self), !isShowing(message) else { return }
        messages.insert(message, at: 0)
        let sender = message.sender?.userType
        let fromCompany = sender == AccountType.company.serverValue
        let fromSupervisor = sender == AccountType.siteSupervisor.serverValue
        let fromAdmin = sender == AccountType.admin.serverValue
        let creator = creatorType
        let isAnswer = (fromCompany && creator == AccountType.guard.serverValue)
            || (fromCompany && creator == AccountType.siteSupervisor.serverValue)
            || (fromSupervisor && creator == AccountType.company.serverValue)
            || fromAdmin
        if isAnswer {
            if status != .responded { setStatus(.responded) }
        } else if status != .closed {
            setStatus(.pending)
        }
    }

    private func setStatus(_ new: SupportTicketStatus) {
        status = new
        changes.recordStatus(new, ticketID: ticketID)
    }

    /// The same message within the newest three, for the copy the socket sends of a
    /// message this screen already shows (Flutter `_alreadyShowing`).
    private func isShowing(_ message: SupportMessage) -> Bool {
        let media = message.mediaMessage.joined()
        let senderType = message.sender?.userType
        for existing in messages.prefix(3) {
            guard existing.message == message.message, existing.sender?.userType == senderType,
                  existing.mediaMessage.joined() == media
            else { continue }
            guard let created = message.createdAt, let existingAt = existing.createdAt else {
                if existing.id == messages.first?.id { return true }
                continue
            }
            if abs(created.timeIntervalSince(existingAt)) < 5 { return true }
        }
        return false
    }

    // MARK: Writing

    public var canAddFiles: Bool { files.count < SupportTicketFiles.messageRules.maxCount }

    public func addFiles(_ picked: [PickedFile]) {
        let outcome = SupportTicketFiles.messageRules.admit(picked, currentCount: files.count)
        files.append(contentsOf: outcome.accepted)
        for text in outcome.messages {
            messageCenter.show(text, kind: .error)
        }
    }

    public func removeFile(id: PickedFile.ID) {
        files.removeAll { $0.id == id }
    }

    /// A guard opens a closed ticket again by writing on it.
    public func openAgain() {
        status = .pending
    }

    /// Sends the text and the files. Without a socket connection the room is joined again
    /// and the user is asked to retry, as in the Flutter app.
    public func send() async {
        guard !isSending else { return }
        guard realtime.isConnected else {
            await realtime.connect()
            joinRoom()
            messageCenter.show(.key(.pleaseRetryAfterSomeTime), kind: .error)
            return
        }
        let message = text.trimmingCharacters(in: .whitespacesAndNewlines)
        let picked = files
        guard !message.isEmpty || !picked.isEmpty else { return }
        text = ""
        files = []
        isSending = true
        defer { isSending = false }
        do {
            let paths = try await SupportTicketFiles.upload(picked, with: uploads)
            let type = Self.messageType(of: picked)
            let draft = SupportMessageDraft(
                ticketID: ticketID,
                type: type,
                message: message.isEmpty ? nil : message,
                mediaMessage: paths
            )
            try await tickets.sendMessage(draft)
            appendSent(message: message, type: type, paths: paths)
        } catch {
            // What was written stays, to be sent again; text typed meanwhile is kept.
            if text.isEmpty { text = message }
            files = picked + files
            TaskErrors.report(error, to: messageCenter)
        }
    }

    /// Text alone, all pictures, all videos, or anything else as a document.
    static func messageType(of files: [PickedFile]) -> SupportMessageType {
        guard !files.isEmpty else { return .text }
        if files.allSatisfy(\.isImage) { return .image }
        if files.allSatisfy(SupportTicketFiles.isVideo) { return .video }
        return .pdf
    }

    private func appendSent(message: String, type: SupportMessageType, paths: [String]) {
        let user = session.user
        let sent = SupportMessage(
            id: "local-\(UUID().uuidString)",
            message: message,
            mediaMessage: paths,
            msgType: type.rawValue,
            createdAt: timekeeper.now(),
            sender: SupportPerson(name: user?.name, profileImage: user?.profileImage, userType: viewerType.serverValue)
        )
        guard !isShowing(sent) else { return }
        messages.insert(sent, at: 0)
    }

    // MARK: Closing

    /// Closes the ticket after the user confirmed.
    public func closeTicket() async {
        guard showsCloseAction, !isClosing else { return }
        isClosing = true
        defer { isClosing = false }
        do {
            try await tickets.closeTicket(id: ticketID)
            setStatus(.closed)
            Task { await counts.refresh() }
        } catch {
            TaskErrors.report(error, to: messageCenter)
        }
    }
}
