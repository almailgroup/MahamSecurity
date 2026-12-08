import SwiftUI

// A phone number reads left to right in every language, as times do. In Arabic and Urdu
// the plus sign, the dialling code and the groups of digits would otherwise each take the
// direction of the line, so `+965 55512345` would read `55512345 965+`.
//
// - A line that shows a number, such as a card's phone line: `.phoneNumberLayout()`.
// - A `MahamTextField` for a number with its `CountryCodeButton`: `.phoneNumberField()`.
//   Only the box turns left to right; its label and its error keep the reading direction.
// - A number that is the value of a label and value row (`InfoRow`): the row keeps the
//   reading direction and the value is isolated with `DirectionalText.leftToRight`.

extension View {
    /// Lays out a line that shows a phone number left to right.
    ///
    /// ```swift
    /// SiteLine(text: mobile, systemImage: "phone")
    ///     .phoneNumberLayout()
    /// ```
    func phoneNumberLayout() -> some View {
        environment(\.layoutDirection, .leftToRight)
    }

    /// Lays out the box of a `MahamTextField` that takes a phone number left to right: the
    /// country code, then the number. `isOn` follows a field that takes either an email
    /// address or a number.
    ///
    /// ```swift
    /// MahamTextField(localizer(.mobileNumber), text: $model.number) {
    ///     CountryCodeButton(country: model.country) { showsCountries = true }
    /// }
    /// .phoneNumberField()
    /// ```
    func phoneNumberField(_ isOn: Bool = true) -> some View {
        environment(\.isPhoneNumberField, isOn)
    }
}

private struct PhoneNumberFieldKey: EnvironmentKey {
    static let defaultValue: Bool = false
}

extension EnvironmentValues {
    /// Set by `phoneNumberField()`; read by `MahamTextField`.
    var isPhoneNumberField: Bool {
        get { self[PhoneNumberFieldKey.self] }
        set { self[PhoneNumberFieldKey.self] = newValue }
    }
}
