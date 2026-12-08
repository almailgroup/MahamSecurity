import MahamFeatures
import SwiftUI

/// A text field with its label above (17 point) and a helper or error line below. The
/// field is at least 56 points tall and a tap anywhere on it starts typing.
///
/// ```swift
/// MahamTextField(localizer(.email), text: $model.email, error: localizer.text(model.emailError))
///     .keyboardType(.emailAddress)
///     .textContentType(.username)
///     .textInputAutocapitalization(.never)
///
/// MahamTextField(localizer(.password), text: $model.password, isSecure: true, maxLength: InputLimits.passwordMaxLength)
///     .textContentType(.password)
/// ```
///
/// Keyboard, content type, capitalisation, submit label and `onSubmit` are set with the
/// standard modifiers on this view; they reach the field inside. An error replaces the
/// helper text and turns the border red. The password variant adds the show/hide button.
///
/// A control that belongs in front of the text, such as the country of a mobile number,
/// goes in the trailing `leading` closure. A phone number's box reads left to right in
/// every language with `phoneNumberField()`:
///
/// ```swift
/// MahamTextField(localizer(.mobileNumber), text: $model.number) {
///     CountryCodeButton(country: model.country) { showsCountries = true }
/// }
/// .phoneNumberField()
/// ```
struct MahamTextField<Leading: View>: View {
    private let label: String
    @Binding private var text: String
    private let prompt: String?
    private let helper: String?
    private let error: String?
    private let systemImage: String?
    private let isSecure: Bool
    private let maxLength: Int?
    private let leading: Leading

    @State private var isRevealed: Bool = false
    @FocusState private var isFocused: Bool
    @Environment(\.isEnabled) private var isEnabled
    @Environment(\.layoutDirection) private var layoutDirection
    @Environment(\.isPhoneNumberField) private var isPhoneNumberField
    @Environment(Localizer.self) private var localizer

    init(
        _ label: String,
        text: Binding<String>,
        prompt: String? = nil,
        helper: String? = nil,
        error: String? = nil,
        systemImage: String? = nil,
        isSecure: Bool = false,
        maxLength: Int? = nil,
        @ViewBuilder leading: () -> Leading
    ) {
        self.label = label
        self._text = text
        self.prompt = prompt
        self.helper = helper
        self.error = error
        self.systemImage = systemImage
        self.isSecure = isSecure
        self.maxLength = maxLength
        self.leading = leading()
    }

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            Text(label)
                .font(MahamFont.fieldLabel)
                .foregroundStyle(MahamColor.textSecondary)
                .accessibilityHidden(true)
            fieldRow
                .environment(\.layoutDirection, isPhoneNumberField ? .leftToRight : layoutDirection)
            if let footnote {
                Text(footnote)
                    .font(MahamFont.caption)
                    .foregroundStyle(hasError ? MahamColor.error : MahamColor.textSecondary)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
        .onChange(of: text) { _, newValue in
            limitLength(of: newValue)
        }
    }

    private var fieldRow: some View {
        HStack(spacing: MahamSpacing.medium) {
            if let systemImage {
                Image(systemName: systemImage)
                    .foregroundStyle(hasError ? MahamColor.error : MahamColor.textSecondary)
                    .accessibilityHidden(true)
            }
            leading
            input
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textPrimary)
                .focused($isFocused)
                .accessibilityLabel(label)
                .accessibilityHint(footnote ?? "")
            if isSecure {
                revealButton
            }
        }
        .padding(.horizontal, MahamSpacing.normal)
        .frame(minHeight: MahamSize.control)
        .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.medium))
        .overlay {
            RoundedRectangle.mahamRounded(MahamRadius.medium)
                .strokeBorder(borderColor, lineWidth: hasError || isFocused ? 2 : 1)
        }
        .opacity(isEnabled ? 1 : 0.5)
        .contentShape(Rectangle())
        .onTapGesture {
            isFocused = true
        }
    }

    @ViewBuilder
    private var input: some View {
        if isSecure && !isRevealed {
            SecureField(label, text: $text, prompt: promptText)
        } else {
            TextField(label, text: $text, prompt: promptText)
        }
    }

    private var revealButton: some View {
        MahamIconButton(localizer(revealLabel), systemImage: isRevealed ? "eye.slash" : "eye", style: .plain) {
            toggleReveal()
        }
    }

    private var revealLabel: LKey {
        isRevealed ? LKey.hidePassword : LKey.showPassword
    }

    private var promptText: Text? {
        guard let prompt else { return nil }
        return Text(prompt)
    }

    private var hasError: Bool {
        guard let error else { return false }
        return !error.isEmpty
    }

    private var footnote: String? {
        if hasError { return error }
        guard let helper, !helper.isEmpty else { return nil }
        return helper
    }

    private var borderColor: Color {
        if hasError { return MahamColor.error }
        return isFocused ? MahamColor.outlineStrong : MahamColor.outline
    }

    private func limitLength(of value: String) {
        guard let maxLength, value.count > maxLength else { return }
        text = String(value.prefix(maxLength))
    }

    /// Showing or hiding the password swaps the field underneath, which would drop the
    /// keyboard; the focus is given back on the next turn of the run loop.
    private func toggleReveal() {
        let wasFocused: Bool = isFocused
        isRevealed.toggle()
        guard wasFocused else { return }
        DispatchQueue.main.async {
            isFocused = true
        }
    }
}

extension MahamTextField where Leading == EmptyView {
    init(
        _ label: String,
        text: Binding<String>,
        prompt: String? = nil,
        helper: String? = nil,
        error: String? = nil,
        systemImage: String? = nil,
        isSecure: Bool = false,
        maxLength: Int? = nil
    ) {
        self.init(
            label,
            text: text,
            prompt: prompt,
            helper: helper,
            error: error,
            systemImage: systemImage,
            isSecure: isSecure,
            maxLength: maxLength,
            leading: { EmptyView() }
        )
    }
}
