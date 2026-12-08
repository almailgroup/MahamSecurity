import Foundation

/// Notifications the company sends from Settings, and the people and roles they can go
/// to. A Company role needs `company_send_notification_list` to read the list and
/// `company_send_notification_add` to send or resend.
public protocol BroadcastRepository: Sendable {
    /// `GET /send-notification/roles`: the staff roles a broadcast can name.
    func broadcastRoles() async throws -> [PolicyRole]

    /// `GET /site/site-list?isPermission=true&isActive=1`: the active site accounts.
    func broadcastSites() async throws -> [BroadcastOption]

    /// `GET /site-supervisor/list` with page 0, which the server answers with everyone.
    func broadcastSupervisors() async throws -> [BroadcastOption]

    /// `GET /gaurd/guard-list?isPermission=true` without paging, which the server answers
    /// with everyone.
    ///
    /// - Parameter activeOnly: adds `isActive=1`.
    func broadcastEmployees(activeOnly: Bool) async throws -> [BroadcastOption]

    /// `GET /send-notification/list`: one page, newest first.
    func sentNotifications(search: String?, page: Int, limit: Int) async throws -> SentNotificationPage

    /// `POST /send-notification/send`.
    func sendNotification(_ draft: BroadcastNotificationDraft) async throws

    /// `POST /send-notification/resend`: the same notification again, to the same people.
    func resendNotification(id: String) async throws
}

public struct LiveBroadcastRepository: BroadcastRepository {
    private let client: APIClient

    public init(client: APIClient) {
        self.client = client
    }

    public func broadcastRoles() async throws -> [PolicyRole] {
        let roles = try await client.send(.get("/send-notification/roles"), as: LossyList<PolicyRole>.self).data.elements
        return roles.filter { !$0.id.isEmpty }
    }

    public func broadcastSites() async throws -> [BroadcastOption] {
        let request = APIRequest.get("/site/site-list", query: ["isPermission": true, "isActive": 1])
        return try await options(request)
    }

    public func broadcastSupervisors() async throws -> [BroadcastOption] {
        // The server pages only when both numbers are above zero.
        let request = APIRequest.get("/site-supervisor/list", query: ["page": 0, "limit": 10])
        return try await options(request)
    }

    public func broadcastEmployees(activeOnly: Bool) async throws -> [BroadcastOption] {
        var query: QueryParameters = ["isPermission": true]
        if activeOnly {
            query.set("isActive", 1)
        }
        return try await options(APIRequest.get("/gaurd/guard-list", query: query))
    }

    public func sentNotifications(search: String?, page: Int, limit: Int) async throws -> SentNotificationPage {
        var query: QueryParameters = ["page": page, "limit": limit]
        if let search = search?.trimmingCharacters(in: .whitespacesAndNewlines), !search.isEmpty {
            query.set("search", search)
        }
        let request = APIRequest.get("/send-notification/list", query: query)
        let response = try await client.send(request, as: LossyList<SentNotification>.self)
        return SentNotificationPage(notifications: response.data.elements.filter { !$0.id.isEmpty }, total: response.total)
    }

    public func sendNotification(_ draft: BroadcastNotificationDraft) async throws {
        try await client.perform(APIRequest(.post, "/send-notification/send", body: .json(draft.body)))
    }

    public func resendNotification(id: String) async throws {
        let body: JSONValue = .object(["notificationId": .string(id)])
        try await client.perform(APIRequest(.post, "/send-notification/resend", body: .json(body)))
    }

    private func options(_ request: APIRequest) async throws -> [BroadcastOption] {
        try await client.send(request, as: LossyList<BroadcastOption>.self).data.elements.filter { !$0.id.isEmpty }
    }
}
