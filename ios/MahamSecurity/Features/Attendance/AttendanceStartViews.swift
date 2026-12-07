import AVFoundation
import MahamFeatures
import SwiftUI
import UIKit

extension View {
    /// Shows what `AttendanceFlow` asks before the scanner opens: the "are you sure"
    /// question, and the way to Settings when the location permission is missing. Home's
    /// attendance card applies it.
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
            .sheet(item: confirmation) { (action: AttendanceFlow.Action) in
                AttendanceConfirmationSheet(flow: flow, action: action)
            }
            .permissionAlert(
                flow.permissionAlert,
                onOpenSettings: { flow.openSettings() },
                onDismiss: { flow.dismissPermissionAlert() }
            )
    }

    private var confirmation: Binding<AttendanceFlow.Action?> {
        Binding(
            get: { flow.confirmation },
            set: { (action: AttendanceFlow.Action?) in
                if action == nil { flow.cancelConfirmation() }
            }
        )
    }
}

/// "Are you sure you want to check in?" The confirming button is a spinner until the
/// device has been found, because the punch is sent from that place.
private struct AttendanceConfirmationSheet: View {
    let flow: AttendanceFlow
    let action: AttendanceFlow.Action

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamSheet(localizer(action.title), detents: [.medium]) {
            VStack(alignment: .leading, spacing: MahamSpacing.large) {
                Text(localizer(action.question))
                    .font(MahamFont.body)
                    .foregroundStyle(MahamColor.textPrimary)
                    .fixedSize(horizontal: false, vertical: true)
                VStack(spacing: MahamSpacing.betweenButtons) {
                    MahamButton(localizer(action.title), systemImage: "clock", size: .key, isLoading: !flow.canConfirm) {
                        flow.confirm()
                    }
                    MahamButton(localizer(.cancel), systemImage: "xmark", kind: .secondary, size: .key) {
                        flow.cancelConfirmation()
                    }
                }
            }
        }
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
