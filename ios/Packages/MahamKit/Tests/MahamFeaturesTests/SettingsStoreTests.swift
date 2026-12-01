import Foundation
import Testing
@testable import MahamFeatures

@MainActor
@Suite("Language")
struct LanguageStoreTests {
    @Test("the four languages, in picker order, with their codes and directions")
    func languages() {
        #expect(AppLanguage.allCases == [.english, .arabic, .hindi, .urdu])
        #expect(AppLanguage.allCases.map(\.code) == ["en", "ar", "hi", "ur"])
        #expect(AppLanguage.allCases.map(\.isRightToLeft) == [false, true, false, true])
        #expect(AppLanguage.allCases.map(\.nativeName) == ["English", "العربية", "हिन्दी", "اردو"])
    }

    @Test("a fresh install starts in English")
    func defaultLanguage() {
        let preferences = InMemoryPreferencesStore()
        let store = LanguageStore(preferences: preferences)

        #expect(store.language == .english)
        #expect(store.isRightToLeft == false)
        #expect(LanguageStore.headerValue(in: preferences) == "en")
    }

    @Test("a chosen language is applied at once, stored, and sent in the lang header")
    func selection() {
        let preferences = InMemoryPreferencesStore()
        let store = LanguageStore(preferences: preferences)

        store.select(.arabic)

        #expect(store.language == .arabic)
        #expect(store.isRightToLeft)
        #expect(preferences.string(forKey: "language_code") == "ar")
        #expect(LanguageStore.headerValue(in: preferences) == "ar")
    }

    @Test("the language survives a restart", arguments: AppLanguage.allCases)
    func persistence(language: AppLanguage) {
        let preferences = InMemoryPreferencesStore()
        LanguageStore(preferences: preferences).select(language)

        let relaunched = LanguageStore(preferences: preferences)
        #expect(relaunched.language == language)
        #expect(relaunched.isRightToLeft == language.isRightToLeft)
    }

    @Test("a stored code the app does not know reads as English", arguments: ["fr", "", "english", "  "])
    func unknownCode(code: String) {
        let preferences = InMemoryPreferencesStore()
        preferences.set(code, forKey: PreferenceKey.languageCode)

        #expect(LanguageStore(preferences: preferences).language == .english)
        #expect(LanguageStore.headerValue(in: preferences) == "en")
    }

    @Test("codes are read without regard to case or surrounding space")
    func lenientCode() {
        #expect(AppLanguage(code: " UR ") == .urdu)
        #expect(AppLanguage(code: nil) == .english)
    }
}

@MainActor
@Suite("Theme")
struct ThemeStoreTests {
    @Test("a fresh install is light")
    func defaultMode() {
        let store = ThemeStore(preferences: InMemoryPreferencesStore())
        #expect(store.mode == .light)
        #expect(store.isDarkModeOn == false)
    }

    @Test("the mode survives a restart", arguments: ThemeMode.allCases)
    func persistence(mode: ThemeMode) {
        let preferences = InMemoryPreferencesStore()
        ThemeStore(preferences: preferences).select(mode)

        #expect(preferences.string(forKey: "theme_mode") == mode.rawValue)
        #expect(ThemeStore(preferences: preferences).mode == mode)
    }

    @Test("the stored values are the Flutter ones")
    func storedValues() {
        #expect(ThemeMode.allCases.map(\.rawValue) == ["light", "dark", "system"])
    }

    @Test("light and dark are forced; system leaves the choice to the device")
    func appearance() {
        #expect(ThemeMode.light.prefersDark == false)
        #expect(ThemeMode.dark.prefersDark == true)
        #expect(ThemeMode.system.prefersDark == nil)
    }

    @Test("the dark mode switch writes dark or light")
    func darkModeSwitch() {
        let preferences = InMemoryPreferencesStore()
        let store = ThemeStore(preferences: preferences)

        store.setDarkMode(true)
        #expect(store.mode == .dark)
        #expect(store.isDarkModeOn)

        store.select(.system)
        #expect(store.isDarkModeOn == false)

        store.setDarkMode(false)
        #expect(store.mode == .light)
        #expect(preferences.string(forKey: PreferenceKey.themeMode) == "light")
    }

    @Test("a stored value the app does not know reads as light")
    func unknownValue() {
        let preferences = InMemoryPreferencesStore()
        preferences.set("sepia", forKey: PreferenceKey.themeMode)
        #expect(ThemeStore(preferences: preferences).mode == .light)
    }

    @Test("the four accents, in picker order, with the values the Flutter app stores")
    func accents() {
        #expect(ThemeAccent.allCases == [.neutral, .green, .red, .yellow])
        #expect(ThemeAccent.allCases.map(\.rawValue) == ["themeBlue", "themeGreen", "themeRed", "themeYellow"])
        #expect(ThemeAccent.allCases.map(\.name) == [
            .themeAccentGrey, .themeAccentGreen, .themeAccentPink, .themeAccentOrange,
        ])
    }

    @Test("a fresh install has the neutral accent")
    func defaultAccent() {
        #expect(ThemeStore(preferences: InMemoryPreferencesStore()).accent == .neutral)
    }

    @Test("a chosen accent is applied at once, stored, and survives a restart", arguments: ThemeAccent.allCases)
    func accentSelection(accent: ThemeAccent) {
        let preferences = InMemoryPreferencesStore()
        let store = ThemeStore(preferences: preferences)

        store.select(accent)

        #expect(store.accent == accent)
        #expect(preferences.string(forKey: "primary_color_key") == accent.rawValue)
        #expect(ThemeStore(preferences: preferences).accent == accent)
        #expect(store.mode == .light)
    }

    @Test("a stored accent the app does not know reads as neutral")
    func unknownAccent() {
        let preferences = InMemoryPreferencesStore()
        preferences.set("themePurple", forKey: PreferenceKey.themeAccent)
        #expect(ThemeStore(preferences: preferences).accent == .neutral)
    }
}
