import MahamCore
import MahamFeatures
import SwiftUI

/// The one-time code of the forgot-password flow: four digits, "Continue", and a new code
/// on request once the countdown is over. A right code is confirmed in an alert whose
/// button leads to the new password.
struct OneTimeCodeScreen: View {
    let model: OneTimeCodeModel
    let onContinue: () -> Void

    /// What the field holds. The model keeps digits only; when it drops something that
    /// was typed or pasted, the field is set back to what the model kept.
    @State private var typed: String = ""

    @Environment(Localizer.self) private var localizer
    @Environment(\.scenePhase) private var scenePhase

    var body: some View {
        AuthScreen {
            AuthSymbol(systemName: "ellipsis.bubble.fill")
            heading
            codeField
            MahamButton(localizer(.continueButtonLabel), systemImage: "arrow.forward", size: .key) {
                submit()
            }
            ResendCodeRow(model: model)
        }
        .formCheckFeedback(model.check)
        .navigationBarTitleDisplayMode(.inline)
        .onAppear {
            typed = model.code
        }
        .onChange(of: typed) { oldValue, newValue in
            model.code = newValue
            if model.code != newValue {
                typed = model.code
            }
            // A complete code closes the keyboard, so "Continue" is in view.
            if oldValue.count < InputLimits.oneTimeCodeLength, model.canSubmit {
                KeyboardControl.dismiss()
            }
        }
        .onChange(of: scenePhase) { _, newPhase in
            // The user may have left to read the code; the countdown went on meanwhile.
            if newPhase == .active {
                model.refreshCountdown()
            }
        }
        .mahamDialog(
            localizer(.success),
            isPresented: showsVerified,
            message: localizer(.otpVerifiedSuccessfully),
            actions: [
                MahamDialogAction(localizer(.continueLabel)) {
                    onContinue()
                }
            ]
        )
    }

    private var heading: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            AuthTitle(
                title: localizer(.otpVerificationScreenTitle),
                subtitle: localizer(descriptionKey)
            )
            Text(model.destination)
                .font(MahamFont.bodyStrong)
                .foregroundStyle(MahamColor.textPrimary)
                .fixedSize(horizontal: false, vertical: true)
        }
        .accessibilityElement(children: .combine)
    }

    /// The four boxes, and under them what is missing once "Continue" was tapped too early.
    private var codeField: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            OneTimeCodeField(
                code: $typed,
                length: InputLimits.oneTimeCodeLength,
                label: localizer(.otpVerificationScreenTitle)
            )
            .frame(maxWidth: .infinity)
            if let error = localizer.text(model.codeError) {
                FieldErrorText(text: error)
            }
        }
        .formField(OneTimeCodeFormField.code)
    }

    private var descriptionKey: LKey {
        model.isSentToMobile ? LKey.otpVerificationScreenDescriptionMobile : LKey.otpVerificationScreenDescriptionEmail
    }

    /// The alert is open while the model says so. Its only way out is the button, which
    /// tells the flow, and the flow tells the model.
    private var showsVerified: Binding<Bool> {
        Binding(
            get: { model.showsVerified },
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

/// "Didn't receive code?" with the countdown, or with "Resend Code" once it is over.
private struct ResendCodeRow: View {
    let model: OneTimeCodeModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(spacing: MahamSpacing.xSmall) {
            Text(localizer(.didntReceivedCode))
                .font(MahamFont.label)
                .foregroundStyle(MahamColor.textPrimary)
            if model.canResend {
                MahamButton(localizer(.resendCodeLink), kind: .text) {
                    Task {
                        await model.resend()
                    }
                }
            } else {
                Text(countdownText)
                    .font(MahamFont.label.weight(.semibold))
                    .monospacedDigit()
                    .foregroundStyle(MahamColor.textSecondary)
                    .frame(minHeight: MahamSize.minimumTapTarget)
            }
        }
        .multilineTextAlignment(.center)
        .frame(maxWidth: .infinity)
    }

    /// "Resend in " and "59 seconds" are two strings in the catalog, joined as the Flutter
    /// app joins them.
    private var countdownText: String {
        localizer(.resendIn) + localizer(.resendTimer, model.remainingSecondsText)
    }
}

/// A code typed into separate boxes, one digit each. One text field underneath takes the
/// typing, so the number pad, pasting and the code offered from a received message all
/// work as in any field; the boxes only draw what it holds.
struct OneTimeCodeField: View {
    @Binding var code: String
    let length: Int
    let label: String

    @FocusState private var isFocused: Bool
    @ScaledMetric(relativeTo: .title2) private var boxSize: CGFloat = 52

    var body: some View {
        ZStack {
            TextField("", text: $code)
                .keyboardType(.asciiCapableNumberPad)
                .textContentType(.oneTimeCode)
                .focused($isFocused)
                .foregroundStyle(Color.clear)
                .tint(Color.clear)
                .accessibilityLabel(label)
            boxes
        }
        .contentShape(Rectangle())
        .onTapGesture {
            isFocused = true
        }
    }

    private var boxes: some View {
        HStack(spacing: MahamSpacing.medium) {
            ForEach(0..<length, id: \.self) { (index: Int) in
                box(at: index)
            }
        }
        // A code reads from left to right in every language.
        .environment(\.layoutDirection, .leftToRight)
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }

    private func box(at index: Int) -> some View {
        let digits: [Character] = Array(code)
        let digit: String = index < digits.count ? String(digits[index]) : ""
        let isNext: Bool = isFocused && index == min(digits.count, length - 1)
        return Text(digit)
            .font(MahamFont.title)
            .monospacedDigit()
            .foregroundStyle(MahamColor.textPrimary)
            .frame(width: boxSize, height: boxSize)
            .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.small))
            .overlay {
                RoundedRectangle.mahamRounded(MahamRadius.small)
                    .strokeBorder(borderColor(isFilled: !digit.isEmpty, isNext: isNext), lineWidth: isNext || !digit.isEmpty ? 2 : 1)
            }
    }

    private func borderColor(isFilled: Bool, isNext: Bool) -> Color {
        if isNext { return MahamColor.outlineStrong }
        return isFilled ? MahamColor.brand : MahamColor.outline
    }
}
