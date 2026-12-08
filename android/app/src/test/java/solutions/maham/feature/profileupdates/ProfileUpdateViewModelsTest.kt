package solutions.maham.feature.profileupdates

import java.time.LocalDate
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
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Permission
import solutions.maham.core.model.PersonRef
import solutions.maham.core.model.ProfileChange
import solutions.maham.core.model.ProfileUpdateRequest
import solutions.maham.core.model.ProfileUpdateStatus
import solutions.maham.core.model.SiteOption
import solutions.maham.core.profileupdate.ProfileUpdateFilter
import solutions.maham.core.profileupdate.ProfileUpdateQuery
import solutions.maham.core.profileupdate.RejectionReasonError
import solutions.maham.designsystem.message.AppMessage
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.httpFailure
import solutions.maham.feature.auth.record
import solutions.maham.feature.auth.type
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.navigation.ProfileUpdateRequestsRoute
import solutions.maham.testing.ScriptedDashboardRepository
import solutions.maham.testing.ScriptedProfileUpdateRequestRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.pendingCountsOf
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls
import solutions.maham.testing.testUser

private val request = ProfileUpdateRequest(
    id = "p-1",
    employee = PersonRef(id = "g-1", name = "Omar"),
    site = PersonRef(id = "s-1", name = "North Gate"),
    status = 0,
    companyStatus = 0,
    siteStatus = 1,
    changes = listOf(ProfileChange("name", "Omar", "Omar Hassan")),
)

@OptIn(ExperimentalCoroutinesApi::class)
class ProfileUpdateRequestsViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedProfileUpdateRequestRepository()
    private val time = TestTime(Instant.parse("2026-12-02T09:00:00Z"))

    private suspend fun viewModel(
        type: AccountType = AccountType.COMPANY,
        vararg permissions: Permission,
        route: ProfileUpdateRequestsRoute = ProfileUpdateRequestsRoute(),
    ) = ProfileUpdateRequestsViewModel(route, server, signedInSession(testUser(type), *permissions), testMediaUrls, AppMessenger(), time)

    @Test
    fun `the company lists the requests and searches the trimmed name`() = runTest {
        server.rows = listOf(request)
        val viewModel = viewModel()

        assertEquals(listOf(ProfileUpdateQuery()), server.queries)
        assertEquals(listOf(request), viewModel.state.value.list.items)

        viewModel.search.type(" omar ")
        advanceTimeBy(501)
        runCurrent()
        assertEquals(ProfileUpdateQuery(search = "omar"), server.queries.last())
    }

    @Test
    fun `opened from a count it asks for what waits for the viewer's own step, and Clear shows everything`() = runTest {
        val company = viewModel(route = ProfileUpdateRequestsRoute(pending = true))
        assertEquals(ProfileUpdateQuery(filter = ProfileUpdateFilter(companyStatus = ProfileUpdateStatus.PENDING)), server.queries.last())

        company.clearFilter()
        assertEquals(ProfileUpdateQuery(), server.queries.last())

        viewModel(AccountType.SITE_SUPERVISOR, route = ProfileUpdateRequestsRoute(pending = true))
        assertEquals(ProfileUpdateQuery(filter = ProfileUpdateFilter(siteStatus = ProfileUpdateStatus.PENDING)), server.queries.last())
    }

    @Test
    fun `a role without the list key is refused`() = runTest {
        val viewModel = viewModel(AccountType.COMPANY_ROLE)

        assertFalse(viewModel.state.value.rights.canView)
        assertTrue(server.queries.isEmpty())
    }

    @Test
    fun `the filter narrows by both steps, the site and the days`() = runTest {
        val site = SiteOption(id = "s-1", name = "North Gate")
        server.sites = listOf(site)
        val viewModel = viewModel()

        viewModel.openFilter()
        val sheet = viewModel.state.value.sheet!!
        assertTrue(sheet.showsSite)
        assertEquals(LocalDate.of(2026, 12, 2), sheet.today)
        assertEquals(LocalDate.of(2021, 1, 1), sheet.earliestDay)

        viewModel.showFilterPage(ProfileUpdateFilterPage.SITE)
        assertEquals(1, server.siteCalls)
        viewModel.chooseSite(site)
        assertEquals(ProfileUpdateFilterPage.FORM, viewModel.state.value.sheet?.page)
        viewModel.chooseCompanyStatus(ProfileUpdateStatus.REJECTED)
        viewModel.chooseSiteStatus(ProfileUpdateStatus.ESCALATED)
        viewModel.chooseFromDate(LocalDate.of(2026, 11, 1))
        viewModel.chooseToDate(LocalDate.of(2026, 11, 30))
        viewModel.applyFilter()

        val filter = ProfileUpdateFilter(ProfileUpdateStatus.REJECTED, ProfileUpdateStatus.ESCALATED, site, LocalDate.of(2026, 11, 1), LocalDate.of(2026, 11, 30))
        assertEquals(ProfileUpdateQuery(filter = filter), server.queries.last())
        assertNull(viewModel.state.value.sheet)

        // The sites are read once.
        viewModel.openFilter()
        viewModel.showFilterPage(ProfileUpdateFilterPage.SITE)
        assertEquals(1, server.siteCalls)
        viewModel.clearFilter()
        assertEquals(ProfileUpdateQuery(), server.queries.last())
    }

    @Test
    fun `a site supervisor's filter has no site`() = runTest {
        val viewModel = viewModel(AccountType.SITE_SUPERVISOR)

        viewModel.openFilter()
        assertFalse(viewModel.state.value.sheet!!.showsSite)
        viewModel.chooseSite(SiteOption(id = "s-1"))
        viewModel.applyFilter()

        assertNull(server.queries.last().filter.site)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class ProfileUpdateRequestDetailsViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedProfileUpdateRequestRepository().apply { details = mapOf("p-1" to request) }
    private val dashboard = ScriptedDashboardRepository()
    private val messenger = AppMessenger()

    private suspend fun viewModel(id: String = "p-1", type: AccountType = AccountType.COMPANY, vararg permissions: Permission): ProfileUpdateRequestDetailsViewModel {
        val session = signedInSession(testUser(type), *permissions)
        return ProfileUpdateRequestDetailsViewModel(id, server, session, pendingCountsOf(session, dashboard), testMediaUrls, messenger)
    }

    @Test
    fun `the request is read by its id and may be decided while the company step waits`() = runTest {
        val viewModel = viewModel()

        assertEquals(listOf("p-1"), server.requested)
        assertEquals(request, viewModel.state.value.request)
        assertTrue(viewModel.state.value.canAct)
    }

    @Test
    fun `a notification without an id shows an error state and asks nothing`() = runTest {
        val viewModel = viewModel(id = "")

        assertTrue(viewModel.state.value.missing)
        assertTrue(server.requested.isEmpty())
        assertFalse(viewModel.state.value.canAct)
    }

    @Test
    fun `a role sees the request but decides only with its key`() = runTest {
        val viewer = viewModel(type = AccountType.COMPANY_ROLE, permissions = arrayOf(Permission.PROFILE_UPDATE_REQUEST_LIST))
        assertFalse(viewer.state.value.canAct)
        viewer.askToApprove()
        assertNull(viewer.state.value.decision)

        val manager = viewModel(
            type = AccountType.COMPANY_ROLE,
            permissions = arrayOf(Permission.PROFILE_UPDATE_REQUEST_LIST, Permission.PROFILE_UPDATE_REQUEST_MANAGE),
        )
        assertTrue(manager.state.value.canAct)
    }

    @Test
    fun `approving is sent, counted and hands the decision back`() = runTest {
        val viewModel = viewModel()
        val shown = record(messenger)

        viewModel.askToApprove()
        viewModel.confirmDecision()

        assertEquals(listOf("p-1"), server.approved)
        assertEquals(1, dashboard.calls)
        assertEquals(ProfileUpdateRequestDetailsEvent.Decided, viewModel.events.first())
        assertEquals(listOf(AppMessage(uiText(R.string.request_approved_success), MessageKind.SUCCESS)), shown)
    }

    @Test
    fun `rejecting needs a reason of ten characters`() = runTest {
        val viewModel = viewModel()

        viewModel.askToReject()
        viewModel.confirmDecision()
        assertEquals(RejectionReasonError.REQUIRED, viewModel.state.value.reasonError)
        viewModel.reason.type("Too short")
        viewModel.confirmDecision()
        assertEquals(RejectionReasonError.TOO_SHORT, viewModel.state.value.reasonError)
        assertTrue(server.rejected.isEmpty())

        viewModel.reason.type("  The new name does not match the civil ID  ")
        viewModel.confirmDecision()

        assertEquals(listOf("p-1" to "The new name does not match the civil ID"), server.rejected)
    }

    @Test
    fun `a request that cannot be read shows the failure and loads again on retry`() = runTest {
        server.failure = httpFailure(404, "Not found")
        val viewModel = viewModel()

        assertTrue(viewModel.state.value.error != null)
        assertNull(viewModel.state.value.request)

        server.failure = null
        viewModel.load()
        assertEquals(request, viewModel.state.value.request)
        assertNull(viewModel.state.value.error)
    }
}
