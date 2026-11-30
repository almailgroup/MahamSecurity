import Foundation

/// A key into one of the app's string catalogs.
///
/// Keys that came from the Flutter app live in the "Localizable" catalog and are declared in
/// `LKey+Generated.swift`. Strings that exist only in the native app live in the "Native"
/// catalog and are declared in `LKey+Native.swift`.
public struct LKey: Hashable, Sendable {
    public let rawValue: String
    public let table: String

    public init(_ rawValue: String, table: String = "Localizable") {
        self.rawValue = rawValue
        self.table = table
    }
}

/// Text for the user: a catalog key with its arguments, or text that is already final,
/// such as a message returned by the server in the user's language.
public enum DisplayText: Hashable, Sendable {
    case key(LKey, [String])
    case verbatim(String)

    public static func key(_ key: LKey) -> DisplayText { .key(key, []) }
}
