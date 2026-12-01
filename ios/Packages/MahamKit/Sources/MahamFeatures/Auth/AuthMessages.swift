import Foundation
import MahamCore

extension APIError {
    /// The text the signed-out screens show for a failed request, in the words of the
    /// Flutter app.
    ///
    /// Every HTTP 403 reads "Your account is currently inactive…", whatever the server
    /// said: an inactive account, an expired company package and an account type the server
    /// keeps out of apps all answer 403, and the Flutter app words them alike. Everything
    /// else is the server's own message (unknown account, wrong password, wrong or expired
    /// code, too many requests) or the shared text for no connection, a timeout and a
    /// server fault.
    public var signInDisplayText: DisplayText {
        if statusCode == 403 {
            return .key(.yourAccountIsCurrentlyInactivePleaseContactSupportToReactivate)
        }
        return displayText
    }
}

extension MessageCenter {
    /// Shows why a request of the signed-out screens failed. The repositories throw
    /// `APIError` only; anything else has no text of its own.
    func showSignInError(_ error: any Error) {
        guard let apiError = error as? APIError else {
            show(.key(.unknownErrorDescription), kind: .error)
            return
        }
        guard !apiError.isSilent else { return }
        show(apiError.signInDisplayText, kind: .error)
    }
}

extension ValidationFailure {
    /// The message under the field, or nil where the Flutter app shows none.
    var displayText: DisplayText? {
        localizationKey.map { DisplayText.key(LKey($0)) }
    }
}

/// What the code fields accept: ASCII digits up to a fixed length. Digits typed with an
/// Arabic or Urdu number pad are taken as the same digits instead of being dropped, so the
/// field works whatever keyboard the device shows.
enum DigitInput {
    static func normalized(_ text: String, maxLength: Int) -> String {
        var digits = String.UnicodeScalarView()
        for scalar in text.unicodeScalars {
            guard digits.count < maxLength else { break }
            if let digit = asciiDigit(for: scalar) {
                digits.append(digit)
            }
        }
        return String(digits)
    }

    private static func asciiDigit(for scalar: Unicode.Scalar) -> Unicode.Scalar? {
        let value: UInt32
        switch scalar.value {
        case 0x30...0x39: return scalar
        case 0x0660...0x0669: value = scalar.value - 0x0660
        case 0x06F0...0x06F9: value = scalar.value - 0x06F0
        default: return nil
        }
        return Unicode.Scalar(0x30 + value)
    }
}
