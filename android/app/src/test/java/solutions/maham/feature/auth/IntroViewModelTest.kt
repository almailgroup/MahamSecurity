package solutions.maham.feature.auth

import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.core.settings.AppLanguage
import solutions.maham.core.settings.IntroFlag
import solutions.maham.core.settings.LanguageManager
import solutions.maham.core.storage.InMemoryPreferenceStore
import solutions.maham.core.storage.PreferenceKeys
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.navigation.RecordingLocaleApplier

class IntroViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val store = InMemoryPreferenceStore()
    private val introFlag = IntroFlag(store)
    private val locales = RecordingLocaleApplier()
    private val languageManager = LanguageManager(store, locales)
    // Built on first use, once the rule has put the test dispatcher in place of the main one.
    private val viewModel by lazy { IntroViewModel(introFlag, languageManager) }

    @Test
    fun `finishing ends the intro for good`() = runTest {
        introFlag.load()
        assertTrue(introFlag.pending.value)

        viewModel.finish()

        assertFalse(introFlag.pending.value)
        assertEquals(false, store.boolean(PreferenceKeys.SHOW_INTRO))
        // A later start reads the stored flag and goes straight to sign-in.
        assertFalse(IntroFlag(store).also { it.load() }.pending.value)
    }

    @Test
    fun `choosing a language applies and stores it without ending the intro`() = runTest {
        viewModel.selectLanguage(AppLanguage.ARABIC)

        assertEquals(AppLanguage.ARABIC, viewModel.language.value)
        assertEquals(listOf("ar"), locales.applied)
        assertEquals("ar", store.string(PreferenceKeys.LANGUAGE_CODE))
        assertTrue(introFlag.pending.value)
    }
}
