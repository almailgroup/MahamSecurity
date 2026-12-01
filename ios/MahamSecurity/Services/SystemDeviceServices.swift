import AVFoundation
import MahamFeatures
import UIKit

/// The user's consent to the camera, from AVFoundation.
@MainActor
final class SystemCameraAccess: CameraAccess {
    func status() async -> DevicePermission {
        switch AVCaptureDevice.authorizationStatus(for: .video) {
        case .notDetermined: return .notAsked
        case .authorized: return .granted
        case .denied, .restricted: return .refused
        @unknown default: return .refused
        }
    }

    func request() async -> DevicePermission {
        let isGranted: Bool = await AVCaptureDevice.requestAccess(for: .video)
        return isGranted ? .granted : .refused
    }
}

/// The device's name and kind, as the Flutter app reads them.
@MainActor
final class SystemDeviceDescription: DeviceDescription {
    var name: String { UIDevice.current.name }
    var model: String { UIDevice.current.model }
}

/// Opens the app's own page in Settings, where the user changes its permissions.
@MainActor
final class SystemSettingsOpener: AppSettingsOpener {
    func openAppSettings() {
        guard let url: URL = URL(string: UIApplication.openSettingsURLString) else { return }
        UIApplication.shared.open(url)
    }
}
