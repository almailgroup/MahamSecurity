package solutions.maham.feature.settings

import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.core.legal.LegalChanges
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.LegalDocument
import solutions.maham.core.model.LegalDocumentType
import solutions.maham.core.model.Permission
import solutions.maham.core.model.User
import solutions.maham.core.network.ApiException
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.settings.AppLanguage
import solutions.maham.core.settings.LanguageManager
import solutions.maham.core.storage.InMemoryPreferenceStore
import solutions.maham.core.storage.PreferenceKeys
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.navigation.RecordingLocaleApplier
import solutions.maham.testing.ScriptedAccountRepository
import solutions.maham.testing.ScriptedLegalRepository
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testUser

class LegalViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val accounts = ScriptedAccountRepository()
    private val legal = ScriptedLegalRepository()
    private val store = InMemoryPreferenceStore()
    private val languageManager = LanguageManager(store, RecordingLocaleApplier())
    private val changes = LegalChanges()
    private lateinit var sessionManager: SessionManager

    private suspend fun document(
        user: User,
        vararg permissions: Permission,
        type: LegalDocumentType = LegalDocumentType.PRIVACY_POLICY,
    ): LegalDocumentViewModel {
        sessionManager = signedInSession(user, *permissions, accounts = accounts, store = store)
        return LegalDocumentViewModel(LegalDocumentRoute(type.value), legal, sessionManager, languageManager, changes)
    }

    private fun access(type: AccountType, vararg permissions: Permission) =
        Access(type, permissions.map { it.key }.toSet())

    @Test
    fun `who may read the legal pages`() {
        assertTrue(access(AccountType.GUARD).canReadLegalPages())
        assertTrue(access(AccountType.SITE_SUPERVISOR).canReadLegalPages())
        assertTrue(access(AccountType.COMPANY).canReadLegalPages())
        assertFalse(access(AccountType.COMPANY_ROLE).canReadLegalPages())
        assertTrue(access(AccountType.COMPANY_ROLE, Permission.COMPANY_CMS_PAGE_VIEW).canReadLegalPages())
    }

    @Test
    fun `who is offered the editor`() {
        assertFalse("a guard only reads", access(AccountType.GUARD).canEditLegalPages())
        assertTrue(access(AccountType.COMPANY).canEditLegalPages())
        assertFalse("the server refuses a site supervisor's change", access(AccountType.SITE_SUPERVISOR).canEditLegalPages())
        assertFalse(access(AccountType.COMPANY_ROLE, Permission.COMPANY_CMS_PAGE_VIEW).canEditLegalPages())
        assertTrue(access(AccountType.COMPANY_ROLE, Permission.COMPANY_CMS_UPDATE).canEditLegalPages())
        assertFalse(Access.NONE.canEditLegalPages())
    }

    @Test
    fun `the list is open to everyone but a company role without the permission`() = runTest {
        assertTrue(LegalViewModel(signedInSession(testUser(AccountType.GUARD))).state.value)
        assertFalse(LegalViewModel(signedInSession(testUser(AccountType.COMPANY_ROLE))).state.value)
        assertTrue(
            LegalViewModel(signedInSession(testUser(AccountType.COMPANY_ROLE), Permission.COMPANY_CMS_PAGE_VIEW)).state.value,
        )
    }

    @Test
    fun `a page opens in the language of the app`() = runTest {
        store.putString(PreferenceKeys.LANGUAGE_CODE, "ar")
        languageManager.load()
        legal.answer = { LegalDocument("<p>سياسة</p>") }

        val state = document(testUser(AccountType.GUARD), type = LegalDocumentType.TERMS_AND_CONDITIONS).state.value

        assertEquals(listOf(LegalDocumentType.TERMS_AND_CONDITIONS to "ar"), legal.calls)
        assertEquals(LegalDocumentType.TERMS_AND_CONDITIONS, state.type)
        assertEquals(AppLanguage.ARABIC, state.language)
        assertEquals(LegalContent.Loaded("<p>سياسة</p>"), state.content)
        assertFalse(state.canEdit)
    }

    @Test
    fun `every change of tab asks the server again`() = runTest {
        legal.answer = { language -> LegalDocument("<p>$language</p>") }
        val viewModel = document(testUser(AccountType.COMPANY))

        viewModel.selectLanguage(AppLanguage.HINDI)
        viewModel.selectLanguage(AppLanguage.ENGLISH)

        assertEquals(listOf("en", "hi", "en"), legal.calls.map { it.second })
        assertEquals(AppLanguage.ENGLISH, viewModel.state.value.language)
        assertEquals(LegalContent.Loaded("<p>en</p>"), viewModel.state.value.content)
        assertTrue(viewModel.state.value.canEdit)
    }

    @Test
    fun `the page waits while it loads, and a slower answer for a tab that was left is dropped`() = runTest {
        val english = CompletableDeferred<LegalDocument>()
        legal.answer = { language -> if (language == "en") english.await() else LegalDocument("<p>اردو</p>") }
        val viewModel = document(testUser(AccountType.GUARD))
        assertEquals(LegalContent.Loading, viewModel.state.value.content)

        viewModel.selectLanguage(AppLanguage.URDU)
        english.complete(LegalDocument("<p>late</p>"))

        assertEquals(AppLanguage.URDU, viewModel.state.value.language)
        assertEquals(LegalContent.Loaded("<p>اردو</p>"), viewModel.state.value.content)
    }

    @Test
    fun `a page that was never written loads as empty`() = runTest {
        legal.answer = { LegalDocument(description = null) }

        assertEquals(LegalContent.Loaded(null), document(testUser(AccountType.GUARD)).state.value.content)
    }

    @Test
    fun `a failure is shown in place of the page and can be tried again`() = runTest {
        val failure = ApiException.NoConnection()
        legal.answer = { throw failure }
        val viewModel = document(testUser(AccountType.GUARD))
        assertEquals(LegalContent.Failed(failure), viewModel.state.value.content)

        legal.answer = { LegalDocument("<p>back</p>") }
        viewModel.retry()

        assertEquals(LegalContent.Loaded("<p>back</p>"), viewModel.state.value.content)
        assertEquals(2, legal.calls.size)
    }

    @Test
    fun `a company role without the permission is refused before the server is asked`() = runTest {
        val viewModel = document(testUser(AccountType.COMPANY_ROLE))

        viewModel.selectLanguage(AppLanguage.ARABIC)
        viewModel.retry()

        assertFalse(viewModel.state.value.canView)
        assertEquals(emptyList<Pair<LegalDocumentType, String>>(), legal.calls)
    }

    @Test
    fun `when the permission arrives while the page is open, it loads`() = runTest {
        legal.answer = { LegalDocument("<p>now</p>") }
        val viewModel = document(testUser(AccountType.COMPANY_ROLE))
        accounts.permissionsAnswer = { listOf("company_cms_page_view") }

        sessionManager.refreshPermissions()

        assertTrue(viewModel.state.value.canView)
        assertEquals(LegalContent.Loaded("<p>now</p>"), viewModel.state.value.content)
    }

    @Test
    fun `a save in the editor loads the page again with the new text`() = runTest {
        legal.answer = { LegalDocument("<p>old</p>") }
        val viewModel = document(testUser(AccountType.COMPANY))

        legal.answer = { LegalDocument("<p>new</p>") }
        changes.recordChange()

        assertEquals(listOf("en", "en"), legal.calls.map { it.second })
        assertEquals(LegalContent.Loaded("<p>new</p>"), viewModel.state.value.content)
    }

    @Test
    fun `an unknown page type reads as the privacy policy`() = runTest {
        sessionManager = signedInSession(testUser(AccountType.GUARD))
        val viewModel = LegalDocumentViewModel(LegalDocumentRoute(type = 9), legal, sessionManager, languageManager, changes)

        assertEquals(LegalDocumentType.PRIVACY_POLICY, viewModel.state.value.type)
    }
}
