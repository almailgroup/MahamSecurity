import MahamCore
import MahamFeatures
import SwiftUI

/// Sign-in: an email address or mobile number and a password, the way to "forgot
/// password", and the language choice, which is not reachable anywhere else before
/// signing in.
struct SignInScreen: View {
    let flow: AuthFlow

    @Environment(Localizer.self) private var localizer

    var body: some View {
        AuthScreen {
            HStack {
                Spacer(minLength: 0)
                LanguageMenuButton()
            }
            BrandMark()
                .frame(maxWidth: .infinity)
            AuthTitle(title: localizer(.welcome), subtitle: localizer(.signInDesc))
            SignInForm(model: flow.signIn) {
                flow.openForgotPassword()
            }
        }
        .toolbar(.hidden, for: .navigationBar)
    }
}

private struct SignInForm: View {
    @Bindable var model: SignInModel
    let onForgotPassword: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            IdentifierFieldView(field: model.identifier, error: model.identifierError)
                .formField(SignInField.identifier)
            MahamTextField(
                localizer(.passwordFieldLabel),
                text: $model.password,
                prompt: localizer(.passwordFieldHint),
                error: localizer.text(model.passwordError),
                isSecure: true,
                maxLength: InputLimits.passwordMaxLength
            )
            .textContentType(.password)
            .submitLabel(.done)
            .formField(SignInField.password)
            HStack {
                Spacer(minLength: 0)
                MahamButton(localizer(.forgotPassword), kind: .text, action: onForgotPassword)
            }
            MahamButton(localizer(.continueButtonLabel), systemImage: "arrow.forward", size: .key) {
                submit()
            }
        }
        .formCheckFeedback(model.check)
    }

    private func submit() {
        KeyboardControl.dismiss()
        Task {
            await model.submit()
        }
    }
}
