import Foundation
import Observation
import MahamCore

/// The combined "email or mobile number" field of the sign-in and forgot-password screens.
///
/// Text made of digits only is a mobile number in the selected country; anything else is
/// an email address. The field shows no error until it has been edited, and from then on
/// the first failing rule.
@MainActor
@Observable
public final class IdentifierField {
    /// What the typed text is taken for, which decides what stands before it.
    public enum Kind: Sendable, Hashable {
        /// Nothing typed: no prefix.
        case empty
        /// Digits only: the country and its dialling code, which opens the country picker.
        case mobile
        /// Anything else: the envelope symbol.
        case email
    }

    public private(set) var country: Country

    private var storedText = ""
    private var isEdited = false

    public init(country: Country = .kuwait) {
        self.country = country
    }

    public var text: String {
        get { storedText }
        set {
            // A field reports its text again when it gains focus; only a real change
            // counts as an edit.
            guard newValue != storedText else { return }
            storedText = newValue
            isEdited = true
        }
    }

    public var kind: Kind {
        if storedText.isEmpty { return .empty }
        return InputValidator.isMobileNumber(storedText) ? .mobile : .email
    }

    public var failure: EmailOrMobileFailure? {
        InputValidator.emailOrMobile(storedText, phoneRule: country.phoneRule)
    }

    public var isValid: Bool { failure == nil }

    /// The message under the field. Nil until the field has been edited.
    public var error: DisplayText? {
        isEdited ? failure?.displayText : nil
    }

    /// What is sent: the trimmed email address, or `+<dialling code> <number>`.
    public var identifier: SignInIdentifier {
        SignInIdentifier(input: storedText, dialCode: country.dialCode)
    }

    /// The dialling code before a mobile number, `+965`, kept in that order in every
    /// language.
    public var dialCodeText: String { country.dialCodeText }

    /// Changes the country of a mobile number. The number is then checked against the new
    /// country's lengths, and the field counts as edited, as in the Flutter app.
    public func select(_ newCountry: Country) {
        country = newCountry
        isEdited = true
    }
}

extension Country {
    /// The dialling code as the picker and the field show it: `+965`, kept in that order
    /// inside right-to-left text.
    public var dialCodeText: String {
        DirectionalText.leftToRight("+\(dialCode)")
    }
}
