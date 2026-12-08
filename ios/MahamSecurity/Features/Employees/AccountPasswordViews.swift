import MahamCore
import MahamFeatures
import SwiftUI

extension View {
    /// The two-factor step before another account's password is set: the message that
    /// leads to the setup when the user has none, or the sheet that asks for the code.
    func accountPasswordGate(_ gate: AccountPasswordGate) -> some View {
        modifier(AccountPasswordGateModifier(gate: gate))
    }
}

private struct AccountPasswordGateModifier: ViewModifier {
    let gate: AccountPasswordGate

    @Environment(Localizer.self) private var localizer

    func body(content: Content) -> some View {
        content
            .mahamDialog(
                localizer(.twoFactorAuthentication),
                isPresented: needsTwoFactor,
                message: localizer(.employeeChangePasswordRequires2faMessage),
                actions: [
                    MahamDialogAction(localizer(.continueLabel)) {
                        gate.openTwoFactorSetup()
                    },
                    MahamDialogAction.cancel {
                        gate.cancel()
                    }
                ]
            )
            .sheet(isPresented: asksCode) {
                AccountPasswordCodeSheet(gate: gate)
            }
    }

    /// Open while the model says so; closing it any other way ends the flow.
    private var needsTwoFactor: Binding<Bool> {
        Binding(
            get: { gate.step == .needsTwoFactor },
            set: { (isShown: Bool) in
                if !isShown, gate.step == .needsTwoFactor {
                    gate.cancel()
                }
            }
        )
    }

    private var asksCode: Binding<Bool> {
        Binding(
            get: { gate.step == .askingCode },
            set: { (isShown: Bool) in
                if !isShown, gate.step == .askingCode {
                    gate.cancel()
                }
            }
        )
    }
}

/// "Verify your identity": the code from the user's authenticator app.
private struct AccountPasswordCodeSheet: View {
    let gate: AccountPasswordGate

    /// What the field shows. The model keeps six digits only; when it drops something
    /// that was typed or pasted, the field is set back to what the model kept.
    @State private var typed: String = ""

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamSheet(localizer(.verifyIdentityForEmployeePasswordTitle)) {
            VStack(alignment: .leading, spacing: MahamSpacing.large) {
                Text(localizer(.pleaseEnterTheVerificationCodeFromYourGoogleAuthenticatorApp))
                    .font(MahamFont.body)
                    .foregroundStyle(MahamColor.textPrimary)
                    .fixedSize(horizontal: false, vertical: true)
                MahamTextField(localizer(.enterVerificationCode), text: $typed, error: localizer.text(gate.codeError))
                    .keyboardType(.asciiCapableNumberPad)
                    .textContentType(.oneTimeCode)
                    .formField(AccountPasswordField.code)
                MahamButton(localizer(.verify), systemImage: "checkmark.shield", size: .key, isLoading: gate.isVerifying) {
                    KeyboardControl.dismiss()
                    Task {
                        await gate.verify()
                    }
                }
                .disabled(!gate.isVerifyAvailable)
            }
            .formCheckFeedback(gate.check)
        }
        .onAppear {
            typed = gate.code
        }
        .onChange(of: typed) { _, newValue in
            gate.code = newValue
            if gate.code != newValue {
                typed = gate.code
            }
        }
    }
}

/// "Change Password" for another account of the company: the new password twice. Success
/// is confirmed in an alert whose button closes the screen.
struct AccountPasswordResetScreen: View {
    let arguments: AccountPasswordResetArguments

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: AccountPasswordResetModel?

    var body: some View {
        Group {
            if let model {
                AccountPasswordResetForm(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.changePasswordScreenTitle))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeAccountPasswordResetModel(arguments: arguments)
            }
        }
    }
}

private struct AccountPasswordResetForm: View {
    @Bindable var model: AccountPasswordResetModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamScreen(spacing: MahamSpacing.xLarge) {
            Text(localizer(model.description))
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textSecondary)
                .fixedSize(horizontal: false, vertical: true)
            fields
            MahamButton(localizer(.continueButtonLabel), systemImage: "arrow.forward", size: .key, isLoading: model.isSubmitting) {
                submit()
            }
            .disabled(model.isSubmitting)
        }
        .scrollDismissesKeyboard(.interactively)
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
                localizer(.newPasswordFieldLabel),
                text: $model.newPassword,
                prompt: localizer(.newPasswordFieldHint),
                error: localizer.text(model.newPasswordError),
                isSecure: true,
                maxLength: InputLimits.passwordMaxLength
            )
            .textContentType(.newPassword)
            .formField(AccountPasswordField.newPassword)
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
            .onSubmit(submit)
            .formField(AccountPasswordField.confirmation)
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
