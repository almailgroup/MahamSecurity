package solutions.maham.feature.settings

import androidx.compose.runtime.snapshots.Snapshot
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.toList
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.legal.LegalChanges
import solutions.maham.core.legal.LegalTextError
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.LegalDocument
import solutions.maham.core.model.LegalDocumentType
import solutions.maham.core.model.LegalTranslations
import solutions.maham.core.model.Permission
import solutions.maham.core.model.User
import solutions.maham.core.network.ApiException
import solutions.maham.core.richtext.RichText
import solutions.maham.core.session.SessionManager
import solutions.maham.core.settings.AppLanguage
import solutions.maham.designsystem.message.AppMessage
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.httpFailure
import solutions.maham.feature.auth.record
import solutions.maham.navigation.EditLegalDocumentRoute
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.testing.ScriptedAccountRepository
import solutions.maham.testing.ScriptedLegalRepository
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testUser

@OptIn(ExperimentalCoroutinesApi::class)
class LegalDocumentEditorViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val accounts = ScriptedAccountRepository()
    private val legal = ScriptedLegalRepository()
    private val messenger = AppMessenger()
    private val changes = LegalChanges()
    private lateinit var sessionManager: SessionManager

    // A picture the editor cannot show, which must survive a save of the untouched language.
    private val written = LegalTranslations(
        en = LegalDocument("<p>Our <strong>privacy</strong> policy.</p><img src=\"https://example.com/seal.png\">"),
        ar = LegalDocument("<p>سياسة الخصوصية</p>"),
        hi = LegalDocument("<p>गोपनीयता नीति</p>"),
        ur = LegalDocument("<p>رازداری کی پالیسی</p>"),
    )

    private suspend fun editor(
        user: User = testUser(AccountType.COMPANY),
        vararg permissions: Permission = arrayOf(Permission.COMPANY_CMS_UPDATE),
        type: LegalDocumentType = LegalDocumentType.PRIVACY_POLICY,
    ): LegalDocumentEditorViewModel {
        sessionManager = signedInSession(user, *permissions, accounts = accounts)
        return LegalDocumentEditorViewModel(EditLegalDocumentRoute(type.value), legal, sessionManager, messenger, changes)
    }

    private fun LegalDocumentEditorViewModel.write(language: AppLanguage, text: String) {
        texts.getValue(language).setDocument(RichText.of(text))
        Snapshot.sendApplyNotifications()
    }

    private fun TestScope.events(viewModel: LegalDocumentEditorViewModel): List<LegalEditorEvent> {
        val events = mutableListOf<LegalEditorEvent>()
        backgroundScope.launch(UnconfinedTestDispatcher(testScheduler)) { viewModel.events.toList(events) }
        return events
    }

    @Test
    fun `the four languages are loaded at once into their fields`() = runTest {
        legal.translationsAnswer = { written }

        val viewModel = editor(type = LegalDocumentType.TERMS_AND_CONDITIONS)
        val state = viewModel.state.value

        assertEquals(listOf(LegalDocumentType.TERMS_AND_CONDITIONS), legal.translationCalls)
        assertEquals(LegalEditorContent.Loaded, state.content)
        assertEquals(LegalDocumentType.TERMS_AND_CONDITIONS, state.type)
        assertEquals(AppLanguage.ENGLISH, state.language)
        assertEquals("Our privacy policy.", viewModel.texts.getValue(AppLanguage.ENGLISH).document.text)
        assertEquals("سياسة الخصوصية", viewModel.texts.getValue(AppLanguage.ARABIC).document.text)
        assertEquals("رازداری کی پالیسی", viewModel.texts.getValue(AppLanguage.URDU).document.text)
        assertEquals("nothing is marked before a change", emptyMap<AppLanguage, LegalTextError>(), state.errors)
        assertTrue(state.canSave)
    }

    @Test
    fun `saving sends every language, the untouched ones as they were loaded`() = runTest {
        legal.translationsAnswer = { written }
        val shown = record(messenger)
        val viewModel = editor()
        val events = events(viewModel)

        viewModel.selectLanguage(AppLanguage.ARABIC)
        viewModel.write(AppLanguage.ARABIC, "سياسة جديدة")
        viewModel.save()

        assertEquals(
            listOf(
                LegalDocumentType.PRIVACY_POLICY to mapOf(
                    "en" to "<p>Our <strong>privacy</strong> policy.</p><img src=\"https://example.com/seal.png\">",
                    "ar" to "<p>سياسة جديدة</p>",
                    "hi" to "<p>गोपनीयता नीति</p>",
                    "ur" to "<p>رازداری کی پالیسی</p>",
                ),
            ),
            legal.saves,
        )
        assertEquals(listOf(AppMessage(uiText(R.string.successfully_updated_data), MessageKind.SUCCESS)), shown)
        assertEquals(listOf<LegalEditorEvent>(LegalEditorEvent.Saved), events)
        assertEquals("the page behind the editor is told to load again", 1, changes.revision.value)
        assertFalse(viewModel.state.value.isSaving)
    }

    @Test
    fun `a language without anything to read is refused and brought on screen`() = runTest {
        legal.translationsAnswer = { written.copy(hi = null) }
        val viewModel = editor()

        viewModel.save()

        val state = viewModel.state.value
        assertEquals(emptyList<Any>(), legal.saves)
        assertEquals(AppLanguage.HINDI, state.language)
        assertEquals(mapOf(AppLanguage.HINDI to LegalTextError.REQUIRED), state.errors)
        assertEquals(0, changes.revision.value)
    }

    @Test
    fun `a changed language shows its error at once, before any save`() = runTest {
        legal.translationsAnswer = { written }
        val viewModel = editor()

        viewModel.write(AppLanguage.ENGLISH, "   ")

        assertEquals(mapOf(AppLanguage.ENGLISH to LegalTextError.REQUIRED), viewModel.state.value.errors)

        viewModel.write(AppLanguage.ENGLISH, "x".repeat(5001))

        assertEquals(mapOf(AppLanguage.ENGLISH to LegalTextError.TOO_LONG), viewModel.state.value.errors)

        viewModel.write(AppLanguage.ENGLISH, "x".repeat(5000))

        assertEquals(emptyMap<AppLanguage, LegalTextError>(), viewModel.state.value.errors)
    }

    @Test
    fun `a refused save keeps the editor open with the server's message`() = runTest {
        legal.translationsAnswer = { written }
        legal.saveAnswer = { throw httpFailure(422, "Description is required") }
        val shown = record(messenger)
        val viewModel = editor()
        val events = events(viewModel)

        viewModel.save()

        assertEquals(1, legal.saves.size)
        assertEquals(listOf(AppMessage(uiText("Description is required"), MessageKind.ERROR)), shown)
        assertEquals(emptyList<LegalEditorEvent>(), events)
        assertEquals(0, changes.revision.value)
        assertTrue(viewModel.state.value.canSave)
    }

    @Test
    fun `nothing can be saved while the page loads or while a save is on its way`() = runTest {
        val answer = CompletableDeferred<LegalTranslations>()
        legal.translationsAnswer = { answer.await() }
        val viewModel = editor()

        assertEquals(LegalEditorContent.Loading, viewModel.state.value.content)
        assertFalse(viewModel.state.value.canSave)
        viewModel.save()
        assertEquals(emptyList<Any>(), legal.saves)

        answer.complete(written)
        val sent = CompletableDeferred<Unit>()
        legal.saveAnswer = { sent.await() }
        viewModel.save()
        assertTrue(viewModel.state.value.isSaving)
        viewModel.save()

        assertEquals(1, legal.saves.size)
        sent.complete(Unit)
        assertFalse(viewModel.state.value.isSaving)
    }

    @Test
    fun `a failed load is shown and can be tried again`() = runTest {
        val failure = ApiException.NoConnection()
        legal.translationsAnswer = { throw failure }
        val viewModel = editor()
        assertEquals(LegalEditorContent.Failed(failure), viewModel.state.value.content)

        legal.translationsAnswer = { written }
        viewModel.retry()

        assertEquals(LegalEditorContent.Loaded, viewModel.state.value.content)
        assertEquals(2, legal.translationCalls.size)
    }

    @Test
    fun `only the company and a company role allowed to change pages may open the editor`() = runTest {
        legal.translationsAnswer = { written }

        assertTrue(editor(testUser(AccountType.COMPANY)).state.value.canEdit)
        assertTrue(
            editor(testUser(AccountType.COMPANY_ROLE), Permission.COMPANY_CMS_PAGE_VIEW, Permission.COMPANY_CMS_UPDATE).state.value.canEdit,
        )
        assertEquals(2, legal.translationCalls.size)

        val refused = listOf(
            editor(testUser(AccountType.COMPANY_ROLE), Permission.COMPANY_CMS_UPDATE),
            editor(testUser(AccountType.COMPANY_ROLE), Permission.COMPANY_CMS_PAGE_VIEW),
            editor(testUser(AccountType.SITE_SUPERVISOR), Permission.COMPANY_CMS_UPDATE),
            editor(testUser(AccountType.GUARD), Permission.COMPANY_CMS_UPDATE),
        )
        refused.forEach { viewModel ->
            viewModel.retry()
            viewModel.save()
            assertFalse(viewModel.state.value.canEdit)
        }
        assertEquals("the server is not asked for a refused account", 2, legal.translationCalls.size)
        assertEquals(emptyList<Any>(), legal.saves)
    }
}
