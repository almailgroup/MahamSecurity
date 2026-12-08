import MahamFeatures
import SwiftUI

/// The profile menu: who is signed in, and the way into every module of the account. It
/// also holds "Delete Account" and "Logout".
///
/// The menu and its rules are `ProfileMenuModel`'s; this view draws them. Every time it
/// appears, which includes every return from a screen it opened, the badges and a staff
/// member's permissions are fetched again.
struct ProfileScreen: View {
    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer

    var body: some View {
        let model: ProfileMenuModel = app.profileMenu
        MahamScreen(spacing: MahamSpacing.large) {
            ProfileHeaderView(
                header: model.header,
                imageURL: app.configuration.mediaURL(forPath: model.header.imagePath),
                onEditProfile: { model.openEditProfile() }
            )
            MenuCard(entries: model.entries) { (entry: MenuEntry) in
                if let action = entry.action {
                    model.select(action)
                }
            }
        }
        .navigationBarTitleDisplayMode(.inline)
        .task {
            await model.refresh()
        }
        .mahamDialog(
            localizer(.logout),
            isPresented: isShowing(.signOut, in: model),
            message: localizer(.logoutDesc),
            actions: [
                MahamDialogAction(localizer(.logout), kind: .destructive) {
                    Task {
                        await model.signOut()
                    }
                },
                MahamDialogAction.cancel()
            ]
        )
        .sheet(isPresented: isShowing(.deleteAccount, in: model)) {
            MahamSheet(localizer(.deactiveAccount)) {
                DeleteAccountForm(model: model)
            }
        }
        .overlay {
            if model.isSendingDeletionRequest {
                BlockingLoaderView()
            }
        }
    }

    /// True while the model asks the given question. Closing the dialog in any way tells
    /// the model.
    private func isShowing(_ dialog: ProfileMenuModel.Dialog, in model: ProfileMenuModel) -> Binding<Bool> {
        Binding(
            get: { model.dialog == dialog },
            set: { (isShown: Bool) in
                if !isShown, model.dialog == dialog {
                    model.dismissDialog()
                }
            }
        )
    }
}

/// The top of the profile menu: picture, name, email address, company and account type,
/// and the button that opens the user's own profile.
private struct ProfileHeaderView: View {
    let header: ProfileHeader
    let imageURL: URL?
    let onEditProfile: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(spacing: MahamSpacing.small) {
            AvatarView(name: header.name, imageURL: imageURL, size: MahamSize.avatarLarge)
            Text(header.name)
                .font(MahamFont.heading)
                .foregroundStyle(MahamColor.textPrimary)
                .accessibilityAddTraits(.isHeader)
            Text(header.email)
                .font(MahamFont.label)
                .foregroundStyle(MahamColor.textSecondary)
            if let companyName = header.companyName {
                Label(companyName, systemImage: "building.2")
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.textSecondary)
            }
            if let label = header.accountTypeLabel {
                StatusChip(localizer(label), tone: .success)
            }
            if header.showsEditProfile {
                MahamButton(localizer(ProfileHeader.editProfileTitle), kind: .secondary, size: .compact, action: onEditProfile)
                    .fixedSize(horizontal: true, vertical: false)
                    .padding(.top, MahamSpacing.small)
            }
        }
        .multilineTextAlignment(.center)
        .frame(maxWidth: .infinity)
    }
}

/// The dialog behind "Delete Account": the request is only sent once the word DELETE has
/// been typed.
private struct DeleteAccountForm: View {
    let model: ProfileMenuModel

    /// What the field shows. The model keeps upper-case letters only; when it changes
    /// what was typed, the field is set back to what the model kept.
    @State private var typed: String = ""

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            Text(localizer(.areYouSureYouWantToDeactiveAccount))
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textPrimary)
                .fixedSize(horizontal: false, vertical: true)
            MahamTextField(
                localizer(.accountDeleteTypeDeleteLabel),
                text: $typed,
                prompt: ProfileMenuModel.deletionConfirmationWord
            )
            .textInputAutocapitalization(.characters)
            .autocorrectionDisabled()
            MahamButton(localizer(.deactiveAccount), systemImage: "xmark", size: .key, role: .destructive) {
                submit()
            }
            .disabled(!model.canRequestDeletion)
            MahamButton(localizer(.cancel), kind: .secondary, size: .key) {
                model.dismissDialog()
            }
        }
        .onAppear {
            typed = model.deletionConfirmation
        }
        .onChange(of: typed) { _, newValue in
            model.deletionConfirmation = newValue
            if model.deletionConfirmation != newValue {
                typed = model.deletionConfirmation
            }
        }
    }

    private func submit() {
        KeyboardControl.dismiss()
        Task {
            await model.requestAccountDeletion()
        }
    }
}
