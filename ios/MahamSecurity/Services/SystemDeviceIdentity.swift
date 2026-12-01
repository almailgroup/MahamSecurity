import FirebaseCore
import FirebaseMessaging
import Foundation
import MahamCore
import UIKit

/// What sign-in and sign-out tell the server about this device: the vendor id, and the
/// Firebase Messaging registration token that the server's notifications are addressed to.
struct SystemDeviceIdentity: DeviceIdentityProvider {
    func deviceID() async -> String {
        await MainActor.run {
            let device: UIDevice = UIDevice.current
            return device.identifierForVendor?.uuidString ?? device.model
        }
    }

    /// Fails while the APNs token has not arrived yet, which sign-in waits out with its
    /// retries. Nil before Firebase is configured, which happens at launch.
    func pushToken() async throws -> String? {
        guard FirebaseApp.app() != nil else { return nil }
        return try await withCheckedThrowingContinuation { (continuation: CheckedContinuation<String?, any Error>) in
            Messaging.messaging().token { (token: String?, error: (any Error)?) in
                if let error {
                    continuation.resume(throwing: error)
                } else {
                    continuation.resume(returning: token)
                }
            }
        }
    }

    /// The server deletes its copy at sign-out; this makes the token itself invalid, so the
    /// next user of the device gets a new one. A failure leaves nothing to do.
    func deletePushToken() async {
        guard FirebaseApp.app() != nil else { return }
        await withCheckedContinuation { (continuation: CheckedContinuation<Void, Never>) in
            Messaging.messaging().deleteToken { (_: (any Error)?) in
                continuation.resume()
            }
        }
    }
}
