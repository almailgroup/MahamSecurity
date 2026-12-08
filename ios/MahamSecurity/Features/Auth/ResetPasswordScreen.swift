import MahamCore
import MahamFeatures
import SwiftUI

/// Reset password: the new password, twice. Success is confirmed in an alert whose button
/// leads back to sign-in.
struct ResetPasswordScreen: View {
    @Bindable var model: ResetPasswordModel
    let onFinished: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        AuthScreen {
            BrandMark()
                .frame(maxWidth: .infinity)
            AuthTitle(
                title: localizer(.resetPasswordScreenTitle),
                subtitle: localizer(.resetPasswordDesc)
            )
            fields
            MahamButton(localizer(.continueButtonLabel), systemImage: "arrow.forward", size: .key) {
                submit()
            }
        }
        .formCheckFeedback(model.check)
        .navigationBarTitleDisplayMode(.inline)
        .mahamDialog(
            localizer(.resetPasswordSuccessTitle),
            isPresented: showsCompleted,
            message: localizer(.resetPasswordSuccessDescription),
            actions: [
                MahamDialogAction(localizer(.continueLoginButtonLabel)) {
                    onFinished()
                }
            ]
        )
    }

    private var fields: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            MahamTextField(
                localizer(.passwordFieldLabel),
                text: $model.password,
                prompt: localizer(.passwordFieldHint),
                error: localizer.text(model.passwordError),
                isSecure: true,
                maxLength: InputLimits.passwordMaxLength
            )
            .formField(ResetPasswordField.password)
            MahamTextField(
                localizer(.confirmPasswordFieldLabel),
                text: $model.confirmation,
                prompt: localizer(.confirmPasswordFieldHint),
                error: localizer.text(model.confirmationError),
                isSecure: true,
                maxLength: InputLimits.passwordMaxLength
            )
            .submitLabel(.done)
            .formField(ResetPasswordField.confirmation)
        }
    }

    /// The alert is open while the model says so. Its only way out is the button, which
    /// tells the flow, and the flow tells the model.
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
