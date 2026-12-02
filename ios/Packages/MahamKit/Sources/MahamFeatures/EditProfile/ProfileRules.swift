import Foundation
import MahamCore

/// Tells whether a picture shows a face. The app's own profile pictures must.
public protocol FaceDetector: Sendable {
    /// - Parameter imageData: A JPEG or PNG picture.
    func containsFace(in imageData: Data) async -> Bool
}

/// The fields of the profile form that can show a message.
public enum ProfileField: String, Sendable, Hashable, CaseIterable {
    case name
    case email
    case mobile
    case dateOfBirth
    case height
    case weight
    case qualification
    case experience
    case civilID
    case civilIDExpiryDate
    case passportNumber
    case passportExpiryDate
    case drivingLicence
    case drivingLicenceExpiryDate
}

/// The rules of the profile form (Flutter `validateEditProfileFields` and the helpers next
/// to it). Every field is optional; a value that is entered must be right.
public enum ProfileRules {
    /// 2 to 50 letters of any alphabet, with spaces.
    public static func nameError(_ raw: String) -> DisplayText? {
        let value = InputValidator.dartTrimmed(raw)
        guard !value.isEmpty else { return nil }
        let length = value.utf16.count
        if length < 2 { return .key(.nameMin) }
        if length > 50 { return .key(.nameMax) }
        let onlyLetters = value.unicodeScalars.allSatisfy { scalar in
            scalar.properties.isAlphabetic || scalar.properties.generalCategory == .nonspacingMark
                || scalar.properties.generalCategory == .spacingMark || scalar.properties.generalCategory == .enclosingMark
                || scalar.properties.isWhitespace
        }
        let hasLetter = value.unicodeScalars.contains { $0.properties.isAlphabetic }
        return onlyLetters && hasLetter ? nil : .key(.nameLettersOnly)
    }

    /// At most 100 characters, in the shape of an email address.
    public static func emailError(_ raw: String) -> DisplayText? {
        let value = InputValidator.dartTrimmed(raw)
        guard !value.isEmpty else { return nil }
        if value.utf16.count > 100 { return .key(.maximumMaxlengthCharactersOnlyAllowed, ["100"]) }
        return isEmail(value) ? nil : .key(.emailInvalid)
    }

    /// `^(?!\.)(?!.*\.\.)([A-Za-z0-9_'+\-\.]*)[A-Za-z0-9_+-]@([A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$`
    static func isEmail(_ value: String) -> Bool {
        let parts = value.split(separator: "@", omittingEmptySubsequences: false)
        guard parts.count == 2 else { return false }
        let local = Array(parts[0].unicodeScalars)
        let domain = String(parts[1])
        guard let last = local.last, local.first != ".", !String(parts[0]).contains("..") else { return false }
        let localAllowed = CharacterSet(charactersIn: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_'+-.")
        let lastAllowed = CharacterSet(charactersIn: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_+-")
        guard local.allSatisfy({ localAllowed.contains($0) }), lastAllowed.contains(last), !domain.contains("..") else {
            return false
        }
        let labels = domain.split(separator: ".", omittingEmptySubsequences: false).map(String.init)
        guard labels.count >= 2, let top = labels.last else { return false }
        let letters = CharacterSet(charactersIn: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz")
        let labelAllowed = letters.union(CharacterSet(charactersIn: "0123456789-"))
        guard top.count >= 2, top.unicodeScalars.allSatisfy({ letters.contains($0) }) else { return false }
        return labels.dropLast().allSatisfy { label in
            guard let first = label.unicodeScalars.first, first != "-" else { return false }
            return label.unicodeScalars.allSatisfy { labelAllowed.contains($0) }
        }
    }

    /// Up to three digits with up to two decimals, at most `maximum`.
    public static func measureIsValid(_ raw: String, maximum: Double) -> Bool {
        let value = InputValidator.dartTrimmed(raw)
        guard !value.isEmpty else { return true }
        let parts = value.split(separator: ".", omittingEmptySubsequences: false)
        guard parts.count <= 2, let whole = parts.first, (1...3).contains(whole.count),
              whole.allSatisfy(\.isASCIIDigit) else { return false }
        if parts.count == 2 {
            guard (1...2).contains(parts[1].count), parts[1].allSatisfy(\.isASCIIDigit) else { return false }
        }
        guard let number = Double(value) else { return false }
        return number <= maximum
    }

    public static func qualificationError(_ raw: String) -> DisplayText? {
        let value = InputValidator.dartTrimmed(raw)
        guard !value.isEmpty else { return nil }
        return (2...100).contains(value.utf16.count) ? nil : .key(.qualificationLength)
    }

    /// Whole years from 0 to 60.
    public static func experienceError(_ raw: String) -> DisplayText? {
        let value = InputValidator.dartTrimmed(raw)
        guard !value.isEmpty else { return nil }
        guard value.allSatisfy(\.isASCIIDigit), let years = Int(value), (0...60).contains(years) else {
            return .key(.experienceRange)
        }
        return nil
    }

    /// Exactly twelve digits.
    public static func civilIDError(_ raw: String) -> DisplayText? {
        let value = InputValidator.dartTrimmed(raw)
        guard !value.isEmpty else { return nil }
        return value.count == 12 && value.allSatisfy(\.isASCIIDigit) ? nil : .key(.civilIdFormat)
    }

    /// 5 to 20 letters or digits.
    public static func passportError(_ raw: String) -> DisplayText? {
        let value = InputValidator.dartTrimmed(raw)
        guard !value.isEmpty else { return nil }
        if value.count < 5 { return .key(.passportNumberMin) }
        if value.count > 20 { return .key(.passportNumberMax) }
        return value.allSatisfy { $0.isASCII && ($0.isLetter || $0.isNumber) } ? nil : .key(.passportNumberFormat)
    }

    /// 5 to 30 letters, digits or hyphens.
    public static func drivingLicenceError(_ raw: String) -> DisplayText? {
        let value = InputValidator.dartTrimmed(raw)
        guard !value.isEmpty else { return nil }
        let isValid = (5...30).contains(value.count) && value.allSatisfy { $0.isASCII && ($0.isLetter || $0.isNumber || $0 == "-") }
        return isValid ? nil : .key(.drivingLicenceFormat)
    }

    /// An expiry date is needed once its number is entered, and cannot be in the past.
    static func expiryError(number: String, expiry: Date?, required: LKey, today: Date, calendar: Calendar) -> DisplayText? {
        let hasNumber = !InputValidator.dartTrimmed(number).isEmpty
        guard let expiry else { return hasNumber ? .key(required) : nil }
        return calendar.startOfDay(for: expiry) < calendar.startOfDay(for: today) ? .key(.pastDatesNotAllowed) : nil
    }
}

extension Character {
    var isASCIIDigit: Bool { isASCII && isNumber }
}
