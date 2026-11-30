package solutions.maham.feature.signedout

import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import solutions.maham.core.settings.AppLanguage
import solutions.maham.core.settings.LanguageManager
import solutions.maham.core.settings.ThemeManager
import solutions.maham.core.settings.ThemeMode
import solutions.maham.core.storage.InMemoryPreferenceStore
import solutions.maham.core.storage.PreferenceKeys
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.navigation.RecordingLocaleApplier
import solutions.maham.navigation.RecordingThemeApplier

class SignedOutPlaceholderViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val store = InMemoryPreferenceStore()
    private val locales = RecordingLocaleApplier()
    private val themes = RecordingThemeApplier()
    private val languageManager = LanguageManager(store, locales)
    private val themeManager = ThemeManager(store, themes)

    @Test
    fun `the state starts from the stored language and theme`() = runTest {
        store.putString(PreferenceKeys.LANGUAGE_CODE, "ur")
        store.putString(PreferenceKeys.THEME_MODE, "dark")
        languageManager.load()
        themeManager.load()

        val state = SignedOutPlaceholderViewModel(languageManager, themeManager).state.value

        assertEquals(SignedOutPlaceholderState(AppLanguage.URDU, ThemeMode.DARK), state)
    }

    @Test
    fun `choosing a language stores it, applies it and shows it`() = runTest {
        val viewModel = SignedOutPlaceholderViewModel(languageManager, themeManager)

        viewModel.selectLanguage(AppLanguage.ARABIC)

        assertEquals(AppLanguage.ARABIC, viewModel.state.value.language)
        assertEquals(listOf("ar"), locales.applied)
        assertEquals("ar", store.string(PreferenceKeys.LANGUAGE_CODE))
        assertEquals("ar", languageManager.languageCode())
    }

    @Test
    fun `choosing a theme stores it, applies it and shows it`() = runTest {
        val viewModel = SignedOutPlaceholderViewModel(languageManager, themeManager)

        viewModel.selectTheme(ThemeMode.DARK)
        viewModel.selectTheme(ThemeMode.SYSTEM)

        assertEquals(ThemeMode.SYSTEM, viewModel.state.value.themeMode)
        assertEquals(listOf(ThemeMode.DARK, ThemeMode.SYSTEM), themes.applied)
        assertEquals("system", store.string(PreferenceKeys.THEME_MODE))
    }
}
