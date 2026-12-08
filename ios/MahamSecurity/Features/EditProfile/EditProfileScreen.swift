import MahamCore
import MahamFeatures
import SwiftUI
import UIKit

/// "User Profile": the signed-in user's own profile. The owner, staff and site
/// supervisors change their name, and their email address and number through a verified
/// change; an employee edits the whole profile as a request for approval.
struct EditProfileScreen: View {
    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: EditProfileModel?

    var body: some View {
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background { MahamBackground() }
            .navigationTitle(localizer(.userProfile))
            .navigationBarTitleDisplayMode(.inline)
            .task {
                if model == nil {
                    model = app.makeEditProfileModel()
                }
            }
    }

    @ViewBuilder
    private var content: some View {
        if let model {
            EditProfileContent(model: model)
        } else {
            LoadingStateView()
        }
    }
}

private struct EditProfileContent: View {
    @Bindable var model: EditProfileModel

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamScreen(spacing: MahamSpacing.large) {
            EditProfileHeader(model: model)
            Group {
                switch model.layout {
                case .account:
                    AccountProfileFields(model: model)
                case .employee:
                    EmployeeProfileFields(model: model)
                }
            }
            .disabled(!model.canUpdate)
            if model.canUpdate {
                MahamButton(localizer(.save), systemImage: "checkmark", size: .key, isLoading: model.isSaving) {
                    KeyboardControl.dismiss()
                    Task {
                        await model.save()
                    }
                }
                .disabled(!model.isSaveAvailable)
            }
        }
        .scrollDismissesKeyboard(.interactively)
        .formCheckFeedback(model.check)
        .overlay {
            if model.isProcessingPhoto || model.isSaving {
                BlockingLoaderView()
            }
        }
        .sheet(isPresented: showsCredentialChange) {
            if let change = model.credentialChange {
                CredentialChangeSheet(model: change) {
                    model.finishCredentialChange()
                }
            }
        }
        .task {
            await model.start()
        }
    }

    private var showsCredentialChange: Binding<Bool> {
        Binding(
            get: { model.credentialChange != nil },
            set: { (isShown: Bool) in
                if !isShown, model.credentialChange != nil {
                    model.cancelCredentialChange()
                }
            }
        )
    }
}

/// The picture, with the camera button that changes it, the name and the email address.
private struct EditProfileHeader: View {
    let model: EditProfileModel

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var asksForSource: Bool = false
    @State private var source: ProfilePhotoSource?
    @State private var cameraAlert: PermissionAlert?

    var body: some View {
        VStack(spacing: MahamSpacing.small) {
            ZStack(alignment: .bottomTrailing) {
                picture
                if model.canUpdate {
                    cameraBadge
                }
            }
            Text(model.header.name)
                .font(MahamFont.heading)
                .foregroundStyle(MahamColor.textPrimary)
                .accessibilityAddTraits(.isHeader)
            Text(model.header.email)
                .font(MahamFont.label)
                .foregroundStyle(MahamColor.textSecondary)
            if model.canUpdate {
                MahamButton(localizer(.editProfilePicture), systemImage: "camera", kind: .text) {
                    asksForSource = true
                }
                .disabled(model.isProcessingPhoto || model.isSaving)
            }
        }
        .multilineTextAlignment(.center)
        .frame(maxWidth: .infinity)
        .mahamDialog(
            localizer(.editProfilePicture),
            isPresented: $asksForSource,
            actions: [
                MahamDialogAction(localizer(.camera)) {
                    Task {
                        await openCamera()
                    }
                },
                MahamDialogAction(localizer(.gallery), kind: .secondary) {
                    source = .library
                },
                MahamDialogAction.cancel()
            ]
        )
        .fullScreenCover(item: $source) { (chosen: ProfilePhotoSource) in
            ProfilePhotoPicker(source: chosen, onImage: picked, onCancel: { source = nil })
                .ignoresSafeArea()
        }
        .permissionAlert(cameraAlert, onOpenSettings: openSettings, onDismiss: { cameraAlert = nil })
    }

    @ViewBuilder
    private var picture: some View {
        if let data = model.pickedPhoto, let image = UIImage(data: data) {
            Image(uiImage: image)
                .resizable()
                .scaledToFill()
                .frame(width: MahamSize.avatarLarge, height: MahamSize.avatarLarge)
                .clipShape(Circle())
                .accessibilityLabel(model.header.name)
        } else {
            AvatarView(
                name: model.header.name,
                imageURL: app.configuration.mediaURL(forPath: model.header.imagePath),
                size: MahamSize.avatarLarge
            )
        }
    }

    /// A mark on the picture; the worded button under the email changes it.
    private var cameraBadge: some View {
        Image(systemName: "camera.fill")
            .font(MahamFont.caption)
            .foregroundStyle(MahamColor.onBrand)
            .frame(width: 32, height: 32)
            .background(MahamColor.brand, in: Circle())
            .overlay {
                Circle().strokeBorder(MahamColor.surface, lineWidth: 2)
            }
            .accessibilityHidden(true)
    }

    private func openCamera() async {
        guard UIImagePickerController.isSourceTypeAvailable(.camera) else {
            app.messages.show(.key(.cameraUnavailable), kind: .error)
            return
        }
        var permission: DevicePermission = await app.cameraAccess.status()
        if permission == .notAsked {
            permission = await app.cameraAccess.request()
        }
        if permission == .granted {
            source = .camera
        } else {
            cameraAlert = PermissionAlert(subject: .camera, isPermanent: permission == .refused)
        }
    }

    private func openSettings() {
        cameraAlert = nil
        guard let url: URL = URL(string: UIApplication.openSettingsURLString) else { return }
        UIApplication.shared.open(url)
    }

    private func picked(_ image: UIImage) {
        source = nil
        guard let data: Data = image.jpegData(compressionQuality: 0.85) else { return }
        Task {
            await model.choosePhoto(data)
        }
    }
}

/// Where a new profile picture comes from.
enum ProfilePhotoSource: String, Identifiable {
    /// The front camera, as the Flutter app opens it.
    case camera
    case library

    var id: String { rawValue }
}

/// The system's picker for one profile picture, used as picked.
struct ProfilePhotoPicker: UIViewControllerRepresentable {
    let source: ProfilePhotoSource
    let onImage: (UIImage) -> Void
    let onCancel: () -> Void

    func makeCoordinator() -> Coordinator {
        Coordinator(onImage: onImage, onCancel: onCancel)
    }

    func makeUIViewController(context: Context) -> UIImagePickerController {
        let picker: UIImagePickerController = UIImagePickerController()
        switch source {
        case .camera:
            picker.sourceType = .camera
            if UIImagePickerController.isCameraDeviceAvailable(.front) {
                picker.cameraDevice = .front
            }
        case .library:
            picker.sourceType = .photoLibrary
        }
        // The picture is used as picked: a "Move and Scale" step is one screen more, and
        // the avatar is drawn scaled to fill in any case.
        picker.allowsEditing = false
        picker.delegate = context.coordinator
        return picker
    }

    func updateUIViewController(_ controller: UIImagePickerController, context: Context) {}

    final class Coordinator: NSObject, UIImagePickerControllerDelegate, UINavigationControllerDelegate {
        private let onImage: (UIImage) -> Void
        private let onCancel: () -> Void

        init(onImage: @escaping (UIImage) -> Void, onCancel: @escaping () -> Void) {
            self.onImage = onImage
            self.onCancel = onCancel
        }

        func imagePickerController(
            _ picker: UIImagePickerController,
            didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]
        ) {
            if let image: UIImage = info[.originalImage] as? UIImage {
                onImage(image)
            } else {
                onCancel()
            }
        }

        func imagePickerControllerDidCancel(_ picker: UIImagePickerController) {
            onCancel()
        }
    }
}
