import Foundation
import Observation
import MahamCore

/// The live connection to the server, as far as the app's logic needs it. The app target
/// implements it with Socket.IO; tests use a fake.
///
/// Handlers belong to the socket object, not to one connection: they stay in place when
/// the connection is lost and made again, or made again for a new access token.
@MainActor
public protocol RealtimeSocket: AnyObject {
    var isConnected: Bool { get }
    /// Called every time a connection is established: the first time and after each
    /// reconnect.
    var onConnect: (@MainActor () -> Void)? { get set }
    /// Connects unless a connection for this access token exists or is being made. The
    /// token is sent as the handshake's `authorization` header, without `Bearer`.
    func connect(authorization: String)
    func disconnect()
    /// Sets the handler of a server event, replacing an earlier one. An event without a
    /// payload arrives as `.null`.
    func on(_ event: String, handler: @escaping @MainActor (JSONValue) -> Void)
    func off(_ event: String)
    /// Sends an event without a payload.
    func emit(_ event: String)
    /// Sends an event with a JSON object as its payload.
    func emit(_ event: String, payload: JSONValue)
}

/// The Socket.IO event names this app uses.
public enum RealtimeEvent {
    public static let forceLogout = "forceLogout"
    public static let notificationCount = "notificationCount"
    public static let notification = "notification"
    public static let roleUpdated = "roleUpdated"
    /// Sent to ask for the active SOS alerts; the answer arrives under the same name.
    public static let activeSOSAlerts = "getActiveSosAlerts"
    public static let sosAlert = "sosAlert"
}

// MARK: - NOT HANDLED IN THIS VERSION

/// The events the server sends that belong to features this app does not have yet. Nothing
/// listens for them, so they are dropped when they arrive. The step that builds one of these
/// features moves its events into `RealtimeEvent` and registers them on `app.realtime`.
///
/// The server sends nothing about attendance over the socket; a check-in or check-out made
/// elsewhere shows on Home at its next load. The chat's events are `ChatServerEvent`, the
/// support conversation's are `SupportTicketEvent`.
public enum UnhandledRealtimeEvent {
    /// The chat and support handlers' answer to a request without the id it needs. The app
    /// always sends the id, and the Flutter app does not listen for it either.
    public static let malformedRequest: Set<String> = ["error"]
    /// The news and announcement lists, which reload while they are open.
    public static let lists: Set<String> = ["newsUpdate", "announcementUpdate"]

    public static var all: Set<String> {
        malformedRequest.union(lists)
    }
}

/// The number on the notification bell. The server pushes it over the socket whenever it
/// changes, so there is nothing to fetch and nothing to count locally.
@MainActor
@Observable
public final class UnreadNotifications {
    public private(set) var count = 0

    public init() {}

    public var badgeText: String? { BadgeCount.text(for: count) }

    public func set(_ count: Int) {
        self.count = max(0, count)
    }
}

/// Keeps the socket in step with the session and handles the events that concern the whole
/// app: a forced sign-out, the unread count, changed role permissions, and notifications
/// that change the menus' badges.
@MainActor
public final class RealtimeSession {
    private let socket: any RealtimeSocket
    private let session: SessionStore
    private let tokenStore: any TokenStore
    private let unread: UnreadNotifications
    private let counts: PendingCounts
    private var connectObservers: [@MainActor () -> Void] = []

    public init(
        socket: any RealtimeSocket,
        session: SessionStore,
        tokenStore: any TokenStore,
        unread: UnreadNotifications,
        counts: PendingCounts
    ) {
        self.socket = socket
        self.session = session
        self.tokenStore = tokenStore
        self.unread = unread
        self.counts = counts

        socket.onConnect = { [weak self] in
            guard let self else { return }
            for observer in self.connectObservers { observer() }
        }
        socket.on(RealtimeEvent.forceLogout) { [weak self] payload in
            self?.forceLogout(payload)
        }
        socket.on(RealtimeEvent.notificationCount) { [weak self] payload in
            guard let count = payload["count"]?.intValue else { return }
            self?.unread.set(count)
        }
        socket.on(RealtimeEvent.notification) { [weak self] payload in
            self?.notificationArrived(payload)
        }
        socket.on(RealtimeEvent.roleUpdated) { [weak self] _ in
            self?.roleUpdated()
        }
        session.onStateChange { [weak self] state in
            guard state != .signedIn else { return }
            self?.socket.disconnect()
            self?.unread.set(0)
        }
    }

    public var isConnected: Bool { socket.isConnected }

    /// Connects with the current access token. Call it when Home appears and when the app
    /// returns to the foreground; it does nothing while a connection for that token is up.
    public func connect() async {
        guard session.state == .signedIn else { return }
        guard let token = await tokenStore.tokens()?.accessToken, !token.isEmpty else { return }
        // The session may have ended while the token was read.
        guard session.state == .signedIn else { return }
        socket.connect(authorization: token)
    }

    /// Runs the observer each time a connection is established.
    public func whenConnected(_ observer: @escaping @MainActor () -> Void) {
        connectObservers.append(observer)
    }

    public func on(_ event: String, handler: @escaping @MainActor (JSONValue) -> Void) {
        socket.on(event, handler: handler)
    }

    public func emit(_ event: String) {
        guard socket.isConnected else { return }
        socket.emit(event)
    }

    /// Sends an event with a payload; nothing is sent while there is no connection, as
    /// with the Flutter client.
    public func emit(_ event: String, payload: JSONValue) {
        guard socket.isConnected else { return }
        socket.emit(event, payload: payload)
    }

    public func off(_ event: String) {
        socket.off(event)
    }

    // MARK: Events

    private func forceLogout(_ payload: JSONValue) {
        guard !payload.isNull, session.state == .signedIn else { return }
        Task { await session.forceSignOut() }
    }

    private func roleUpdated() {
        guard session.state == .signedIn, session.accountType == .companyRole else { return }
        Task { await session.refreshPermissions() }
    }

    private func notificationArrived(_ payload: JSONValue) {
        guard payload["type"]?.stringValue == "new" else { return }
        let content = payload["data"]
        let rawKind = content?["notificationType"] ?? content?["data"]?["notificationType"]
        let kindValue = rawKind?.intValue ?? rawKind?.stringValue.flatMap { Int($0) }
        guard let kind = kindValue.flatMap(NotificationKind.init(rawValue:)), kind.changesPendingCounts else { return }
        Task { await counts.refresh() }
    }
}

public extension NotificationKind {
    /// True for the notifications after which something is waiting, or no longer waiting,
    /// for the user: the menus' badges are fetched again when one arrives.
    var changesPendingCounts: Bool {
        switch self {
        case .taskSchedule, .taskStatusUpdate, .leaveApplied, .approveLeave, .rejectLeave, .cancelLeave,
             .complain, .complainStatusUpdate, .createSupportTicket, .supportTicketChat, .supportTicketClose,
             .leaveAppliedOnBehalf, .complainEscalated, .complainReply, .complainReplyAndStatusUpdate,
             .profileUpdateRequested, .profileUpdateApproved, .profileUpdateRejected, .profileUpdateEscalated,
             .attendanceApprovalRequest, .attendanceApprovalGranted, .incidentReportSiteResponse,
             .supportTicketAssigned, .supportTicketEscalated, .supportTicketReminder, .manualEntryRequest,
             .manualEntryApproved, .manualEntryRejected, .incidentReportCreated,
             .incidentReportCompanyResponse, .leavePendingReminder, .leaveEscalated, .penaltyIssued,
             .penaltyRevoked, .accountDeleteRequest, .accountDeleteApproved, .accountDeleteRejected,
             .accountDeleteEscalated, .complainAssigned, .complainReminder, .attendanceApprovalRejected,
             .attendanceApprovalEscalated, .penaltyApproved, .penaltyRejected, .taskApproved,
             .taskRescheduled, .attendanceAlert, .selfieReminderWarning, .selfieReminderNeedsReview,
             .selfieReminderEscalated:
            return true
        default:
            return false
        }
    }
}
