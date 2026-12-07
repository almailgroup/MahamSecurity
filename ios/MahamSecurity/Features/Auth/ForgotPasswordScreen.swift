import MahamFeatures
import SwiftUI

/// Forgot password: the email address or mobile number of the account. "Continue" asks
/// the server to send a one-time code there.
struct ForgotPasswordScreen: View {
    let model: ForgotPasswordModel
    let onSubmit: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        AuthScreen {
            AuthSymbol(systemName: "key.fill")
            AuthTitle(
                title: localizer(.forgotPasswordScreenTitle),
                subtitle: localizer(.forgotPasswordScreenDescription)
            )
            IdentifierFieldView(field: model.identifier)
                .submitLabel(.done)
            MahamButton(localizer(.continueButtonLabel), systemImage: "arrow.forward", size: .key) {
                KeyboardControl.dismiss()
                onSubmit()
            }
            .disabled(!model.canSubmit)
        }
        .navigationBarTitleDisplayMode(.inline)
    }
}
