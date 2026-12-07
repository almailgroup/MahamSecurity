import Foundation
import MahamCore

/// Who may do what with sites, and the rules of the site form. The server checks the same
/// keys (`siteRouter`): every call needs `site_list`, and each action its own key.
public enum SiteRules {
    public static let list = AccessRule.company(.key(.siteList))
    /// Opening a site from the list (Flutter `canViewDetails`).
    public static let view = AccessRule.company(.key(.siteView))
    /// The add button needs the list key as well, as in the Flutter list.
    public static let add = AccessRule.company(.all([.siteList, .siteAdd]))
    /// The form itself (Flutter `PermissionGuard`).
    public static let addForm = AccessRule.company(.key(.siteAdd))
    /// Changing a site and switching it on or off: the server asks `site_update` for both.
    public static let update = AccessRule.company(.key(.siteUpdate))
    public static let delete = AccessRule.company(.key(.siteDelete))
    public static let changePassword = AccessRule.company(.key(.supervisorSiteChangesPassword))
    /// Seeing the check-in QR code and making a new one: the server sends the key, and
    /// takes a new one, only with `site_qr`.
    public static let qrCode = AccessRule.company(.key(.siteQr))

    public static let nameLimit = 50
    public static let emailLimit = 100
    /// Kilometres, as the server takes them.
    public static let radiusRange: ClosedRange<Double> = 0.001...100

    // MARK: Field rules

    /// Required; 2 to 50 letters, digits, spaces, underscores or hyphens (server
    /// `siteValidator`).
    public static func nameError(_ raw: String) -> DisplayText? {
        let value = InputValidator.dartTrimmed(raw)
        if value.isEmpty { return .key(.errorExtraInputRequired) }
        let length = value.utf16.count
        if length < 2 { return .key(.minimum2CharacterRequired) }
        if length > nameLimit { return .key(.maximumMaxlengthCharactersOnlyAllowed, [String(nameLimit)]) }
        let isValid = value.unicodeScalars.allSatisfy { scalar in
            let category = scalar.properties.generalCategory
            let isLetter = [.uppercaseLetter, .lowercaseLetter, .titlecaseLetter, .modifierLetter, .otherLetter].contains(category)
            let isMark = [.nonspacingMark, .spacingMark, .enclosingMark].contains(category)
            return isLetter || isMark || ("0"..."9").contains(scalar) || scalar.properties.isWhitespace
                || scalar == "_" || scalar == "-"
        }
        return isValid ? nil : .key(.pleaseEnterAValidInput)
    }

    /// Required; an email address of at most 100 characters.
    public static func emailError(_ raw: String) -> DisplayText? {
        if InputValidator.dartTrimmed(raw).isEmpty { return .key(.errorExtraInputRequired) }
        return ProfileRules.emailError(raw)
    }

    /// Required; the national number must have the country's length.
    public static func mobileError(_ number: String, country: Country) -> DisplayText? {
        if number.isEmpty { return .key(.errorExtraInputRequired) }
        return EmployeeRules.mobileError(number, country: country)
    }

    /// Required; a number of kilometres from 0.001 to 100.
    public static func radiusError(_ raw: String) -> DisplayText? {
        let value = InputValidator.dartTrimmed(raw)
        if value.isEmpty { return .key(.errorExtraInputRequired) }
        guard let radius = Double(value), radiusRange.contains(radius) else { return .key(.pleaseEnterAValidInput) }
        return nil
    }

    /// What the radius field keeps of typed text: digits and one point.
    public static func radiusInput(_ text: String) -> String {
        var result = ""
        var hasPoint = false
        for character in text {
            if character.isASCII, character.isNumber {
                result.append(character)
            } else if character == ".", !hasPoint {
                hasPoint = true
                result.append(character)
            }
        }
        return String(result.prefix(10))
    }

    /// A radius as the form and the details show it: without a fraction when it is whole.
    public static func radiusText(_ value: Double) -> String {
        if let whole = Int(exactly: value) { return String(whole) }
        return String(value)
    }
}
