package solutions.maham.feature.peer

import java.io.File
import kotlin.time.Instant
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
import solutions.maham.core.location.DevicePosition
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.PeerColleagues
import solutions.maham.core.model.PeerPerson
import solutions.maham.core.model.PeerVerification
import solutions.maham.core.model.Permission
import solutions.maham.core.model.SiteOption
import solutions.maham.core.model.User
import solutions.maham.core.peer.PeerAssignBody
import solutions.maham.core.peer.PeerReassignBody
import solutions.maham.core.peer.PeerVerificationRecords
import solutions.maham.core.peer.PeerVerificationStatus
import solutions.maham.core.task.LocalFile
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.httpFailure
import solutions.maham.feature.auth.record
import solutions.maham.feature.auth.type
import solutions.maham.navigation.AssignPeerVerificationRoute
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.testing.FakeDeviceLocator
import solutions.maham.testing.ScriptedPeerVerificationRepository
import solutions.maham.testing.ScriptedUploadRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls
import solutions.maham.testing.testUser

private val NOW = Instant.parse("2026-12-02T10:00:00Z")

private fun peerUser(type: AccountType): User = testUser(type).copy(attendanceTimezone = "Asia/Kuwait")

private fun check(id: String, status: PeerVerificationStatus, assignedBy: AccountType = AccountType.COMPANY) = PeerVerification(
    id = id,
    status = status.value,
    photoUrl = "peer-verification/$id/1.jpg",
    guard = PeerPerson(id = "g-1", name = "Omar"),
    site = PeerPerson(id = "s-1", name = "North"),
    assignedBy = PeerPerson(id = "u-1", name = "Aisha", userType = assignedBy.value),
)

@OptIn(ExperimentalCoroutinesApi::class)
class PeerVerificationListViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedPeerVerificationRepository()
    private val records = PeerVerificationRecords()

    private suspend fun viewModel(type: AccountType, vararg permissions: Permission) =
        PeerVerificationListViewModel(server, records, signedInSession(peerUser(type), *permissions), TestTime(NOW))

    @Test
    fun `a company role needs peer_verification_list, and the add button its own key`() = runTest {
        val blind = viewModel(AccountType.COMPANY_ROLE, Permission.PEER_VERIFICATION_ADD)
        assertFalse(blind.state.value.rights.canList)
        assertTrue(server.queries.isEmpty())

        val reader = viewModel(AccountType.COMPANY_ROLE, Permission.PEER_VERIFICATION_LIST)
        assertTrue(reader.state.value.rights.canList)
        assertFalse(reader.state.value.rights.canAssign)
        reader.add()
        assertEquals(1, server.queries.size)
    }

    @Test
    fun `the company filters by state and site, a site supervisor by state only`() = runTest {
        server.filterSites = listOf(SiteOption(id = "s-1", name = "North"))
        val company = viewModel(AccountType.COMPANY)
        company.openFilter()
        assertEquals(listOf("s-1"), company.state.value.filterSheet!!.sites.map { it.id })
        company.chooseStatus(PeerVerificationStatus.FAILED)
        company.chooseSite(SiteOption(id = "s-1", name = "North"))
        company.applyFilter()

        val query = server.queries.last()
        assertEquals(PeerVerificationStatus.FAILED, query.filter.status)
        assertEquals("s-1", query.filter.site?.id)

        val supervisor = viewModel(AccountType.SITE_SUPERVISOR)
        supervisor.openFilter()
        assertTrue(supervisor.state.value.filterSheet!!.sites.isEmpty())
        assertEquals(1, server.calls.count { it == "filterSites" })
    }

    @Test
    fun `the search goes as typed once the user stops`() = runTest {
        val viewModel = viewModel(AccountType.COMPANY)

        viewModel.search.type(" Omar ")
        advanceTimeBy(600)
        runCurrent()

        assertEquals("Omar", server.queries.last().search)
    }

    @Test
    fun `a check opens its details, and a change made above loads the list again`() = runTest {
        server.rows = listOf(check("pv-1", PeerVerificationStatus.FAILED))
        val viewModel = viewModel(AccountType.COMPANY)

        viewModel.open(viewModel.state.value.list.items.single())
        assertEquals(PeerVerificationListEvent.OpenDetails("pv-1"), viewModel.events.first())
        assertEquals("Omar", records.row("pv-1")?.guard?.name)

        val loads = server.queries.size
        records.markChanged()
        assertEquals(loads + 1, server.queries.size)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class AssignedPeerVerificationsViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    @Test
    fun `a guard sees the checks to answer and opens one`() = runTest {
        val server = ScriptedPeerVerificationRepository().apply { mine = listOf(check("pv-1", PeerVerificationStatus.PENDING)) }
        val records = PeerVerificationRecords()
        val viewModel = AssignedPeerVerificationsViewModel(server, records, signedInSession(peerUser(AccountType.GUARD)))

        assertEquals(listOf("pv-1"), viewModel.state.value.items.map { it.id })
        viewModel.open(viewModel.state.value.items.single())
        assertEquals(AssignedPeerVerificationsEvent.OpenCapture("pv-1"), viewModel.events.first())

        server.mine = emptyList()
        records.markChanged()
        assertTrue(viewModel.state.value.items.isEmpty())
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class AssignPeerVerificationViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedPeerVerificationRepository()
    private val records = PeerVerificationRecords()
    private val messenger = AppMessenger()

    private fun viewModel(route: AssignPeerVerificationRoute = AssignPeerVerificationRoute()) =
        AssignPeerVerificationViewModel(route, server, records, messenger)

    @Test
    fun `one site is picked at once, then the guards there, then their colleagues`() = runTest {
        server.sites = listOf(PeerPerson(id = "s-1", name = "North"))
        server.guards = { listOf(PeerPerson(id = "g-1", name = "Omar")) }
        server.colleagues = { _, _, _ -> PeerColleagues(siteId = "s-1", colleagues = listOf(PeerPerson(id = "c-1", name = "Bilal"))) }

        val viewModel = viewModel()
        assertEquals("s-1", viewModel.state.value.siteId)
        assertEquals("North", viewModel.state.value.siteName)
        assertEquals(listOf("g-1"), viewModel.state.value.guards.map { it.id })

        viewModel.selectGuard("g-1")
        assertEquals("colleagues(g-1, null, s-1)", server.calls.last())
        viewModel.toggleColleague("c-1")
        viewModel.submit()

        assertEquals(PeerAssignBody("s-1", "g-1", listOf("c-1"), 30), server.assigned.single())
        assertEquals(AssignPeerVerificationEvent.Saved(reassigned = false), viewModel.events.first())
        assertEquals(1, records.version.value)
    }

    @Test
    fun `the form says what is missing, in the Flutter order`() = runTest {
        val shown = record(messenger)
        server.sites = listOf(PeerPerson(id = "s-1", name = "North"), PeerPerson(id = "s-2", name = "South"))
        val viewModel = viewModel()
        assertNull(viewModel.state.value.siteId)

        viewModel.deadline.type("300")
        viewModel.submit()
        viewModel.deadline.type("45")
        viewModel.submit()

        assertEquals(
            listOf(uiText(R.string.peer_verification_deadline_range), uiText(R.string.peer_verification_select_employee)),
            shown.map { it.text },
        )
        assertTrue(server.assigned.isEmpty())
    }

    @Test
    fun `at most twenty colleagues can be asked`() = runTest {
        val many = (1..25).map { PeerPerson(id = "c-$it", name = "C$it") }
        server.colleagues = { _, _, _ -> PeerColleagues(colleagues = many) }
        val viewModel = viewModel(AssignPeerVerificationRoute(guardId = "g-1", guardName = "Omar"))

        many.forEach { viewModel.toggleColleague(it.id!!) }
        assertEquals(20, viewModel.state.value.selected.size)
        viewModel.toggleColleague("c-1")
        assertFalse("c-1" in viewModel.state.value.selected)
    }

    @Test
    fun `from the employee list the employee is fixed, and the site comes with the colleagues`() = runTest {
        server.colleagues = { _, _, _ -> PeerColleagues(siteId = "s-9", colleagues = listOf(PeerPerson(id = "c-1", name = "Bilal"))) }
        val viewModel = viewModel(AssignPeerVerificationRoute(guardId = "g-1", guardName = "Omar"))

        assertEquals("Omar", viewModel.state.value.fixedEmployee)
        assertEquals("colleagues(g-1, null, null)", server.calls.single())
        viewModel.toggleColleague("c-1")
        viewModel.submit()

        assertEquals(PeerAssignBody("s-9", "g-1", listOf("c-1"), 30), server.assigned.single())
    }

    @Test
    fun `a failed check is assigned again to new colleagues`() = runTest {
        val shown = record(messenger)
        server.colleagues = { _, _, _ -> PeerColleagues(colleagues = listOf(PeerPerson(id = "c-2", name = "Sara"))) }
        val viewModel = viewModel(AssignPeerVerificationRoute(guardId = "g-1", guardName = "Omar", reassignId = "pv-1"))

        assertTrue(viewModel.state.value.isReassign)
        assertEquals("colleagues(g-1, pv-1, null)", server.calls.single())
        viewModel.submit()
        assertEquals(uiText(R.string.peer_verification_colleagues_required), shown.last().text)
        viewModel.toggleColleague("c-2")
        viewModel.deadline.type("60")
        viewModel.submit()

        assertEquals("pv-1" to PeerReassignBody(listOf("c-2"), 60), server.reassigned.single())
        assertEquals(AssignPeerVerificationEvent.Saved(reassigned = true), viewModel.events.first())
        assertEquals(uiText(R.string.peer_verification_reassigned_successfully), shown.last().text)
    }

    @Test
    fun `the server's reason replaces "no other guards"`() = runTest {
        server.colleagues = { _, _, _ -> throw httpFailure(400, "The employee is on leave") }
        val viewModel = viewModel(AssignPeerVerificationRoute(guardId = "g-1", guardName = "Omar"))

        assertTrue(viewModel.state.value.noColleagues)
        assertEquals(uiText("The employee is on leave"), viewModel.state.value.colleagueMessage)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class PeerVerificationCaptureViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedPeerVerificationRepository()
    private val uploads = ScriptedUploadRepository().apply { answer = { "peer-verification/pv-1/1.jpg" } }
    private val records = PeerVerificationRecords().apply { remember(check("pv-1", PeerVerificationStatus.PENDING)) }
    private val locator = FakeDeviceLocator().apply { position = DevicePosition(29.37, 47.98) }
    private val messenger = AppMessenger()

    private suspend fun viewModel(id: String = "pv-1") =
        PeerVerificationCaptureViewModel(id, server, uploads, records, locator, messenger, signedInSession(peerUser(AccountType.GUARD)))

    @Test
    fun `a photo or a note is needed`() = runTest {
        val shown = record(messenger)
        val viewModel = viewModel()

        viewModel.submit()

        assertEquals(uiText(R.string.peer_verification_photo_or_note_required), shown.single().text)
        assertTrue(server.submitted.isEmpty())
    }

    @Test
    fun `the photo is uploaded to the check's folder and sent with the position`() = runTest {
        val shown = record(messenger)
        val photo = File.createTempFile("IMG_", ".jpg")
        val viewModel = viewModel()
        viewModel.onPhotoTaken(listOf(LocalFile(photo.path, photo.name, "image/jpeg", 1)))
        viewModel.note.type(" At the gate ")

        viewModel.submit()

        assertEquals("peer-verification/pv-1", uploads.uploads.single().folder)
        val body = server.submitted.single()
        assertEquals("peer-verification/pv-1/1.jpg", body.photo)
        assertEquals("At the gate", body.note)
        assertEquals(listOf(47.98, 29.37), body.coordinates)
        assertEquals(PeerVerificationCaptureEvent.Submitted, viewModel.events.first())
        assertEquals(uiText(R.string.peer_verification_verified), shown.last().text)
        assertEquals(1, records.version.value)
        photo.delete()
    }

    @Test
    fun `without the location permission it is asked for, and refusing it stops the answer`() = runTest {
        val shown = record(messenger)
        locator.permission = false
        val viewModel = viewModel()
        viewModel.note.type("Could not take the photo")

        viewModel.submit()
        assertEquals(PeerVerificationCaptureEvent.AskLocation, viewModel.events.first())
        viewModel.onLocationAnswered(granted = false)

        assertEquals(uiText(R.string.peer_verification_location_required), shown.single().text)
        assertTrue(server.submitted.isEmpty())
    }

    @Test
    fun `no position, no answer`() = runTest {
        val shown = record(messenger)
        locator.serviceOn = false
        val viewModel = viewModel()
        viewModel.note.type("Could not take the photo")

        viewModel.submit()

        assertEquals(uiText(R.string.peer_verification_location_required), shown.single().text)
        assertTrue(server.submitted.isEmpty())
    }

    @Test
    fun `a check that is no longer known closes the screen`() = runTest {
        val viewModel = viewModel("pv-unknown")

        assertNull(viewModel.state.value.row)
        assertEquals(PeerVerificationCaptureEvent.Close, viewModel.events.first())
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class PeerVerificationDetailsViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedPeerVerificationRepository()
    private val records = PeerVerificationRecords()
    private val messenger = AppMessenger()

    private suspend fun viewModel(type: AccountType, row: PeerVerification, vararg permissions: Permission): PeerVerificationDetailsViewModel {
        records.remember(row)
        return PeerVerificationDetailsViewModel(row.id!!, server, records, signedInSession(peerUser(type), *permissions), testMediaUrls, messenger)
    }

    @Test
    fun `the company closes a failed check with a note, or assigns it again`() = runTest {
        val viewModel = viewModel(AccountType.COMPANY, check("pv-1", PeerVerificationStatus.FAILED))
        val state = viewModel.state.value
        assertTrue(state.canClose && state.canReassign)
        assertEquals(testMediaUrls.url("peer-verification/pv-1/1.jpg"), state.photoUrl)

        viewModel.reassign()
        assertEquals(
            PeerVerificationDetailsEvent.Reassign(AssignPeerVerificationRoute(guardId = "g-1", guardName = "Omar", reassignId = "pv-1")),
            viewModel.events.first(),
        )

        viewModel.askToClose()
        viewModel.reviewNote.type(" Guard was found ")
        viewModel.close()

        assertEquals("pv-1" to " Guard was found ", server.closed.single())
        assertEquals(PeerVerificationDetailsEvent.Close, viewModel.events.first())
        assertEquals(1, records.version.value)
    }

    @Test
    fun `a role sees the photo and acts only with the keys`() = runTest {
        val bare = viewModel(AccountType.COMPANY_ROLE, check("pv-1", PeerVerificationStatus.FAILED), Permission.PEER_VERIFICATION_LIST)
        assertNull(bare.state.value.photoUrl)
        assertFalse(bare.state.value.canClose || bare.state.value.canReassign)

        val reviewer = viewModel(
            AccountType.COMPANY_ROLE,
            check("pv-2", PeerVerificationStatus.PENDING),
            Permission.PEER_VERIFICATION_VIEW,
            Permission.PEER_VERIFICATION_CLOSE,
            Permission.PEER_VERIFICATION_UPDATE,
        )
        assertTrue(reviewer.state.value.photoUrl != null)
        assertTrue(reviewer.state.value.canClose)
        // A pending check is not assigned again.
        assertFalse(reviewer.state.value.canReassign)
    }

    @Test
    fun `a site supervisor cannot close what the company assigned`() = runTest {
        val viewModel = viewModel(AccountType.SITE_SUPERVISOR, check("pv-1", PeerVerificationStatus.PENDING, assignedBy = AccountType.COMPANY))

        assertFalse(viewModel.state.value.canClose)
        viewModel.askToClose()
        assertFalse(viewModel.state.value.isClosing)
    }
}
