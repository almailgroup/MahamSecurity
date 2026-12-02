package solutions.maham.feature.accountdeletion

import kotlinx.coroutines.ExperimentalCoroutinesApi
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
import solutions.maham.core.model.AccountDeleteRequest
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Permission
import solutions.maham.designsystem.message.AppMessage
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.httpFailure
import solutions.maham.feature.auth.record
import solutions.maham.feature.auth.type
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.testing.ScriptedAccountDeleteRequestRepository
import solutions.maham.testing.ScriptedAccountDeleteRequestRepository.Query
import solutions.maham.testing.ScriptedDashboardRepository
import solutions.maham.testing.pendingCountsOf
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testUser

@OptIn(ExperimentalCoroutinesApi::class)
class AccountDeleteRequestsViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedAccountDeleteRequestRepository()
    private val dashboard = ScriptedDashboardRepository()
    private val messenger = AppMessenger()
    private val pending = AccountDeleteRequest(id = "r-1", name = "Omar", requesterUserType = 5, companyStatus = 1, siteStatus = 2)

    private suspend fun viewModel(requesterType: Int?, type: AccountType = AccountType.COMPANY, vararg permissions: Permission): AccountDeleteRequestsViewModel {
        val session = signedInSession(testUser(type), *permissions)
        return AccountDeleteRequestsViewModel(requesterType, server, session, pendingCountsOf(session, dashboard), messenger)
    }

    @Test
    fun `the company lists one type and searches by the trimmed name after a pause`() = runTest {
        server.rows = listOf(pending)
        val viewModel = viewModel(requesterType = 5)

        assertEquals(listOf(Query(null, 5)), server.queries)
        assertEquals(listOf(pending), viewModel.state.value.list.items)

        viewModel.search.type("  omar ")
        advanceTimeBy(499)
        runCurrent()
        assertEquals(1, server.queries.size)
        advanceTimeBy(2)
        runCurrent()
        assertEquals(Query("omar", 5), server.queries.last())
    }

    @Test
    fun `a role without the list key is refused`() = runTest {
        val viewModel = viewModel(null, AccountType.COMPANY_ROLE)

        assertFalse(viewModel.state.value.rules.canView)
        assertTrue(server.queries.isEmpty())
    }

    @Test
    fun `approving is confirmed, sent, and loads the list and the counts again`() = runTest {
        server.rows = listOf(pending)
        val viewModel = viewModel(requesterType = 5)
        val shown = record(messenger)

        viewModel.askToApprove(pending)
        assertTrue(viewModel.state.value.decision is AccountDeletionDecision.Approve)
        viewModel.confirmDecision()

        assertEquals(listOf("r-1"), server.approved)
        assertNull(viewModel.state.value.decision)
        assertEquals(2, server.queries.size)
        assertEquals(1, dashboard.calls)
        assertEquals(listOf(AppMessage(uiText(R.string.account_delete_request_approved_success), MessageKind.SUCCESS)), shown)
    }

    @Test
    fun `rejecting needs a reason`() = runTest {
        val viewModel = viewModel(requesterType = 5)
        val shown = record(messenger)

        viewModel.askToReject(pending)
        viewModel.reason.type("   ")
        viewModel.confirmDecision()
        assertTrue((viewModel.state.value.decision as AccountDeletionDecision.Reject).showsReasonError)
        assertTrue(server.rejected.isEmpty())

        viewModel.reason.type(" Owes the company assets ")
        viewModel.confirmDecision()

        assertEquals(listOf("r-1" to "Owes the company assets"), server.rejected)
        assertEquals(listOf(AppMessage(uiText(R.string.account_delete_request_rejected_success), MessageKind.SUCCESS)), shown)
    }

    @Test
    fun `nothing is decided on a request the viewer may not act on`() = runTest {
        val viewModel = viewModel(null, AccountType.SITE_SUPERVISOR)

        // The site step is already approved.
        viewModel.askToApprove(pending)
        assertNull(viewModel.state.value.decision)
        viewModel.askToReject(pending.copy(siteStatus = 1, requesterUserType = AccountType.SITE_SUPERVISOR.value))
        assertNull(viewModel.state.value.decision)
    }

    @Test
    fun `a refused decision closes the question and says why`() = runTest {
        server.failure = httpFailure(403, "Not authorized")
        val viewModel = viewModel(requesterType = 5)
        val shown = record(messenger)

        viewModel.askToApprove(pending)
        viewModel.confirmDecision()

        assertNull(viewModel.state.value.decision)
        assertFalse(viewModel.state.value.isWorking)
        assertEquals(MessageKind.ERROR, shown.single().kind)
    }
}
