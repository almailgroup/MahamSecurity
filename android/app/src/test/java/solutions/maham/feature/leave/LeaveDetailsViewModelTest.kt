package solutions.maham.feature.leave

import java.time.LocalDate
import kotlin.time.Instant
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.leave.LeaveDecision
import solutions.maham.core.leave.LeaveRecords
import solutions.maham.core.leave.LeaveStatus
import solutions.maham.core.leave.LeaveStepStatus
import solutions.maham.core.leave.LeaveWorkforce
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.LeavePerson
import solutions.maham.core.model.Permission
import solutions.maham.core.network.ApiException
import solutions.maham.designsystem.message.AppMessage
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.record
import solutions.maham.navigation.LeaveDetailsRoute
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.testing.ScriptedDashboardRepository
import solutions.maham.testing.ScriptedLeaveRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.pendingCountsOf
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testLeave
import solutions.maham.testing.testMediaUrls

@OptIn(ExperimentalCoroutinesApi::class)
class LeaveDetailsViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val now = Instant.parse("2026-12-02T10:00:00Z")
    private val today = LocalDate.of(2026, 12, 2)
    private val server = ScriptedLeaveRepository()
    private val records = LeaveRecords()
    private val messenger = AppMessenger()
    private val dashboard = ScriptedDashboardRepository()

    private suspend fun viewModel(type: AccountType, vararg permissions: Permission): LeaveDetailsViewModel {
        val session = signedInSession(leaveUser(type), *permissions)
        return LeaveDetailsViewModel(
            LeaveDetailsRoute("l-1"), server, records, session, pendingCountsOf(session, dashboard), TestTime(now), testMediaUrls, messenger,
        )
    }

    @Test
    fun `the company approves a leave the site has answered`() = runTest {
        server.details = { testLeave(it, today.plusDays(3), site = LeaveStepStatus.APPROVED) }
        val shown = record(messenger)
        val viewModel = viewModel(AccountType.COMPANY)

        val rights = viewModel.state.value.rights
        assertTrue(rights.canDecide)
        assertTrue(rights.canEdit)
        assertFalse(rights.canCancelOwn)
        assertEquals("l-1", records.leave("l-1")?.id)

        viewModel.askToApprove()
        server.details = { testLeave(it, today.plusDays(3), status = LeaveStatus.APPROVED, site = LeaveStepStatus.APPROVED, company = LeaveStepStatus.APPROVED) }
        viewModel.confirm()

        assertEquals(Triple("l-1", LeaveDecision.APPROVE, null), server.decisions.single())
        assertEquals(LeaveStatus.APPROVED.value, viewModel.state.value.leave?.status)
        assertEquals(AppMessage(uiText(R.string.leave_approved_successfully), MessageKind.SUCCESS), shown.single())
        assertEquals(1, dashboard.calls)
        // The answered leave is read again and can now be cancelled by the company.
        assertTrue(viewModel.state.value.rights.canCancelForCompany)
        assertFalse(viewModel.state.value.rights.canDecide)
    }

    @Test
    fun `a guard cancels their own leave before it starts`() = runTest {
        server.details = { testLeave(it, today.plusDays(2), subject = LeavePerson(id = "user-5", name = "Omar", userType = 5)) }
        val shown = record(messenger)
        val viewModel = viewModel(AccountType.GUARD)

        assertTrue(viewModel.state.value.rights.canCancelOwn)
        assertTrue(viewModel.state.value.rights.canEdit)
        assertFalse(viewModel.state.value.rights.canDecide)

        viewModel.askToCancel()
        viewModel.confirm()

        assertTrue("cancel(l-1)" in server.calls)
        assertEquals(AppMessage(uiText(R.string.leave_cancelled_successfully), MessageKind.SUCCESS), shown.single())
    }

    @Test
    fun `a site supervisor's own leave opens their own edit form`() = runTest {
        server.details = { testLeave(it, today.plusDays(2), site = LeaveStepStatus.APPROVED, subject = LeavePerson(id = "user-8", userType = 8)) }
        val viewModel = viewModel(AccountType.SITE_SUPERVISOR)

        viewModel.edit()

        assertEquals(LeaveDetailsEvent.Edit("l-1", LeaveWorkforce.SITE_SUPERVISORS, personal = true), viewModel.events.first())
        assertFalse(viewModel.state.value.rights.canDecide)
    }

    @Test
    fun `a company role without leave_update or leave_status_update only reads`() = runTest {
        server.details = { testLeave(it, today.plusDays(3), site = LeaveStepStatus.APPROVED) }
        val viewModel = viewModel(AccountType.COMPANY_ROLE, Permission.LEAVE_VIEW)

        assertFalse(viewModel.state.value.rights.canEdit)
        assertFalse(viewModel.state.value.rights.canDecide)
        viewModel.askToApprove()
        assertNull(viewModel.state.value.confirmation)
    }

    @Test
    fun `a leave that cannot be read shows the failure and is read again`() = runTest {
        server.details = { throw ApiException.NoConnection() }
        val viewModel = viewModel(AccountType.COMPANY)

        assertNotNull(viewModel.state.value.error)
        assertNull(viewModel.state.value.leave)

        server.details = { testLeave(it, today) }
        viewModel.load()

        assertNull(viewModel.state.value.error)
        assertEquals("l-1", viewModel.state.value.leave?.id)
    }
}
