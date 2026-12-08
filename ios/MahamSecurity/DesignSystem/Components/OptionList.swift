import MahamFeatures
import SwiftUI

/// One choice of a searchable option list.
struct OptionChoice: Identifiable, Hashable {
    let id: String
    let label: String
}

/// A searchable list to choose one option from, pushed by a `NavigationLink`. It goes back
/// when a choice is made. Every row is at least 64 points tall and tappable across its
/// width. With `allowsClearing` a chosen option can be taken back with a "Clear" button.
struct OptionListScreen: View {
    let title: String
    let options: [OptionChoice]
    let selectedID: String?
    let emptyTitle: String
    var allowsClearing: Bool = false
    let onSelect: (String?) -> Void

    @State private var query: String = ""

    @Environment(\.dismiss) private var dismiss
    @Environment(Localizer.self) private var localizer

    var body: some View {
        List {
            if allowsClearing && selectedID != nil {
                MahamButton(localizer(.clear), systemImage: "xmark.circle", kind: .secondary, size: .compact) {
                    choose(nil)
                }
                .listRowSeparator(.hidden)
            }
            ForEach(results) { (option: OptionChoice) in
                Button {
                    choose(option.id)
                } label: {
                    row(option)
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(option.id == selectedID ? .isSelected : [])
            }
        }
        .listStyle(.plain)
        .overlay {
            if results.isEmpty {
                EmptyStateView(title: emptyTitle)
            }
        }
        .searchable(
            text: $query,
            placement: .navigationBarDrawer(displayMode: .always),
            prompt: Text(localizer(.search))
        )
        .autocorrectionDisabled()
        .navigationTitle(title)
        .navigationBarTitleDisplayMode(.inline)
    }

    private var results: [OptionChoice] {
        let needle: String = query.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !needle.isEmpty else { return options }
        return options.filter { (option: OptionChoice) in
            option.label.localizedCaseInsensitiveContains(needle)
        }
    }

    private func row(_ option: OptionChoice) -> some View {
        HStack(spacing: MahamSpacing.medium) {
            Text(option.label)
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textPrimary)
                .multilineTextAlignment(.leading)
                .frame(maxWidth: .infinity, alignment: .leading)
            Image(systemName: "checkmark")
                .font(MahamFont.bodyStrong)
                .foregroundStyle(MahamColor.brand)
                .opacity(option.id == selectedID ? 1 : 0)
                .accessibilityHidden(true)
        }
        .frame(minHeight: MahamSize.listRow)
        .contentShape(Rectangle())
    }

    private func choose(_ id: String?) {
        onSelect(id)
        dismiss()
    }
}

/// The value of a field that opens a list or a menu, or its placeholder, in the shape of
/// a text field.
struct FieldValueLabel: View {
    let text: String?
    let placeholder: String
    var systemImage: String = "chevron.forward"
    var isEnabled: Bool = true

    var body: some View {
        HStack(spacing: MahamSpacing.small) {
            Text(text ?? placeholder)
                .font(MahamFont.body)
                .foregroundStyle(text == nil ? MahamColor.textSecondary : MahamColor.textPrimary)
                .multilineTextAlignment(.leading)
                .frame(maxWidth: .infinity, alignment: .leading)
            if isEnabled {
                Image(systemName: systemImage)
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
                    .accessibilityHidden(true)
            }
        }
        .padding(.horizontal, MahamSpacing.normal)
        .padding(.vertical, MahamSpacing.small)
        .frame(minHeight: MahamSize.control)
        .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.medium))
        .opacity(isEnabled ? 1 : 0.6)
        .contentShape(Rectangle())
    }
}

/// The value of a field that has a single option: it is chosen already, so it reads as
/// plain text in the field's shape, with no arrow and nothing to open. Not greyed out:
/// nothing is wrong, there is simply nothing to choose.
struct FixedFieldValue: View {
    let text: String

    var body: some View {
        Text(text)
            .font(MahamFont.body)
            .foregroundStyle(MahamColor.textPrimary)
            .multilineTextAlignment(.leading)
            .fixedSize(horizontal: false, vertical: true)
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.horizontal, MahamSpacing.normal)
            .padding(.vertical, MahamSpacing.small)
            .frame(minHeight: MahamSize.control)
            .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.medium))
            .accessibilityElement(children: .combine)
    }
}
