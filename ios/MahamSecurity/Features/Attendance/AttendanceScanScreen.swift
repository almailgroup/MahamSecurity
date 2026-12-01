import AVFoundation
import MahamFeatures
import SwiftUI

/// The scanner for the site's QR code. `AttendanceScanModel` decides what is on screen:
/// the camera with its frame, the wait for a site supervisor's punch, a refusal with
/// "Try again", or why the camera cannot be shown.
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
        Button {
            model.toggleTorch()
        } label: {
            Image(systemName: model.isTorchOn ? "flashlight.on.fill" : "flashlight.off.fill")
        }
        .accessibilityLabel(localizer(.flashlight))
        .accessibilityAddTraits(model.isTorchOn ? .isSelected : [])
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
        case .scanning, .verifying:
            // One case for both, so the camera's picture stays the same view while a
            // punch is on its way.
            ScanViewfinder(session: session, isVerifying: model.phase == .verifying)
        case .cameraRefused:
            StateMessageView(
                systemImage: "camera",
                title: localizer(.cameraPermissionRequired),
                actionTitle: localizer(.openSettingsButtonLabel),
                action: { model.openSettings() }
            )
        case .cameraUnavailable:
            StateMessageView(systemImage: "camera", title: localizer(.cameraUnavailable))
        case .refused(let text):
            ScanRefusalView(message: localizer(text), retry: retry)
        }
    }

    private func retry() {
        Task {
            await model.retry()
        }
    }
}

/// Why a site supervisor's punch was refused, in the server's words, which can be long.
private struct ScanRefusalView: View {
    let message: String
    let retry: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        ScrollView {
            VStack(spacing: MahamSpacing.xLarge) {
                StateSymbol(systemName: "exclamationmark.circle", tone: .danger)
                Text(message)
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
                    .multilineTextAlignment(.center)
                    .fixedSize(horizontal: false, vertical: true)
                MahamButton(localizer(.tryAgainButtonLabel), action: retry)
            }
            .padding(MahamSpacing.xLarge)
            .frame(maxWidth: MahamSize.readableWidth)
            .frame(maxWidth: .infinity)
        }
    }
}

/// The camera's picture with the frame the code is to be held in, and under it the hint,
/// or the wait while a site supervisor's punch is on its way.
private struct ScanViewfinder: View {
    let session: AVCaptureSession
    let isVerifying: Bool

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(spacing: MahamSpacing.normal) {
            CameraPreview(session: session)
                .overlay {
                    ScanFrame()
                }
                .clipShape(RoundedRectangle.mahamRounded(MahamRadius.large))
                .accessibilityHidden(true)
            footer
                .frame(maxWidth: .infinity)
        }
        .padding(MahamSpacing.normal)
    }

    @ViewBuilder
    private var footer: some View {
        if isVerifying {
            HStack(spacing: MahamSpacing.medium) {
                ProgressView()
                Text(localizer(.checkingIn))
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.textSecondary)
            }
            .accessibilityElement(children: .combine)
        } else {
            Text(localizer(.qrScanHint))
                .font(MahamFont.label)
                .foregroundStyle(MahamColor.textSecondary)
                .multilineTextAlignment(.center)
        }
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
