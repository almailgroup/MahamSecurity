import Foundation

/// Support tickets: the lists, one ticket, its conversation, raising and closing one, and
/// the company's approval and assignment.
public protocol SupportTicketRepository: Sendable {
    /// `GET /support/list-ticket`: one page.
    func tickets(_ query: SupportTicketListQuery, page: Int, limit: Int) async throws -> SupportTicketPage

    /// `GET /support/export-ticket`: the filtered tickets as a file.
    func exportTickets(_ query: SupportTicketListQuery, format: AttendanceExportFormat) async throws -> Data

    /// `GET /support/ticket-details`.
    func ticket(id: String) async throws -> SupportTicket

    /// `GET /support/chat-list`: one page of messages, newest first.
    func messages(ticketID: String, page: Int, limit: Int) async throws -> SupportMessagePage

    /// `POST /support/create-ticket`.
    func createTicket(_ draft: SupportTicketDraft) async throws

    /// `POST /support/send-message`.
    func sendMessage(_ draft: SupportMessageDraft) async throws

    /// `DELETE /support/close-ticket`.
    func closeTicket(id: String) async throws

    /// `POST /support/approve-ticket`: the company approves and assigns a guard's or a
    /// site's ticket.
    func approve(_ assignment: SupportTicketAssignment) async throws

    /// `POST /support/assign-ticket`: an escalated ticket gets a new assignee.
    func assign(_ assignment: SupportTicketAssignment) async throws

    /// `GET /common/guard-default-site`: the sites and site supervisors the ticket can go to.
    func siteOptions(ticketID: String) async throws -> ComplaintSiteOptions

    /// `GET /common/roles-list?module=support`.
    func roles() async throws -> [AssignableRole]

    /// `GET /common/role-users?module=support`.
    func members(roleID: String) async throws -> [RoleMember]

    /// `GET /support/escalation-history`.
    func history(ticketID: String) async throws -> [SupportTicketHistoryEntry]
}

public struct LiveSupportTicketRepository: SupportTicketRepository {
    static let module = "support"

    private let client: APIClient

    public init(client: APIClient) {
        self.client = client
    }

    public func tickets(_ query: SupportTicketListQuery, page: Int, limit: Int) async throws -> SupportTicketPage {
        let request = APIRequest.get("/support/list-ticket", query: query.parameters(page: page, limit: limit))
        let response = try await client.send(request, as: LossyList<SupportTicket>.self)
        return SupportTicketPage(tickets: response.data.elements, total: response.total)
    }

    public func exportTickets(_ query: SupportTicketListQuery, format: AttendanceExportFormat) async throws -> Data {
        let request = APIRequest.get("/support/export-ticket", query: query.exportParameters(format: format))
        return try await client.data(for: request).body
    }

    public func ticket(id: String) async throws -> SupportTicket {
        let request = APIRequest.get("/support/ticket-details", query: ["id": id])
        return try await client.send(request, as: SupportTicket.self).data
    }

    public func messages(ticketID: String, page: Int, limit: Int) async throws -> SupportMessagePage {
        let query: QueryParameters = ["ticketId": ticketID, "page": page, "limit": limit]
        let response = try await client.send(APIRequest.get("/support/chat-list", query: query), as: LossyList<SupportMessage>.self)
        return SupportMessagePage(messages: response.data.elements, total: response.total)
    }

    public func createTicket(_ draft: SupportTicketDraft) async throws {
        try await client.perform(APIRequest(.post, "/support/create-ticket", body: .json(draft.body)))
    }

    public func sendMessage(_ draft: SupportMessageDraft) async throws {
        try await client.perform(APIRequest(.post, "/support/send-message", body: .json(draft.body)))
    }

    public func closeTicket(id: String) async throws {
        try await client.perform(APIRequest(.delete, "/support/close-ticket", query: ["ticketId": id]))
    }

    public func approve(_ assignment: SupportTicketAssignment) async throws {
        try await client.perform(APIRequest(.post, "/support/approve-ticket", body: .json(assignment.body)))
    }

    public func assign(_ assignment: SupportTicketAssignment) async throws {
        try await client.perform(APIRequest(.post, "/support/assign-ticket", body: .json(assignment.body)))
    }

    public func siteOptions(ticketID: String) async throws -> ComplaintSiteOptions {
        let request = APIRequest.get("/common/guard-default-site", query: ["ticketId": ticketID])
        return try await client.send(request, as: ComplaintSiteOptions.self).data
    }

    public func roles() async throws -> [AssignableRole] {
        try await AssignableRoles.roles(module: Self.module, client: client)
    }

    public func members(roleID: String) async throws -> [RoleMember] {
        try await AssignableRoles.members(roleID: roleID, module: Self.module, client: client)
    }

    public func history(ticketID: String) async throws -> [SupportTicketHistoryEntry] {
        let request = APIRequest.get("/support/escalation-history", query: ["ticketId": ticketID])
        return try await client.send(request, as: LossyList<SupportTicketHistoryEntry>.self).data.elements
    }
}
