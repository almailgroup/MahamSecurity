import Foundation
import MahamCore
import MahamFeatures

/// What the app uses to reach the world outside it: the network, the Keychain, the
/// device's identity and position, the socket and the notification permission.
/// `AppEnvironment` builds everything else on these.
///
/// A release build always runs on the live set. A Debug build launched in demo mode runs
/// on stand-ins that answer from sample data (`DemoLaunch`).
@MainActor
struct AppServices {
    /// Carries the API's requests.
    var transport: any HTTPTransport
    /// Carries uploaded files to their signed storage address.
    var storageTransport: any HTTPTransport
    var tokenStore: any TokenStore
    var device: any DeviceIdentityProvider
    var socket: any RealtimeSocket
    var location: any LocationService
    var addresses: any AddressLookup
    var notificationAuthorization: any NotificationAuthorization

    static func live(configuration: AppConfiguration) -> AppServices {
        AppServices(
            transport: URLSessionTransport(),
            storageTransport: URLSessionTransport(),
            tokenStore: SecureTokenStore(storage: KeychainSecureStorage()),
            device: SystemDeviceIdentity(),
            socket: SocketIORealtimeSocket(url: configuration.socketURL),
            location: SystemLocationService(),
            addresses: SystemAddressLookup(),
            notificationAuthorization: SystemNotificationAuthorization()
        )
    }
}
