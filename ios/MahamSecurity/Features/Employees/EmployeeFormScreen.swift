import MahamCore
import MahamFeatures
import SwiftUI
import UIKit

/// "Add Employee" and "Edit Employee": the employee's account, addresses, work, papers and
/// files. A change keeps the gender, height, weight and join date as they are.
struct EmployeeFormScreen: View {
    let arguments: EmployeeFormArguments

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: EmployeeFormModel?

    var body: some View {
        Group {
            if let model {
                EmployeeFormContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(arguments.isEditing ? .editEmployee : .addEmployee))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeEmployeeFormModel(arguments: arguments)
            }
        }
    }
}

private struct EmployeeFormContent: View {
    let model: EmployeeFormModel

    @Environment(NavigationState.self) private var navigation

    var body: some View {
        if model.canUse {
            LoadPhaseView(model.phase, retry: retry) {
                EmployeeFormBody(model: model)
            }
            .task {
                await model.start()
            }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    private func retry() {
        Task {
            await model.load()
        }
    }
}

private struct EmployeeFormBody: View {
    let model: EmployeeFormModel

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var pickRequest: FilePickRequest?

    var body: some View {
        MahamScreen(spacing: MahamSpacing.large, onRefresh: { await model.refreshOptions() }) {
            EmployeePhotoHeader(model: model)
            if !model.missingPrerequisites.isEmpty {
                EmployeePrerequisiteBanner(model: model)
            }
            EmployeeAccountSection(model: model)
            EmployeeAddressSection(model: model, kind: .permanent)
            EmployeeAddressSection(model: model, kind: .present)
            EmployeeWorkSection(model: model)
            EmployeeIdentitySection(model: model)
            EmployeeExtrasSection(model: model, onAddFiles: askForFiles)
        }
        .scrollDismissesKeyboard(.interactively)
        .safeAreaInset(edge: .bottom) {
            MahamButton(localizer(model.saveTitle), isLoading: model.isSaving) {
                KeyboardControl.dismiss()
                Task {
                    await model.save()
                }
            }
            .disabled(!model.canSave)
            .padding(.horizontal, MahamSpacing.normal)
            .padding(.vertical, MahamSpacing.small)
            .frame(maxWidth: MahamSize.readableWidth)
        }
        .overlay {
            if model.isSaving || model.isProcessingPhoto || model.isCheckingPolicy {
                BlockingLoaderView()
            }
        }
        .sheet(isPresented: showsPolicyChange) {
            if let change = model.policyChange {
                EmployeeLeavePolicyChangeSheet(model: change)
            }
        }
        .filePicker($pickRequest) { (files: [PickedFile]) in
            model.addFiles(files)
        }
    }

    /// Open while the model holds a change; closing the sheet in any way tells the model,
    /// which keeps the new policy only when it was confirmed.
    private var showsPolicyChange: Binding<Bool> {
        Binding(
            get: { model.policyChange != nil },
            set: { (isShown: Bool) in
                if !isShown {
                    model.finishPolicyChange()
                }
            }
        )
    }

    private func askForFiles() {
        if let refusal = model.addFilesRefusal() {
            app.messages.show(refusal, kind: .error)
            return
        }
        pickRequest = FilePickRequest(
            sources: [.camera, .library, .files],
            allowsPDF: true,
            selectionLimit: max(1, model.remainingFiles)
        )
    }
}

/// The picture, chosen from the photo library as in the Flutter form. A picture without
/// a face is refused.
private struct EmployeePhotoHeader: View {
    let model: EmployeeFormModel

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var picksPhoto: Bool = false

    var body: some View {
        ZStack(alignment: .bottomTrailing) {
            picture
            Button {
                picksPhoto = true
            } label: {
                Image(systemName: "camera.fill")
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.onBrand)
                    .frame(width: 32, height: 32)
                    .background(MahamColor.brand, in: Circle())
                    .overlay {
                        Circle().strokeBorder(MahamColor.surface, lineWidth: 2)
                    }
                    .frame(width: MahamSize.minimumTapTarget, height: MahamSize.minimumTapTarget, alignment: .bottomTrailing)
            }
            .buttonStyle(.plain)
            .accessibilityLabel(localizer(.editProfilePicture))
            .disabled(model.isProcessingPhoto || model.isSaving)
        }
        .frame(maxWidth: .infinity)
        .fullScreenCover(isPresented: $picksPhoto) {
            ProfilePhotoPicker(source: .library, onImage: picked, onCancel: { picksPhoto = false })
                .ignoresSafeArea()
        }
    }

    @ViewBuilder
    private var picture: some View {
        if let data = model.pickedPhoto, let image = UIImage(data: data) {
            Image(uiImage: image)
                .resizable()
                .scaledToFill()
                .frame(width: MahamSize.avatarLarge, height: MahamSize.avatarLarge)
                .clipShape(Circle())
                .accessibilityLabel(model.name)
        } else {
            AvatarView(
                name: model.name,
                imageURL: app.configuration.mediaURL(forPath: model.photoPath),
                size: MahamSize.avatarLarge
            )
        }
    }

    private func picked(_ image: UIImage) {
        picksPhoto = false
        guard let data: Data = image.jpegData(compressionQuality: 0.85) else { return }
        Task {
            await model.choosePhoto(data)
        }
    }
}

/// What the company must add or fix before an employee can be saved.
private struct EmployeePrerequisiteBanner: View {
    let model: EmployeeFormModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        HStack(alignment: .top, spacing: MahamSpacing.medium) {
            Image(systemName: "exclamationmark.triangle.fill")
                .font(MahamFont.bodyStrong)
                .foregroundStyle(MahamColor.pending)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                Text(localizer(.guardPrerequisiteBannerTitle))
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
                Text(localizer(model.prerequisiteIntro))
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textPrimary)
                ForEach(model.missingPrerequisites, id: \.self) { (item: LKey) in
                    Text("\u{2022} " + localizer(item))
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textPrimary)
                }
                Text(localizer(model.prerequisiteFooter))
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
            }
            .fixedSize(horizontal: false, vertical: true)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .padding(MahamSpacing.normal)
        .background(MahamColor.pending.opacity(0.12), in: RoundedRectangle.mahamRounded(MahamRadius.normal))
        .overlay {
            RoundedRectangle.mahamRounded(MahamRadius.normal)
                .strokeBorder(MahamColor.pending.opacity(0.4), lineWidth: 1)
        }
        .accessibilityElement(children: .combine)
    }
}
