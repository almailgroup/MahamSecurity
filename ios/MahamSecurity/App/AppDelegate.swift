import FirebaseCore
import FirebaseMessaging
import UIKit
#if DEBUG
import MahamFeatures
#endif

/// The UIKit side of the app's life cycle.
///
/// SwiftUI owns the scene; this class exists for what only an application delegate is
/// told. Firebase's method swizzling is switched off in Info.plist
/// (`FirebaseAppDelegateProxyEnabled` is false), so what it would do is done here by hand:
/// configuring Firebase, handing the APNs device token to Firebase Messaging, and reporting
/// messages that arrive in the background.
final class AppDelegate: NSObject, UIApplicationDelegate {
    /// False only for a demo run of a Debug build (`DemoLaunch`), which neither starts
    /// Firebase nor registers for push notifications; nothing may call Firebase then.
    private var usesPushNotifications: Bool {
        #if DEBUG
        return !DemoScenario.isRequested(in: ProcessInfo.processInfo.arguments)
        #else
        return true
        #endif
    }

    func application(
        _ application: UIApplication,
        didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
    ) -> Bool {
        guard usesPushNotifications else { return true }
        FirebaseApp.configure()
        PushNotificationDelegate.shared.install()
        // Without the APNs token Firebase cannot make a push token, and the token does not
        // depend on the user's answer to the permission question.
        application.registerForRemoteNotifications()
        return true
    }

    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
        guard usesPushNotifications else { return }
        Messaging.messaging().apnsToken = deviceToken
    }

    func application(
        _ application: UIApplication,
        didReceiveRemoteNotification userInfo: [AnyHashable: Any],
        fetchCompletionHandler completionHandler: @escaping (UIBackgroundFetchResult) -> Void
    ) {
        guard usesPushNotifications else {
            completionHandler(.noData)
            return
        }
        Messaging.messaging().appDidReceiveMessage(userInfo)
        completionHandler(.noData)
    }
}
