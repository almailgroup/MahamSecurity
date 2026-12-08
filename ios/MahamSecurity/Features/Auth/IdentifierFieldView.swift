import MahamCore
import MahamFeatures
import SwiftUI

/// The "email or mobile number" field of the sign-in and forgot-password screens.
///
/// What stands before the text follows what is typed: nothing while the field is empty,
/// the country with its dialling code for digits, an envelope for anything else. The
/// country opens the country picker.
struct IdentifierFieldView: View {
    @Bindable var field: IdentifierField
    /// The message under the field, from the form's model: the field's own after an edit,
    /// or after a tap on the form's button.
    let error: DisplayText?

    @State private var showsCountries: Bool = false

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamTextField(
            localizer(.emailMobileTitle),
            text: $field.text,
            prompt: localizer(.emailPhoneNumberHint),
            error: localizer.text(error),
            systemImage: field.kind == .email ? "envelope" : nil
        ) {
            if field.kind == .mobile {
                CountryCodeButton(country: field.country) {
                    showsCountries = true
                }
            }
        }
        .keyboardType(.emailAddress)
        .textContentType(.username)
        .textInputAutocapitalization(.never)
        .autocorrectionDisabled()
        .phoneNumberField(field.kind == .mobile)
        .sheet(isPresented: $showsCountries) {
            CountryPickerSheet(selection: field.country) { (country: Country) in
                field.select(country)
                showsCountries = false
            }
        }
    }
}

/// The country of a mobile number inside its field: flag, dialling code, and a chevron
/// that says it can be changed.
struct CountryCodeButton: View {
    let country: Country
    let action: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        Button(action: action) {
            HStack(spacing: MahamSpacing.xSmall) {
                Text(country.flag)
                Text(country.dialCodeText)
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
                Image(systemName: "chevron.down")
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
            }
            .frame(minHeight: MahamSize.minimumTapTarget)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(localizer(.country))
        .accessibilityValue(spokenValue)
    }

    private var spokenValue: String {
        let name: String = country.displayName(languageCode: localizer.language.code)
        return "\(name) \(country.dialCodeText)"
    }
}
