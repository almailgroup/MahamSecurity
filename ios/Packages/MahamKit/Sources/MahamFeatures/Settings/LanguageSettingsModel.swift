import Foundation
import Observation
import MahamCore

/// Settings > Language: choosing a language changes the app at once and then saves the
/// choice to the user's profile, where the server reads it for notifications and emails.
/// There is no save button and no confirmation.
@MainActor
@Observable
public final class LanguageSettingsModel {
    @ObservationIgnored private let languages: LanguageStore
    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let users: any UserRepository
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let apply: @MainActor (AppLanguage) -> Void

    /// - Parameter apply: Stores the language and applies it to the interface. The app
    ///   passes `Localizer.selectLanguage`, which also turns the reading direction.
    public init(
        languages: LanguageStore,
        session: SessionStore,
        users: any UserRepository,
        messages: MessageCenter,
        apply: @escaping @MainActor (AppLanguage) -> Void
    ) {
        self.languages = languages
        self.session = session
        self.users = users
        self.messages = messages
        self.apply = apply
    }

    public var options: [AppLanguage] { AppLanguage.allCases }

    public var selection: AppLanguage { languages.language }

    /// Applies the language on the device, then saves it to the profile. Choosing the
    /// current language does nothing. If the server refuses or cannot be reached, the error
    /// is shown and the app keeps the new language.
    public func select(_ language: AppLanguage) async {
        guard language != languages.language else { return }
        // Applied first, so the request below already carries the new `lang` header.
        apply(language)
        do {
            try await users.saveLanguage(language.code)
        } catch {
            messages.showFailure(error)
            return
        }
        guard var user = session.user else { return }
        user.language = language.code
        session.replaceUser(user)
        // The Flutter app reloads a Company role's permissions on every profile change.
        await session.refreshPermissions()
    }
}
