import Foundation
import MahamCore
@testable import MahamFeatures

@MainActor
final class StubNotificationAuthorization: NotificationAuthorization {
    private(set) var requests = 0
    var isGranted = true

    func requestAuthorization() async -> Bool {
        requests += 1
        return isGranted
    }
}

/// The app target's device identity as the tests script it.
final class ScriptedDevice: DeviceIdentityProvider, @unchecked Sendable {
    struct Unavailable: Error {}

    static let id = "device-1"

    let token = Locked<String?>("fcm-token-1")
    let fails = Locked(false)
    let deletions = Locked(0)

    func deviceID() async -> String { Self.id }

    func pushToken() async throws -> String? {
        if fails.get() { throw Unavailable() }
        return token.get()
    }

    func deletePushToken() async {
        deletions.update { $0 += 1 }
    }
}

/// The push logic over a session, the shell's navigation, a fake socket and stub
/// repositories. The session is not restored until the test says so, which is how a tap
/// that launched the app arrives.
@MainActor
struct PushHarness {
    let base: SessionHarness
    let navigation = NavigationState()
    let messages = MessageCenter(sleep: { _ in throw CancellationError() })
    let dashboard = StubDashboardRepository()
    let notifications = StubNotificationRepository()
    let socket = FakeSocket()
    let authorization = StubNotificationAuthorization()
    let device = ScriptedDevice()
    let recorder: PushTokenRecorder
    let counts: PendingCounts
    let realtime: RealtimeSession
    let push: PushNotifications
    let tokens: PushTokenSync
    let supportTickets = SupportTicketChangeLog()

    init(base: SessionHarness) {
        self.base = base
        navigation.follow(base.session)
        counts = PendingCounts(session: base.session, dashboard: dashboard)
        realtime = RealtimeSession(
            socket: socket,
            session: base.session,
            tokenStore: base.tokenStore,
            unread: UnreadNotifications(),
            counts: counts
        )
        push = PushNotifications(
            session: base.session,
            navigation: navigation,
            messages: messages,
            notifications: notifications,
            counts: counts,
            realtime: realtime,
            authorization: authorization,
            supportTickets: supportTickets
        )
        recorder = PushTokenRecorder(device)
        tokens = PushTokenSync(
            session: base.session,
            device: recorder,
            notifications: notifications,
            preferences: base.preferences
        )
    }

    /// A stored session of this account type, not yet read.
    static func launching(as accountType: AccountType, permissions: PermissionSet = .empty) -> PushHarness {
        PushHarness(base: SessionHarness(
            tokens: StubAuthRepository.tokens,
            cachedUser: Sample.user(accountType),
            cachedPermissions: permissions,
            permissions: [.success(permissions)]
        ))
    }

    static func signedIn(as accountType: AccountType) async -> PushHarness {
        let harness = launching(as: accountType)
        await harness.session.restore()
        return harness
    }

    /// No stored session; signing in is accepted for the given account type.
    static func signedOut(acceptingSignInAs accountType: AccountType = .guard) async -> PushHarness {
        let user = Sample.user(accountType)
        let harness = PushHarness(base: SessionHarness(
            signIn: StubAuthRepository.accepted(user),
            profile: [.success(user)]
        ))
        await harness.session.restore()
        return harness
    }

    var session: SessionStore { base.session }

    /// The screens pushed on Home, root first.
    var homePath: [Route] { navigation.path(for: .home) }

    var errorText: DisplayText? {
        messages.current?.kind == .error ? messages.current?.text : nil
    }

    /// What `LiveAuthRepository` does before it sends a sign-in request.
    func signIn() async throws {
        _ = try? await recorder.pushToken()
        try await session.signIn(Sample.credentials)
    }

    var registrations: [StubNotificationRepository.Call] {
        notifications.calls.get().filter { call in
            if case .registerPushToken = call { return true }
            return false
        }
    }

    var registeredToken: String? {
        base.preferences.string(forKey: PreferenceKey.registeredPushToken)
    }
}

enum PushSample {
    static func payload(_ values: [String: String], title: String? = "New leave request", body: String? = "Sara applied") -> PushPayload {
        PushPayload(values: values, title: title, body: body)
    }

    /// What the server sends for a leave request, as Firebase delivers it on iOS.
    static var leaveUserInfo: [AnyHashable: Any] { [
        "_id": "64f0c1d2e3a4b5c6d7e8f901",
        "notificationType": "4",
        "userType": "3",
        "senderType": "5",
        "leaveId": "leave-1",
        "isRead": "false",
        "gcm.message_id": "1700000000000001",
        "google.c.a.e": "1",
        "aps": ["alert": ["title": "New leave request", "body": "Sara applied"], "sound": "default"],
    ] }
}
