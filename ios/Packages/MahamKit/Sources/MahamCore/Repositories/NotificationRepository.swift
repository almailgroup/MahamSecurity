import Foundation

/// One page of the notification list with the size of the whole list.
public struct NotificationPage: Sendable, Equatable {
    public var notifications: [AppNotification]
    public var total: Int?

    public init(notifications: [AppNotification], total: Int? = nil) {
        self.notifications = notifications
        self.total = total
    }
}

/// The user's notifications. The unread count is not here: the server pushes it over the
/// socket.
public protocol NotificationRepository: Sendable {
    /// `GET /notification/list`, newest first.
    func notifications(page: Int, limit: Int) async throws -> NotificationPage
    /// `PUT /notification/read?notificationId=`
    func markRead(id: String) async throws
    /// `PUT /notification/read-all`
    func markAllRead() async throws
    /// `DELETE /notification/delete?notificationId=`
    func delete(id: String) async throws
    /// `DELETE /notification/delete-all`
    func deleteAll() async throws
    /// `POST /notification/push-token`: tells the server the push token of this device for
    /// the signed-in user, replacing the one it had for the same device id.
    func registerPushToken(_ pushToken: String, deviceID: String) async throws
}

public struct LiveNotificationRepository: NotificationRepository {
    private let client: APIClient

    public init(client: APIClient) {
        self.client = client
    }

    public func notifications(page: Int, limit: Int) async throws -> NotificationPage {
        let request = APIRequest.get("/notification/list", query: ["page": page, "limit": limit])
        let response = try await client.send(request, as: LossyList<AppNotification>.self)
        return NotificationPage(notifications: response.data.elements, total: response.total)
    }

    public func markRead(id: String) async throws {
        try await client.perform(APIRequest(.put, "/notification/read", query: ["notificationId": id]))
    }

    public func markAllRead() async throws {
        try await client.perform(APIRequest(.put, "/notification/read-all"))
    }

    public func delete(id: String) async throws {
        try await client.perform(APIRequest(.delete, "/notification/delete", query: ["notificationId": id]))
    }

    public func deleteAll() async throws {
        try await client.perform(APIRequest(.delete, "/notification/delete-all"))
    }

    public func registerPushToken(_ pushToken: String, deviceID: String) async throws {
        let body = PushTokenBody(pushToken: pushToken, deviceId: deviceID)
        try await client.perform(APIRequest(.post, "/notification/push-token", body: try .encoding(body)))
    }
}

/// The members the server reads; it treats an empty token as "this device has none".
private struct PushTokenBody: Encodable {
    let pushToken: String
    let deviceId: String
}
