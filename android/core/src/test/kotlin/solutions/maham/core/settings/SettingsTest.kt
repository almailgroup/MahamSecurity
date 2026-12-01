package solutions.maham.core.settings

import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.session.SessionStorage
import solutions.maham.core.storage.InMemoryPreferenceStore
import solutions.maham.core.storage.PreferenceKeys

private class FakeLocaleApplier(var applied: String? = null) : LocaleApplier {
    val calls = mutableListOf<String>()

    override fun appliedLanguageTag(): String? = applied

    override fun apply(languageTag: String) {
        calls += languageTag
        applied = languageTag
    }
}

private class FakeThemeApplier : ThemeApplier {
    val calls = mutableListOf<ThemeMode>()

    override fun apply(mode: ThemeMode) {
        calls += mode
    }
}

class LanguageTest {

    private val store = InMemoryPreferenceStore()
    private val applier = FakeLocaleApplier()

    private suspend fun started(): LanguageManager = LanguageManager(store, applier).also { it.load() }

    @Test
    fun `the four languages, their codes, names and directions`() {
        assertEquals(listOf("en", "ar", "hi", "ur"), AppLanguage.entries.map { it.code })
        assertEquals(listOf("English", "العربية", "हिन्दी", "اردو"), AppLanguage.entries.map { it.nativeName })
        assertEquals(
            listOf(AppLanguage.ARABIC, AppLanguage.URDU),
            AppLanguage.entries.filter { it.isRightToLeft },
        )
    }

    @Test
    fun `language tags are read by their language part`() {
        assertEquals(AppLanguage.ARABIC, AppLanguage.fromLanguageTag("ar"))
        assertEquals(AppLanguage.ARABIC, AppLanguage.fromLanguageTag("ar-KW"))
        assertEquals(AppLanguage.URDU, AppLanguage.fromLanguageTag("ur_PK"))
        assertEquals(AppLanguage.HINDI, AppLanguage.fromLanguageTag("HI-in"))
        assertNull(AppLanguage.fromLanguageTag("fr-FR"))
        assertNull(AppLanguage.fromLanguageTag(""))
        assertNull(AppLanguage.fromLanguageTag(null))
    }

    @Test
    fun `a fresh install starts in English and sends en`() = runTest {
        val manager = started()

        assertEquals(AppLanguage.ENGLISH, manager.language.value)
        assertEquals("en", manager.languageCode())
        assertTrue("loading alone does not touch the platform", applier.calls.isEmpty())
    }

    @Test
    fun `a chosen language is applied, sent in the header and still there after a restart`() = runTest {
        val manager = started()

        manager.select(AppLanguage.URDU)

        assertEquals(AppLanguage.URDU, manager.language.value)
        assertEquals("ur", manager.languageCode())
        assertEquals(listOf("ur"), applier.calls)
        assertEquals("ur", store.string(PreferenceKeys.LANGUAGE_CODE))

        val restarted = started()
        assertEquals(AppLanguage.URDU, restarted.language.value)
        assertEquals("ur", restarted.languageCode())
        assertTrue(restarted.language.value.isRightToLeft)
    }

    @Test
    fun `the language survives a sign-out`() = runTest {
        started().select(AppLanguage.HINDI)

        SessionStorage(store).clear()

        assertEquals(AppLanguage.HINDI, started().language.value)
    }

    @Test
    fun `a stored code that is not one of the four falls back to English`() = runTest {
        store.putString(PreferenceKeys.LANGUAGE_CODE, "fr")

        assertEquals(AppLanguage.ENGLISH, started().language.value)
    }

    @Test
    fun `sync applies the stored language when the platform has none yet`() = runTest {
        store.putString(PreferenceKeys.LANGUAGE_CODE, "ar")
        val manager = started()

        manager.syncWithPlatform()

        assertEquals(listOf("ar"), applier.calls)
        assertEquals(AppLanguage.ARABIC, manager.language.value)
    }

    @Test
    fun `sync makes a fresh install English whatever the device language is`() = runTest {
        val manager = started()

        manager.syncWithPlatform()

        assertEquals(listOf("en"), applier.calls)
        assertNull("nothing is stored until the user chooses", store.string(PreferenceKeys.LANGUAGE_CODE))
    }

    @Test
    fun `sync adopts a language chosen in the system settings`() = runTest {
        store.putString(PreferenceKeys.LANGUAGE_CODE, "en")
        val manager = started()
        applier.applied = "ur"

        manager.syncWithPlatform()

        assertEquals(AppLanguage.URDU, manager.language.value)
        assertEquals("ur", manager.languageCode())
        assertEquals("ur", store.string(PreferenceKeys.LANGUAGE_CODE))
        assertTrue(applier.calls.isEmpty())
    }

    @Test
    fun `sync does nothing when both sides agree`() = runTest {
        val manager = started()
        manager.select(AppLanguage.ARABIC)
        applier.calls.clear()

        manager.syncWithPlatform()

        assertTrue(applier.calls.isEmpty())
        assertEquals(AppLanguage.ARABIC, manager.language.value)
    }

    @Test
    fun `sync replaces a platform language the app does not have`() = runTest {
        val manager = started()
        applier.applied = "fr"

        manager.syncWithPlatform()

        assertEquals(listOf("en"), applier.calls)
    }
}

class ThemeTest {

    private val store = InMemoryPreferenceStore()
    private val applier = FakeThemeApplier()

    private suspend fun started(): ThemeManager = ThemeManager(store, applier).also { it.load() }

    @Test
    fun `the stored values are the Flutter ones`() {
        assertEquals(listOf("light", "dark", "system"), ThemeMode.entries.map { it.storageValue })
    }

    @Test
    fun `light is the mode of a fresh install and is applied at start`() = runTest {
        val manager = started()

        assertEquals(ThemeMode.LIGHT, manager.mode.value)
        assertEquals(listOf(ThemeMode.LIGHT), applier.calls)
    }

    @Test
    fun `each mode is applied, stored at once and still there after a restart`() = runTest {
        for (mode in listOf(ThemeMode.DARK, ThemeMode.SYSTEM, ThemeMode.LIGHT)) {
            val manager = started()
            applier.calls.clear()

            manager.select(mode)

            assertEquals(mode, manager.mode.value)
            assertEquals(listOf(mode), applier.calls)
            assertEquals(mode.storageValue, store.string(PreferenceKeys.THEME_MODE))
            assertEquals(mode, started().mode.value)
        }
    }

    @Test
    fun `the theme survives a sign-out`() = runTest {
        started().select(ThemeMode.DARK)

        SessionStorage(store).clear()

        assertEquals(ThemeMode.DARK, started().mode.value)
    }

    @Test
    fun `an unknown stored value falls back to light`() = runTest {
        store.putString(PreferenceKeys.THEME_MODE, "sepia")

        assertEquals(ThemeMode.LIGHT, started().mode.value)
    }

    @Test
    fun `the accent starts neutral, is stored at once and is still there after a restart`() = runTest {
        assertEquals(ThemeAccent.NEUTRAL, started().accent.value)

        for (accent in listOf(ThemeAccent.GREEN, ThemeAccent.RED, ThemeAccent.YELLOW, ThemeAccent.NEUTRAL)) {
            val manager = started()
            applier.calls.clear()

            manager.selectAccent(accent)

            assertEquals(accent, manager.accent.value)
            assertEquals(accent.storageValue, store.string(PreferenceKeys.THEME_ACCENT))
            assertEquals("the accent is not a platform setting", emptyList<ThemeMode>(), applier.calls)
            assertEquals(accent, started().accent.value)
        }
    }

    @Test
    fun `the accent is stored under the Flutter key with the Flutter values`() {
        assertEquals("primary_color_key", PreferenceKeys.THEME_ACCENT)
        assertEquals(
            listOf("themeBlue", "themeGreen", "themeRed", "themeYellow"),
            ThemeAccent.entries.map { it.storageValue },
        )
    }

    @Test
    fun `the accent survives a sign-out and an unknown stored value falls back to neutral`() = runTest {
        started().selectAccent(ThemeAccent.GREEN)
        SessionStorage(store).clear()
        assertEquals(ThemeAccent.GREEN, started().accent.value)

        store.putString(PreferenceKeys.THEME_ACCENT, "themePurple")
        assertEquals(ThemeAccent.NEUTRAL, started().accent.value)
    }

    @Test
    fun `only the system mode follows the device`() {
        assertFalse(ThemeMode.LIGHT.isDark(systemIsDark = true))
        assertTrue(ThemeMode.DARK.isDark(systemIsDark = false))
        assertTrue(ThemeMode.SYSTEM.isDark(systemIsDark = true))
        assertFalse(ThemeMode.SYSTEM.isDark(systemIsDark = false))
    }
}

class IntroFlagTest {

    private val store = InMemoryPreferenceStore()

    private suspend fun started(): IntroFlag = IntroFlag(store).also { it.load() }

    @Test
    fun `the intro is pending on a fresh install`() = runTest {
        assertTrue(started().pending.value)
    }

    @Test
    fun `a completed intro stays completed after a restart and a sign-out`() = runTest {
        val flag = started()

        flag.complete()
        SessionStorage(store).clear()

        assertFalse(flag.pending.value)
        assertFalse(started().pending.value)
    }
}
