import AVFoundation
import MahamFeatures
import SwiftUI
import UIKit

extension View {
    /// Shows the way to Settings when `AttendanceFlow` finds the location permission
    /// missing at the tap. Home's attendance card applies it; anything else that stops the
    /// check-in is written on the card itself.
    func attendanceStart(_ flow: AttendanceFlow) -> some View {
        modifier(AttendanceStartModifier(flow: flow))
    }

    /// Tells the user that a permission is missing and offers to open Settings.
    func permissionAlert(
        _ alert: PermissionAlert?,
        onOpenSettings: @escaping () -> Void,
        onDismiss: @escaping () -> Void
    ) -> some View {
        modifier(PermissionAlertModifier(alert: alert, onOpenSettings: onOpenSettings, onDismiss: onDismiss))
    }
}

private struct AttendanceStartModifier: ViewModifier {
    let flow: AttendanceFlow

    func body(content: Content) -> some View {
        content
            .permissionAlert(
                flow.permissionAlert,
                onOpenSettings: { flow.openSettings() },
                onDismiss: { flow.dismissPermissionAlert() }
            )
    }
}

/// The missing permission as a dialog: "Open Settings" above "Cancel".
private struct PermissionAlertModifier: ViewModifier {
    let alert: PermissionAlert?
    let onOpenSettings: () -> Void
    let onDismiss: () -> Void

    @Environment(Localizer.self) private var localizer

    func body(content: Content) -> some View {
        content.mahamDialog(
            localizer(.permissionDeniedModalTitle),
            isPresented: isPresented,
            message: alert.map { (current: PermissionAlert) -> String in
                localizer(current.message, localizer(current.permissionName))
            },
            actions: [
                MahamDialogAction(alert.map { (current: PermissionAlert) -> String in localizer(current.actionTitle) }) {
                    onOpenSettings()
                },
                MahamDialogAction.cancel {
                    onDismiss()
                }
            ]
        )
    }

    private var isPresented: Binding<Bool> {
        Binding(
            get: { alert != nil },
            set: { (isShown: Bool) in
                if !isShown { onDismiss() }
            }
        )
    }
}

/// The live picture of a capture session, filling its frame.
struct CameraPreview: UIViewRepresentable {
    let session: AVCaptureSession

    func makeUIView(context: Context) -> CameraPreviewView {
        let view: CameraPreviewView = CameraPreviewView()
        view.backgroundColor = UIColor.black
        view.previewLayer?.videoGravity = .resizeAspectFill
        view.previewLayer?.session = session
        return view
    }

    func updateUIView(_ uiView: CameraPreviewView, context: Context) {
        if uiView.previewLayer?.session !== session {
            uiView.previewLayer?.session = session
        }
    }
}

/// A view whose backing layer is the camera's preview layer, so it follows the view's
/// size by itself.
final class CameraPreviewView: UIView {
    override class var layerClass: AnyClass {
        AVCaptureVideoPreviewLayer.self
    }

    var previewLayer: AVCaptureVideoPreviewLayer? {
        layer as? AVCaptureVideoPreviewLayer
    }
}
