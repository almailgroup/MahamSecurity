import Foundation

/// Flutter `ExtraInputError`, as far as the text rules go.
public enum ExtraInputFailure: Sendable, Hashable, CaseIterable {
    case required
    case tooShort
    case tooLong
    /// No letter of any script.
    case noLetter
}

/// Flutter `ExtraInput`: the configurable rule of free-text fields such as a policy's title.
///
/// A field the user has not touched is checked with the rule of `ExtraInput.pure`, which is
/// looser than the rule a form asks for once the field is typed in (`ExtraInput.dirty`):
/// the Flutter forms build their initial values that way, so an existing record whose text
/// would no longer pass can still be saved unchanged.
public struct ExtraInputRule: Sendable, Hashable {
    public let minLength: Int
    public let maxLength: Int
    public let requiresLetter: Bool
    public let isRequired: Bool

    public init(minLength: Int = 2, maxLength: Int = 500, requiresLetter: Bool = false, isRequired: Bool = true) {
        self.minLength = minLength
        self.maxLength = maxLength
        self.requiresLetter = requiresLetter
        self.isRequired = isRequired
    }

    /// The rule of an initial, untouched value (`ExtraInput.pure`).
    public static let untouched = ExtraInputRule(minLength: 2, maxLength: 10_000)

    /// Lengths count UTF-16 code units of the trimmed text, as in Dart; emptiness is
    /// checked before trimming, so spaces alone are "too short", not "required".
    public func failure(for value: String) -> ExtraInputFailure? {
        if value.isEmpty { return isRequired ? .required : nil }
        let length = TextRules.length(TextRules.trim(value))
        if length < minLength { return .tooShort }
        if length > maxLength { return .tooLong }
        if requiresLetter && !TextRules.containsLetter(value) { return .noLetter }
        return nil
    }
}

public extension InputValidator {
    /// Dart's `String.trim()`, for values that are measured the way the Flutter app
    /// measures them.
    static func dartTrimmed(_ value: String) -> String {
        TextRules.trim(value)
    }
}
