import MahamFeatures
import SwiftUI
import UIKit

/// Turning two-factor authentication on, in four steps: get the authenticator app, scan
/// the QR code, keep the backup key, confirm with a code. The steps and what each one
/// asks of the server are `TwoFactorSetupModel`'s.
struct TwoFactorSetupScreen: View {
    @State private var model: TwoFactorSetupModel?

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer

    var body: some View {
        ZStack {
            MahamBackground()
            if let model {
                TwoFactorSetupContent(model: model)
            }
        }
        .navigationTitle(localizer(.enable2faAuthentication))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            model = model ?? TwoFactorSetupModel(
                session: app.session,
                navigation: app.navigation,
                users: app.userRepository,
                messages: app.messages,
                clipboard: SystemClipboard()
            )
        }
    }
}

private struct TwoFactorSetupContent: View {
    let model: TwoFactorSetupModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(spacing: 0) {
            TwoFactorStepIndicator(current: model.step) { (step: TwoFactorSetupModel.Step) in
                model.jump(to: step)
            }
            .padding(.horizontal, MahamSpacing.normal)
            .padding(.vertical, MahamSpacing.medium)
            ScrollView {
                stepContent
                    .padding(MahamSpacing.large)
                    .frame(maxWidth: MahamSize.readableWidth)
                    .frame(maxWidth: .infinity)
            }
            .scrollDismissesKeyboard(.interactively)
        }
        .safeAreaInset(edge: .bottom) {
            TwoFactorStepButtons(model: model)
                .padding(.horizontal, MahamSpacing.large)
                .padding(.vertical, MahamSpacing.medium)
        }
        .mahamDialog(
            localizer(.twoFactorAuthenticatorHasBeenSetUpSuccessfully),
            isPresented: showsCompleted,
            message: localizer(.youHaveSuccessfullyEnabledTwoFactorAuthenticatorForYourAccount),
            actions: [
                MahamDialogAction(localizer(.continueLabel)) {
                    model.acknowledgeCompleted()
                }
            ]
        )
    }

    @ViewBuilder
    private var stepContent: some View {
        switch model.step {
        case .downloadApp:
            DownloadAppStep()
        case .scanCode:
            ScanCodeStep(model: model)
        case .backupKey:
            BackupKeyStep(model: model)
        case .verify:
            VerifyCodeStep(model: model)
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
}

/// The four steps in a row. The steps already passed can be tapped to go back.
private struct TwoFactorStepIndicator: View {
    let current: TwoFactorSetupModel.Step
    let onSelect: (TwoFactorSetupModel.Step) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        HStack(alignment: .top, spacing: MahamSpacing.small) {
            ForEach(TwoFactorSetupModel.Step.allCases) { (step: TwoFactorSetupModel.Step) in
                Button {
                    onSelect(step)
                } label: {
                    stepLabel(step)
                }
                .buttonStyle(.plain)
                // Not `disabled`, which would dim the current step as well.
                .allowsHitTesting(step.rawValue < current.rawValue)
                .accessibilityAddTraits(step == current ? .isSelected : [])
            }
        }
    }

    private func stepLabel(_ step: TwoFactorSetupModel.Step) -> some View {
        let isReached: Bool = step.rawValue <= current.rawValue
        return VStack(spacing: MahamSpacing.xSmall) {
            Text(String(step.rawValue))
                .font(MahamFont.label)
                .monospacedDigit()
                // The circle does not grow with the text size.
                .lineLimit(1)
                .minimumScaleFactor(0.5)
                .foregroundStyle(isReached ? MahamColor.onBrand : MahamColor.textSecondary)
                .frame(width: 32, height: 32)
                .background(isReached ? MahamColor.brand : MahamColor.surfaceMuted, in: Circle())
            Text(localizer(step.title))
                .font(MahamFont.caption)
                .foregroundStyle(step == current ? MahamColor.textPrimary : MahamColor.textSecondary)
                .multilineTextAlignment(.center)
                .fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: .infinity)
        .frame(minHeight: MahamSize.minimumTapTarget)
        .contentShape(Rectangle())
    }
}

private struct TwoFactorStepButtons: View {
    let model: TwoFactorSetupModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        HStack(spacing: MahamSpacing.normal) {
            if model.canGoBack {
                MahamButton(localizer(.previous), kind: .secondary) {
                    model.previous()
                }
            }
            if model.isLastStep {
                MahamButton(localizer(submitTitle), systemImage: "checkmark", size: .key, isLoading: model.isSubmitting) {
                    submit()
                }
            } else {
                MahamButton(localizer(.next), systemImage: "arrow.forward") {
                    model.next()
                }
            }
        }
    }

    private var submitTitle: LKey {
        model.isSubmitting ? .verifying : .submit
    }

    private func submit() {
        KeyboardControl.dismiss()
        Task {
            await model.submit()
        }
    }
}

private struct StepText: View {
    let text: String
    var isLead: Bool = false

    var body: some View {
        Text(text)
            .font(isLead ? MahamFont.bodyStrong : MahamFont.body)
            .foregroundStyle(MahamColor.textPrimary)
            .multilineTextAlignment(.center)
            .fixedSize(horizontal: false, vertical: true)
            .frame(maxWidth: .infinity)
    }
}

private struct DownloadAppStep: View {
    @Environment(Localizer.self) private var localizer
    @Environment(\.openURL) private var openURL

    var body: some View {
        VStack(spacing: MahamSpacing.normal) {
            StateSymbol(systemName: "lock.shield.fill", tone: .info)
            StepText(text: localizer(.downloadAndInstallTheGoogleAuthenticatorApp))
            MahamButton(localizer(.downloadOnTheAppStore), systemImage: "arrow.down.app", kind: .secondary) {
                if let url = TwoFactorSetupModel.authenticatorAppURL {
                    openURL(url)
                }
            }
        }
    }
}

private struct ScanCodeStep: View {
    let model: TwoFactorSetupModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(spacing: MahamSpacing.normal) {
            StepText(text: localizer(.scanThisQrCodeInTheGoogleAuthenticatorApp), isLead: true)
            qrCode
            if !model.isLoadingSecret, !model.hasSecret {
                MahamButton(localizer(.retry), kind: .text) {
                    Task {
                        await model.loadSecret()
                    }
                }
            }
            StepText(text: localizer(.ifYouAreUnableToScanTheQrCodePlease))
            SecretKeyTile(model: model)
        }
    }

    /// The QR code on white, whatever the appearance: a scanner needs dark on light.
    private var qrCode: some View {
        ZStack {
            RoundedRectangle.mahamRounded(MahamRadius.medium)
                .fill(Color.white)
            if model.isLoadingSecret {
                ProgressView()
                    .controlSize(.large)
                    .tint(Color.gray)
            } else if let data = model.qrCodeImage, let image = UIImage(data: data) {
                Image(uiImage: image)
                    .interpolation(.none)
                    .resizable()
                    .scaledToFit()
                    .padding(MahamSpacing.small)
                    .accessibilityLabel(localizer(.scanQrCode))
            } else {
                Image(systemName: "qrcode")
                    .font(.system(size: 64))
                    .foregroundStyle(Color.gray)
                    .accessibilityHidden(true)
            }
        }
        .frame(width: 216, height: 216)
        .overlay {
            RoundedRectangle.mahamRounded(MahamRadius.medium)
                .strokeBorder(MahamColor.outline, lineWidth: 1)
        }
    }
}

private struct BackupKeyStep: View {
    let model: TwoFactorSetupModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(spacing: MahamSpacing.normal) {
            StepText(text: localizer(.pleaseSaveThisKeyOnPaperThisKeyWillAllow), isLead: true)
            StateSymbol(systemName: "key.fill", tone: .pending)
            StepText(text: localizer(.resettingYourGoogleAuthenticationRequiresOpeningASupportTicketAnd))
            SecretKeyTile(model: model)
        }
    }
}

/// The key of the authenticator secret, with a button that copies it.
private struct SecretKeyTile: View {
    let model: TwoFactorSetupModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        HStack(spacing: MahamSpacing.medium) {
            if model.isLoadingSecret {
                ProgressView()
                    .frame(maxWidth: .infinity)
            } else {
                Text(model.secret)
                    .font(.system(.body, design: .monospaced))
                    .foregroundStyle(MahamColor.textPrimary)
                    .textSelection(.enabled)
                    .fixedSize(horizontal: false, vertical: true)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    // The key is Latin letters and digits in every language.
                    .environment(\.layoutDirection, .leftToRight)
            }
            Button {
                model.copySecret()
            } label: {
                Image(systemName: "doc.on.doc")
                    .font(MahamFont.body)
                    .foregroundStyle(MahamColor.brand)
                    .frame(width: MahamSize.minimumTapTarget, height: MahamSize.minimumTapTarget)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .disabled(!model.hasSecret)
            .accessibilityLabel(localizer(.copy))
        }
        .padding(.leading, MahamSpacing.normal)
        .padding(.trailing, MahamSpacing.xSmall)
        .padding(.vertical, MahamSpacing.xSmall)
        .frame(minHeight: MahamSize.control)
        .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.medium))
    }
}

private struct VerifyCodeStep: View {
    let model: TwoFactorSetupModel

    /// What the field shows. The model keeps digits only; when it drops something that
    /// was typed or pasted, the field is set back to what the model kept.
    @State private var typed: String = ""

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.large) {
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
        }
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
}
