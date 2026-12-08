import Foundation
import Observation
import MahamCore

/// The screen on which a guard or a site supervisor takes the selfie that goes with a punch.
///
/// The camera opens by itself as the screen opens; after the shot the photo shows above the
/// last button, named after the punch ("Check-in", "Check-out"), which sends it. The camera
/// and the photo are `SelfieCapture`'s, shared with the selfie a notification asks for. The
/// server compares a guard's face with the profile picture; the app does not look at the
/// photo.
@MainActor
@Observable
public final class AttendanceSelfieModel {
    public typealias CameraPhase = SelfieCapture.CameraPhase

    /// The camera and the photo, which the screen's photo area and camera view draw.
    public let selfie: SelfieCapture

    @ObservationIgnored private let flow: AttendanceFlow
    @ObservationIgnored private let messages: MessageCenter

    public init(
        flow: AttendanceFlow,
        messages: MessageCenter,
        access: any CameraAccess,
        camera: any SelfieCamera
    ) {
        self.flow = flow
        self.messages = messages
        self.selfie = SelfieCapture(access: access, camera: camera, openSettings: { [flow] in flow.openSettings() })
        selfie.isLocked = { [flow] in flow.isSubmitting }
    }

    public var isSubmitting: Bool { flow.isSubmitting }

    /// The last button: the punch it sends, not "Submit Verification".
    public var submitTitle: LKey { flow.action.title }

    /// The screen appeared: the first time, the camera opens by itself.
    public func appear() async {
        await selfie.openOnFirstAppearance()
    }

    // MARK: The camera and the photo

    public var photo: Data? { selfie.photo }

    public var cameraPhase: CameraPhase { selfie.cameraPhase }

    public var permissionAlert: PermissionAlert? { selfie.permissionAlert }

    public var isCameraOpen: Bool { selfie.isCameraOpen }

    public var canCapture: Bool { selfie.canCapture }

    public func openCamera() async {
        await selfie.openCamera()
    }

    public func capture() async {
        await selfie.capture()
    }

    public func closeCamera() {
        selfie.closeCamera()
    }

    public func removePhoto() {
        selfie.removePhoto()
    }

    public func dismissPermissionAlert() {
        selfie.dismissPermissionAlert()
    }

    public func openSettings() {
        selfie.openSettings()
    }

    // MARK: Sending

    public func submit() async {
        guard !isSubmitting else { return }
        guard let photo else {
            messages.show(.key(.pleaseCaptureYourSelfieFirst), kind: .error)
            return
        }
        await flow.submitSelfie(photo)
    }

    public func disappear() {
        guard flow.selfieScreenClosed() else { return }
        closeCamera()
    }
}
