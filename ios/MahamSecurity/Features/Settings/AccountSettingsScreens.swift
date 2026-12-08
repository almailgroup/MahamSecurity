import MahamCore
import MahamFeatures
import SwiftUI

/// Settings > Language: the four languages, each under its own name. Choosing one changes
/// the whole app at once and saves the choice to the user's profile.
struct LanguageScreen: View {
    @State private var model: LanguageSettingsModel?

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamScreen {
            if let model {
                SelectionCard(
                    options: model.options,
                    selection: model.selection,
                    title: { (language: AppLanguage) in language.nativeName },
                    onSelect: { (language: AppLanguage) in
                        Task {
                            await model.select(language)
                        }
                    }
                )
            }
        }
        .navigationTitle(localizer(.changeLanguage))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            model = model ?? makeModel()
        }
    }

    private func makeModel() -> LanguageSettingsModel {
        let appLocalizer: Localizer = app.settings.localizer
        return LanguageSettingsModel(
            languages: app.settings.language,
            session: app.session,
            users: app.userRepository,
            messages: app.messages,
            // The localizer turns the reading direction of the UIKit parts before it
            // stores the language.
            apply: { (language: AppLanguage) in appLocalizer.selectLanguage(language) }
        )
    }
}

/// Settings > Change Password: the current password and the new one twice. Success is
/// confirmed in an alert whose button closes the screen.
struct ChangePasswordScreen: View {
    @State private var model: ChangePasswordModel?

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer

    var body: some View {
        AuthScreen {
            Text(localizer(.changePasswordDesc))
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textSecondary)
                .fixedSize(horizontal: false, vertical: true)
            if let model {
                ChangePasswordForm(model: model)
            }
        }
        .navigationTitle(localizer(.changePasswordScreenTitle))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            model = model ?? ChangePasswordModel(
                users: app.userRepository,
                navigation: app.navigation,
                messages: app.messages
            )
        }
    }
}

private struct ChangePasswordForm: View {
    @Bindable var model: ChangePasswordModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xLarge) {
            fields
            MahamButton(localizer(.continueButtonLabel), systemImage: "arrow.forward", size: .key, isLoading: model.isSubmitting) {
                submit()
            }
        }
        .formCheckFeedback(model.check)
        .mahamDialog(
            localizer(.changePasswordSuccessTitle),
            isPresented: showsCompleted,
            message: localizer(.changePasswordSuccessDescription),
            actions: [
                MahamDialogAction(localizer(.continueButtonLabel)) {
                    model.acknowledgeCompleted()
                }
            ]
        )
    }

    private var fields: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            MahamTextField(
                localizer(.currentPasswordFieldLabel),
                text: $model.currentPassword,
                prompt: localizer(.currentPasswordFieldHint),
                error: localizer.text(model.currentPasswordError),
                isSecure: true,
                maxLength: InputLimits.passwordMaxLength
            )
            .textContentType(.password)
            .formField(ChangePasswordField.current)
            MahamTextField(
                localizer(.newPasswordFieldLabel),
                text: $model.newPassword,
                prompt: localizer(.newPasswordFieldHint),
                error: localizer.text(model.newPasswordError),
                isSecure: true,
                maxLength: InputLimits.passwordMaxLength
            )
            .textContentType(.newPassword)
            .formField(ChangePasswordField.new)
            MahamTextField(
                localizer(.confirmPasswordFieldLabel),
                text: $model.confirmation,
                prompt: localizer(.confirmPasswordFieldHint),
                error: localizer.text(model.confirmationError),
                isSecure: true,
                maxLength: InputLimits.passwordMaxLength
            )
            .textContentType(.newPassword)
            .submitLabel(.done)
            .formField(ChangePasswordField.confirmation)
        }
    }

    /// The alert is open while the model says so. Its only way out is the button, which
    /// tells the model, and the model closes the screen.
    private var showsCompleted: Binding<Bool> {
        Binding(
            get: { model.showsCompleted },
            set: { (_: Bool) in }
        )
    }

    private func submit() {
        KeyboardControl.dismiss()
        Task {
            await model.submit()
        }
    }
}
