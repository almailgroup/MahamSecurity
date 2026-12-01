import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

@Suite("Storage")
struct StorageTests {
    private static let pair = TokenPair(accessToken: "dummy-access", refreshToken: "dummy-refresh")

    @Test("tokens are kept in secure storage under the two Flutter key names")
    func tokenKeys() async {
        let storage = InMemorySecureStorage()
        let store = SecureTokenStore(storage: storage)

        await store.save(Self.pair)

        #expect(storage.keys == ["session_token", "refresh_session_token"])
        #expect(storage.data(forKey: "session_token") == Data("dummy-access".utf8))
        #expect(storage.data(forKey: "refresh_session_token") == Data("dummy-refresh".utf8))
        #expect(await store.tokens() == Self.pair)
    }

    @Test("tokens survive a restart")
    func tokensPersist() async {
        let storage = InMemorySecureStorage()
        await SecureTokenStore(storage: storage).save(Self.pair)

        #expect(await SecureTokenStore(storage: storage).tokens() == Self.pair)
    }

    @Test("nothing stored means no session")
    func noTokens() async {
        #expect(await SecureTokenStore(storage: InMemorySecureStorage()).tokens() == nil)
    }

    @Test("clearing removes both tokens from storage")
    func clear() async {
        let storage = InMemorySecureStorage()
        let store = SecureTokenStore(storage: storage)
        await store.save(Self.pair)

        await store.clear()

        #expect(await store.tokens() == nil)
        #expect(storage.keys.isEmpty)
        #expect(await SecureTokenStore(storage: storage).tokens() == nil)
    }

    @Test("an access token without a refresh token is still a session")
    func missingRefreshToken() async {
        let storage = InMemorySecureStorage(values: ["session_token": Data("dummy-access".utf8)])
        let tokens = await SecureTokenStore(storage: storage).tokens()
        #expect(tokens == TokenPair(accessToken: "dummy-access", refreshToken: ""))
    }

    @Test("a refresh token alone, or an empty access token, is no session")
    func missingAccessToken() async {
        let refreshOnly = InMemorySecureStorage(values: ["refresh_session_token": Data("dummy-refresh".utf8)])
        #expect(await SecureTokenStore(storage: refreshOnly).tokens() == nil)

        let emptyAccess = InMemorySecureStorage(values: ["session_token": Data()])
        #expect(await SecureTokenStore(storage: emptyAccess).tokens() == nil)
    }

    @Test("storage that fails does not break the running session")
    func failingStorage() async {
        let store = SecureTokenStore(storage: FailingSecureStorage())
        #expect(await store.tokens() == nil)

        await store.save(Self.pair)
        #expect(await store.tokens() == Self.pair)

        await store.clear()
        #expect(await store.tokens() == nil)
    }

    @Test("preferences keep each kind of value under its key")
    func preferenceValues() {
        let preferences = InMemoryPreferencesStore()
        preferences.set("ar", forKey: "language_code")
        preferences.set(false, forKey: "show_intro")
        preferences.set(Data([1, 2, 3]), forKey: "user")

        #expect(preferences.string(forKey: "language_code") == "ar")
        #expect(preferences.bool(forKey: "show_intro") == false)
        #expect(preferences.data(forKey: "user") == Data([1, 2, 3]))
        #expect(preferences.string(forKey: "missing") == nil)
        #expect(preferences.bool(forKey: "missing") == nil)
        #expect(preferences.bool(forKey: "language_code") == nil)

        preferences.removeValue(forKey: "language_code")
        #expect(preferences.string(forKey: "language_code") == nil)
    }

    @Test("removing all but the kept keys")
    func removeAllKeeping() {
        let preferences = InMemoryPreferencesStore()
        preferences.set("ur", forKey: "language_code")
        preferences.set(Data([1]), forKey: "user")
        preferences.set(true, forKey: "is_guard_check_in")

        preferences.removeAll(keeping: ["language_code", "theme_mode"])

        #expect(preferences.keys == ["language_code"])
    }

    @Test("the device's settings are kept at sign-out and the account's are not")
    func keptKeys() {
        #expect(PreferenceKey.keptAtSignOut == [
            "show_intro", "language_code", "notification_status", "theme_mode", "primary_color_key",
        ])
        #expect(PreferenceKey.user == "user")
        #expect(PreferenceKey.rolePermissionList == "rolePermissionList")
    }

    @Test("the cached user and permissions read back as they were saved")
    func sessionCache() {
        let cache = SessionCache(preferences: InMemoryPreferencesStore())
        #expect(cache.user() == nil)
        #expect(cache.permissions().isEmpty)
        #expect(cache.showsIntro)

        let user = User(
            id: "665f1c2e9b1e8a0012345678",
            name: "Sample Guard",
            email: "guard@example.com",
            mobile: "+965 55512345",
            accountType: .guard,
            twoFactorStatus: .enabled,
            attendanceTimezone: "Asia/Kuwait"
        )
        cache.save(user: user)
        cache.save(permissions: PermissionSet(keys: ["employee_list", "policy_List"]))
        cache.completeIntro()

        #expect(cache.user() == user)
        #expect(cache.permissions() == PermissionSet(keys: ["employee_list", "policy_List"]))
        #expect(cache.showsIntro == false)

        cache.clearSession()
        #expect(cache.user() == nil)
        #expect(cache.permissions().isEmpty)
        #expect(cache.showsIntro == false)
    }
}

private struct FailingSecureStorage: SecureStorage {
    struct Unavailable: Error {}

    func data(forKey key: String) throws -> Data? { throw Unavailable() }
    func setData(_ data: Data, forKey key: String) throws { throw Unavailable() }
    func removeData(forKey key: String) throws { throw Unavailable() }
}
