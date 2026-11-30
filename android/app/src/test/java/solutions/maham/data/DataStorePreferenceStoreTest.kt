package solutions.maham.data

import java.io.File
import kotlinx.coroutines.runBlocking
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.User
import solutions.maham.core.session.SessionStorage
import solutions.maham.core.settings.AppLanguage
import solutions.maham.core.settings.IntroFlag
import solutions.maham.core.settings.LanguageManager
import solutions.maham.core.settings.LocaleApplier
import solutions.maham.core.settings.ThemeManager
import solutions.maham.core.settings.ThemeMode
import solutions.maham.core.storage.PreferenceKeys

class DataStorePreferenceStoreTest {

    @get:Rule
    val folder = TemporaryFolder()

    private val file: File by lazy { File(folder.root, "test.preferences_pb") }
    private val preferences by lazy { PreferencesFile(file) }

    private val localeApplier = object : LocaleApplier {
        var applied: String? = null
        override fun appliedLanguageTag(): String? = applied
        override fun apply(languageTag: String) {
            applied = languageTag
        }
    }

    @After
    fun close() = runBlocking { preferences.close() }

    @Test
    fun `strings and booleans are still there after a restart`() = runBlocking {
        val store = preferences.open()
        store.putString("language_code", "ar")
        store.putBoolean("show_intro", false)
        store.putBoolean("notification_status", true)

        val restarted = preferences.open()

        assertEquals("ar", restarted.string("language_code"))
        assertEquals(false, restarted.boolean("show_intro"))
        assertEquals(true, restarted.boolean("notification_status"))
    }

    @Test
    fun `a missing entry reads as null`() = runBlocking {
        val store = preferences.open()

        assertNull(store.string("language_code"))
        assertNull(store.boolean("show_intro"))
    }

    @Test
    fun `storing null removes the entry`() = runBlocking {
        val store = preferences.open()
        store.putString("theme_mode", "dark")
        store.putBoolean("show_intro", false)

        store.putString("theme_mode", null)
        store.putBoolean("show_intro", null)

        val restarted = preferences.open()
        assertNull(restarted.string("theme_mode"))
        assertNull(restarted.boolean("show_intro"))
    }

    @Test
    fun `an entry of another type reads as missing`() = runBlocking {
        val store = preferences.open()
        store.putString("show_intro", "yes")
        store.putBoolean("theme_mode", true)

        assertNull(store.boolean("show_intro"))
        assertNull(store.string("theme_mode"))
    }

    @Test
    fun `removing all but some keys keeps exactly those, also after a restart`() = runBlocking {
        val store = preferences.open()
        store.putString("language_code", "ur")
        store.putString("user", "{}")
        store.putBoolean("is_guard_check_in", true)
        store.putBoolean("show_intro", false)

        store.removeAllExcept(setOf("language_code", "show_intro", "never_written"))

        val restarted = preferences.open()
        assertEquals("ur", restarted.string("language_code"))
        assertEquals(false, restarted.boolean("show_intro"))
        assertNull(restarted.string("user"))
        assertNull(restarted.boolean("is_guard_check_in"))
    }

    @Test
    fun `a file that cannot be read counts as empty and does not break writes`() = runBlocking {
        file.writeBytes(byteArrayOf(0x13, 0x37, 0x00, 0x7F, 0x55))
        val store = preferences.open()

        assertNull(store.string("language_code"))
        store.putString("language_code", "hi")
        store.removeAllExcept(emptySet())
    }

    @Test
    fun `the language is persisted`() = runBlocking {
        LanguageManager(preferences.open(), localeApplier).apply { load() }.select(AppLanguage.ARABIC)

        val restarted = LanguageManager(preferences.open(), localeApplier).apply { load() }

        assertEquals(AppLanguage.ARABIC, restarted.language.value)
        assertEquals("ar", restarted.languageCode())
    }

    @Test
    fun `the theme is persisted`() = runBlocking {
        val applied = mutableListOf<ThemeMode>()
        ThemeManager(preferences.open(), applied::add).apply { load() }.select(ThemeMode.SYSTEM)

        val restarted = ThemeManager(preferences.open(), applied::add).apply { load() }

        assertEquals(ThemeMode.SYSTEM, restarted.mode.value)
        assertEquals(listOf(ThemeMode.LIGHT, ThemeMode.SYSTEM, ThemeMode.SYSTEM), applied)
    }

    @Test
    fun `the user and the permissions are persisted, and a sign-out leaves only the device settings`() = runBlocking {
        val user = User(id = "user-1", name = "Test User", accountType = AccountType.COMPANY_ROLE)
        val store = preferences.open()
        SessionStorage(store).saveUser(user)
        SessionStorage(store).savePermissions(listOf("employee_list", "policy_List"))
        LanguageManager(store, localeApplier).select(AppLanguage.URDU)
        ThemeManager(store) {}.select(ThemeMode.DARK)
        IntroFlag(store).complete()

        val restarted = preferences.open()
        assertEquals(user, SessionStorage(restarted).user())
        assertEquals(setOf("employee_list", "policy_List"), SessionStorage(restarted).permissions())

        SessionStorage(restarted).clear()

        val afterSignOut = preferences.open()
        assertNull(SessionStorage(afterSignOut).user())
        assertEquals(emptySet<String>(), SessionStorage(afterSignOut).permissions())
        assertEquals("ur", afterSignOut.string(PreferenceKeys.LANGUAGE_CODE))
        assertEquals("dark", afterSignOut.string(PreferenceKeys.THEME_MODE))
        assertEquals(false, afterSignOut.boolean(PreferenceKeys.SHOW_INTRO))
    }
}
