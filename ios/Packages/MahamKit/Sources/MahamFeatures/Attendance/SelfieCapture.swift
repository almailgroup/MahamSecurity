import Foundation
import Observation
import MahamCore

/// The front camera and the photo it took, for every screen on which a selfie is taken:
/// the one that goes with a check-in or check-out, and the one a notification asks for.
///
/// The photo is taken in a full-screen camera view, shown on the screen until it is sent or
/// removed, and sent as the camera made it. The app does not look at the photo.
///
/// A screen whose job is the photo opens the camera by itself the first time it appears
/// (`openOnFirstAppearance()`), which saves the tap on the empty photo area; a tap on the
/// photo still takes another one.
@MainActor
@Observable
public final class SelfieCapture {
    public enum CameraPhase: Sendable, Hashable {
        case closed
        case starting
        case ready
        case capturing
        /// The device has no camera the app can use.
        case unavailable
    }

    /// The photo that will be sent, as JPEG data.
    public private(set) var photo: Data?
    public private(set) var cameraPhase: CameraPhase = .closed
    /// The camera permission is missing.
    public private(set) var permissionAlert: PermissionAlert?

    /// True while the screen's photo is on its way: the photo can be neither replaced nor
    /// removed then. The screen's model sets it once it exists.
    @ObservationIgnored var isLocked: @MainActor () -> Bool = { false }

    /// True once the camera was opened by itself, so it is not opened again when the screen
    /// comes back from the camera view or from another screen.
    @ObservationIgnored private var hasOpenedByItself = false
    @ObservationIgnored private let access: any CameraAccess
    @ObservationIgnored private let camera: any SelfieCamera
    @ObservationIgnored private let settings: @MainActor () -> Void

    init(access: any CameraAccess, camera: any SelfieCamera, openSettings: @escaping @MainActor () -> Void) {
        self.access = access
        self.camera = camera
        self.settings = openSettings
    }

    public var isCameraOpen: Bool { cameraPhase != .closed }

    public var canCapture: Bool { cameraPhase == .ready }

    /// The tap on the photo area: asks for the camera when it was never asked, then opens
    /// the camera view.
    public func openCamera() async {
        guard !isLocked(), cameraPhase == .closed else { return }
        let access = access
        let refusal = await PermissionAlert.check(
            .camera,
            status: { await access.status() },
            request: { await access.request() }
        )
        if let refusal {
            permissionAlert = refusal
            return
        }
        guard cameraPhase == .closed else { return }
        cameraPhase = .starting
        do {
            try await camera.start()
        } catch {
            if cameraPhase == .starting { cameraPhase = .unavailable }
            return
        }
        // Closed while the camera was starting.
        guard cameraPhase == .starting else {
            camera.stop()
            return
        }
        cameraPhase = .ready
    }

    /// Opens the camera when the screen appears for the first time without a photo.
    public func openOnFirstAppearance() async {
        guard !hasOpenedByItself, photo == nil else { return }
        hasOpenedByItself = true
        await openCamera()
    }

    /// The shutter. The camera view closes with or without a photo.
    public func capture() async {
        guard cameraPhase == .ready else { return }
        cameraPhase = .capturing
        let taken = try? await camera.capturePhoto()
        guard cameraPhase == .capturing else { return }
        if let taken, !taken.isEmpty {
            photo = taken
        }
        closeCamera()
    }

    public func closeCamera() {
        guard cameraPhase != .closed else { return }
        camera.stop()
        cameraPhase = .closed
    }

    public func removePhoto() {
        guard !isLocked() else { return }
        photo = nil
    }

    public func dismissPermissionAlert() {
        permissionAlert = nil
    }

    public func openSettings() {
        permissionAlert = nil
        settings()
    }
}
