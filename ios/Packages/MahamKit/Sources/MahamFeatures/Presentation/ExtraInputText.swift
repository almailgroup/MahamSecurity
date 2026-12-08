import Foundation
import MahamCore

public extension ExtraInputRule {
    /// The Flutter `ExtraInput` message of a failed check, with the rule's own limits.
    func message(for failure: ExtraInputFailure) -> DisplayText {
        switch failure {
        case .required: return .key(.errorExtraInputRequired)
        case .tooShort: return .key(.minimumMinlengthCharactersRequired, [String(minLength)])
        case .tooLong: return .key(.maximumMaxlengthCharactersOnlyAllowed, [String(maxLength)])
        case .noLetter: return .key(.pleaseEnterAValidInput)
        }
    }

    /// The message to show under a field, or nil when the text passes.
    func error(for value: String) -> DisplayText? {
        failure(for: value).map(message(for:))
    }
}

public extension NumericInputRule {
    /// The Flutter `ExtraInput` message of a failed number check: minutes or a plain value,
    /// as the field counts.
    func message(for failure: NumericInputFailure) -> DisplayText {
        switch failure {
        case .required:
            return .key(.errorExtraInputRequired)
        case .belowMinimum:
            return .key(countsMinutes ? .minimumMinutesRequired : .minimumValueRequired, [String(minimum ?? 0)])
        case .aboveMaximum:
            return .key(countsMinutes ? .maximumMinutesAllowed : .maximumValueAllowed, [String(maximum ?? 0)])
        case .tooShort:
            return .key(.minimumMinlengthCharactersRequired, [String(minLength)])
        case .tooLong:
            return .key(.maximumMaxlengthCharactersOnlyAllowed, [String(maxLength)])
        }
    }

    /// The message to show under a field, or nil when the number passes.
    func error(for value: String) -> DisplayText? {
        failure(for: value).map(message(for:))
    }
}
