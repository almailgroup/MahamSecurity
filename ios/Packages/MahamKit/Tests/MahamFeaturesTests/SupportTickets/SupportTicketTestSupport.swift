import Foundation
import MahamCore
@testable import MahamFeatures

final class StubSupportTicketRepository: SupportTicketRepository, @unchecked Sendable {
    let queries = Locked<[SupportTicketListQuery]>([])
    let page = Locked<Result<SupportTicketPage, APIError>>(.success(SupportTicketPage()))
    let exports = Locked<[SupportTicketListQuery]>([])
    let details = Locked<Result<SupportTicket, APIError>>(.failure(.noConnection))
    let messagePages = Locked<Result<SupportMessagePage, APIError>>(.success(SupportMessagePage()))
    let messageRequests = Locked<[Int]>([])
    let created = Locked<[SupportTicketDraft]>([])
    let sent = Locked<[SupportMessageDraft]>([])
    let closed = Locked<[String]>([])
    let approvals = Locked<[SupportTicketAssignment]>([])
    let assignments = Locked<[SupportTicketAssignment]>([])
    let roleList = Locked<[AssignableRole]>([])
    let memberLists = Locked<[String: [RoleMember]]>([:])
    let sites = Locked<ComplaintSiteOptions>(ComplaintSiteOptions())
    let historyEntries = Locked<[SupportTicketHistoryEntry]>([])
    let writeOutcome = Locked<Result<Void, APIError>>(.success(()))

    func tickets(_ query: SupportTicketListQuery, page: Int, limit: Int) async throws -> SupportTicketPage {
        queries.update { $0.append(query) }
        return try self.page.get().get()
    }

    func exportTickets(_ query: SupportTicketListQuery, format: AttendanceExportFormat) async throws -> Data {
        exports.update { $0.append(query) }
        return Data("file".utf8)
    }

    func ticket(id: String) async throws -> SupportTicket {
        try details.get().get()
    }

    func messages(ticketID: String, page: Int, limit: Int) async throws -> SupportMessagePage {
        messageRequests.update { $0.append(page) }
        return try messagePages.get().get()
    }

    func createTicket(_ draft: SupportTicketDraft) async throws {
        created.update { $0.append(draft) }
        try writeOutcome.get().get()
    }

    func sendMessage(_ draft: SupportMessageDraft) async throws {
        sent.update { $0.append(draft) }
        try writeOutcome.get().get()
    }

    func closeTicket(id: String) async throws {
        closed.update { $0.append(id) }
        try writeOutcome.get().get()
    }

    func approve(_ assignment: SupportTicketAssignment) async throws {
        approvals.update { $0.append(assignment) }
        try writeOutcome.get().get()
    }

    func assign(_ assignment: SupportTicketAssignment) async throws {
        assignments.update { $0.append(assignment) }
        try writeOutcome.get().get()
    }

    func siteOptions(ticketID: String) async throws -> ComplaintSiteOptions {
        sites.get()
    }

    func roles() async throws -> [AssignableRole] {
        roleList.get()
    }

    func members(roleID: String) async throws -> [RoleMember] {
        memberLists.get()[roleID] ?? []
    }

    func history(ticketID: String) async throws -> [SupportTicketHistoryEntry] {
        historyEntries.get()
    }
}

@MainActor
struct SupportHarness {
    let menu: MenuHarness
    let tickets = StubSupportTicketRepository()
    let uploads = StubUploadRepository()
    let changes = SupportTicketChangeLog()
    let socket = FakeSocket()
    let realtime: RealtimeSession
    let time = TestTime()

    init(_ accountType: AccountType, permissions: [PermissionKey] = [], roleID: String? = nil) async {
        var user = HomeSample.user(accountType)
        user.roleID = roleID
        menu = await MenuHarness(user: user, permissions: PermissionSet(permissions))
        realtime = RealtimeSession(
            socket: socket,
            session: menu.session,
            tokenStore: menu.base.tokenStore,
            unread: UnreadNotifications(),
            counts: menu.counts
        )
        socket.isConnected = true
    }

    var myID: String { menu.session.user?.id ?? "" }

    func list(_ arguments: SupportTicketListArguments?) -> SupportTicketListModel {
        SupportTicketListModel(
            arguments: arguments,
            session: menu.session,
            navigation: menu.navigation,
            messages: menu.messages,
            tickets: tickets,
            counts: menu.counts,
            changes: changes,
            timekeeper: time.frozen
        )
    }

    func conversation(_ ticket: SupportTicket) -> SupportTicketConversationModel {
        SupportTicketConversationModel(
            ticket: ticket,
            session: menu.session,
            messages: menu.messages,
            tickets: tickets,
            uploads: uploads,
            realtime: realtime,
            counts: menu.counts,
            changes: changes,
            configuration: nil,
            timekeeper: time.frozen
        )
    }

    func conversation(_ arguments: SupportTicketArguments) -> SupportTicketConversationModel {
        SupportTicketConversationModel(
            arguments: arguments,
            session: menu.session,
            messages: menu.messages,
            tickets: tickets,
            uploads: uploads,
            realtime: realtime,
            counts: menu.counts,
            changes: changes,
            configuration: nil,
            timekeeper: time.frozen
        )
    }

    func form() -> SupportTicketFormModel {
        SupportTicketFormModel(
            session: menu.session,
            navigation: menu.navigation,
            messages: menu.messages,
            tickets: tickets,
            uploads: uploads,
            counts: menu.counts,
            changes: changes
        )
    }

    var notice: DisplayText? { menu.messages.current?.text }
}

enum SupportSample {
    static func ticket(
        _ id: String = "t-1",
        creator: AccountType = .guard,
        status: SupportTicketStatus = .pending,
        review: SupportTicketReviewStatus? = .pendingReview,
        canApprove: Bool = false
    ) -> SupportTicket {
        SupportTicket(
            ticketID: id,
            userID: "u-creator",
            userType: creator.serverValue,
            subject: "gate broken",
            message: "the gate does not close",
            status: status.rawValue,
            ticketNo: "1733",
            reviewStatus: review?.rawValue,
            createdAt: Date(timeIntervalSince1970: 1_700_000_000),
            userData: SupportPerson(name: "Fahad", userType: creator.serverValue),
            canApprove: canApprove
        )
    }

    static func message(_ id: String, text: String, from type: AccountType, at seconds: TimeInterval = 1_700_000_000) -> SupportMessage {
        SupportMessage(id: id, message: text, msgType: 1, createdAt: Date(timeIntervalSince1970: seconds), sender: SupportPerson(name: "x", userType: type.serverValue))
    }
}
