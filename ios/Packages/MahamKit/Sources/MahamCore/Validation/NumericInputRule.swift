import Foundation

/// What a number field's rule found wrong.
public enum NumericInputFailure: Sendable, Hashable {
    case required
    /// Below the smallest number, or not a number at all.
    case belowMinimum
    case aboveMaximum
    case tooShort
    case tooLong
}

/// Flutter `ExtraInput` with `minNumericValue` and `maxNumericValue`: the settings forms'
/// minute and count fields. The number is checked before the length, as in Dart, and text
/// that is not a whole number fails the minimum.
public struct NumericInputRule: Sendable, Hashable {
    public let minimum: Int?
    public let maximum: Int?
    public let minLength: Int
    public let maxLength: Int
    /// Whether the limits are minutes, which picks the message's wording.
    public let countsMinutes: Bool

    public init(minimum: Int? = nil, maximum: Int? = nil, minLength: Int = 1, maxLength: Int = 500, countsMinutes: Bool = true) {
        self.minimum = minimum
        self.maximum = maximum
        self.minLength = minLength
        self.maxLength = maxLength
        self.countsMinutes = countsMinutes
    }

    public func failure(for value: String) -> NumericInputFailure? {
        if value.isEmpty { return .required }
        let trimmed = TextRules.trim(value)
        if minimum != nil || maximum != nil {
            let number = Int(trimmed)
            if let minimum, (number ?? Int.min) < minimum { return .belowMinimum }
            if let maximum, let number, number > maximum { return .aboveMaximum }
        }
        let length = TextRules.length(trimmed)
        if length < minLength { return .tooShort }
        if length > maxLength { return .tooLong }
        return nil
    }

    /// The whole number a valid field holds; zero otherwise, as the Flutter forms send
    /// `int.tryParse(value) ?? 0`.
    public static func number(in value: String) -> Int {
        Int(TextRules.trim(value)) ?? 0
    }
}
