import Foundation
import MahamCore
import MahamFeatures
import SwiftUI

/// What belongs to the device rather than to a session: the stored preferences, the
/// language, the appearance and the text lookup. These exist before the server settings
/// are read, so even the "cannot start" screen is shown in the user's language.
@MainActor
final class DeviceSettings {
    let preferences: any PreferencesStore
    let language: LanguageStore
    let theme: ThemeStore
    let localizer: Localizer

    init(preferences: any PreferencesStore) {
        self.preferences = preferences
        self.language = LanguageStore(preferences: preferences)
        self.theme = ThemeStore(preferences: preferences)
        self.localizer = Localizer(languageStore: language)
    }

    static func live() -> DeviceSettings {
        // The suite name is a constant the system accepts, so the fallback is never used;
        // it only spares a force unwrap.
        let stored: (any PreferencesStore)? = UserDefaultsPreferencesStore()
        return DeviceSettings(preferences: stored ?? InMemoryPreferencesStore())
    }
}

/// The app's dependency container: one instance, created at launch, of everything the
/// screens share. `MahamSecurityApp` puts its members into the SwiftUI environment.
///
/// A feature gets what it needs in one of two ways:
///
/// - Shared state is read from the environment by type: `SessionStore`, `NavigationState`,
///   `LanguageStore`, `ThemeStore`, `Localizer`, `MessageCenter`.
/// - Repositories are taken from this container, also in the environment, when the screen
///   creates its view model:
///
/// ```swift
/// @Environment(AppEnvironment.self) private var app
/// @State private var model: AttendanceViewModel?
/// ...
/// .task { model = model ?? AttendanceViewModel(repository: app.attendanceRepository) }
/// ```
///
/// To add a repository: build it in `init` from `client`, store it as an `any Protocol`
/// property, and nothing else changes.
@MainActor
@Observable
final class AppEnvironment {
    @ObservationIgnored let configuration: AppConfiguration
    @ObservationIgnored let settings: DeviceSettings

    /// The one HTTP client. Every repository is built on it.
    @ObservationIgnored let client: APIClient
    @ObservationIgnored let authRepository: any AuthRepository
    @ObservationIgnored let userRepository: any UserRepository

    @ObservationIgnored let session: SessionStore
    @ObservationIgnored let navigation: NavigationState
    @ObservationIgnored let messages: MessageCenter

    /// Throws `PayloadCipherError.invalidKeyLength` when a configured key or IV has the
    /// wrong size.
    init(configuration: AppConfiguration, settings: DeviceSettings) throws {
        self.configuration = configuration
        self.settings = settings

        // One token store for the client, the sign-in calls and the session, so that all
        // three see the same tokens.
        let tokenStore = SecureTokenStore(storage: KeychainSecureStorage())
        let client = try APIClient(
            configuration: configuration.apiConfiguration(preferences: settings.preferences),
            tokenStore: tokenStore
        )
        let authRepository = LiveAuthRepository(
            client: client,
            tokenStore: tokenStore,
            device: SystemDeviceIdentity()
        )
        let userRepository = LiveUserRepository(client: client)

        self.client = client
        self.authRepository = authRepository
        self.userRepository = userRepository

        // Created before any request is made: it listens for the client's
        // "session ended" signal from here on.
        let session = SessionStore(
            auth: authRepository,
            users: userRepository,
            tokenStore: tokenStore,
            preferences: settings.preferences,
            sessionEvents: client.sessionEvents
        )
        let navigation = NavigationState()
        navigation.follow(session)

        self.session = session
        self.navigation = navigation
        self.messages = MessageCenter()
    }
}

/// How the launch went: the app proper, or a build without usable server settings.
@MainActor
enum AppLaunch {
    case ready(AppEnvironment)
    case misconfigured(DeviceSettings, reason: String)

    static func start(infoDictionary: [String: Any]? = Bundle.main.infoDictionary) -> AppLaunch {
        let settings: DeviceSettings = DeviceSettings.live()
        InterfaceDirection.apply(for: settings.language.language)
        do {
            let configuration = try AppConfiguration(infoDictionary: infoDictionary ?? [:])
            return .ready(try AppEnvironment(configuration: configuration, settings: settings))
        } catch let error as AppConfigurationError {
            return .misconfigured(settings, reason: describe(error))
        } catch {
            return .misconfigured(settings, reason: "The API encryption keys have the wrong length.")
        }
    }

    /// For developers, shown in Debug builds only. It names the Info.plist key and never
    /// its value.
    private static func describe(_ error: AppConfigurationError) -> String {
        switch error {
        case .missing(let key):
            return "Info.plist key \(key) is missing or empty."
        case .invalidURL(let key):
            return "Info.plist key \(key) is not an http(s) address."
        }
    }
}
