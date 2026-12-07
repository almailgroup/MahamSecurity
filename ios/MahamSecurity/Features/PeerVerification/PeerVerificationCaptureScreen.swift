import MahamCore
import MahamFeatures
import SwiftUI
import UIKit

/// A guard's answer to a check: a photo taken with the camera, a note, or both, sent with
/// where the guard stands.
struct PeerVerificationCaptureScreen: View {
    let record: PeerVerification

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: PeerVerificationCaptureModel?

    var body: some View {
        Group {
            if let model {
                PeerVerificationCaptureForm(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.peerVerification))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makePeerVerificationCaptureModel(record: record)
            }
        }
    }
}

private struct PeerVerificationCaptureForm: View {
    let model: PeerVerificationCaptureModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer

    var body: some View {
        if model.canAnswer {
            form
                .safeAreaInset(edge: .bottom) {
                    MahamButton(localizer(model.submitTitle), systemImage: "checkmark", size: .key, isLoading: model.isSubmitting) {
                        Task {
                            await model.submit()
                        }
                    }
                    .padding(.horizontal, MahamSpacing.normal)
                    .padding(.vertical, MahamSpacing.small)
                    .frame(maxWidth: MahamSize.readableWidth)
                }
                .fullScreenCover(isPresented: showsCamera) {
                    CameraImagePicker(onImage: tookPhoto, onCancel: { model.showsCamera = false })
                        .ignoresSafeArea()
                }
                .permissionAlert(
                    model.permissionAlert,
                    onOpenSettings: { model.openSettings() },
                    onDismiss: { model.dismissPermissionAlert() }
                )
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    private var form: some View {
        let card: PeerVerificationCard = model.card(languageCode: localizer.language.code)
        return MahamScreen {
            Text(localizer(.peerVerificationCaptureHint))
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textPrimary)
                .fixedSize(horizontal: false, vertical: true)
            MahamCard {
                VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                    InfoRow(localizer(.employee), value: card.employeeName)
                    InfoRow(localizer(.siteName), value: card.siteName ?? "\u{2014}")
                    InfoRow(localizer(.deadline), value: card.deadline)
                }
            }
            photoSection
            VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                MahamTextArea(
                    localizer(.note),
                    text: note,
                    prompt: localizer(.peerVerificationSubmitNotePlaceholder),
                    maxLength: PeerVerificationRules.noteLimit
                )
                Text(localizer(.peerVerificationSubmitNoteHint))
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
    }

    @ViewBuilder
    private var photoSection: some View {
        if let data = model.photo?.data, let image = UIImage(data: data) {
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                Image(uiImage: image)
                    .resizable()
                    .scaledToFill()
                    .frame(maxWidth: .infinity)
                    .frame(height: 220)
                    .clipShape(RoundedRectangle.mahamRounded(MahamRadius.medium))
                    .accessibilityLabel(localizer(.peerVerificationPhoto))
                MahamButton(localizer(.peerVerificationTakePhoto), systemImage: "camera", kind: .secondary, size: .key) {
                    takePhoto()
                }
            }
        } else {
            MahamButton(localizer(.peerVerificationTakePhoto), systemImage: "camera", kind: .secondary, size: .key) {
                takePhoto()
            }
        }
    }

    private var note: Binding<String> {
        Binding(
            get: { model.note },
            set: { (value: String) in model.note = value }
        )
    }

    private var showsCamera: Binding<Bool> {
        Binding(
            get: { model.showsCamera },
            set: { (isShown: Bool) in model.showsCamera = isShown }
        )
    }

    private func takePhoto() {
        let isAvailable: Bool = UIImagePickerController.isSourceTypeAvailable(.camera)
        Task {
            await model.takePhoto(isCameraAvailable: isAvailable)
        }
    }

    private func tookPhoto(_ image: UIImage) {
        guard let data: Data = image.jpegData(compressionQuality: 0.85) else {
            model.showsCamera = false
            return
        }
        model.tookPhoto(data)
    }
}
