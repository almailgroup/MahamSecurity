import Foundation

/// Where the app's strings are stored. The app target reads them from the per-language
/// folders that Xcode builds from the string catalogs; tests use a dictionary.
public protocol StringSource: Sendable {
    /// The text stored for a key in one language, or nil when that language has no entry
    /// for it.
    func string(forKey key: String, table: String, languageCode: String) -> String?
}

/// Turns keys into text in a given language.
///
/// The language is an argument, not state, because the app's language is chosen inside the
/// app and can change while a screen is visible. A key missing in the chosen language is
/// shown in English; the key itself appears only when English lacks it too, which means the
/// catalog is broken.
public struct TextResolver: Sendable {
    private let source: any StringSource
    private let fallbackLanguage: AppLanguage

    public init(source: any StringSource, fallbackLanguage: AppLanguage = .english) {
        self.source = source
        self.fallbackLanguage = fallbackLanguage
    }

    public func text(_ key: LKey, _ arguments: [String] = [], in language: AppLanguage) -> String {
        LocalizedFormat.apply(template(for: key, in: language), arguments: arguments)
    }

    public func text(_ text: DisplayText, in language: AppLanguage) -> String {
        switch text {
        case .key(let key, let arguments):
            return self.text(key, arguments, in: language)
        case .verbatim(let value):
            return value
        }
    }

    private func template(for key: LKey, in language: AppLanguage) -> String {
        if let found = stored(key, in: language) { return found }
        if language != fallbackLanguage, let found = stored(key, in: fallbackLanguage) { return found }
        return key.rawValue
    }

    private func stored(_ key: LKey, in language: AppLanguage) -> String? {
        guard let value = source.string(forKey: key.rawValue, table: key.table, languageCode: language.code),
              !value.isEmpty
        else { return nil }
        return value
    }
}

/// Fills the placeholders of a catalog string.
///
/// The catalogs use `%1$@`, `%2$@` and so on, numbered from one. `%@` takes the next
/// argument in order and `%%` is a percent sign. This is done by hand instead of with
/// `String(format:)` because translators reorder and occasionally drop placeholders, and a
/// mismatch must never crash or read memory: a placeholder without an argument becomes
/// empty, and anything that is not a placeholder is kept as written.
public enum LocalizedFormat {
    public static func apply(_ template: String, arguments: [String]) -> String {
        guard template.contains("%") else { return template }

        var result = ""
        result.reserveCapacity(template.count)
        var nextSequential = 0
        var rest = Substring(template)

        while let percent = rest.firstIndex(of: "%") {
            result += rest[..<percent]
            let afterPercent = rest[rest.index(after: percent)...]

            if afterPercent.hasPrefix("%") {
                result += "%"
                rest = afterPercent.dropFirst()
            } else if afterPercent.hasPrefix("@") {
                result += argument(at: nextSequential, in: arguments)
                nextSequential += 1
                rest = afterPercent.dropFirst()
            } else if let (position, remainder) = positionalPlaceholder(at: afterPercent) {
                result += argument(at: position - 1, in: arguments)
                rest = remainder
            } else {
                result += "%"
                rest = afterPercent
            }
        }
        result += rest
        return result
    }

    /// Reads `N$@` and returns N with what follows the placeholder.
    private static func positionalPlaceholder(at text: Substring) -> (Int, Substring)? {
        let digits = text.prefix { $0.isASCII && $0.isNumber }
        guard !digits.isEmpty, let position = Int(digits), position >= 1 else { return nil }
        let afterDigits = text.dropFirst(digits.count)
        guard afterDigits.hasPrefix("$@") else { return nil }
        return (position, afterDigits.dropFirst(2))
    }

    private static func argument(at index: Int, in arguments: [String]) -> String {
        arguments.indices.contains(index) ? arguments[index] : ""
    }
}
