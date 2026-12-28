import Foundation
import Testing
@testable import MahamCore

/// A made-up country whose national numbers have 7 to 10 digits, to test both limits.
private let rule = PhoneRule(dialCode: "999", minLength: 7, maxLength: 10)

@Suite("Validation: email address")
struct EmailValidationTests {
    @Test("an empty value is required")
    func required() {
        #expect(InputValidator.email("") == .required)
    }

    @Test("addresses the Flutter pattern accepts",
          arguments: [
            "a@b.com", "a@b.co", "a@b.in", "A@B.COM", "Fahad.Al_Mutairi+work%1-x@mail-1.example.co.in",
            "a@b..com", "a@-.co", "1@2.in", "a@b.CoM", "a@b.com.in",
          ])
    func accepted(value: String) {
        #expect(InputValidator.email(value) == nil)
    }

    @Test("addresses the Flutter pattern refuses",
          arguments: [
            "a@b.org", "a@b.net", "a@b.com.kw", "a@b.comm", "a@b.coin", "a@b.c", "a@b",
            "a@.com", "a@com", "@b.com", "ab.com", "a@@b.com", "a@b@c.com", "a b@c.com",
            "a@b_c.com", "a@b c.com", "a!@b.com", "a@b.com ", " a@b.com", "a@b.com\n",
            "\u{00E4}@b.com", "a@b\u{00E4}.com", "a@b.com.", " ", "@",
          ])
    func refused(value: String) {
        #expect(InputValidator.email(value) == .invalidFormat)
    }
}

@Suite("Validation: email or mobile")
struct EmailOrMobileValidationTests {
    @Test("an empty or blank value is required", arguments: ["", " ", "   ", "\t\n"])
    func required(value: String) {
        #expect(InputValidator.emailOrMobile(value, phoneRule: rule) == .required)
        #expect(InputValidator.emailOrMobile(value, phoneRule: nil) == .required)
    }

    @Test("digits are a mobile number whose length must fit the country",
          arguments: [
            ("123456", EmailOrMobileFailure.invalidMobileFormat),
            ("1234567", nil),
            ("1234567890", nil),
            ("12345678901", .invalidMobileFormat),
            ("  1234567 ", nil),
          ] as [(String, EmailOrMobileFailure?)])
    func mobileLength(value: String, expected: EmailOrMobileFailure?) {
        #expect(InputValidator.emailOrMobile(value, phoneRule: rule) == expected)
    }

    @Test("one leading zero does not count towards the length",
          arguments: [
            ("0123456", EmailOrMobileFailure.invalidMobileFormat),
            ("01234567", nil),
            ("01234567890", nil),
            ("012345678901", .invalidMobileFormat),
            ("00123456", nil),
            ("0012345", .invalidMobileFormat),
          ] as [(String, EmailOrMobileFailure?)])
    func leadingZero(value: String, expected: EmailOrMobileFailure?) {
        #expect(InputValidator.emailOrMobile(value, phoneRule: rule) == expected)
    }

    @Test("a leading minus sign passes the digits-only check and counts as a character, as in the Flutter app")
    func minusSign() {
        #expect(InputValidator.emailOrMobile("-123456", phoneRule: rule) == nil)
        #expect(InputValidator.emailOrMobile("-12345", phoneRule: rule) == .invalidMobileFormat)
        #expect(InputValidator.emailOrMobile("-0123456789", phoneRule: rule) == .invalidMobileFormat)
    }

    @Test("everything that is not digits only must be an email address",
          arguments: ["555 1234567", "+9991234567", "1234567a", "fahad", "fahad@example.org", "١٢٣٤٥٦٧"])
    func notAnEmail(value: String) {
        #expect(InputValidator.emailOrMobile(value, phoneRule: rule) == .invalidEmailFormat)
    }

    @Test("an email address is trimmed before it is checked")
    func email() {
        #expect(InputValidator.emailOrMobile("fahad@example.com", phoneRule: rule) == nil)
        #expect(InputValidator.emailOrMobile("  fahad@example.com ", phoneRule: rule) == nil)
        #expect(InputValidator.emailOrMobile("fahad@example.com", phoneRule: nil) == nil)
    }

    @Test("without a selected country digits are checked as an email address")
    func noCountry() {
        #expect(InputValidator.emailOrMobile("1234567", phoneRule: nil) == .invalidEmailFormat)
    }

    @Test("the same test that validates decides what is sent as a mobile number",
          arguments: [
            ("55512345", true), (" 555 ", true), ("-5", true), ("123\n", true), ("", false),
            ("555 123", false), ("12a", false), ("-", false), ("--1", false), ("1-", false),
            ("+965", false), ("٣٤٥", false), ("1.5", false),
          ])
    func classification(value: String, isMobile: Bool) {
        #expect(InputValidator.isMobileNumber(value) == isMobile)
    }
}

@Suite("Validation: mobile number")
struct MobileValidationTests {
    @Test("an empty or blank value is required", arguments: ["", "  "])
    func required(value: String) {
        #expect(InputValidator.mobile(value, phoneRule: rule) == .required)
    }

    @Test("the length must fit the country, ignoring one leading zero",
          arguments: [
            ("123456", MobileNumberFailure.invalidFormat),
            ("1234567", nil),
            ("1234567890", nil),
            ("12345678901", .invalidFormat),
            ("0123456", .invalidFormat),
            ("01234567890", nil),
            (" 1234567 ", nil),
          ] as [(String, MobileNumberFailure?)])
    func length(value: String, expected: MobileNumberFailure?) {
        #expect(InputValidator.mobile(value, phoneRule: rule) == expected)
    }

    @Test("anything but digits is invalid", arguments: ["12345 67", "+1234567", "abcdefg", "1234567a", "fahad@example.com"])
    func notDigits(value: String) {
        #expect(InputValidator.mobile(value, phoneRule: rule) == .invalidFormat)
    }

    @Test("without a selected country every number is invalid")
    func noCountry() {
        #expect(InputValidator.mobile("1234567", phoneRule: nil) == .invalidFormat)
    }
}

@Suite("Validation: names and free text")
struct NameValidationTests {
    @Test("an empty name is required, a blank one is invalid")
    func emptyAndBlank() {
        #expect(InputValidator.name("") == .required)
        #expect(InputValidator.name("   ") == .invalidFormat)
    }

    @Test("names in any script, with spaces and hyphens, as the server's person-name pattern takes them",
          arguments: [
            "Abdullah Al-Sabah", "Anne-Marie", "Fahad", "Fahad Al Mutairi", "Al-Mutairi", " Fahad ",
            "فهد المطيري", "રમેશ", "राजेश कुमार", "محمّد", "李小龙", "Zoë", "A", "Fahad\u{00A0}Ali",
            "Fahad\nAli", "\u{FEFF}Fahad", "\u{0085}Fahad\u{0085}", "e\u{0301}", "Ali-", "Ali--Hassan",
            "عبد-الله",
          ])
    func accepted(value: String) {
        #expect(InputValidator.name(value) == nil)
    }

    @Test("the server's examples, unchanged: hyphens inside a name, never first")
    func serverExamples() {
        for name in ["Abdullah Al-Sabah", "Anne-Marie"] {
            #expect(InputValidator.isPersonName(name), "\(name)")
        }
        for name in ["-Ali", " -Ali", "---", "Ali2", "O'Brien"] {
            #expect(!InputValidator.isPersonName(name), "\(name)")
            #expect(InputValidator.name(name) == .invalidFormat, "\(name)")
        }
    }

    @Test("a hyphen first, digits, apostrophes, dots and other symbols, and names without a letter",
          arguments: [
            "-Ali", " -Ali", "---", "Ali2", "O'Brien", "Fahad1", "O'Neil", "J. R. R. Tolkien", "Fahad_Ali",
            "Fahad,Ali", "...", ". .", "123", "Fahad😀", "\u{0301}", "Fahad\u{200B}Ali", "A\u{0085}B",
            ".\nA", "Fahad (HR)", "\u{00A0}-Ali", "- Ali", "\n-Ali",
          ])
    func refused(value: String) {
        #expect(InputValidator.name(value) == .invalidFormat)
    }

    @Test("a name keeps letters, marks, spaces and hyphens as it is typed")
    func filter() {
        #expect(InputFilter.personName("Abdullah Al-Sabah") == "Abdullah Al-Sabah")
        #expect(InputFilter.personName("O'Brien 2.") == "OBrien ")
        #expect(InputFilter.personName("محمّد-علي") == "محمّد-علي")
    }

    @Test("free text needs two characters and a letter",
          arguments: [
            ("", RequiredTextFailure.required),
            ("a", .tooShort),
            ("1", .tooShort),
            ("\u{00E9}", .tooShort),
            ("ab", nil),
            ("1a", nil),
            ("e\u{0301}", nil),
            ("Gate 4 - north", nil),
            ("12", .noLetter),
            ("  ", .noLetter),
            ("😀", .noLetter),
            ("#42!", .noLetter),
            ("بوابة", nil),
          ] as [(String, RequiredTextFailure?)])
    func requiredText(value: String, expected: RequiredTextFailure?) {
        #expect(InputValidator.requiredText(value) == expected)
    }
}

@Suite("Validation: passwords")
struct PasswordValidationTests {
    @Test("an existing password only has to be there")
    func existing() {
        #expect(InputValidator.existingPassword("") == .required)
        #expect(InputValidator.existingPassword(" ") == nil)
        #expect(InputValidator.existingPassword("a") == nil)
        #expect(InputValidator.existingPassword("weak") == nil)
    }

    @Test("an empty new password is required")
    func required() {
        #expect(InputValidator.newPassword("") == .required)
    }

    @Test("eight characters with an upper-case letter, a lower-case letter, a digit and a symbol",
          arguments: [
            "Abcdef1!", "1!aBcdef", " Abcde1!", "Abcdefghijklmnop1!xy", "Aa1!😀😀", "Aa1!عربي",
            String(repeating: "Aa1!", count: 75),
          ])
    func accepted(value: String) {
        #expect(InputValidator.newPassword(value) == nil)
    }

    @Test("each of the listed symbols counts", arguments: Array("!@#$%^&*_,.?\u{2019}:;\""))
    func symbols(symbol: Character) {
        #expect(InputValidator.newPassword("Abcdef1\(symbol)") == nil)
    }

    @Test("other symbols do not count", arguments: Array("-'()+=~/\\<>[]{}| `\u{2018}"))
    func otherSymbols(symbol: Character) {
        #expect(InputValidator.newPassword("Abcdef1\(symbol)") == .invalidPattern)
    }

    @Test("passwords that miss a part of the pattern",
          arguments: [
            "Abcde1!", "abcdef1!", "ABCDEF1!", "Abcdefg!", "Abcdefg1", "Abcdefg!٣", "\u{00C9}bcdef1!",
            "ABCDEF1!\u{00E9}", "Aa1!😀", "Abcdef1!\n", "Abc\ndef1!", "Abcdef1!\r", "Abc\u{2028}def1!",
            "        ", "12345678",
          ])
    func refused(value: String) {
        #expect(InputValidator.newPassword(value) == .invalidPattern)
    }

    @Test("the change-password screen also refuses the current password")
    func sameAsCurrent() {
        #expect(InputValidator.newPassword("Abcdef1!", current: "Abcdef1!") == .sameAsCurrent)
        #expect(InputValidator.newPassword("Abcdef1!", current: "Abcdef1?") == nil)
        #expect(InputValidator.newPassword("Abcdef1!", current: "") == nil)
        #expect(InputValidator.newPassword("Abcd\u{00E9}f1!", current: "Abcde\u{0301}f1!") == nil)
        #expect(InputValidator.newPassword("weak", current: "weak") == .invalidPattern)
        #expect(InputValidator.newPassword("", current: "") == .required)
    }

    @Test("the confirmation must be there and must match exactly")
    func confirmation() {
        #expect(InputValidator.confirmPassword("", matching: "Abcdef1!") == .required)
        #expect(InputValidator.confirmPassword("", matching: "") == .required)
        #expect(InputValidator.confirmPassword("Abcdef1!", matching: "Abcdef1!") == nil)
        #expect(InputValidator.confirmPassword("abcdef1!", matching: "Abcdef1!") == .mismatch)
        #expect(InputValidator.confirmPassword("Abcdef1! ", matching: "Abcdef1!") == .mismatch)
        #expect(InputValidator.confirmPassword("Abcdef1!", matching: "") == .mismatch)
        #expect(InputValidator.confirmPassword("Abcd\u{00E9}f1!", matching: "Abcde\u{0301}f1!") == .mismatch)
    }

    @Test("the field limits are the Flutter ones")
    func limits() {
        #expect(InputLimits.passwordMaxLength == 20)
        #expect(InputLimits.oneTimeCodeLength == 4)
        #expect(InputLimits.authenticatorCodeLength == 6)
    }
}

@Suite("Validation: codes")
struct CodeValidationTests {
    @Test("a one-time code needs at least four characters",
          arguments: [
            ("", OneTimeCodeFailure.required),
            ("1", .invalidLength),
            ("123", .invalidLength),
            ("1234", nil),
            ("12345", nil),
            ("0000", nil),
          ] as [(String, OneTimeCodeFailure?)])
    func oneTimeCode(value: String, expected: OneTimeCodeFailure?) {
        #expect(InputValidator.oneTimeCode(value) == expected)
    }

    @Test("an authenticator code has exactly six characters after trimming",
          arguments: [
            ("", AuthenticatorCodeFailure.required),
            ("   ", .required),
            ("1", .tooShort),
            ("12345", .tooShort),
            ("123456", nil),
            (" 123456 ", nil),
            ("1234567", .tooLong),
          ] as [(String, AuthenticatorCodeFailure?)])
    func authenticatorCode(value: String, expected: AuthenticatorCodeFailure?) {
        #expect(InputValidator.authenticatorCode(value) == expected)
    }
}

@Suite("Validation: text primitives")
struct TextRulesTests {
    @Test("trimming removes what Dart's trim removes, and nothing else")
    func trim() {
        let dartWhitespace = "\t\n\u{000B}\u{000C}\r \u{0085}\u{00A0}\u{1680}\u{2000}\u{200A}\u{2028}\u{2029}\u{202F}\u{205F}\u{3000}\u{FEFF}"

        #expect(TextRules.trim(dartWhitespace + "a b" + dartWhitespace) == "a b")
        #expect(TextRules.trim(dartWhitespace) == "")
        #expect(TextRules.trim("") == "")
        #expect(TextRules.trim("\u{200B}a\u{200B}") == "\u{200B}a\u{200B}")
        #expect(TextRules.trim("\u{180E}a") == "\u{180E}a")
        #expect(TextRules.trim("a") == "a")
    }

    @Test("digits-only is the Flutter pattern, end of input included")
    func isOnlyDigits() {
        #expect(TextRules.isOnlyDigits("0"))
        #expect(TextRules.isOnlyDigits("-0"))
        #expect(TextRules.isOnlyDigits("0123456789"))
        #expect(!TextRules.isOnlyDigits(""))
        #expect(!TextRules.isOnlyDigits("-"))
        #expect(!TextRules.isOnlyDigits("123\n"))
        #expect(!TextRules.isOnlyDigits(" 123"))
        #expect(!TextRules.isOnlyDigits("12.3"))
        #expect(!TextRules.isOnlyDigits("１２３"))
    }

    @Test("lengths count UTF-16 code units, as Dart does")
    func length() {
        #expect(TextRules.length("") == 0)
        #expect(TextRules.length("abc") == 3)
        #expect(TextRules.length("😀") == 2)
        #expect(TextRules.length("e\u{0301}") == 2)
    }
}

@Suite("Validation: localization keys")
struct ValidationLocalizationKeyTests {
    /// The keys the generated catalog declares, read from its source: MahamCore cannot import
    /// the feature target the catalog lives in.
    static func catalogKeys() throws -> Set<String> {
        let catalog = URL(fileURLWithPath: #filePath)
            .deletingLastPathComponent()
            .deletingLastPathComponent()
            .deletingLastPathComponent()
            .deletingLastPathComponent()
            .appendingPathComponent("Sources/MahamFeatures/Localization/LKey+Generated.swift")
        let source = try String(contentsOf: catalog, encoding: .utf8)
        var keys: Set<String> = []
        for piece in source.components(separatedBy: "LKey(\"").dropFirst() {
            if let end = piece.firstIndex(of: "\"") {
                keys.insert(String(piece[..<end]))
            }
        }
        return keys
    }

    static func keys<Failure: ValidationFailure>(of type: Failure.Type) -> [String?] {
        Array(type.allCases).map(\.localizationKey)
    }

    @Test("each failure names the string the Flutter app shows")
    func keysPerFailure() {
        #expect(Self.keys(of: EmailAddressFailure.self) == ["errorEmailAddressRequired", "errorEmailAddressInvalidFormat"])
        #expect(Self.keys(of: EmailOrMobileFailure.self) == [
            "errorEmailMobileRequired", "errorMobileInvalidFormat", "errorEmailAddressInvalidFormat",
        ])
        #expect(Self.keys(of: MobileNumberFailure.self) == ["pleaseEnterMobileNumber", "errorMobileInvalidFormat"])
        #expect(Self.keys(of: NameFailure.self) == ["errorExtraInputRequired", "errorInvalidFullName"])
        #expect(Self.keys(of: RequiredTextFailure.self) == [
            "errorExtraInputRequired", "minimum2CharacterRequired", "pleaseEnterAValidInput",
        ])
        #expect(Self.keys(of: ExistingPasswordFailure.self) == ["errorPasswordRequired"])
        #expect(Self.keys(of: NewPasswordFailure.self) == [
            "errorPasswordRequired", "errorPasswordInvalidPattern", "errorNewPasswordSameAsCurrent",
        ])
        #expect(Self.keys(of: ConfirmPasswordFailure.self) == ["errorConfirmPasswordRequired", "errorConfirmPasswordNotMatch"])
        #expect(Self.keys(of: OneTimeCodeFailure.self) == [nil, nil])
        #expect(Self.keys(of: AuthenticatorCodeFailure.self) == [
            "pleaseEnterVerificationCode", "pleaseEnterValidVerificationCode", nil,
        ])
    }

    @Test("every key named here exists in the generated catalog")
    func keysExist() throws {
        let catalog = try Self.catalogKeys()
        try #require(catalog.count > 2_000)
        var named: [String?] = ["thisUserHasNotLoggedInThroughTheApp"]
        named += Self.keys(of: EmailAddressFailure.self)
        named += Self.keys(of: EmailOrMobileFailure.self)
        named += Self.keys(of: MobileNumberFailure.self)
        named += Self.keys(of: NameFailure.self)
        named += Self.keys(of: RequiredTextFailure.self)
        named += Self.keys(of: ExistingPasswordFailure.self)
        named += Self.keys(of: NewPasswordFailure.self)
        named += Self.keys(of: ConfirmPasswordFailure.self)
        named += Self.keys(of: AuthenticatorCodeFailure.self)
        named += AccountType.allCases.map(\.localizationKey)

        let missing = named.compactMap { $0 }.filter { !catalog.contains($0) }

        #expect(missing.isEmpty, "Not in LKey+Generated.swift: \(missing)")
    }
}
