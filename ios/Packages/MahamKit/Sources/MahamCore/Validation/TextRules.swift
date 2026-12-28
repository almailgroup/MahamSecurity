import Foundation

/// The text primitives the Flutter validators are built from, reproduced scalar by scalar.
///
/// They are written out by hand instead of with a regular-expression engine because the
/// engines disagree at the edges that matter here: in Dart `$` matches only at the very end
/// of the input, `\d` and `[A-Z]` are ASCII only, and lengths count UTF-16 code units.
enum TextRules {
    /// What Dart's `String.trim()` removes. It is the Unicode `White_Space` set plus the
    /// byte-order mark, which is not the same set as Foundation's `whitespacesAndNewlines`.
    static func isDartWhitespace(_ scalar: Unicode.Scalar) -> Bool {
        switch scalar.value {
        case 0x0009...0x000D, 0x0020, 0x0085, 0x00A0, 0x1680, 0x2000...0x200A,
             0x2028, 0x2029, 0x202F, 0x205F, 0x3000, 0xFEFF:
            return true
        default:
            return false
        }
    }

    /// `\s` in a Dart regular expression: the same as `trim()` without U+0085.
    static func isRegexWhitespace(_ scalar: Unicode.Scalar) -> Bool {
        scalar.value != 0x0085 && isDartWhitespace(scalar)
    }

    /// The characters `.` does not match in a Dart regular expression.
    static func isLineTerminator(_ scalar: Unicode.Scalar) -> Bool {
        switch scalar.value {
        case 0x000A, 0x000D, 0x2028, 0x2029: return true
        default: return false
        }
    }

    static func trim(_ text: String) -> String {
        let scalars = text.unicodeScalars
        guard let first = scalars.firstIndex(where: { !isDartWhitespace($0) }),
              let last = scalars.lastIndex(where: { !isDartWhitespace($0) }) else {
            return ""
        }
        return String(scalars[first...last])
    }

    /// The length Dart reports for a string.
    static func length(_ text: String) -> Int {
        text.utf16.count
    }

    /// Equality as Dart and the server see it, code unit by code unit. Swift's own `==`
    /// treats a precomposed letter and its decomposed form as equal, and the server would
    /// then refuse the confirmation the app had accepted.
    static func isIdentical(_ first: String, _ second: String) -> Bool {
        first.utf16.elementsEqual(second.utf16)
    }

    static func isASCIIDigit(_ scalar: Unicode.Scalar) -> Bool {
        (0x30...0x39).contains(scalar.value)
    }

    static func isASCIIUppercase(_ scalar: Unicode.Scalar) -> Bool {
        (0x41...0x5A).contains(scalar.value)
    }

    static func isASCIILowercase(_ scalar: Unicode.Scalar) -> Bool {
        (0x61...0x7A).contains(scalar.value)
    }

    static func isASCIIAlphanumeric(_ scalar: Unicode.Scalar) -> Bool {
        isASCIIDigit(scalar) || isASCIIUppercase(scalar) || isASCIILowercase(scalar)
    }

    /// `\p{L}`.
    static func isLetter(_ scalar: Unicode.Scalar) -> Bool {
        switch scalar.properties.generalCategory {
        case .uppercaseLetter, .lowercaseLetter, .titlecaseLetter, .modifierLetter, .otherLetter:
            return true
        default:
            return false
        }
    }

    /// `\p{M}`: the combining marks that Indic and Arabic names are written with.
    static func isMark(_ scalar: Unicode.Scalar) -> Bool {
        switch scalar.properties.generalCategory {
        case .nonspacingMark, .spacingMark, .enclosingMark: return true
        default: return false
        }
    }

    /// Flutter's `isOnlyDigit`, the pattern `^-?[0-9]+$`. The optional minus sign is part of
    /// the Flutter rule and is kept: this function decides whether typed text is treated as a
    /// mobile number or as an email address, and both apps must decide alike.
    static func isOnlyDigits(_ text: String) -> Bool {
        var scalars = text.unicodeScalars[...]
        if scalars.first == "-" {
            scalars.removeFirst()
        }
        return !scalars.isEmpty && scalars.allSatisfy { isASCIIDigit($0) }
    }

    /// A character the server's person-name pattern takes: `[\p{L}\p{M}\s-]`.
    static func isPersonNameScalar(_ scalar: Unicode.Scalar) -> Bool {
        isLetter(scalar) || isMark(scalar) || isRegexWhitespace(scalar) || scalar == "-"
    }

    /// Flutter's `hasAtleastOneLetter`.
    static func containsLetter(_ text: String) -> Bool {
        text.unicodeScalars.contains { isLetter($0) }
    }
}
