import UIKit

/// The UIKit side of the app's life cycle.
///
/// SwiftUI owns the scene; this class exists for what only an application delegate is
/// told. Firebase's method swizzling is switched off in Info.plist
/// (`FirebaseAppDelegateProxyEnabled` is false), so the push step adds here, by hand:
/// configuring Firebase at launch, handing the APNs device token to Firebase Messaging,
/// and receiving silent notifications in the background.
final class AppDelegate: NSObject, UIApplicationDelegate {
    func application(
        _ application: UIApplication,
        didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
    ) -> Bool {
        true
    }
}
