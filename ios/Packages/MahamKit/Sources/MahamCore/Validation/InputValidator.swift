import Foundation

/// The dialling code of a country and the lengths a national number may have there, from the
/// country list of the Flutter app's country picker.
public struct PhoneRule: Sendable, Hashable {
    /// Digits only, without the plus sign: `965` for Kuwait.
    public let dialCode: String
    public let minLength: Int
    public let maxLength: Int

    public init(dialCode: String, minLength: Int, maxLength: Int) {
        self.dialCode = dialCode
        self.minLength = minLength
        self.maxLength = maxLength
    }
}

/// Field limits that are not validation failures: the fields simply stop accepting input.
public enum InputLimits {
    /// Every password field stops at 20 characters, which is also the server's maximum.
    public static let passwordMaxLength = 20
    /// The code sent by SMS or email. The field accepts digits only.
    public static let oneTimeCodeLength = 4
    /// The code of an authenticator app. The field accepts digits only.
    public static let authenticatorCodeLength = 6
}

/// The validation rules of the Flutter app's form inputs. Each function returns nil for an
/// acceptable value and the first failure otherwise, in the order the Flutter validators
/// check.
public enum InputValidator {
    // MARK: Email and mobile

    /// The value is checked as typed, without trimming, as `EmailAddressInput` does.
    public static func email(_ value: String) -> EmailAddressFailure? {
        if value.isEmpty { return .required }
        return isEmailAddress(value) ? nil : .invalidFormat
    }

    /// The sign-in and forgot-password field. Text made of digits only is a mobile number
    /// when a country is selected; everything else must be an email address.
    public static func emailOrMobile(_ value: String, phoneRule: PhoneRule?) -> EmailOrMobileFailure? {
        let trimmed = TextRules.trim(value)
        if trimmed.isEmpty { return .required }
        if let phoneRule, TextRules.isOnlyDigits(trimmed) {
            return hasNationalNumberLength(trimmed, phoneRule) ? nil : .invalidMobileFormat
        }
        return isEmailAddress(trimmed) ? nil : .invalidEmailFormat
    }

    public static func mobile(_ value: String, phoneRule: PhoneRule?) -> MobileNumberFailure? {
        let trimmed = TextRules.trim(value)
        if trimmed.isEmpty { return .required }
        guard let phoneRule, TextRules.isOnlyDigits(trimmed) else { return .invalidFormat }
        return hasNationalNumberLength(trimmed, phoneRule) ? nil : .invalidFormat
    }

    /// Whether the sign-in screens send this input as a mobile number (`type` 1) or as an
    /// email address (`type` 2).
    public static func isMobileNumber(_ value: String) -> Bool {
        TextRules.isOnlyDigits(TextRules.trim(value))
    }

    // MARK: Names and free text

    /// A person's name as the server takes it (`isPersonName`).
    public static func name(_ value: String) -> NameFailure? {
        // Emptiness is checked before trimming, so a value of spaces only is "invalid", not
        // "required", as in the Flutter app.
        if value.isEmpty { return .required }
        return isPersonName(TextRules.trim(value)) ? nil : .invalidFormat
    }

    public static func requiredText(_ value: String) -> RequiredTextFailure? {
        if value.isEmpty { return .required }
        if TextRules.length(value) < 2 { return .tooShort }
        return TextRules.containsLetter(value) ? nil : .noLetter
    }

    // MARK: Passwords

    /// A password that already exists: the sign-in password and the current password.
    public static func existingPassword(_ value: String) -> ExistingPasswordFailure? {
        value.isEmpty ? .required : nil
    }

    /// A password being set: at least 8 characters with an upper-case letter, a lower-case
    /// letter, a digit and one of the listed symbols.
    public static func newPassword(_ value: String) -> NewPasswordFailure? {
        if value.isEmpty { return .required }
        return matchesPasswordPattern(value) ? nil : .invalidPattern
    }

    /// The new-password field of the change-password screen, which also refuses the current
    /// password once both fields have text.
    public static func newPassword(_ value: String, current: String) -> NewPasswordFailure? {
        if let failure = newPassword(value) { return failure }
        return !current.isEmpty && TextRules.isIdentical(value, current) ? .sameAsCurrent : nil
    }

    public static func confirmPassword(_ value: String, matching password: String) -> ConfirmPasswordFailure? {
        if value.isEmpty { return .required }
        return TextRules.isIdentical(value, password) ? nil : .mismatch
    }

    // MARK: Codes

    /// The code sent by SMS or email. The Flutter rule is "not empty and at least four
    /// characters"; the field itself takes exactly four digits.
    public static func oneTimeCode(_ value: String) -> OneTimeCodeFailure? {
        if value.isEmpty { return .required }
        return TextRules.length(value) < InputLimits.oneTimeCodeLength ? .invalidLength : nil
    }

    /// The code of an authenticator app, trimmed before it is checked and before it is sent.
    public static func authenticatorCode(_ value: String) -> AuthenticatorCodeFailure? {
        let length = TextRules.length(TextRules.trim(value))
        if length == 0 { return .required }
        if length < InputLimits.authenticatorCodeLength { return .tooShort }
        return length > InputLimits.authenticatorCodeLength ? .tooLong : nil
    }

    // MARK: Patterns

    private static let emailLocalSymbols = Set("._%+-".unicodeScalars)
    private static let emailDomainSymbols = Set(".-".unicodeScalars)
    // Only these three endings are accepted, so an address such as name@company.org or
    // name@company.com.kw is refused. That is the Flutter rule.
    private static let emailEndings = [".com", ".co", ".in"]
    // The seventh symbol is U+2019, the typographic apostrophe, not the ASCII one.
    private static let passwordSymbols = Set("!@#$%^&*_,.?\u{2019}:;\"".unicodeScalars)

    /// The Flutter pattern `^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.(com|co|in)$`, ignoring case.
    static func isEmailAddress(_ text: String) -> Bool {
        let scalars = Array(text.unicodeScalars)
        guard let at = scalars.firstIndex(of: "@") else { return false }
        let local = scalars[..<at]
        let domain = scalars[(at + 1)...]
        guard !local.isEmpty,
              local.allSatisfy({ TextRules.isASCIIAlphanumeric($0) || emailLocalSymbols.contains($0) }),
              domain.allSatisfy({ TextRules.isASCIIAlphanumeric($0) || emailDomainSymbols.contains($0) })
        else { return false }
        let lowered = String(String.UnicodeScalarView(domain)).lowercased()
        // The part before the ending needs at least one character.
        return emailEndings.contains { lowered.hasSuffix($0) && lowered.count > $0.count }
    }

    /// The server's `PERSON_NAME_PATTERN`, `^(?!\s*-)(?=.*\p{L})[\p{L}\p{M}\s-]+$` with the
    /// `u` flag: letters and combining marks of any script, white space and hyphens, at least
    /// one letter, and no hyphen before the first other character. Every person's name the
    /// app sends is checked with it: the owner, staff, employees, site supervisors, visitors
    /// and bank account holders.
    public static func isPersonName(_ text: String) -> Bool {
        let scalars = text.unicodeScalars
        guard !scalars.isEmpty else { return false }
        let allowed = scalars.allSatisfy { TextRules.isPersonNameScalar($0) }
        // `(?!\s*-)`: the first character that is not white space is not a hyphen.
        let startsWithHyphen = scalars.first { !TextRules.isRegexWhitespace($0) } == "-"
        // The look-ahead does not cross a line break, so the letter must be on the first line.
        let firstLine = scalars.prefix { !TextRules.isLineTerminator($0) }
        return allowed && !startsWithHyphen && firstLine.contains { TextRules.isLetter($0) }
    }

    /// The Flutter pattern
    /// `^.*(?=.{8,255})((?=.*[!@#$%^&*_,.?’:;"]))(?=.*\d)((?=.*[A-Z]))((?=.*[a-z])).*$`.
    /// Its upper bound of 255 never refuses anything; the field's own limit does.
    static func matchesPasswordPattern(_ text: String) -> Bool {
        let scalars = text.unicodeScalars
        return TextRules.length(text) >= 8
            && !scalars.contains { TextRules.isLineTerminator($0) }
            && scalars.contains { passwordSymbols.contains($0) }
            && scalars.contains { TextRules.isASCIIDigit($0) }
            && scalars.contains { TextRules.isASCIIUppercase($0) }
            && scalars.contains { TextRules.isASCIILowercase($0) }
    }

    private static func hasNationalNumberLength(_ digits: String, _ rule: PhoneRule) -> Bool {
        // One leading zero (the trunk prefix) does not count towards the length.
        let significant = digits.hasPrefix("0") ? digits.dropFirst() : Substring(digits)
        let length = significant.utf16.count
        return length >= rule.minLength && length <= rule.maxLength
    }
}
