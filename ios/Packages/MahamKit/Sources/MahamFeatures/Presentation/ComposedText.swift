import Foundation
import MahamCore

/// Text built from several catalog strings and data, such as "Supervisors (Role) - Ali" or
/// "Status changed from Pending to Resolved", where a part is itself translated. The view
/// model decides the parts; the screen resolves each in the chosen language.
public enum ComposedText: Sendable, Hashable {
    case text(DisplayText)
    /// A catalog string whose arguments are texts of their own.
    case format(LKey, [DisplayText])
    /// Texts written one after another, without separators.
    case joined([DisplayText])
    /// The text with its first letter in capitals, as Dart's `capitalize` writes it.
    case capitalized(DisplayText)

    public static func key(_ key: LKey) -> ComposedText { .text(.key(key)) }

    public static func verbatim(_ text: String) -> ComposedText { .text(.verbatim(text)) }

    /// The finished text, with `resolve` turning each catalog part into words.
    public func resolved(_ resolve: (DisplayText) -> String) -> String {
        switch self {
        case .text(let text):
            return resolve(text)
        case .format(let key, let arguments):
            return resolve(.key(key, arguments.map(resolve)))
        case .joined(let parts):
            return parts.map(resolve).joined()
        case .capitalized(let text):
            let words = resolve(text)
            return words.prefix(1).uppercased() + words.dropFirst()
        }
    }
}
