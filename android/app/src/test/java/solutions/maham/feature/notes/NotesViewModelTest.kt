package solutions.maham.feature.notes

import kotlin.time.Instant
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.AttachedFile
import solutions.maham.core.model.Note
import solutions.maham.core.model.Permission
import solutions.maham.core.model.PersonRef
import solutions.maham.core.note.NoteFileBody
import solutions.maham.core.note.NoteQuery
import solutions.maham.core.task.LocalFile
import solutions.maham.designsystem.message.AppMessage
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.httpFailure
import solutions.maham.feature.auth.record
import solutions.maham.feature.auth.type
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.testing.ScriptedNoteRepository
import solutions.maham.testing.ScriptedUploadRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls
import solutions.maham.testing.testUser

@OptIn(ExperimentalCoroutinesApi::class)
class NotesViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedNoteRepository()
    private val uploads = ScriptedUploadRepository()
    private val messenger = AppMessenger()
    private val time = TestTime(Instant.parse("2026-12-02T08:00:00Z"))

    private suspend fun viewModel(type: AccountType = AccountType.COMPANY, siteId: String? = null, vararg permissions: Permission) =
        NotesViewModel(siteId, server, uploads, signedInSession(testUser(type), *permissions), testMediaUrls, messenger, time)

    // `testUser` gives each account type the id `user-<type>`.
    private val ownNote = Note(id = "n-1", title = "Gate", description = "Locked", createdBy = PersonRef(id = "user-3"), date = Instant.parse("2026-11-30T21:00:00Z"))

    @Test
    fun `the company opens on its own tab and each tab asks for its writers`() = runTest {
        val viewModel = viewModel()

        assertEquals(AccountType.COMPANY, viewModel.state.value.tab)
        assertTrue(viewModel.state.value.canAdd)
        assertEquals(listOf(NoteQuery(userType = 3)), server.queries)

        viewModel.selectTab(3)
        assertEquals(AccountType.GUARD, viewModel.state.value.tab)
        assertFalse(viewModel.state.value.canAdd)
        assertEquals(NoteQuery(userType = 5), server.queries.last())

        viewModel.search.type(" gate ")
        advanceTimeBy(501)
        runCurrent()
        assertEquals(NoteQuery(userType = 5, search = "gate"), server.queries.last())
    }

    @Test
    fun `a site's notes are asked for that site on every tab`() = runTest {
        val viewModel = viewModel(siteId = "s-1")

        assertEquals(AccountType.SITE_MANAGEMENT, viewModel.state.value.tab)
        assertEquals(NoteQuery(userType = 6, siteId = "s-1"), server.queries.single())
    }

    @Test
    fun `a role without the list key is refused`() = runTest {
        val viewModel = viewModel(AccountType.COMPANY_ROLE, null, Permission.ADD_NOTES)

        assertFalse(viewModel.state.value.rules.canView)
        assertTrue(server.queries.isEmpty())
    }

    @Test
    fun `a new note needs a title and a description, and is dated when it is saved`() = runTest {
        uploads.answer = { "document/a.pdf" }
        val viewModel = viewModel(AccountType.GUARD)

        viewModel.add()
        viewModel.save()
        assertTrue(viewModel.state.value.sheet!!.showsErrors)
        assertTrue(server.saved.isEmpty())

        viewModel.title.type("Gate")
        viewModel.description.type("Locked at night")
        viewModel.onFilesPicked(listOf(LocalFile("/cache/a.pdf", "a.pdf", "application/pdf", 12)))
        viewModel.save()

        assertEquals(listOf(ScriptedUploadRepository.Upload("a.pdf", "application/pdf", "document")), uploads.uploads)
        val saved = server.saved.single()
        assertNull(saved.noteId)
        assertEquals("2026-12-02T08:00:00Z", saved.date)
        assertEquals(listOf(NoteFileBody("document/a.pdf", "document/a.pdf", "a.pdf", 12, "document")), saved.documents)
        assertNull(viewModel.state.value.sheet)
        assertEquals(2, server.queries.size)
    }

    @Test
    fun `the writer edits a note keeping its day and the files left in it`() = runTest {
        val stored = ownNote.copy(documents = listOf(AttachedFile(name = "a.pdf", fileUrl = "document/a.pdf"), AttachedFile(name = "b.pdf", fileUrl = "document/b.pdf")))
        server.rows = listOf(stored)
        val viewModel = viewModel()

        viewModel.edit(stored)
        assertEquals("Gate", viewModel.title.text.toString())
        viewModel.removeStoredFile(stored.documents.first())
        viewModel.description.type("Locked again")
        viewModel.save()

        val saved = server.saved.single()
        assertEquals("n-1", saved.noteId)
        assertEquals("2026-11-30T21:00:00Z", saved.date)
        assertEquals("Locked again", saved.description)
        assertEquals(listOf("document/b.pdf"), saved.documents.map { it.path })
    }

    @Test
    fun `someone else's note cannot be changed or deleted`() = runTest {
        val viewModel = viewModel()
        val theirs = ownNote.copy(createdBy = PersonRef(id = "someone-else"))

        viewModel.edit(theirs)
        viewModel.askToDelete(theirs)

        assertNull(viewModel.state.value.sheet)
        assertNull(viewModel.state.value.deleting)
    }

    @Test
    fun `a failed save keeps the sheet open with what was typed`() = runTest {
        server.failure = httpFailure(422, "Title is too long")
        val viewModel = viewModel(AccountType.GUARD)
        val shown = record(messenger)
        viewModel.add()
        viewModel.title.type("Gate")
        viewModel.description.type("Locked")

        viewModel.save()

        val sheet = viewModel.state.value.sheet
        assertNotNull(sheet)
        assertFalse(sheet!!.isSaving)
        assertEquals("Gate", viewModel.title.text.toString())
        assertEquals(MessageKind.ERROR, shown.single().kind)
    }

    @Test
    fun `deleting is confirmed, and a failure keeps the question open`() = runTest {
        server.rows = listOf(ownNote)
        val viewModel = viewModel()
        val shown = record(messenger)

        viewModel.askToDelete(ownNote)
        server.failure = httpFailure(404, "Note not found")
        viewModel.confirmDelete()
        assertEquals(ownNote, viewModel.state.value.deleting)
        assertEquals(MessageKind.ERROR, shown.single().kind)

        server.failure = null
        viewModel.confirmDelete()
        assertEquals(listOf("n-1"), server.deleted)
        assertNull(viewModel.state.value.deleting)
    }

    @Test
    fun `no more than five files fit in a note`() = runTest {
        val viewModel = viewModel(AccountType.GUARD)
        val shown = record(messenger)
        viewModel.add()

        viewModel.onFilesPicked((1..5).map { LocalFile("/cache/$it.pdf", "$it.pdf", "application/pdf", 1) })
        assertFalse(viewModel.canPickFiles())

        assertEquals(listOf(AppMessage(uiText(R.string.file_count_limit, 5), MessageKind.ERROR)), shown)
    }
}
