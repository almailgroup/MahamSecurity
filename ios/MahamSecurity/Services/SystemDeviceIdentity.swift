import Foundation
import MahamCore
import UIKit

/// What sign-in and sign-out tell the server about this device.
///
/// The push step replaces the two token methods with Firebase Messaging (fetch the
/// registration token, delete it at sign-out). Until Firebase is linked this device has no
/// push token, which the protocol expresses as nil: sign-in then registers the device
/// without one, exactly as when the user has refused notifications.
struct SystemDeviceIdentity: DeviceIdentityProvider {
    func deviceID() async -> String {
        await MainActor.run {
            let device: UIDevice = UIDevice.current
            return device.identifierForVendor?.uuidString ?? device.model
        }
    }

    func pushToken() async throws -> String? {
        nil
    }

    func deletePushToken() async {}
}
