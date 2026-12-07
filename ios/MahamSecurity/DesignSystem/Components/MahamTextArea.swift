import MahamFeatures
import SwiftUI

/// A text field of several lines, with its label above and an error line below, in the
/// look of `MahamTextField`. It grows with its text up to a few lines and then scrolls.
///
/// ```swift
/// MahamTextArea(localizer(.notes), text: notes, prompt: localizer(.pleaseAddNotes), error: localizer.text(model.noteError), maxLength: 255)
/// ```
struct MahamTextArea: View {
    private let label: String
    @Binding private var text: String
    private let prompt: String?
    private let error: String?
    private let maxLength: Int?
    private let isRequired: Bool

    @FocusState private var isFocused: Bool
    @Environment(\.isEnabled) private var isEnabled

    init(
        _ label: String,
        text: Binding<String>,
        prompt: String? = nil,
        error: String? = nil,
        maxLength: Int? = nil,
        isRequired: Bool = false
    ) {
        self.label = label
        self._text = text
        self.prompt = prompt
        self.error = error
        self.maxLength = maxLength
        self.isRequired = isRequired
    }

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            Text(isRequired ? label + " *" : label)
                .font(MahamFont.fieldLabel)
                .foregroundStyle(MahamColor.textSecondary)
                .accessibilityHidden(true)
            field
            footer
        }
        .onChange(of: text) { _, newValue in
            limitLength(of: newValue)
        }
    }

    private var field: some View {
        TextField(label, text: $text, prompt: prompt.map { (value: String) in Text(value) }, axis: .vertical)
            .lineLimit(4...8)
            .font(MahamFont.body)
            .foregroundStyle(MahamColor.textPrimary)
            .focused($isFocused)
            .accessibilityLabel(label)
            .accessibilityHint(error ?? "")
            .padding(MahamSpacing.normal)
            .frame(minHeight: MahamSize.control, alignment: .topLeading)
            .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.medium))
            .overlay {
                RoundedRectangle.mahamRounded(MahamRadius.medium)
                    .strokeBorder(borderColor, lineWidth: hasError || isFocused ? 2 : 1)
            }
            .opacity(isEnabled ? 1 : 0.5)
    }

    @ViewBuilder
    private var footer: some View {
        HStack(alignment: .firstTextBaseline, spacing: MahamSpacing.small) {
            if let error, !error.isEmpty {
                Text(error)
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.error)
                    .fixedSize(horizontal: false, vertical: true)
            }
            Spacer(minLength: 0)
            if let maxLength {
                Text("\(text.count)/\(maxLength)")
                    .font(MahamFont.caption)
                    .monospacedDigit()
                    .foregroundStyle(MahamColor.textSecondary)
                    .accessibilityHidden(true)
            }
        }
    }

    private var hasError: Bool {
        guard let error else { return false }
        return !error.isEmpty
    }

    private var borderColor: Color {
        if hasError { return MahamColor.error }
        return isFocused ? MahamColor.outlineStrong : MahamColor.outline
    }

    private func limitLength(of value: String) {
        guard let maxLength, value.count > maxLength else { return }
        text = String(value.prefix(maxLength))
    }
}
