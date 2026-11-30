import Foundation

/// The letters an avatar shows when the person has no picture.
public enum PersonInitials {
    /// The first letter of the first and of the last word of a name, upper-cased where the
    /// script has cases. One word gives one letter; a name without letters or digits gives
    /// nothing, and the avatar then shows its placeholder symbol. A letter is a whole
    /// written unit, so a consonant keeps its vowel sign in Hindi.
    public static func of(_ name: String) -> String {
        let words = name
            .split(whereSeparator: { $0.isWhitespace })
            .compactMap { word in word.first(where: { $0.isLetter || $0.isNumber }) }
        guard let first = words.first else { return "" }
        guard words.count > 1, let last = words.last else { return String(first).uppercased() }
        return (String(first) + String(last)).uppercased()
    }
}

/// The text of a count badge: nothing at zero, `99+` above 99, as on the Flutter app's
/// notification bell and menu rows.
public enum BadgeCount {
    public static let ceiling = 99

    public static func text(for count: Int) -> String? {
        guard count > 0 else { return nil }
        return count > ceiling ? "\(ceiling)+" : String(count)
    }
}
