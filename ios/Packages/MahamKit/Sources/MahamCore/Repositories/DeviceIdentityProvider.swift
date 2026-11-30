import Foundation

/// What the sign-in and sign-out calls need to know about this device. The app target
/// implements it with UIKit and Firebase Messaging.
public protocol DeviceIdentityProvider: Sendable {
    /// A stable id for this installation: `identifierForVendor`, or the device model name
    /// when that is unavailable. The server keys the push registration by it.
    func deviceID() async -> String

    /// The Firebase Messaging token, or nil when the device has none. Throws when it could
    /// not be fetched; sign-in tries again and then goes ahead without one.
    func pushToken() async throws -> String?

    /// Deletes the Firebase Messaging token, so that this device stops receiving the
    /// notifications of the account that signed out.
    func deletePushToken() async
}
