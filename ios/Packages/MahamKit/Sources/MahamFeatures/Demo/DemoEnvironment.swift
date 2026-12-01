#if DEBUG
import Foundation
import MahamCore

/// What the app needs to run a demo scenario instead of talking to a server: settings that
/// point nowhere, the session a signed-in scenario finds at launch, and the device's
/// stand-ins (`DemoDevices.swift`). The app target only wires these in.
public enum DemoEnvironment {
    /// The API's host. `.invalid` names can never be looked up (RFC 2606), so a request
    /// that bypassed the demo transport would fail instead of reaching a real server.
    public static let apiHost = "api.demo.maham.invalid"
    /// Where uploaded files go; the demo transport answers there too.
    public static let storageHost = "storage.demo.maham.invalid"
    static let apiBasePath = "/api"

    /// The server settings of a demo run. The keys are placeholders of the lengths the
    /// cipher requires, not secrets: request bodies are encrypted with them and never
    /// read, and the demo's answers are not encrypted.
    public static var configuration: AppConfiguration {
        AppConfiguration(
            environment: "demo",
            apiBaseURL: address("https://\(apiHost)\(apiBasePath)"),
            socketURL: address("https://\(apiHost)"),
            requestKeys: CipherKeys(key: "demo-request-key-not-a-secret-32", iv: "demo-iv-16-bytes"),
            responseKeys: CipherKeys(key: "demo-response-key-not-secret-032", iv: "demo-iv-response"),
            s3Bucket: "demo-media",
            s3Region: "invalid"
        )
    }

    /// The tokens of a demo session. They are never checked: the demo transport answers
    /// every request.
    public static let tokens = TokenPair(accessToken: "demo-access-token", refreshToken: "demo-refresh-token")

    /// The tokens a scenario finds at launch: a session for a signed-in start, none for a
    /// signed-out one.
    public static func storedTokens(for scenario: DemoScenario) -> TokenPair? {
        scenario.isSignedIn ? tokens : nil
    }

    /// Writes into empty preferences what a device would hold for the scenario: whether
    /// the intro was seen, and for a signed-in start the cached user and the permissions of
    /// their role, which is what `SessionStore.restore()` reads to open the shell at once.
    ///
    /// The language and the appearance are not written here; the app selects them through
    /// its own stores.
    public static func prepare(_ preferences: any PreferencesStore, for scenario: DemoScenario, now: Date = Date()) {
        let cache = SessionCache(preferences: preferences)
        if scenario.start != .signedOut(.intro) {
            cache.completeIntro()
        }
        guard scenario.isSignedIn else { return }
        let payloads = DemoPayloads(scenario: scenario, calendar: DemoCalendar(now: now))
        if let user = decode(User.self, from: payloads.profile(for: scenario.account)) {
            cache.save(user: user)
        }
        if scenario.account == .companyStaff,
           let permissions = decode(PermissionSet.self, from: payloads.staffPermissions) {
            cache.save(permissions: permissions)
        }
    }

    /// The number the socket reports for the notification bell.
    public static func unreadNotificationCount(for scenario: DemoScenario, now: Date = Date()) -> Int {
        DemoPayloads(scenario: scenario, calendar: DemoCalendar(now: now)).unreadCount(for: scenario.account)
    }

    /// Where the signed-in person stands, for the location stand-in: their own site.
    public static func site(for scenario: DemoScenario) -> DemoSite {
        DemoCompany.person(for: scenario.account).site ?? .alHamraTower
    }

    /// The path of a request after the API's base, for example `/user/get-profile`.
    static func endpointPath(of url: URL) -> String {
        let path = url.path
        guard path.hasPrefix(apiBasePath + "/") else { return path }
        return String(path.dropFirst(apiBasePath.count))
    }

    static func decode<Value: Decodable>(_ type: Value.Type, from value: JSONValue) -> Value? {
        guard let data = try? value.serialized() else { return nil }
        return try? JSONDecoder().decode(Value.self, from: data)
    }

    private static func address(_ text: String) -> URL {
        // The texts above are valid addresses; the fallback only spares a force unwrap.
        URL(string: text) ?? URL(fileURLWithPath: "/demo")
    }
}
#endif
