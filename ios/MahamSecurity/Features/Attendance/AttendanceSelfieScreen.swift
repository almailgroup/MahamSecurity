import AVFoundation
import MahamFeatures
import SwiftUI
import UIKit

/// The selfie a guard or a site supervisor takes after scanning the site's code. The
/// full-screen camera view opens by itself; the photo is shown here and sent with the
/// button named after the punch, "Check-in" or "Check-out".
struct AttendanceSelfieScreen: View {
    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer

    @State private var camera: FrontCamera?
    @State private var model: AttendanceSelfieModel?

    var body: some View {
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background { MahamBackground() }
            .navigationTitle(localizer(.selfieVerification))
            .navigationBarTitleDisplayMode(.inline)
            // No way back while the punch is on its way: its answer decides where to go.
            .navigationBarBackButtonHidden(model?.isSubmitting ?? false)
            .task {
                let current: AttendanceSelfieModel = prepare()
                await current.appear()
            }
            .onDisappear {
                model?.disappear()
            }
    }

    @ViewBuilder
    private var content: some View {
        if let model, let camera {
            AttendanceSelfieContent(model: model, session: camera.session)
        } else {
            LoadingStateView()
        }
    }

    /// The camera and the model are made when the screen first appears, not with the
    /// view's value, which SwiftUI makes many times.
    private func prepare() -> AttendanceSelfieModel {
        if let model { return model }
        let newCamera: FrontCamera = FrontCamera()
        let newModel: AttendanceSelfieModel = app.makeAttendanceSelfieModel(camera: newCamera)
        camera = newCamera
        model = newModel
        return newModel
    }
}

private struct AttendanceSelfieContent: View {
    let model: AttendanceSelfieModel
    let session: AVCaptureSession

    @Environment(Localizer.self) private var localizer

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                Text(localizer(.selfieDescription))
                    .font(MahamFont.body)
                    .foregroundStyle(MahamColor.textPrimary)
                    .fixedSize(horizontal: false, vertical: true)
                SelfiePhotoArea(capture: model.selfie, isLocked: model.isSubmitting)
            }
            .padding(MahamSpacing.normal)
            .frame(maxWidth: MahamSize.readableWidth)
            .frame(maxWidth: .infinity)
        }
        .safeAreaInset(edge: .bottom) {
            BottomActionButton(
                title: localizer(model.submitTitle),
                systemImage: "clock",
                size: .key,
                isLoading: model.isSubmitting
            ) {
                submit()
            }
        }
        .selfieCamera(model.selfie, session: session)
    }

    private func submit() {
        Task {
            await model.submit()
        }
    }
}

extension View {
    /// The full-screen front camera while `capture` has it open, and the question about
    /// camera access when the system refused it. Shared by the check-in selfie and the
    /// selfie a notification asks for.
    func selfieCamera(_ capture: SelfieCapture, session: AVCaptureSession) -> some View {
        modifier(SelfieCameraPresenter(capture: capture, session: session))
    }
}

private struct SelfieCameraPresenter: ViewModifier {
    let capture: SelfieCapture
    let session: AVCaptureSession

    func body(content: Content) -> some View {
        content
            .fullScreenCover(isPresented: isCameraOpen) {
                SelfieCameraView(capture: capture, session: session)
            }
            .permissionAlert(
                capture.permissionAlert,
                onOpenSettings: { capture.openSettings() },
                onDismiss: { capture.dismissPermissionAlert() }
            )
    }

    private var isCameraOpen: Binding<Bool> {
        Binding(
            get: { capture.isCameraOpen },
            set: { (isOpen: Bool) in
                if !isOpen { capture.closeCamera() }
            }
        )
    }
}

/// Where the photo is shown. Empty, it invites a tap that opens the camera; with a photo,
/// a tap takes another one and the button in its corner removes it. Nothing can be
/// changed while `isLocked`, which is while the photo is being sent.
struct SelfiePhotoArea: View {
    let capture: SelfieCapture
    let isLocked: Bool

    @Environment(Localizer.self) private var localizer

    var body: some View {
        Button {
            openCamera()
        } label: {
            photo
                .frame(maxWidth: .infinity)
                .aspectRatio(3.0 / 4.0, contentMode: .fit)
                .clipShape(RoundedRectangle.mahamRounded(MahamRadius.medium))
                .overlay {
                    RoundedRectangle.mahamRounded(MahamRadius.medium)
                        .strokeBorder(MahamColor.outlineStrong, lineWidth: 1)
                }
                .contentShape(RoundedRectangle.mahamRounded(MahamRadius.medium))
        }
        .buttonStyle(.plain)
        .disabled(isLocked)
        .accessibilityLabel(localizer(areaLabel))
        .overlay(alignment: .topTrailing) {
            if capture.photo != nil {
                removeButton
            }
        }
    }

    private var areaLabel: LKey {
        capture.photo == nil ? LKey.tapToCaptureSelfie : LKey.captureSelfie
    }

    @ViewBuilder
    private var photo: some View {
        if let data: Data = capture.photo, let image: UIImage = UIImage(data: data) {
            Color.clear
                .overlay {
                    Image(uiImage: image)
                        .resizable()
                        .scaledToFill()
                }
        } else {
            VStack(spacing: MahamSpacing.small) {
                Image(systemName: "camera")
                    .font(.system(size: MahamIconSize.illustration))
                    .accessibilityHidden(true)
                Text(localizer(.tapToCaptureSelfie))
                    .font(MahamFont.body)
                    .multilineTextAlignment(.center)
            }
            .foregroundStyle(MahamColor.textSecondary)
            .padding(MahamSpacing.normal)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(MahamColor.surface)
        }
    }

    private var removeButton: some View {
        MahamIconButton(localizer(.cancel), systemImage: "xmark", titlePlacement: .beside, style: .onMedia) {
            capture.removePhoto()
        }
        .disabled(isLocked)
        .padding(MahamSpacing.small)
    }

    private func openCamera() {
        Task {
            await capture.openCamera()
        }
    }
}

/// The front camera, full screen, with the shutter. It is drawn over live video, so its
/// controls are white on black in both appearances.
private struct SelfieCameraView: View {
    let capture: SelfieCapture
    let session: AVCaptureSession

    @Environment(Localizer.self) private var localizer

    var body: some View {
        ZStack {
            Color.black
                .ignoresSafeArea()
            picture
        }
        .safeAreaInset(edge: .top) {
            header
        }
        .safeAreaInset(edge: .bottom) {
            shutter
        }
    }

    @ViewBuilder
    private var picture: some View {
        switch capture.cameraPhase {
        case .ready, .capturing:
            CameraPreview(session: session)
                .accessibilityHidden(true)
        case .unavailable:
            Text(localizer(.cameraUnavailable))
                .font(MahamFont.body)
                .foregroundStyle(Color.white)
                .multilineTextAlignment(.center)
                .padding(MahamSpacing.xLarge)
        case .starting, .closed:
            ProgressView()
                .controlSize(.large)
                .tint(Color.white)
                .accessibilityLabel(localizer(.loading))
        }
    }

    private var header: some View {
        HStack(spacing: MahamSpacing.medium) {
            MahamIconButton(localizer(.close), systemImage: "xmark", titlePlacement: .beside, style: .onMedia) {
                capture.closeCamera()
            }
            Text(localizer(.captureSelfie))
                .font(MahamFont.bodyStrong)
                .foregroundStyle(Color.white)
                .frame(maxWidth: .infinity, alignment: .leading)
                .accessibilityAddTraits(.isHeader)
        }
        .padding(.horizontal, MahamSpacing.small)
        .padding(.vertical, MahamSpacing.xSmall)
        .background(Color.black.opacity(0.6))
    }

    /// The shutter, with its word under it so a guard knows what it does.
    private var shutter: some View {
        Button {
            takePhoto()
        } label: {
            VStack(spacing: MahamSpacing.small) {
                Circle()
                    .fill(Color.white)
                    .frame(width: MahamSize.keyAction, height: MahamSize.keyAction)
                    .padding(6)
                    .overlay {
                        Circle()
                            .strokeBorder(Color.white, lineWidth: 3)
                    }
                MahamControlLabel(localizer(.captureSelfie))
                    .foregroundStyle(Color.white)
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .disabled(!capture.canCapture)
        .opacity(capture.canCapture ? 1 : 0.4)
        .padding(.vertical, MahamSpacing.large)
        .frame(maxWidth: .infinity)
        .background(Color.black.opacity(0.6))
        .accessibilityLabel(localizer(.captureSelfie))
    }

    private func takePhoto() {
        Task {
            await capture.capture()
        }
    }
}
