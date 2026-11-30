import Foundation
import Testing
@testable import MahamFeatures

private struct DictionarySource: StringSource {
    /// language code -> table -> key -> text
    var strings: [String: [String: [String: String]]]

    func string(forKey key: String, table: String, languageCode: String) -> String? {
        strings[languageCode]?[table]?[key]
    }
}

@Suite("Placeholders in catalog strings")
struct LocalizedFormatTests {
    @Test("a string without placeholders is returned as it is")
    func plain() {
        #expect(LocalizedFormat.apply("Home", arguments: []) == "Home")
        #expect(LocalizedFormat.apply("Home", arguments: ["unused"]) == "Home")
        #expect(LocalizedFormat.apply("", arguments: []) == "")
    }

    @Test("numbered placeholders take their argument wherever they stand")
    func positional() {
        #expect(LocalizedFormat.apply("From %1$@ to %2$@", arguments: ["A", "B"]) == "From A to B")
        #expect(LocalizedFormat.apply("إلى %2$@ من %1$@", arguments: ["A", "B"]) == "إلى B من A")
        #expect(LocalizedFormat.apply("%1$@ and again %1$@", arguments: ["A"]) == "A and again A")
        #expect(LocalizedFormat.apply("%4$@%3$@%2$@%1$@", arguments: ["1", "2", "3", "4"]) == "4321")
        #expect(LocalizedFormat.apply("%10$@", arguments: Array(repeating: "x", count: 9) + ["ten"]) == "ten")
    }

    @Test("unnumbered placeholders take the arguments in order")
    func sequential() {
        #expect(LocalizedFormat.apply("%@ of %@", arguments: ["1", "5"]) == "1 of 5")
    }

    @Test("a placeholder without an argument becomes empty instead of showing its code")
    func missingArgument() {
        #expect(LocalizedFormat.apply("Hello %1$@!", arguments: []) == "Hello !")
        #expect(LocalizedFormat.apply("%1$@ %2$@", arguments: ["only"]) == "only ")
        #expect(LocalizedFormat.apply("%@ %@", arguments: ["only"]) == "only ")
    }

    @Test("percent signs that are not placeholders are kept")
    func percentSigns() {
        #expect(LocalizedFormat.apply("100%% done", arguments: []) == "100% done")
        #expect(LocalizedFormat.apply("50% of %1$@", arguments: ["pay"]) == "50% of pay")
        #expect(LocalizedFormat.apply("ends with %", arguments: []) == "ends with %")
        #expect(LocalizedFormat.apply("%1$d and %0$@ and %1$", arguments: ["x"]) == "%1$d and %0$@ and %1$")
    }

    @Test("an argument is inserted as text and never read as a format")
    func argumentsAreNotFormats() {
        #expect(LocalizedFormat.apply("%1$@ %2$@", arguments: ["%2$@", "%@"]) == "%2$@ %@")
    }
}

@Suite("Text in the chosen language")
struct TextResolverTests {
    private let resolver = TextResolver(source: DictionarySource(strings: [
        "en": [
            "Localizable": ["home": "Home", "retry": "Retry", "account": "Account %1$@", "blank": "Blank"],
            "Native": ["loading": "Loading…"],
        ],
        "ar": [
            "Localizable": ["home": "الرئيسية", "account": "الحساب %1$@", "blank": ""],
            "Native": ["loading": "جارٍ التحميل…"],
        ],
    ]))

    @Test("a key is read in the chosen language and from its own table")
    func chosenLanguage() {
        #expect(resolver.text(.home, in: .arabic) == "الرئيسية")
        #expect(resolver.text(.home, in: .english) == "Home")
        #expect(resolver.text(.loading, in: .arabic) == "جارٍ التحميل…")
    }

    @Test("a key missing or empty in the chosen language is shown in English")
    func englishFallback() {
        #expect(resolver.text(.retry, in: .arabic) == "Retry")
        #expect(resolver.text(LKey("blank"), in: .arabic) == "Blank")
        #expect(resolver.text(.home, in: .urdu) == "Home")
    }

    @Test("the key itself is the last resort")
    func keyFallback() {
        #expect(resolver.text(LKey("nowhere"), in: .hindi) == "nowhere")
        #expect(resolver.text(LKey("home", table: "Native"), in: .english) == "home")
    }

    @Test("arguments are filled into the chosen language's string")
    func arguments() {
        #expect(resolver.text(.account, ["12"], in: .arabic) == "الحساب 12")
        #expect(resolver.text(.key(.account, ["12"]), in: .english) == "Account 12")
    }

    @Test("final text, such as a server message, passes through untouched")
    func verbatim() {
        #expect(resolver.text(.verbatim("50% of %1$@"), in: .arabic) == "50% of %1$@")
    }
}

@Suite("Native string catalog")
struct NativeCatalogTests {
    private struct Catalog: Decodable {
        struct Entry: Decodable {
            struct Localization: Decodable {
                struct Unit: Decodable {
                    let state: String
                    let value: String
                }
                let stringUnit: Unit
            }
            let localizations: [String: Localization]
        }
        let sourceLanguage: String
        let strings: [String: Entry]
    }

    /// The catalog lives in the app target; the path is taken from this file's place in
    /// the repository.
    private func catalog() throws -> Catalog {
        let iosFolder = URL(fileURLWithPath: #filePath)
            .deletingLastPathComponent()  // MahamFeaturesTests
            .deletingLastPathComponent()  // Tests
            .deletingLastPathComponent()  // MahamKit
            .deletingLastPathComponent()  // Packages
            .deletingLastPathComponent()  // ios
        let file = iosFolder.appendingPathComponent("MahamSecurity/Resources/Native.xcstrings")
        return try JSONDecoder().decode(Catalog.self, from: Data(contentsOf: file))
    }

    @Test("native keys are declared in the Native table, once each")
    func declarations() {
        #expect(LKey.nativeKeys.allSatisfy { $0.table == "Native" })
        #expect(Set(LKey.nativeKeys).count == LKey.nativeKeys.count)
    }

    @Test("the catalog and the declared keys list the same strings")
    func sameKeys() throws {
        let catalog = try catalog()
        #expect(catalog.sourceLanguage == "en")
        #expect(Set(catalog.strings.keys) == Set(LKey.nativeKeys.map(\.rawValue)))
    }

    @Test("every native string is translated into all four languages", arguments: LKey.nativeKeys)
    func translations(key: LKey) throws {
        let entry = try #require(try catalog().strings[key.rawValue])
        for language in AppLanguage.allCases {
            let unit = try #require(entry.localizations[language.code]?.stringUnit, "\(key.rawValue) in \(language.code)")
            #expect(unit.state == "translated")
            #expect(!unit.value.trimmingCharacters(in: .whitespaces).isEmpty)
        }
        #expect(entry.localizations.count == AppLanguage.allCases.count)
    }
}
