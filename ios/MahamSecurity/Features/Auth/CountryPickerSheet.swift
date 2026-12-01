import MahamCore
import MahamFeatures
import SwiftUI

/// The list of countries for a mobile number, with a search by name or code. Choosing a
/// country reports it; the presenting screen closes the sheet.
struct CountryPickerSheet: View {
    let selection: Country
    let onSelect: (Country) -> Void

    @State private var query: String = ""

    @Environment(\.dismiss) private var dismiss
    @Environment(Localizer.self) private var localizer

    var body: some View {
        NavigationStack {
            List {
                ForEach(results) { (country: Country) in
                    CountryRow(
                        country: country,
                        name: country.displayName(languageCode: localizer.language.code),
                        isSelected: country == selection
                    ) {
                        onSelect(country)
                    }
                }
            }
            .listStyle(.plain)
            .overlay {
                if results.isEmpty {
                    EmptyStateView(title: localizer(.noDataFound))
                }
            }
            .searchable(
                text: $query,
                placement: .navigationBarDrawer(displayMode: .always),
                prompt: Text(localizer(.searchCountryByNameOrCode))
            )
            .autocorrectionDisabled()
            .navigationTitle(localizer(.country))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button {
                        dismiss()
                    } label: {
                        Image(systemName: "xmark")
                    }
                    .accessibilityLabel(localizer(.close))
                }
            }
        }
    }

    private var results: [Country] {
        Country.search(query)
    }
}

private struct CountryRow: View {
    let country: Country
    let name: String
    let isSelected: Bool
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack(spacing: MahamSpacing.medium) {
                Text(country.flag)
                    .font(MahamFont.heading)
                    .accessibilityHidden(true)
                Text(name)
                    .font(MahamFont.body)
                    .foregroundStyle(MahamColor.textPrimary)
                    .multilineTextAlignment(.leading)
                Spacer(minLength: MahamSpacing.small)
                Text(country.dialCodeText)
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.textSecondary)
                Image(systemName: "checkmark")
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.brand)
                    .opacity(isSelected ? 1 : 0)
                    .accessibilityHidden(true)
            }
            .frame(minHeight: MahamSize.minimumTapTarget)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(isSelected ? .isSelected : [])
    }
}
