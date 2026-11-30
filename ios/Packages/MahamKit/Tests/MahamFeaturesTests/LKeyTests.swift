import Testing
@testable import MahamFeatures

@Suite("Localization keys")
struct LKeyTests {
    @Test("generated keys keep the Flutter key as their raw value")
    func generatedKeys() {
        #expect(LKey.appName.rawValue == "appName")
        #expect(LKey.appName.table == "Localizable")
        #expect(LKey.selfLabel.rawValue == "self")
    }
}
