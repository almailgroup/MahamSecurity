import Foundation

/// A country a mobile number can belong to: its dialling code, the lengths a national number
/// may have there, and the names the picker shows.
public struct Country: Sendable, Hashable, Identifiable {
    /// The two-letter ISO 3166 code, upper case: `KW`.
    public let isoCode: String
    /// The three-letter ISO 3166 code, upper case: `KWT`.
    public let iso3Code: String
    /// The name the Flutter list files the country under. Shown in the languages the list
    /// has no translation for, which are Hindi and Urdu.
    public let name: String
    public let phoneRule: PhoneRule
    public let englishName: String
    public let arabicName: String

    public init(
        isoCode: String,
        iso3Code: String,
        name: String,
        phoneRule: PhoneRule,
        englishName: String,
        arabicName: String
    ) {
        self.isoCode = isoCode
        self.iso3Code = iso3Code
        self.name = name
        self.phoneRule = phoneRule
        self.englishName = englishName
        self.arabicName = arabicName
    }

    /// The short form the list in `CountryList.swift` is written with.
    init(
        _ isoCode: String,
        _ iso3Code: String,
        _ name: String,
        _ dialCode: String,
        _ minLength: Int,
        _ maxLength: Int,
        en englishName: String,
        ar arabicName: String
    ) {
        self.init(
            isoCode: isoCode,
            iso3Code: iso3Code,
            name: name,
            phoneRule: PhoneRule(dialCode: dialCode, minLength: minLength, maxLength: maxLength),
            englishName: englishName,
            arabicName: arabicName
        )
    }

    public var id: String { isoCode }

    /// Digits only, without the plus sign: `965`.
    public var dialCode: String { phoneRule.dialCode }

    /// The name in one of the app's languages, by its code. A language the list has no
    /// translation for gets `name`, as in the Flutter picker.
    public func displayName(languageCode: String) -> String {
        switch languageCode {
        case "en": return englishName
        case "ar": return arabicName
        default: return name
        }
    }

    /// The flag as an emoji, built from the two letters of `isoCode`. Empty when the code
    /// is not two ASCII letters.
    public var flag: String {
        let base: UInt32 = 0x1F1E6
        var scalars = String.UnicodeScalarView()
        for scalar in isoCode.uppercased().unicodeScalars {
            guard TextRules.isASCIIUppercase(scalar),
                  let indicator = Unicode.Scalar(base + scalar.value - 0x41) else { return "" }
            scalars.append(indicator)
        }
        return scalars.count == 2 ? String(scalars) : ""
    }

    /// Whether the picker's search finds this country. The query is trimmed and lower-cased
    /// first; it is then looked for in the lower-cased name and codes and, as typed, in the
    /// translated names. An empty query matches every country.
    public func matches(query: String) -> Bool {
        let needle = TextRules.trim(query).lowercased()
        if needle.isEmpty { return true }
        return name.lowercased().contains(needle)
            || isoCode.lowercased().contains(needle)
            || iso3Code.lowercased().contains(needle)
            || dialCode.lowercased().contains(needle)
            || englishName.contains(needle)
            || arabicName.contains(needle)
    }
}

extension Country {
    /// The country a mobile number field starts with.
    public static let kuwait: Country = country(iso3Code: "KWT") ?? Country(
        "KW", "KWT", "Kuwait", "965", 8, 8, en: "Kuwait", ar: "الكويت"
    )

    public static func country(iso3Code: String) -> Country? {
        let wanted = iso3Code.lowercased()
        return all.first { $0.iso3Code.lowercased() == wanted }
    }

    public static func country(isoCode: String) -> Country? {
        let wanted = isoCode.lowercased()
        return all.first { $0.isoCode.lowercased() == wanted }
    }

    /// The first country in list order with this dialling code (digits only, without the
    /// plus sign), as the Flutter picker's `getCountryByPhoneCode` finds it.
    public static func country(dialCode: String) -> Country? {
        let wanted = dialCode.lowercased()
        return all.first { $0.dialCode.lowercased() == wanted }
    }

    /// The countries the picker lists for a search text, in list order.
    public static func search(_ query: String) -> [Country] {
        all.filter { $0.matches(query: query) }
    }
}
