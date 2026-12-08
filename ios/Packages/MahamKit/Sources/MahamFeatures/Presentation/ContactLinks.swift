import Foundation
import MahamCore

/// The links behind "Call" next to a phone number and "View on map" next to an address
/// whose position is known, so that both take one tap wherever they are shown.
public enum ContactLinks {
    /// A `tel:` link for a number as people write it: spaces, dashes, brackets and dots
    /// are left out, a leading "+" is kept, and Arabic-Indic digits are read as digits. Nil
    /// when there are too few digits to dial.
    public static func call(_ number: String?) -> URL? {
        guard let number else { return nil }
        var digits = ""
        for character in number.trimmingCharacters(in: .whitespacesAndNewlines) {
            if character == "+", digits.isEmpty {
                digits.append("+")
            } else if let value = character.wholeNumberValue, character.isNumber {
                digits.append(String(value))
            }
        }
        guard digits.filter(\.isNumber).count >= minimumDigits else { return nil }
        return URL(string: "tel:" + digits)
    }

    /// The position in the system's Maps app, named by its address. Nil without a position:
    /// an address alone is not looked up, so the pin is never in the wrong place.
    public static func map(at position: GeoPoint?, label: String?) -> URL? {
        guard let position, position.latitude != 0 || position.longitude != 0 else { return nil }
        return ChatLocationText.mapsURL(latitude: position.latitude, longitude: position.longitude, name: label ?? "")
    }

    /// The shortest number worth offering to dial: local short codes have three digits.
    static let minimumDigits = 3
}
