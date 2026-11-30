import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

@Suite("Build configuration")
struct AppConfigurationTests {
    // Dummy values of the real lengths; never the real keys.
    private static var complete: [String: Any] { [
        "MahamEnvironment": "development",
        "MahamAPIBaseURL": "https://api.example.test/api/v1",
        "MahamSocketURL": "https://socket.example.test",
        "MahamAPIEncryptionKey": String(repeating: "a", count: 32),
        "MahamAPIEncryptionIV": String(repeating: "b", count: 16),
        "MahamAPIDecryptionKey": String(repeating: "c", count: 32),
        "MahamAPIDecryptionIV": String(repeating: "d", count: 16),
        "MahamS3Bucket": "example-bucket",
        "MahamS3Region": "eu-west-2",
        "CFBundleName": "MahamSecurity",
    ] }

    private static let requiredKeys = [
        "MahamEnvironment", "MahamAPIBaseURL", "MahamSocketURL", "MahamAPIEncryptionKey",
        "MahamAPIEncryptionIV", "MahamAPIDecryptionKey", "MahamAPIDecryptionIV", "MahamS3Bucket",
        "MahamS3Region",
    ]

    @Test("every setting is read from its Info.plist key")
    func reading() throws {
        let configuration = try AppConfiguration(infoDictionary: Self.complete)

        #expect(configuration.environment == "development")
        #expect(configuration.isProduction == false)
        #expect(configuration.apiBaseURL.absoluteString == "https://api.example.test/api/v1")
        #expect(configuration.socketURL.absoluteString == "https://socket.example.test")
        #expect(configuration.requestKeys.key == String(repeating: "a", count: 32))
        #expect(configuration.requestKeys.iv == String(repeating: "b", count: 16))
        #expect(configuration.responseKeys.key == String(repeating: "c", count: 32))
        #expect(configuration.responseKeys.iv == String(repeating: "d", count: 16))
        #expect(configuration.s3Bucket == "example-bucket")
        #expect(configuration.s3Region == "eu-west-2")
    }

    @Test("surrounding white space is ignored and Release builds are production")
    func trimming() throws {
        var dictionary = Self.complete
        dictionary["MahamEnvironment"] = " production\n"
        dictionary["MahamAPIBaseURL"] = "  https://api.example.test  "

        let configuration = try AppConfiguration(infoDictionary: dictionary)

        #expect(configuration.environment == "production")
        #expect(configuration.isProduction)
        #expect(configuration.apiBaseURL.absoluteString == "https://api.example.test")
    }

    @Test("an absent key is reported by name", arguments: requiredKeys)
    func absent(key: String) {
        var dictionary = Self.complete
        dictionary[key] = nil
        #expect(throws: AppConfigurationError.missing(key: key)) {
            try AppConfiguration(infoDictionary: dictionary)
        }
    }

    @Test("an empty value, a value of another type and an unsubstituted build setting count as missing",
          arguments: requiredKeys)
    func unusable(key: String) {
        let values: [Any] = ["", "   ", "$(MAHAM_SETTING)", 42]
        for value in values {
            var dictionary = Self.complete
            dictionary[key] = value
            #expect(throws: AppConfigurationError.missing(key: key)) {
                try AppConfiguration(infoDictionary: dictionary)
            }
        }
    }

    @Test("an address must be absolute http or https",
          arguments: ["MahamAPIBaseURL", "MahamSocketURL"], ["api.example.test", "ftp://example.test", "https://", "https:/example"])
    func badAddress(key: String, value: String) {
        var dictionary = Self.complete
        dictionary[key] = value
        #expect(throws: AppConfigurationError.invalidURL(key: key)) {
            try AppConfiguration(infoDictionary: dictionary)
        }
    }

    @Test("the keys never appear in a description")
    func redaction() throws {
        let configuration = try AppConfiguration(infoDictionary: Self.complete)
        for text in [String(describing: configuration), String(reflecting: configuration), "\(configuration)"] {
            #expect(!text.contains("aaaa"))
            #expect(!text.contains("bbbb"))
            #expect(!text.contains("cccc"))
            #expect(!text.contains("dddd"))
            #expect(text.contains("api.example.test"))
        }
    }

    @Test("the HTTP settings carry the addresses, the keys and the stored language")
    func apiConfiguration() throws {
        let preferences = InMemoryPreferencesStore()
        let configuration = try AppConfiguration(infoDictionary: Self.complete)

        let api = configuration.apiConfiguration(preferences: preferences)

        #expect(api.baseURL == configuration.apiBaseURL)
        #expect(api.requestKeys.key == configuration.requestKeys.key)
        #expect(api.responseKeys.iv == configuration.responseKeys.iv)
        #expect(api.languageCode() == "en")

        preferences.set("ur", forKey: PreferenceKey.languageCode)
        #expect(api.languageCode() == "ur")
    }

    @Test("an API client can be built from the settings")
    func client() throws {
        let configuration = try AppConfiguration(infoDictionary: Self.complete)
        _ = try APIClient(
            configuration: configuration.apiConfiguration(preferences: InMemoryPreferencesStore()),
            tokenStore: InMemoryTokenStore()
        )
    }
}
