import MahamCore
import MahamFeatures
import SwiftUI

/// Changing the email address or mobile number: the code sent to the current one, the
/// new one, and the code sent to the new one. A verified change is confirmed, then handed
/// back to the profile form.
struct CredentialChangeSheet: View {
    let model: CredentialChangeModel
    let onFinished: () -> Void

    @Environment(\.dismiss) private var dismiss
    @Environment(\.scenePhase) private var scenePhase
    @Environment(Localizer.self) private var localizer

    var body: some View {
        NavigationStack {
            ScrollView {
                step
                    .padding(MahamSpacing.normal)
                    .frame(maxWidth: MahamSize.readableWidth)
                    .frame(maxWidth: .infinity)
            }
            .scrollDismissesKeyboard(.interactively)
            .background { MahamBackground() }
            .navigationTitle(title)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    MahamToolbarButton(localizer(.close), systemImage: "xmark") {
                        dismiss()
                    }
                }
            }
        }
        .interactiveDismissDisabled(model.isBusy)
        .overlay {
            if model.isBusy {
                BlockingLoaderView()
            }
        }
        .onChange(of: scenePhase) { _, newPhase in
            if newPhase == .active {
                model.refreshCountdown()
            }
        }
        .mahamDialog(
            localizer(.success),
            isPresented: isVerified,
            message: localizer(.otpVerifiedSuccessfully),
            actions: [
                MahamDialogAction(localizer(.continueLabel)) {
                    onFinished()
                }
            ]
        )
    }

    @ViewBuilder
    private var step: some View {
        switch model.step {
        case .verifyCurrent, .verifyNew:
            CredentialCodeView(model: model)
        case .enterNew:
            NewCredentialStep(model: model)
        }
    }

    private var title: String {
        if model.step == .enterNew {
            return localizer(model.kind == .mobile ? .mobileNumber : .emailAddress)
        }
        return localizer(.otpVerificationScreenTitle)
    }

    /// Open while a verified change waits to be confirmed. Its only way out is the button.
    private var isVerified: Binding<Bool> {
        Binding(
            get: { model.result != nil },
            set: { (_: Bool) in }
        )
    }
}

/// Four digits sent to the current or the new credential, "Verify", and a new code once
/// the minute is over.
private struct CredentialCodeView: View {
    let model: CredentialChangeModel

    @State private var typed: String = ""
    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xLarge) {
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                Text(localizer(.otpVerificationScreenTitle))
                    .font(MahamFont.title)
                    .foregroundStyle(MahamColor.textPrimary)
                    .accessibilityAddTraits(.isHeader)
                Text(description)
                    .font(MahamFont.body)
                    .foregroundStyle(MahamColor.textSecondary)
                    .fixedSize(horizontal: false, vertical: true)
            }
            VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                OneTimeCodeField(code: $typed, length: InputLimits.oneTimeCodeLength, label: localizer(.otpVerificationScreenTitle))
                    .frame(maxWidth: .infinity)
                if let codeError = localizer.text(model.codeError) {
                    FieldErrorText(text: codeError)
                }
            }
            .formField(CredentialChangeModel.Field.code)
            MahamButton(localizer(.verify), systemImage: "checkmark.shield", size: .key, isLoading: model.isBusy) {
                KeyboardControl.dismiss()
                Task {
                    await model.verify()
                }
            }
            .disabled(!model.isVerifyAvailable)
            resendRow
        }
        .formCheckFeedback(model.check)
        .onAppear {
            typed = model.code
        }
        .onChange(of: typed) { _, newValue in
            model.code = newValue
            if model.code != newValue {
                typed = model.code
            }
        }
        .onChange(of: model.step) { _, _ in
            typed = model.code
        }
    }

    /// The new value is named once its code was sent.
    private var description: String {
        let text: String = localizer(model.kind == .mobile ? .otpVerificationScreenDescriptionMobile : .otpVerificationScreenDescriptionEmail)
        guard model.step == .verifyNew else { return text }
        return text + " " + DirectionalText.leftToRight(model.newValue)
    }

    private var resendRow: some View {
        VStack(spacing: MahamSpacing.xSmall) {
            Text(localizer(.didntReceivedCode))
                .font(MahamFont.label)
                .foregroundStyle(MahamColor.textPrimary)
            if model.remainingSeconds == 0 {
                MahamButton(localizer(.resendCodeLink), kind: .text) {
                    Task {
                        await model.resend()
                    }
                }
                .disabled(!model.canResend)
            } else {
                Text(localizer(.resendIn) + localizer(.resendTimer, model.remainingSecondsText))
                    .font(MahamFont.label.weight(.semibold))
                    .monospacedDigit()
                    .foregroundStyle(MahamColor.textSecondary)
                    .frame(minHeight: MahamSize.minimumTapTarget)
            }
        }
        .multilineTextAlignment(.center)
        .frame(maxWidth: .infinity)
    }
}

/// The new email address, or the new number with its country.
private struct NewCredentialStep: View {
    @Bindable var model: CredentialChangeModel

    @Environment(Localizer.self) private var localizer
    @State private var choosesCountry: Bool = false

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xLarge) {
            Text(localizer(model.kind == .mobile ? .pleaseEnterYourMobileNumberYouWillReceiveA6digit : .pleaseEnterEmailAddress))
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textSecondary)
                .fixedSize(horizontal: false, vertical: true)
            field
                .formField(CredentialChangeModel.Field.newValue)
            MahamButton(localizer(.continueButtonLabel), systemImage: "arrow.forward", size: .key, isLoading: model.isBusy) {
                KeyboardControl.dismiss()
                Task {
                    await model.submitNew()
                }
            }
            .disabled(!model.isSubmitNewAvailable)
        }
        .formCheckFeedback(model.check)
        .sheet(isPresented: $choosesCountry) {
            CountryPickerSheet(selection: model.country) { (country: Country) in
                model.select(country)
                choosesCountry = false
            }
        }
    }

    @ViewBuilder
    private var field: some View {
        switch model.kind {
        case .mobile:
            MahamTextField(
                localizer(.mobileNumber),
                text: $model.number,
                prompt: localizer(.pleaseEnterMobileNumber),
                error: localizer.text(model.newValueError)
            ) {
                CountryCodeButton(country: model.country) {
                    choosesCountry = true
                }
            }
            .keyboardType(.numberPad)
            .textContentType(.telephoneNumber)
            .phoneNumberField()
        case .email:
            MahamTextField(
                localizer(.emailAddress),
                text: $model.email,
                prompt: localizer(.enterYourEmailAddress),
                error: localizer.text(model.newValueError)
            )
            .keyboardType(.emailAddress)
            .textContentType(.emailAddress)
            .textInputAutocapitalization(.never)
            .autocorrectionDisabled()
        }
    }
}
