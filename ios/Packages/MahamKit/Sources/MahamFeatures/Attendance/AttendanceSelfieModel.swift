import Foundation
import Observation
import MahamCore

/// The screen on which a guard or a site supervisor takes the selfie that goes with a punch.
///
/// The photo is taken with the front camera in a full-screen camera view, shown here
/// until it is sent or removed, and sent as the camera made it. The server compares a
/// guard's face with the profile picture; the app does not look at the photo.
@MainActor
@Observable
public final class AttendanceSelfieModel {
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

    @ObservationIgnored private let flow: AttendanceFlow
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let access: any CameraAccess
    @ObservationIgnored private let camera: any SelfieCamera

    public init(
        flow: AttendanceFlow,
        messages: MessageCenter,
        access: any CameraAccess,
        camera: any SelfieCamera
    ) {
        self.flow = flow
        self.messages = messages
        self.access = access
        self.camera = camera
    }

    public var isSubmitting: Bool { flow.isSubmitting }

    public var isCameraOpen: Bool { cameraPhase != .closed }

    public var canCapture: Bool { cameraPhase == .ready }

    /// The tap on the photo area: asks for the camera when it was never asked, then opens
    /// the camera view.
    public func openCamera() async {
        guard !isSubmitting, cameraPhase == .closed else { return }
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
        guard !isSubmitting else { return }
        photo = nil
    }

    public func submit() async {
        guard !isSubmitting else { return }
        guard let photo else {
            messages.show(.key(.pleaseCaptureYourSelfieFirst), kind: .error)
            return
        }
        await flow.submitSelfie(photo)
    }

    public func dismissPermissionAlert() {
        permissionAlert = nil
    }

    public func openSettings() {
        permissionAlert = nil
        flow.openSettings()
    }

    public func disappear() {
        guard flow.selfieScreenClosed() else { return }
        closeCamera()
    }
}
