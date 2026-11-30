import Foundation
import MahamFeatures
import Observation

/// The app's text in the language the user chose.
///
/// Views read it from the environment and call it like a function:
///
/// ```swift
/// @Environment(Localizer.self) private var localizer
/// Text(localizer(.home))
/// Text(localizer(.account, accountNumber))        // positional arguments, as strings
/// Text(localizer(viewModel.message))              // a DisplayText from a view model
/// ```
///
/// Each call reads `LanguageStore.language`, so a view that shows localized text is
/// redrawn the moment the language changes; nothing has to be restarted or reloaded.
///
/// Views change the language through `selectLanguage(_:)` and never through the
/// `LanguageStore` directly, which is why the store is not in the environment: the UIKit
/// parts of the interface must learn the new reading direction before SwiftUI redraws.
@MainActor
@Observable
final class Localizer {
    @ObservationIgnored private let languageStore: LanguageStore
    @ObservationIgnored private let resolver: TextResolver

    init(languageStore: LanguageStore, source: any StringSource = BundleStringSource()) {
        self.languageStore = languageStore
        self.resolver = TextResolver(source: source)
    }

    var language: AppLanguage { languageStore.language }

    /// Saves the language and applies it at once: the text of every visible screen, the
    /// reading direction, and the `lang` header of the next request. Saving the choice to
    /// the user's profile on the server is the caller's business.
    func selectLanguage(_ language: AppLanguage) {
        InterfaceDirection.apply(for: language)
        languageStore.select(language)
    }

    func callAsFunction(_ key: LKey, _ arguments: String...) -> String {
        resolver.text(key, arguments, in: languageStore.language)
    }

    func callAsFunction(_ text: DisplayText) -> String {
        resolver.text(text, in: languageStore.language)
    }

    /// For arguments that are already in an array.
    func text(_ key: LKey, arguments: [String]) -> String {
        resolver.text(key, arguments, in: languageStore.language)
    }

    /// For optional texts, such as a field's error.
    func text(_ text: DisplayText?) -> String? {
        guard let text else { return nil }
        return resolver.text(text, in: languageStore.language)
    }
}
