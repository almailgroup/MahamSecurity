import Foundation

/// Why a typed value was refused. A failure never carries display text; `localizationKey`
/// names the string the Flutter app shows for it, and the feature layer looks it up.
public protocol ValidationFailure: Sendable, Hashable, CaseIterable {
    /// The Flutter ARB key of the message, or nil where the Flutter app shows no message and
    /// only keeps the button disabled.
    var localizationKey: String? { get }
}

/// Flutter `EmailAddressInputError`.
public enum EmailAddressFailure: ValidationFailure {
    case required
    case invalidFormat

    public var localizationKey: String? {
        switch self {
        case .required: return "errorEmailAddressRequired"
        case .invalidFormat: return "errorEmailAddressInvalidFormat"
        }
    }
}

/// Flutter `EmailMobileInputError`: the sign-in and forgot-password field that takes either.
public enum EmailOrMobileFailure: ValidationFailure {
    case required
    case invalidMobileFormat
    case invalidEmailFormat

    public var localizationKey: String? {
        switch self {
        case .required: return "errorEmailMobileRequired"
        case .invalidMobileFormat: return "errorMobileInvalidFormat"
        case .invalidEmailFormat: return "errorEmailAddressInvalidFormat"
        }
    }
}

/// Flutter `MobileInputError`.
public enum MobileNumberFailure: ValidationFailure {
    case required
    case invalidFormat

    public var localizationKey: String? {
        switch self {
        case .required: return "pleaseEnterMobileNumber"
        case .invalidFormat: return "errorMobileInvalidFormat"
        }
    }
}

/// Flutter `UserNameInputError`.
public enum NameFailure: ValidationFailure {
    case required
    case invalidFormat

    public var localizationKey: String? {
        switch self {
        case .required: return "errorExtraInputRequired"
        case .invalidFormat: return "errorInvalidFullName"
        }
    }
}

/// Flutter `TextInputError`, the rule of free-text fields such as a title.
public enum RequiredTextFailure: ValidationFailure {
    case required
    case tooShort
    case noLetter

    public var localizationKey: String? {
        switch self {
        case .required: return "errorExtraInputRequired"
        case .tooShort: return "minimum2CharacterRequired"
        case .noLetter: return "pleaseEnterAValidInput"
        }
    }
}

/// Flutter `UserPasswordInputError`: a password the user already has (sign-in, current
/// password). Only emptiness is checked, so that accounts with old, weaker passwords can
/// still sign in. The Flutter enum also declares `invalidLength`
/// (`errorPasswordInvalidLength`), which its validator never returns.
public enum ExistingPasswordFailure: ValidationFailure {
    case required

    public var localizationKey: String? { "errorPasswordRequired" }
}

/// Flutter `PasswordInputError`, plus the change-password screen's "same as current" check.
public enum NewPasswordFailure: ValidationFailure {
    case required
    case invalidPattern
    case sameAsCurrent

    public var localizationKey: String? {
        switch self {
        case .required: return "errorPasswordRequired"
        case .invalidPattern: return "errorPasswordInvalidPattern"
        case .sameAsCurrent: return "errorNewPasswordSameAsCurrent"
        }
    }
}

/// Flutter `ConfirmPasswordInputError`.
public enum ConfirmPasswordFailure: ValidationFailure {
    case required
    case mismatch

    public var localizationKey: String? {
        switch self {
        case .required: return "errorConfirmPasswordRequired"
        case .mismatch: return "errorConfirmPasswordNotMatch"
        }
    }
}

/// Flutter `OtpCodeInputError`: the code sent by SMS or email. The Flutter screen shows no
/// message for it; the Continue button stays disabled.
public enum OneTimeCodeFailure: ValidationFailure {
    case required
    case invalidLength

    public var localizationKey: String? { nil }
}

/// The six-digit code of an authenticator app (Flutter `GoogleAuthForm`).
public enum AuthenticatorCodeFailure: ValidationFailure {
    case required
    case tooShort
    /// Cannot be typed, because the field stops at six digits. The Flutter form shows no
    /// message for it and keeps the button disabled.
    case tooLong

    public var localizationKey: String? {
        switch self {
        case .required: return "pleaseEnterVerificationCode"
        case .tooShort: return "pleaseEnterValidVerificationCode"
        case .tooLong: return nil
        }
    }
}
