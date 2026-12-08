import MahamFeatures
import SwiftUI

/// The two-factor step of a sign-in: the six-digit code of the authenticator app. Going
/// back cancels the attempt.
struct TwoFactorScreen: View {
    let model: TwoFactorModel

    /// What the field shows. The model keeps digits only; when it drops something that
    /// was typed or pasted, the field is set back to what the model kept.
    @State private var typed: String = ""

    @Environment(Localizer.self) private var localizer

    var body: some View {
        AuthScreen {
            Text(localizer(.pleaseEnterTheVerificationCodeFromYourGoogleAuthenticatorApp))
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textPrimary)
                .fixedSize(horizontal: false, vertical: true)
            MahamTextField(
                localizer(.enterVerificationCode),
                text: $typed,
                error: localizer.text(model.codeError)
            )
            .keyboardType(.asciiCapableNumberPad)
            .textContentType(.oneTimeCode)
            .formField(TwoFactorField.code)
            MahamButton(localizer(.verify), systemImage: "checkmark.shield", size: .key) {
                submit()
            }
        }
        .formCheckFeedback(model.check)
        .navigationTitle(localizer(.twoFactorAuthentication))
        .navigationBarTitleDisplayMode(.inline)
        .onAppear {
            typed = model.code
        }
        .onChange(of: typed) { _, newValue in
            model.code = newValue
            if model.code != newValue {
                typed = model.code
            }
        }
    }

    private func submit() {
        KeyboardControl.dismiss()
        Task {
            await model.submit()
        }
    }
}
