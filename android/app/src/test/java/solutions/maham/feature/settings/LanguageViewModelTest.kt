package solutions.maham.feature.settings

import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.model.AccountType
import solutions.maham.core.network.ApiException
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.user
import solutions.maham.core.settings.AppLanguage
import solutions.maham.core.settings.LanguageManager
import solutions.maham.core.storage.InMemoryPreferenceStore
import solutions.maham.core.storage.PreferenceKeys
import solutions.maham.designsystem.message.AppMessage
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.httpFailure
import solutions.maham.feature.auth.record
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.navigation.RecordingLocaleApplier
import solutions.maham.testing.ScriptedAccountRepository
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testUser

@OptIn(ExperimentalCoroutinesApi::class)
class LanguageViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val accounts = ScriptedAccountRepository()
    private val messenger = AppMessenger()
    private val store = InMemoryPreferenceStore()
    private val localeApplier = RecordingLocaleApplier()
    private val languageManager = LanguageManager(store, localeApplier)
    private lateinit var sessionManager: SessionManager

    private suspend fun TestScope.viewModel(type: AccountType = AccountType.GUARD): LanguageViewModel {
        sessionManager = signedInSession(testUser(type), accounts = accounts, store = store)
        accounts.calls.clear()
        // Stands in for the application scope: the save outlives the screen.
        val appScope = CoroutineScope(backgroundScope.coroutineContext + UnconfinedTestDispatcher(testScheduler))
        return LanguageViewModel(languageManager, accounts, sessionManager, messenger, appScope)
    }

    @Test
    fun `the screen opens on the language of the app`() = runTest {
        store.putString(PreferenceKeys.LANGUAGE_CODE, "ur")
        languageManager.load()

        assertEquals(AppLanguage.URDU, viewModel().state.value)
    }

    @Test
    fun `a choice is applied, kept on the device, sent to the profile and published, in that order`() = runTest {
        val viewModel = viewModel()
        val order = mutableListOf<String>()
        accounts.languageAnswer = { code ->
            order += "applied ${localeApplier.applied.lastOrNull()}, stored ${store.string(PreferenceKeys.LANGUAGE_CODE)}"
            order += "sent $code, header ${languageManager.languageCode()}"
        }

        viewModel.select(AppLanguage.ARABIC)

        assertEquals(listOf("applied ar, stored ar", "sent ar, header ar"), order)
        assertEquals(AppLanguage.ARABIC, viewModel.state.value)
        assertEquals(listOf("updateLanguage(ar)"), accounts.calls)
        assertEquals("ar", sessionManager.state.value.user?.language)
    }

    @Test
    fun `choosing the current language does nothing`() = runTest {
        val viewModel = viewModel()

        viewModel.select(AppLanguage.ENGLISH)

        assertEquals(emptyList<String>(), accounts.calls)
        assertEquals(emptyList<String>(), localeApplier.applied)
    }

    @Test
    fun `when the profile cannot be reached the app still changes language and the failure is shown`() = runTest {
        val viewModel = viewModel()
        val shown = record(messenger)
        accounts.languageAnswer = { throw ApiException.NoConnection() }

        viewModel.select(AppLanguage.HINDI)

        assertEquals(AppLanguage.HINDI, viewModel.state.value)
        assertEquals("hi", store.string(PreferenceKeys.LANGUAGE_CODE))
        assertEquals(listOf("hi"), localeApplier.applied)
        assertEquals("the profile keeps what it had", null, sessionManager.state.value.user?.language)
        assertEquals(listOf(AppMessage(uiText(R.string.internet_error_description), MessageKind.ERROR)), shown)
    }

    @Test
    fun `a company role that may not edit its profile changes language without a complaint`() = runTest {
        val viewModel = viewModel(AccountType.COMPANY_ROLE)
        val shown = record(messenger)
        accounts.languageAnswer = {
            throw httpFailure(406, "You do not have the required permissions to access this module.")
        }

        viewModel.select(AppLanguage.ARABIC)

        assertEquals(AppLanguage.ARABIC, viewModel.state.value)
        assertEquals(listOf("ar"), localeApplier.applied)
        assertEquals(emptyList<AppMessage>(), shown)
    }

    @Test
    fun `quick choices are applied at once and saved one after the other, the last one last`() = runTest {
        val viewModel = viewModel()
        val firstSave = CompletableDeferred<Unit>()
        accounts.languageAnswer = { code -> if (code == "ar") firstSave.await() }

        viewModel.select(AppLanguage.ARABIC)
        viewModel.select(AppLanguage.URDU)

        assertEquals("the second choice does not wait for the first save", listOf("ar", "ur"), localeApplier.applied)
        assertEquals(listOf("updateLanguage(ar)"), accounts.calls)

        firstSave.complete(Unit)

        assertEquals(listOf("updateLanguage(ar)", "updateLanguage(ur)"), accounts.calls)
        assertEquals("ur", sessionManager.state.value.user?.language)
    }
}
