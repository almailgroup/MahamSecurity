import Foundation

/// Text whose order must not depend on the language around it.
public enum DirectionalText {
    /// Wraps text in a left-to-right isolate. A mobile number such as `+965 55512345`, or
    /// a dialling code such as `+965`, would otherwise be reordered inside Arabic or Urdu
    /// text: the plus sign and the groups of digits each take the direction of the line.
    public static func leftToRight(_ text: String) -> String {
        guard !text.isEmpty else { return text }
        return "\u{2066}\(text)\u{2069}"
    }
}
