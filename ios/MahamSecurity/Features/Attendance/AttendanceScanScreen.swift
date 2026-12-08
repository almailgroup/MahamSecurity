import AVFoundation
import MahamFeatures
import SwiftUI

/// The scanner for the site's QR code. `AttendanceScanModel` decides what is on screen:
/// the camera with its frame, or why the camera cannot be shown.
struct AttendanceScanScreen: View {
    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer

    @State private var scanner: CameraCodeScanner?
    @State private var model: AttendanceScanModel?

    var body: some View {
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background { MahamBackground() }
            .navigationTitle(localizer(.qrScanTitle))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    if let model, model.showsTorchButton {
                        ScanTorchButton(model: model)
                    }
                }
            }
            .task {
                await start()
            }
            .onDisappear {
                model?.disappear()
            }
    }

    @ViewBuilder
    private var content: some View {
        if let model, let scanner {
            AttendanceScanContent(model: model, session: scanner.session)
        } else {
            LoadingStateView()
        }
    }

    /// The camera and the model are made when the screen first appears, not with the
    /// view's value, which SwiftUI makes many times.
    private func start() async {
        let current: AttendanceScanModel
        if let model {
            current = model
        } else {
            let camera: CameraCodeScanner = CameraCodeScanner()
            current = app.makeAttendanceScanModel(scanner: camera)
            scanner = camera
            model = current
        }
        await current.appear()
    }
}

private struct ScanTorchButton: View {
    let model: AttendanceScanModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamToolbarButton(
            localizer(.flashlight),
            systemImage: model.isTorchOn ? "flashlight.on.fill" : "flashlight.off.fill",
            isSelected: model.isTorchOn
        ) {
            model.toggleTorch()
        }
    }
}

private struct AttendanceScanContent: View {
    let model: AttendanceScanModel
    let session: AVCaptureSession

    @Environment(Localizer.self) private var localizer

    var body: some View {
        switch model.phase {
        case .starting:
            LoadingStateView()
        case .scanning:
            ScanViewfinder(session: session)
        case .cameraRefused:
            StateMessageView(
                systemImage: "camera",
                title: localizer(.cameraPermissionRequired),
                actionTitle: localizer(.openSettingsButtonLabel),
                action: { model.openSettings() }
            )
        case .cameraUnavailable:
            StateMessageView(systemImage: "camera", title: localizer(.cameraUnavailable))
        }
    }
}

/// The camera's picture with the frame the code is to be held in, and the hint under it.
private struct ScanViewfinder: View {
    let session: AVCaptureSession

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(spacing: MahamSpacing.normal) {
            CameraPreview(session: session)
                .overlay {
                    ScanFrame()
                }
                .clipShape(RoundedRectangle.mahamRounded(MahamRadius.large))
                .accessibilityHidden(true)
            Text(localizer(.qrScanHint))
                .font(MahamFont.label)
                .foregroundStyle(MahamColor.textSecondary)
                .multilineTextAlignment(.center)
                .frame(maxWidth: .infinity)
        }
        .padding(MahamSpacing.normal)
    }
}

/// A square in the middle of the camera's picture. It is drawn over live video, so it is
/// white in both appearances.
private struct ScanFrame: View {
    var body: some View {
        GeometryReader { (proxy: GeometryProxy) in
            let side: CGFloat = min(proxy.size.width, proxy.size.height) * 0.7
            RoundedRectangle.mahamRounded(MahamRadius.normal)
                .strokeBorder(Color.white, lineWidth: 3)
                .frame(width: side, height: side)
                .position(x: proxy.size.width / 2, y: proxy.size.height / 2)
        }
    }
}
