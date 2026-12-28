import Foundation

/// What a field lets through as it is typed: the Flutter forms' input formatters. Text that
/// is pasted is cleaned the same way.
public enum InputFilter {
    /// The characters of a person's name the server takes: letters and combining marks of
    /// any script, white space and hyphens (`InputValidator.isPersonName`).
    public static func personName(_ text: String) -> String {
        keep(text, TextRules.isPersonNameScalar)
    }

    /// The digits 0 to 9 only, at most `limit` of them.
    public static func digits(_ text: String, limit: Int? = nil) -> String {
        let digits = keep(text, TextRules.isASCIIDigit)
        guard let limit else { return digits }
        return String(digits.prefix(limit))
    }

    /// Upper case, keeping the letters A to Z, the digits and hyphens: a vehicle number.
    public static func upperCaseCode(_ text: String) -> String {
        keep(text.uppercased()) { TextRules.isASCIIUppercase($0) || TextRules.isASCIIDigit($0) || $0 == "-" }
    }

    /// Upper case, keeping the letters A to Z and the digits: a passport number, which the
    /// server takes without hyphens or spaces (`VisitorIdentityRules`).
    public static func passportNumber(_ text: String) -> String {
        keep(text.uppercased()) { TextRules.isASCIIUppercase($0) || TextRules.isASCIIDigit($0) }
    }

    private static func keep(_ text: String, _ isAllowed: (Unicode.Scalar) -> Bool) -> String {
        String(String.UnicodeScalarView(text.unicodeScalars.filter(isAllowed)))
    }
}
