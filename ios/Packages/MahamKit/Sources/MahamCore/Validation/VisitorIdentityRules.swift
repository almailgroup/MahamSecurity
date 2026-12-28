import Foundation

/// The server's rules for a visitor's identity (`visitorValidator.ts`), shared by the visitor
/// form and the one-tap check-out: a civil ID of twelve digits, a passport number of seven
/// to ten letters or digits, and one or two pictures with each number that is sent.
public enum VisitorIdentityRules {
    public static let civilIDLength = 12
    public static let passportLengths = 7...10
    /// The pictures of a number, stored ones included (`.min(1).max(2)`).
    public static let imageCount = 1...2

    /// `/^\d{12}$/` on the trimmed text.
    public static func isCivilID(_ text: String) -> Bool {
        let scalars = text.unicodeScalars
        return scalars.count == civilIDLength && scalars.allSatisfy(TextRules.isASCIIDigit)
    }

    /// `/^[A-Za-z0-9]+$/` of seven to ten characters on the trimmed text: no hyphens, no
    /// spaces.
    public static func isPassportNumber(_ text: String) -> Bool {
        let scalars = text.unicodeScalars
        return passportLengths.contains(scalars.count) && scalars.allSatisfy(isPassportScalar)
    }

    /// Only letters A to Z and digits.
    public static func hasPassportCharactersOnly(_ text: String) -> Bool {
        text.unicodeScalars.allSatisfy(isPassportScalar)
    }

    static func isPassportScalar(_ scalar: Unicode.Scalar) -> Bool {
        TextRules.isASCIIDigit(scalar) || ("a"..."z").contains(scalar) || ("A"..."Z").contains(scalar)
    }
}
