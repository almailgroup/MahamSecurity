import AVFoundation
import MahamFeatures
import SwiftUI

/// A guard scans a visitor's pass, then says where the visitor is. `VisitorScanModel`
/// decides what is on screen: the camera with its frame, or why the camera cannot be shown.
struct VisitorScanScreen: View {
    @Environment(AppEnvironment.self) private var app
    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer

    @State private var scanner: CameraCodeScanner?
    @State private var model: VisitorScanModel?

    var body: some View {
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background { MahamBackground() }
            .navigationTitle(localizer(.visitorQrScanTitle))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    if let model, model.showsTorchButton {
                        VisitorTorchButton(model: model)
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
            if model.canScan {
                VisitorScanContent(model: model, session: scanner.session)
            } else {
                AccessDeniedView(goBack: { navigation.pop() })
            }
        } else {
            LoadingStateView()
        }
    }

    /// The camera and the model are made when the screen first appears, not with the
    /// view's value, which SwiftUI makes many times.
    private func start() async {
        let current: VisitorScanModel
        if let model {
            current = model
        } else {
            let camera: CameraCodeScanner = CameraCodeScanner()
            current = app.makeVisitorScanModel(scanner: camera)
            scanner = camera
            model = current
        }
        await current.appear()
    }
}

private struct VisitorTorchButton: View {
    let model: VisitorScanModel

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

private struct VisitorScanContent: View {
    let model: VisitorScanModel
    let session: AVCaptureSession

    @Environment(Localizer.self) private var localizer

    var body: some View {
        phaseContent
            .sheet(isPresented: showsLocation) {
                VisitorScanLocationSheet(model: model)
                    .interactiveDismissDisabled(model.isSubmitting)
            }
    }

    @ViewBuilder
    private var phaseContent: some View {
        switch model.phase {
        case .starting:
            LoadingStateView()
        case .scanning:
            VisitorViewfinder(session: session)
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

    /// Shown while a pass waits for its location. Closing the sheet goes back to the list.
    private var showsLocation: Binding<Bool> {
        Binding(
            get: { model.scannedVisitorID != nil },
            set: { (isShown: Bool) in
                if !isShown, model.scannedVisitorID != nil {
                    model.cancelLocation()
                }
            }
        )
    }
}

/// The camera's picture with the frame the pass is to be held in, and the hint under it.
private struct VisitorViewfinder: View {
    let session: AVCaptureSession

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(spacing: MahamSpacing.normal) {
            CameraPreview(session: session)
                .overlay {
                    VisitorScanFrame()
                }
                .clipShape(RoundedRectangle.mahamRounded(MahamRadius.large))
                .accessibilityHidden(true)
            Text(localizer(.visitorQrScanHint))
                .font(MahamFont.label)
                .foregroundStyle(MahamColor.textSecondary)
                .multilineTextAlignment(.center)
                .frame(maxWidth: .infinity)
        }
        .padding(MahamSpacing.normal)
    }
}

/// A square in the middle of the camera's picture, white over live video in both
/// appearances.
private struct VisitorScanFrame: View {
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

/// Where the scanned visitor is: the pass's id, read only, and the location to record.
private struct VisitorScanLocationSheet: View {
    let model: VisitorScanModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamSheet(localizer(.visitorScanConfirmTitle)) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                LabeledField(localizer(.visitorIdLabel) + " (" + localizer(.optional) + ")") {
                    FieldValueLabel(text: model.scannedVisitorID, placeholder: "", isEnabled: false)
                }
                MahamTextField(
                    localizer(.location) + " *",
                    text: location,
                    prompt: localizer(.enterVisitorLocation),
                    error: localizer.text(model.locationError)
                )
                .submitLabel(.done)
                .onSubmit {
                    submit()
                }
                .formField(VisitorScanModel.Field.location)
                VStack(spacing: MahamSpacing.betweenButtons) {
                    MahamButton(localizer(.submit), systemImage: "checkmark", size: .key, isLoading: model.isSubmitting, action: submit)
                    MahamButton(localizer(.cancel), kind: .secondary, size: .key) {
                        model.cancelLocation()
                    }
                    .disabled(model.isSubmitting)
                }
                .padding(.top, MahamSpacing.small)
            }
            .formCheckFeedback(model.check)
        }
    }

    private var location: Binding<String> {
        Binding(
            get: { model.location },
            set: { (text: String) in model.location = text }
        )
    }

    private func submit() {
        Task {
            await model.submitLocation()
        }
    }
}
