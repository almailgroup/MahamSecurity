import Foundation
import MahamCore

/// The user's consent to notifications. The app target implements it with the
/// UserNotifications framework; the tests play it.
@MainActor
public protocol NotificationAuthorization: AnyObject {
    /// Shows the system's question for alerts, badges and sounds when the user was never
    /// asked, and answers at once afterwards. Returns whether alerts are allowed.
    @discardableResult
    func requestAuthorization() async -> Bool
}

/// Push notifications as the user meets them: the permission question at launch, a
/// notification that arrives while the app is open, and a tap on one, whatever state the
/// app was in.
///
/// The app target hands in what the system reports and shows what this decides. The token
/// that lets the server reach the device is `PushTokenSync`'s business.
@MainActor
public final class PushNotifications {
    private let session: SessionStore
    private let navigation: NavigationState
    private let messages: MessageCenter
    private let notifications: any NotificationRepository
    private let counts: PendingCounts
    private let realtime: RealtimeSession
    private let authorization: any NotificationAuthorization
    private let supportTickets: SupportTicketChangeLog?
    private var hasStarted = false
    /// A tap that arrived before the stored session was read, which is what a tap that
    /// launched the app does. It is opened once the user is known to be signed in.
    private var pendingTap: PushPayload?

    public init(
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        notifications: any NotificationRepository,
        counts: PendingCounts,
        realtime: RealtimeSession,
        authorization: any NotificationAuthorization,
        supportTickets: SupportTicketChangeLog? = nil
    ) {
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.notifications = notifications
        self.counts = counts
        self.realtime = realtime
        self.authorization = authorization
        self.supportTickets = supportTickets
        session.onStateChange { [weak self] state in
            self?.sessionChanged(to: state)
        }
    }

    /// Call once at launch. Asks for permission straight away, before the intro or the
    /// sign-in screen, as the Flutter app does. Later calls do nothing.
    public func start() async {
        guard !hasStarted else { return }
        hasStarted = true
        await authorization.requestAuthorization()
    }

    // MARK: Arriving while open

    /// A notification arrived while the app is in the foreground. Updates what it makes
    /// stale and returns how to show it.
    public func received(_ payload: PushPayload) -> ForegroundAlert {
        if let kind = payload.kind, session.state == .signedIn {
            if kind == .profileUpdateApproved {
                // The approved changes are now the user's record.
                Task { [weak self] in try? await self?.session.refreshProfile() }
            }
            if kind.changesPendingCounts {
                Task { [weak self] in await self?.counts.refresh() }
            }
            // A reply on a ticket changes its status on the ticket lists (Flutter
            // `UpdateTicketStatus`). Chat messages arrive over the socket as well.
            if kind == .supportTicketChat, let ticketID = payload.text("ticketId"),
               let status = payload.text("status").flatMap({ Int($0) }).flatMap(SupportTicketStatus.init(rawValue:)) {
                supportTickets?.recordStatus(status, ticketID: ticketID)
            }
        }
        return payload.foregroundAlert
    }

    // MARK: Taps

    /// The user tapped a notification: in the app, in Notification Centre, or on the lock
    /// screen with the app in the background or not running.
    public func opened(_ payload: PushPayload) async {
        switch session.state {
        case .launching:
            pendingTap = payload
        case .signedIn:
            await open(payload)
        case .signedOut, .twoFactorPending:
            // The Flutter router turns a tap without a session into the sign-in screen,
            // which is already showing.
            break
        }
    }

    private func sessionChanged(to state: SessionState) {
        guard let tap = pendingTap, state != .launching else { return }
        pendingTap = nil
        guard state == .signedIn else { return }
        // After the shell has been reset for the session, which other observers do now.
        Task { [weak self] in await self?.open(tap) }
    }

    private func open(_ payload: PushPayload) async {
        guard let kind = payload.kind else { return }
        // The Flutter app's own "download finished" notice opens the file; this app posts none.
        guard kind != .localDownload else { return }
        if let id = payload.notificationID {
            // Now that the id is read from `_id`, this call really runs. A failure to mark the
            // notification read must not stop the tap from opening its screen, as on Android.
            try? await notifications.markRead(id: id)
            guard session.state == .signedIn else { return }
        }
        let viewer = session.accountType
        switch NotificationRouter.action(for: payload.notification, viewer: viewer) {
        case .push(let route):
            // On the notification list, as in the Flutter app, so that going back from the
            // screen shows the list.
            navigation.open(.notifications, in: .home)
            navigation.push(route)
        case .open(let route, in: let destination):
            navigation.open(route, in: destination)
        case .none:
            if Self.leadsHome(kind, viewer: viewer) {
                navigation.popToRoot(.home)
                navigation.selection = .home
            }
        }
        // Home connects the socket when it appears, and a screen opened from a notification
        // can cover Home before it ever has.
        await realtime.connect()
    }

    /// The Flutter app shows Home for an SOS notification that names no alert, and for a
    /// guard's answer to an attendance approval request.
    static func leadsHome(_ kind: NotificationKind, viewer: AccountType) -> Bool {
        switch kind {
        case .sosNotification, .sosRespond:
            return true
        case .attendanceApprovalGranted, .attendanceApprovalRejected:
            return viewer == .guard
        default:
            return false
        }
    }
}
