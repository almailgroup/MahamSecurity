#if DEBUG
import Foundation
import MahamCore
import MahamFeatures

/// Debug builds only: starts the app on sample data, with no server, when it is launched
/// with `-MahamDemo YES`. The arguments that choose the account, the first screen, the
/// language and the appearance are documented on `DemoScenario` in MahamKit, and
/// `ios/Screenshots/scenarios.txt` lists the ones the screenshot workflow uses.
///
/// Nothing here is compiled into a Release build, and without the arguments the app
/// starts exactly as before. A demo run keeps nothing: its preferences and tokens live in
/// memory, so the device's own session and settings are neither read nor changed.
@MainActor
enum DemoLaunch {
    /// The demo app, or nil when the launch does not ask for demo mode. Arguments that
    /// cannot be used show the configuration error screen, which names the argument.
    static func start(arguments: [String]) -> AppLaunch? {
        let scenario: DemoScenario
        do {
            guard let requested: DemoScenario = try DemoScenario(launchArguments: arguments) else {
                return nil
            }
            scenario = requested
        } catch {
            let fallback: DeviceSettings = DeviceSettings(preferences: InMemoryPreferencesStore())
            return .misconfigured(fallback, reason: String(describing: error))
        }

        let preferences: InMemoryPreferencesStore = InMemoryPreferencesStore()
        DemoEnvironment.prepare(preferences, for: scenario)
        let settings: DeviceSettings = DeviceSettings(preferences: preferences)
        // Through the app's own stores, as the language and appearance settings do. The
        // localizer also turns the interface around for Arabic.
        settings.localizer.selectLanguage(scenario.language)
        settings.theme.select(scenario.appearance)

        do {
            let app: AppEnvironment = try AppEnvironment(
                configuration: DemoEnvironment.configuration,
                settings: settings,
                services: services(for: scenario)
            )
            // After the environment's own observers, so that the shell has been set up for
            // the session when the director opens the first screen.
            let director: DemoDirector = DemoDirector(
                scenario: scenario,
                session: app.session,
                navigation: app.navigation,
                authFlow: app.authFlow,
                home: app.home,
                attendance: app.attendance
            )
            director.install()
            return .ready(app)
        } catch {
            return .misconfigured(settings, reason: "Demo mode: \(String(describing: error))")
        }
    }

    /// Stand-ins for everything outside the app: the sample server, an in-memory session,
    /// a socket that never connects but hands over the bell's number and the chat inbox,
    /// no push token, no permission questions, and a device that stands at the signed-in
    /// person's site.
    private static func services(for scenario: DemoScenario) -> AppServices {
        let transport: DemoTransport = DemoTransport(scenario: scenario)
        let site: DemoSite = DemoEnvironment.site(for: scenario)
        return AppServices(
            transport: transport,
            storageTransport: transport,
            tokenStore: InMemoryTokenStore(tokens: DemoEnvironment.storedTokens(for: scenario)),
            device: DemoDeviceIdentity(),
            socket: DemoRealtimeSocket(scenario: scenario),
            location: DemoLocationService(position: site.position),
            addresses: DemoAddressLookup(address: site.placeAddress),
            notificationAuthorization: DemoNotificationAuthorization()
        )
    }
}
#endif
