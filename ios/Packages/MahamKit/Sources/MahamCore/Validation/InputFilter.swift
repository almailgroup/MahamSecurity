import Foundation

/// What a field lets through as it is typed: the Flutter forms' input formatters. Text that
/// is pasted is cleaned the same way.
public enum InputFilter {
    /// Letters and combining marks of any script, white space and dots (Flutter
    /// `FilteringTextInputFormatter.deny(RegExp(r'[^\p{L}\p{M}\s.]', unicode: true))`).
    public static func personName(_ text: String) -> String {
        keep(text) { TextRules.isLetter($0) || TextRules.isMark($0) || TextRules.isRegexWhitespace($0) || $0 == "." }
    }

    /// The digits 0 to 9 only, at most `limit` of them.
    public static func digits(_ text: String, limit: Int? = nil) -> String {
        let digits = keep(text, TextRules.isASCIIDigit)
        guard let limit else { return digits }
        return String(digits.prefix(limit))
    }

    /// Upper case, keeping the letters A to Z, the digits and hyphens: a passport number
    /// or a vehicle number.
    public static func upperCaseCode(_ text: String) -> String {
        keep(text.uppercased()) { TextRules.isASCIIUppercase($0) || TextRules.isASCIIDigit($0) || $0 == "-" }
    }

    private static func keep(_ text: String, _ isAllowed: (Unicode.Scalar) -> Bool) -> String {
        String(String.UnicodeScalarView(text.unicodeScalars.filter(isAllowed)))
    }
}
