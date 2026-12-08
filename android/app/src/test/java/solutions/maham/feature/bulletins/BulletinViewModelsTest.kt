package solutions.maham.feature.bulletins

import androidx.compose.foundation.text.input.clearText
import androidx.compose.runtime.snapshots.Snapshot
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.bulletin.BulletinFileBody
import solutions.maham.core.bulletin.BulletinKind
import solutions.maham.core.bulletin.BulletinListQuery
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Bulletin
import solutions.maham.core.model.LocalizedText
import solutions.maham.core.model.Permission
import solutions.maham.core.model.RoleTemplate
import solutions.maham.core.network.ApiJson
import solutions.maham.core.policy.PolicyAudience
import solutions.maham.core.policy.PolicyFilter
import solutions.maham.core.policy.PolicyListType
import solutions.maham.core.policy.PolicyRoles
import solutions.maham.core.policy.PolicyStatusFilter
import solutions.maham.core.richtext.RichText
import solutions.maham.core.settings.AppLanguage
import solutions.maham.core.task.LocalFile
import solutions.maham.designsystem.message.AppMessage
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.httpFailure
import solutions.maham.feature.auth.record
import solutions.maham.feature.auth.type
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.testing.ScriptedBulletinRepository
import solutions.maham.testing.ScriptedUploadRepository
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls
import solutions.maham.testing.testUser

private fun bulletin(id: String, status: Int = Bulletin.STATUS_ACTIVE) = Bulletin(
    id = id,
    title = LocalizedText(mapOf("en" to "Eid $id")),
    description = LocalizedText(mapOf("en" to "<p>Closed</p>")),
    targetType = 5,
    status = status,
)

@OptIn(ExperimentalCoroutinesApi::class)
class MyBulletinsViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedBulletinRepository()

    @Test
    fun `my announcements list the active items addressed to the user and search them`() = runTest {
        server.rows = listOf(bulletin("a-1"))
        val viewModel = MyBulletinsViewModel(BulletinKind.ANNOUNCEMENT, server, signedInSession(testUser(AccountType.GUARD)), testMediaUrls, AppMessenger())

        assertEquals(listOf(BulletinKind.ANNOUNCEMENT to BulletinListQuery(PolicyListType.ASSIGNED)), server.queries)
        assertEquals(listOf(bulletin("a-1")), viewModel.state.value.list.items)

        viewModel.search.type("  Eid ")
        advanceTimeBy(501)
        runCurrent()

        assertEquals(BulletinKind.ANNOUNCEMENT to BulletinListQuery(PolicyListType.ASSIGNED, search = "Eid"), server.queries.last())
        assertEquals("https://example-bucket.s3.me-south-1.amazonaws.com/news/a.pdf", viewModel.fileUrl("news/a.pdf"))
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class CompanyBulletinsViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedBulletinRepository()
    private val messenger = AppMessenger()

    private suspend fun viewModel(type: AccountType = AccountType.COMPANY, vararg permissions: Permission) =
        CompanyBulletinsViewModel(BulletinKind.NEWS, server, signedInSession(testUser(type), *permissions), messenger, testMediaUrls)

    @Test
    fun `a company sees its own news with every action`() = runTest {
        server.rows = listOf(bulletin("n-1"))

        val state = viewModel().state.value

        assertEquals(listOf(BulletinKind.NEWS to BulletinListQuery(PolicyListType.CREATED)), server.queries)
        assertTrue(state.rights.canAdd && state.rights.canEdit && state.rights.canDelete && state.rights.canChangeStatus)
    }

    @Test
    fun `a role without the list key is refused and nothing is asked`() = runTest {
        val viewModel = viewModel(AccountType.COMPANY_ROLE, Permission.ADD_NEWS, Permission.EDIT_NEWS)

        assertFalse(viewModel.state.value.rights.canView)
        viewModel.refresh()
        viewModel.add()
        assertTrue(server.queries.isEmpty())
    }

    @Test
    fun `the inactive filter asks for status two`() = runTest {
        val viewModel = viewModel()
        viewModel.openFilter()
        viewModel.chooseAudience(PolicyAudience.SITE_SUPERVISOR)
        viewModel.chooseStatus(PolicyStatusFilter.INACTIVE)
        viewModel.applyFilter()

        val filter = PolicyFilter(PolicyAudience.SITE_SUPERVISOR, PolicyStatusFilter.INACTIVE)
        assertEquals(BulletinKind.NEWS to BulletinListQuery(PolicyListType.CREATED, filter = filter), server.queries.last())
        assertEquals("2", filter.status.query)
        assertTrue(viewModel.state.value.filter.isApplied)
        assertNull(viewModel.state.value.filterDraft)

        viewModel.clearFilter()
        assertEquals(BulletinListQuery(PolicyListType.CREATED), server.queries.last().second)
    }

    @Test
    fun `switching an item off is confirmed, sent and shown without loading again`() = runTest {
        server.rows = listOf(bulletin("n-1"), bulletin("n-2"))
        val viewModel = viewModel()
        val shown = record(messenger)

        viewModel.askToChangeStatus(bulletin("n-1"))
        assertTrue(viewModel.state.value.confirmation is BulletinConfirmation.ChangeStatus)
        viewModel.confirm()

        assertEquals(listOf(BulletinKind.NEWS to "n-1"), server.toggled)
        assertFalse(viewModel.state.value.list.items.first().isActive)
        assertNull(viewModel.state.value.confirmation)
        assertEquals(1, server.queries.size)
        assertEquals(listOf(AppMessage(uiText(R.string.status_changed), MessageKind.SUCCESS)), shown)
    }

    @Test
    fun `deleting removes the item and says so in the list's words`() = runTest {
        server.rows = listOf(bulletin("n-1"), bulletin("n-2"))
        val viewModel = viewModel()
        val shown = record(messenger)

        viewModel.askToDelete(bulletin("n-2"))
        viewModel.confirm()

        assertEquals(listOf(BulletinKind.NEWS to "n-2"), server.deleted)
        assertEquals(listOf("n-1"), viewModel.state.value.list.items.map { it.id })
        assertEquals(listOf(AppMessage(uiText(R.string.news_deleted_successfully), MessageKind.SUCCESS)), shown)
    }

    @Test
    fun `a refused change keeps the item as it was`() = runTest {
        server.rows = listOf(bulletin("n-1"))
        server.failure = httpFailure(406, "Not allowed")
        val viewModel = viewModel()
        val shown = record(messenger)

        viewModel.askToChangeStatus(bulletin("n-1"))
        viewModel.confirm()

        assertTrue(viewModel.state.value.list.items.single().isActive)
        assertEquals(MessageKind.ERROR, shown.single().kind)
    }

    @Test
    fun `editing hands the item to the form only with the permission`() = runTest {
        val viewModel = viewModel(AccountType.COMPANY_ROLE, Permission.NEWS_CREATE_LIST, Permission.EDIT_NEWS)

        viewModel.edit(bulletin("n-1"))
        val event = viewModel.events.first() as CompanyBulletinsEvent.OpenForm

        assertEquals(bulletin("n-1"), ApiJson.decodeFromString(Bulletin.serializer(), event.bulletinJson!!))
        viewModel.add()
        viewModel.askToDelete(bulletin("n-1"))
        assertNull(viewModel.state.value.confirmation)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class BulletinFormViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedBulletinRepository()
    private val uploads = ScriptedUploadRepository()
    private val messenger = AppMessenger()

    private fun form(route: BulletinFormRoute = BulletinFormRoute(isAnnouncement = false)) =
        BulletinFormViewModel(route, server, uploads, testMediaUrls, messenger)

    private fun BulletinFormViewModel.fillIn() {
        AppLanguage.entries.forEach { language ->
            titles.getValue(language).type("Holiday ${language.code}")
            descriptions.getValue(language).setDocument(RichText.of("The office is closed on Sunday."))
        }
        Snapshot.sendApplyNotifications()
    }

    @Test
    fun `create stays off until every language passes and a company item has roles`() = runTest {
        server.roles = listOf(RoleTemplate(id = "r-1", roleName = "Supervisor", roleCode = "SUPERVISOR"))
        val viewModel = form()

        assertEquals(1, server.roleCalls)
        assertEquals(PolicyAudience.COMPANY, viewModel.state.value.draft.audience)
        assertFalse(viewModel.state.value.canSave)

        viewModel.fillIn()
        assertFalse(viewModel.state.value.canSave)

        viewModel.toggleRole("r-1")
        assertTrue(viewModel.state.value.canSave)

        viewModel.titles.getValue(AppLanguage.HINDI).type("abc")
        Snapshot.sendApplyNotifications()
        assertFalse(viewModel.state.value.canSave)
        assertTrue(viewModel.state.value.showsTitleError(AppLanguage.HINDI))
        viewModel.save()
        assertTrue(server.saved.isEmpty())
    }

    @Test
    fun `a tap on Create brings the first unfinished language on screen and asks for the roles`() = runTest {
        val viewModel = form()
        viewModel.fillIn()
        viewModel.titles.getValue(AppLanguage.HINDI).clearText()
        Snapshot.sendApplyNotifications()
        assertEquals(AppLanguage.ENGLISH, viewModel.state.value.language)
        assertFalse(viewModel.state.value.showsRolesError)

        viewModel.showAllErrors()

        val state = viewModel.state.value
        assertEquals(AppLanguage.HINDI, state.language)
        assertTrue(state.showsTitleError(AppLanguage.HINDI))
        assertFalse(state.showsTitleError(AppLanguage.ENGLISH))
        assertTrue(state.showsRolesError)
        viewModel.save()
        assertTrue(server.saved.isEmpty())
    }

    @Test
    fun `saving uploads the picked files to the list's folder and sends them with the item`() = runTest {
        uploads.answer = { "announcement/rota.pdf" }
        val viewModel = form(BulletinFormRoute(isAnnouncement = true))
        val shown = record(messenger)
        viewModel.fillIn()
        viewModel.chooseAudience(PolicyAudience.EMPLOYEE)
        viewModel.onFilesPicked(listOf(LocalFile("/cache/rota.pdf", "rota.pdf", "application/pdf", 2048)))

        viewModel.save()

        assertEquals(listOf(ScriptedUploadRepository.Upload("rota.pdf", "application/pdf", "announcement")), uploads.uploads)
        val (kind, request) = server.saved.single()
        assertEquals(BulletinKind.ANNOUNCEMENT, kind)
        assertNull(request.id)
        assertEquals(5, request.targetType)
        assertNull(request.roleCodes)
        assertEquals("Holiday ur", request.title["ur"])
        assertEquals(listOf(BulletinFileBody("announcement/rota.pdf", "rota.pdf", "application/pdf", 2048)), request.documents)
        assertEquals(BulletinFormEvent.Saved, viewModel.events.first())
        assertEquals(listOf(AppMessage(uiText(R.string.announcement_added), MessageKind.SUCCESS)), shown)
    }

    @Test
    fun `more files than six are refused`() = runTest {
        val viewModel = form()
        val shown = record(messenger)
        val files = (1..7).map { LocalFile("/cache/$it.png", "$it.png", "image/png", 10) }

        viewModel.onFilesPicked(files)

        assertEquals(6, viewModel.state.value.draft.newFiles.size)
        assertFalse(viewModel.state.value.canAddFiles)
        assertEquals(listOf(AppMessage(uiText(R.string.file_count_limit, 6), MessageKind.ERROR)), shown)
    }

    @Test
    fun `editing starts from the item, finds its roles by name and sends its untouched html back`() = runTest {
        server.roles = listOf(RoleTemplate(id = "r-1", roleName = "Supervisor", roleCode = "SUPERVISOR"), RoleTemplate(id = "r-2", roleName = "HR", roleCode = "HR"))
        val html = "<p><s>Struck</s> text</p>"
        val stored = Bulletin(
            id = "n-1",
            title = LocalizedText(AppLanguage.entries.associate { it.code to "Holiday ${it.code}" }),
            description = LocalizedText(AppLanguage.entries.associate { it.code to html }),
            targetType = 3,
            roleCodes = listOf("Supervisor"),
        )
        val viewModel = form(BulletinFormRoute(isAnnouncement = false, bulletinJson = ApiJson.encodeToString(Bulletin.serializer(), stored)))
        val shown = record(messenger)

        assertTrue(viewModel.state.value.isEditing)
        assertEquals(listOf("r-1"), viewModel.state.value.draft.roleIds)
        assertTrue(viewModel.state.value.canSave)

        viewModel.save()

        val request = server.saved.single().second
        assertEquals("n-1", request.id)
        assertEquals(listOf("SUPERVISOR"), request.roleCodes)
        assertEquals(html, request.description["en"])
        assertEquals(listOf(AppMessage(uiText(R.string.news_updated_successfully), MessageKind.SUCCESS)), shown)
    }

    @Test
    fun `a refused save keeps the form and shows the server's text`() = runTest {
        server.failure = httpFailure(400, "Title is required")
        val viewModel = form()
        val shown = record(messenger)
        viewModel.fillIn()
        viewModel.toggleRole(PolicyRoles.ALL)

        viewModel.save()

        assertFalse(viewModel.state.value.isSaving)
        assertEquals(MessageKind.ERROR, shown.single().kind)
    }
}
