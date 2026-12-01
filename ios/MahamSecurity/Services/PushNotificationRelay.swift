import FirebaseMessaging
import Foundation
import MahamFeatures
import UserNotifications

/// Hands what the system and Firebase Messaging report about push notifications to the
/// app's logic, and shows the copy of a notification that arrives while the app is open.
///
/// One instance for the life of the process: `AppEnvironment` attaches the logic while the
/// app is created, and the system's callbacks start once launch has begun. Anything that
/// reports earlier than that waits here.
@MainActor
final class PushNotificationRelay {
    static let shared: PushNotificationRelay = PushNotificationRelay()

    private var notifications: PushNotifications?
    private var tokens: PushTokenSync?
    private var waitingTap: PushPayload?
    private var waitingToken: String?

    func attach(notifications: PushNotifications, tokens: PushTokenSync) {
        self.notifications = notifications
        self.tokens = tokens
        let tap: PushPayload? = waitingTap
        let token: String? = waitingToken
        waitingTap = nil
        waitingToken = nil
        guard tap != nil || token != nil else { return }
        Task { @MainActor in
            if let token {
                await tokens.tokenReported(token)
            }
            if let tap {
                await notifications.opened(tap)
            }
        }
    }

    func tokenReported(_ token: String?) {
        guard let tokens else {
            waitingToken = token
            return
        }
        Task { @MainActor in
            await tokens.tokenReported(token)
        }
    }

    func opened(_ payload: PushPayload) {
        guard let notifications else {
            waitingTap = payload
            return
        }
        Task { @MainActor in
            await notifications.opened(payload)
        }
    }

    /// A notification from the server arrived while the app is open. The system was told
    /// not to show it; this posts the app's own copy, which a tap opens like the original.
    func received(_ payload: PushPayload, identifier: String) {
        let alert: ForegroundAlert = notifications?.received(payload) ?? payload.foregroundAlert
        let content: UNMutableNotificationContent = UNMutableNotificationContent()
        switch alert {
        case .none:
            return
        case .general(let title, let body):
            content.title = title
            content.body = body ?? ""
            content.sound = UNNotificationSound.default
        case .emergency(let title, let body):
            content.title = title
            content.body = body ?? ""
            content.sound = UNNotificationSound(named: UNNotificationSoundName(ForegroundAlert.emergencySoundFileName))
        }
        var userInfo: [AnyHashable: Any] = [:]
        for (key, value) in payload.values {
            userInfo[key] = value
        }
        content.userInfo = userInfo
        let request: UNNotificationRequest = UNNotificationRequest(identifier: identifier, content: content, trigger: nil)
        UNUserNotificationCenter.current().add(request, withCompletionHandler: nil)
    }
}

/// Receives the notification centre's and Firebase Messaging's callbacks, which may arrive
/// on any thread, and passes plain values to the relay on the main actor.
///
/// Firebase's method swizzling is off (`FirebaseAppDelegateProxyEnabled` is false in
/// Info.plist), so the messages are also reported to Firebase here, for its delivery
/// statistics.
final class PushNotificationDelegate: NSObject, UNUserNotificationCenterDelegate, MessagingDelegate {
    static let shared: PushNotificationDelegate = PushNotificationDelegate()

    /// Call during launch, after Firebase is configured: the system delivers the tap that
    /// launched the app only to a delegate that is in place before launch ends.
    func install() {
        UNUserNotificationCenter.current().delegate = self
        Messaging.messaging().delegate = self
    }

    func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        willPresent notification: UNNotification,
        withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void
    ) {
        let content: UNNotificationContent = notification.request.content
        let payload: PushPayload = PushPayload(userInfo: content.userInfo, title: content.title, body: content.body)
        guard notification.request.trigger is UNPushNotificationTrigger else {
            // The app's own copy of a server notification.
            completionHandler(Self.presentation(for: payload))
            return
        }
        Messaging.messaging().appDidReceiveMessage(content.userInfo)
        completionHandler([])
        let identifier: String = "foreground-" + notification.request.identifier
        Task { @MainActor in
            PushNotificationRelay.shared.received(payload, identifier: identifier)
        }
    }

    func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        didReceive response: UNNotificationResponse,
        withCompletionHandler completionHandler: @escaping () -> Void
    ) {
        let request: UNNotificationRequest = response.notification.request
        let content: UNNotificationContent = request.content
        if request.trigger is UNPushNotificationTrigger {
            Messaging.messaging().appDidReceiveMessage(content.userInfo)
        }
        if response.actionIdentifier == UNNotificationDefaultActionIdentifier {
            let payload: PushPayload = PushPayload(userInfo: content.userInfo, title: content.title, body: content.body)
            Task { @MainActor in
                PushNotificationRelay.shared.opened(payload)
            }
        }
        completionHandler()
    }

    func messaging(_ messaging: Messaging, didReceiveRegistrationToken fcmToken: String?) {
        Task { @MainActor in
            PushNotificationRelay.shared.tokenReported(fcmToken)
        }
    }

    /// As the Flutter app shows its copies: alert and sound, and the badge for an emergency.
    private static func presentation(for payload: PushPayload) -> UNNotificationPresentationOptions {
        if payload.isEmergency {
            return [.banner, .list, .sound, .badge]
        }
        return [.banner, .list, .sound]
    }
}

/// The user's consent to notifications, from the UserNotifications framework.
@MainActor
final class SystemNotificationAuthorization: NotificationAuthorization {
    func requestAuthorization() async -> Bool {
        do {
            return try await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .badge, .sound])
        } catch {
            return false
        }
    }
}
