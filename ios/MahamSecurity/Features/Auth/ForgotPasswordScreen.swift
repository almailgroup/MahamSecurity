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
            IdentifierFieldView(field: model.identifier, error: model.identifierError)
                .submitLabel(.done)
                .formField(ForgotPasswordField.identifier)
            MahamButton(localizer(.continueButtonLabel), systemImage: "arrow.forward", size: .key) {
                KeyboardControl.dismiss()
                onSubmit()
            }
        }
        .formCheckFeedback(model.check)
        .navigationBarTitleDisplayMode(.inline)
    }
}
