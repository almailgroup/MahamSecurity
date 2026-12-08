package solutions.maham.feature.attendancerequests

import kotlin.time.Instant
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.attendance.ApprovalRejectBody
import solutions.maham.core.attendance.ApprovalRequestBody
import solutions.maham.core.attendance.AttendanceChanges
import solutions.maham.core.attendance.AttendanceRejectionAction
import solutions.maham.core.attendance.AttendanceRequestChanges
import solutions.maham.core.attendance.AttendanceRequestRecords
import solutions.maham.core.attendance.ManualApproveBody
import solutions.maham.core.attendance.ManualCreateBody
import solutions.maham.core.attendance.ManualEntryAction
import solutions.maham.core.attendance.ManualEntryStatus
import solutions.maham.core.attendance.ManualRejectBody
import solutions.maham.core.attendance.ManualTimesBody
import solutions.maham.core.attendance.ManualUpdateBody
import solutions.maham.core.attendance.OpenedAttendanceDay
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.ApprovalPerson
import solutions.maham.core.model.ApprovalShiftContext
import solutions.maham.core.model.AttendanceApproval
import solutions.maham.core.model.AttendanceApprovalDetail
import solutions.maham.core.model.AttendancePunch
import solutions.maham.core.model.AttendanceSchedule
import solutions.maham.core.model.DailyAttendance
import solutions.maham.core.model.ManualDayRequest
import solutions.maham.core.model.ManualEntryRequest
import solutions.maham.core.model.ManualShiftContext
import solutions.maham.core.model.PenaltyOption
import solutions.maham.core.model.Permission
import solutions.maham.core.model.PersonSummary
import solutions.maham.core.model.SelfieExistingAction
import solutions.maham.core.model.User
import solutions.maham.core.repository.Workforce
import solutions.maham.core.selfie.ApprovalStep
import solutions.maham.core.selfie.RevokeAttendanceAction
import solutions.maham.core.session.SessionManager
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.httpFailure
import solutions.maham.feature.auth.record
import solutions.maham.feature.auth.type
import solutions.maham.navigation.AttendanceApprovalRoute
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.navigation.ManualAttendanceRoute
import solutions.maham.navigation.ManualEntryRoute
import solutions.maham.testing.ScriptedAttendanceApprovalRepository
import solutions.maham.testing.ScriptedAttendanceRepository
import solutions.maham.testing.ScriptedDashboardRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.pendingCountsOf
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls
import solutions.maham.testing.testUser

private val NOW = Instant.parse("2026-12-02T10:00:00Z")

private fun kuwaitUser(type: AccountType): User = testUser(type).copy(attendanceTimezone = "Asia/Kuwait")

private fun pendingLate(id: String, site: ApprovalStep = ApprovalStep.APPROVED) = AttendanceApproval(
    id = id,
    type = 1,
    siteStatus = site.value,
    companyStatus = ApprovalStep.PENDING.value,
    person = ApprovalPerson(id = "g-1", name = "Omar Hassan", email = "omar@example.com"),
)

private fun finalRejection(id: String) = AttendanceApproval(
    id = id,
    type = 1,
    siteStatus = ApprovalStep.APPROVED.value,
    companyStatus = ApprovalStep.REJECTED.value,
    rejectionActionType = AttendanceRejectionAction.FULL_DAY_ABSENT.value,
    isDayFinalAttendanceAction = true,
)

/** What every screen of the batch shares: the server, the records and the badges. */
private class Harness {
    val server = ScriptedAttendanceApprovalRepository()
    val records = AttendanceRequestRecords()
    val attendanceChanges = AttendanceChanges()
    val messenger = AppMessenger()
    val dashboard = ScriptedDashboardRepository()

    fun changes(session: SessionManager) = AttendanceRequestChanges(records, attendanceChanges, pendingCountsOf(session, dashboard))
}

@OptIn(ExperimentalCoroutinesApi::class)
class AttendanceApprovalsViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val h = Harness()

    private suspend fun viewModel(
        type: AccountType = AccountType.COMPANY,
        vararg permissions: Permission,
        route: AttendanceApprovalRoute = AttendanceApprovalRoute(),
    ): AttendanceApprovalsViewModel {
        val session = signedInSession(kuwaitUser(type), *permissions)
        return AttendanceApprovalsViewModel(
            route, h.server, h.records, h.changes(session), session, pendingCountsOf(session, h.dashboard), TestTime(NOW), testMediaUrls, h.messenger,
        )
    }

    @Test
    fun `the company's list opens on employees, refreshes the tab counts and follows the tabs`() = runTest {
        val viewModel = viewModel()

        val first = h.server.approvalQueries.single()
        assertEquals(Workforce.EMPLOYEES, first.workforce)
        assertFalse(first.isSiteSide)
        assertEquals(1, h.dashboard.calls)

        viewModel.selectWorkforce(Workforce.SITE_SUPERVISORS)
        assertEquals(Workforce.SITE_SUPERVISORS, h.server.approvalQueries.last().workforce)
        viewModel.selectWorkforce(Workforce.SITE_SUPERVISORS)
        assertEquals(2, h.server.approvalQueries.size)
    }

    @Test
    fun `a company role needs attendance_approval_list, and the site supervisor answers the site's step`() = runTest {
        val blind = viewModel(AccountType.COMPANY_ROLE)
        assertFalse(blind.state.value.rights.canView)
        assertTrue(h.server.approvalQueries.isEmpty())

        viewModel(AccountType.SITE_SUPERVISOR)
        assertTrue(h.server.approvalQueries.single().isSiteSide)
    }

    @Test
    fun `the company is not offered a pending site step in the filter`() = runTest {
        val company = viewModel()
        company.openFilter()
        assertEquals(listOf(ApprovalStep.APPROVED, ApprovalStep.REJECTED, ApprovalStep.ESCALATED), company.state.value.filterSheet!!.siteStatusChoices)

        company.chooseSiteStatus(ApprovalStep.REJECTED)
        company.applyFilter()
        assertEquals(ApprovalStep.REJECTED, h.server.approvalQueries.last().filter.siteStatus)
        assertTrue(company.state.value.filter.isApplied)
    }

    @Test
    fun `opened from a count it asks for what waits for the viewer's own step, and Clear shows everything`() = runTest {
        val company = viewModel(route = AttendanceApprovalRoute(pending = true))
        assertEquals(ApprovalStep.PENDING, h.server.approvalQueries.last().filter.companyStatus)
        assertNull(h.server.approvalQueries.last().filter.siteStatus)
        assertEquals("1", h.server.approvalQueries.last().parameters()["status"])

        company.clearFilter()
        assertFalse(h.server.approvalQueries.last().filter.isApplied)

        viewModel(AccountType.SITE_SUPERVISOR, route = AttendanceApprovalRoute(pending = true))
        assertEquals(ApprovalStep.PENDING, h.server.approvalQueries.last().filter.siteStatus)
        assertEquals("1", h.server.approvalQueries.last().parameters()["status"])
    }

    @Test
    fun `an approval reloads the request, sends its id alone, and refreshes the list, the counts and the days`() = runTest {
        h.server.approvals = { listOf(pendingLate("a-1")) }
        h.server.approvalDetail = {
            AttendanceApprovalDetail(
                pendingLate("a-1").copy(person = null),
                shiftContext = ApprovalShiftContext(displayableExistingActions = listOf(SelfieExistingAction(requestNumber = 1, companyStatus = 2))),
            )
        }
        val shown = record(h.messenger)
        val viewModel = viewModel()

        viewModel.approve(viewModel.state.value.list.items.single())
        val decision = viewModel.decision.decision.value!!
        assertTrue(decision.canAnswer)
        assertTrue(decision.showsScopeNote)
        // The detail leaves the person out; the list's row keeps it.
        assertEquals("Omar Hassan", decision.approval?.person?.name)

        viewModel.decision.submit()

        assertEquals(listOf<Any>(ApprovalRequestBody("a-1")), h.server.sent)
        assertNull(viewModel.decision.decision.value)
        assertEquals(uiText(R.string.attendance_approval_approved_success), shown.last().text)
        assertEquals(2, h.server.approvalQueries.size)
        assertEquals(1, h.attendanceChanges.revision.value)
        // Once on opening, once after the answer.
        assertEquals(2, h.dashboard.calls)
    }

    @Test
    fun `a rejection needs a reason of two characters, and a penalty its option and amount`() = runTest {
        h.server.approvals = { listOf(pendingLate("a-1")) }
        h.server.approvalDetail = { AttendanceApprovalDetail(pendingLate(it)) }
        h.server.options = listOf(PenaltyOption(id = "o-1", name = "Late", amount = 5.0))
        val viewModel = viewModel()
        val form = viewModel.decision

        viewModel.reject(viewModel.state.value.list.items.single())
        form.reason.type(" x ")
        form.submit()
        assertTrue(form.decision.value!!.showsErrors)
        assertEquals(solutions.maham.core.attendance.RequestReasonProblem.TOO_SHORT, form.reasonProblem(form.decision.value!!))
        assertTrue(h.server.sent.isEmpty())

        form.reason.type("No call")
        form.chooseAction(AttendanceRejectionAction.PENALTY)
        assertFalse(form.decision.value!!.isAmountEnabled)
        form.submit()
        assertTrue(form.decision.value!!.optionMissing)
        assertTrue(h.server.sent.isEmpty())

        form.chooseOption(h.server.options.single())
        assertTrue(form.decision.value!!.isAmountEnabled)
        assertEquals("5.00", form.amount.text.toString())
        form.amount.type("7.5")
        form.submit()

        assertEquals(listOf<Any>(ApprovalRejectBody("a-1", "No call", 3, "o-1", 7.5)), h.server.sent)
    }

    @Test
    fun `a rejection offers the last reasons typed, and an approval offers none`() = runTest {
        h.server.approvals = { listOf(pendingLate("a-1"), pendingLate("a-2")) }
        h.server.approvalDetail = { AttendanceApprovalDetail(pendingLate(it)) }
        val viewModel = viewModel()
        val (first, second) = viewModel.state.value.list.items

        viewModel.reject(first)
        assertTrue(viewModel.decision.decision.value!!.recentReasons.isEmpty())
        viewModel.decision.reason.type("Left early")
        viewModel.decision.submit()

        viewModel.reject(second)
        assertEquals(listOf("Left early"), viewModel.decision.decision.value!!.recentReasons)
        viewModel.decision.dismiss()
        viewModel.approve(second)
        assertTrue(viewModel.decision.decision.value!!.recentReasons.isEmpty())
    }

    @Test
    fun `a rejection without a penalty sends neither option nor amount`() = runTest {
        h.server.approvals = { listOf(pendingLate("a-1")) }
        h.server.approvalDetail = { AttendanceApprovalDetail(pendingLate(it)) }
        h.server.options = listOf(PenaltyOption(id = "o-1", name = "Late", amount = 5.0))
        val viewModel = viewModel()

        viewModel.reject(viewModel.state.value.list.items.single())
        viewModel.decision.chooseAction(AttendanceRejectionAction.PENALTY)
        viewModel.decision.chooseOption(h.server.options.single())
        viewModel.decision.chooseAction(AttendanceRejectionAction.HALF_DAY_LEAVE)
        viewModel.decision.reason.type("Left early")
        viewModel.decision.submit()

        assertEquals(listOf<Any>(ApprovalRejectBody("a-1", "Left early", 2)), h.server.sent)
    }

    @Test
    fun `a request answered already is not answered again, and a failed answer keeps the sheet`() = runTest {
        h.server.approvals = { listOf(pendingLate("a-1")) }
        h.server.approvalDetail = { AttendanceApprovalDetail(pendingLate(it).copy(companyStatus = ApprovalStep.APPROVED.value)) }
        val viewModel = viewModel()

        viewModel.approve(viewModel.state.value.list.items.single())
        assertFalse(viewModel.decision.decision.value!!.canAnswer)
        viewModel.decision.submit()
        assertTrue(h.server.calls.none { it == "approve" })

        h.server.approvalDetail = { AttendanceApprovalDetail(pendingLate(it)) }
        h.server.changeFailure = { httpFailure(400, "Already handled") }
        viewModel.approve(viewModel.state.value.list.items.single())
        viewModel.decision.submit()
        assertFalse(viewModel.decision.decision.value!!.isWorking)
        assertEquals(0, h.attendanceChanges.revision.value)
    }

    @Test
    fun `the company revokes a rejection that decides the day, a site supervisor cannot`() = runTest {
        h.server.approvals = { listOf(finalRejection("a-9")) }
        val viewModel = viewModel()

        viewModel.askToRevoke(viewModel.state.value.list.items.single())
        viewModel.revoke.reason.type("Wrong guard")
        viewModel.revoke.confirm()

        assertEquals(listOf<Any>(Triple("a-9", "Wrong guard", RevokeAttendanceAction.APPROVE)), h.server.sent)

        val supervisor = viewModel(AccountType.SITE_SUPERVISOR)
        supervisor.askToRevoke(supervisor.state.value.list.items.single())
        assertNull(supervisor.revoke.dialog.value)
    }

    @Test
    fun `a tapped request opens its details from the same row`() = runTest {
        h.server.approvals = { listOf(pendingLate("a-1")) }
        val viewModel = viewModel()

        viewModel.open(viewModel.state.value.list.items.single())

        assertEquals(AttendanceApprovalsEvent.OpenDetails("a-1"), viewModel.events.first())
        assertEquals("Omar Hassan", h.records.approval("a-1")?.person?.name)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class AttendanceApprovalDetailsViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val h = Harness()

    @Test
    fun `the details load the request, and an answer closes them and reloads the lists`() = runTest {
        h.records.remember(pendingLate("a-1"))
        h.server.approvalDetail = { AttendanceApprovalDetail(pendingLate(it).copy(person = null, graceMinutes = 10)) }
        val session = signedInSession(kuwaitUser(AccountType.COMPANY))
        val viewModel = AttendanceApprovalDetailsViewModel("a-1", h.server, h.records, h.changes(session), session, testMediaUrls, h.messenger)

        val state = viewModel.state.value
        assertEquals(10, state.approval?.graceMinutes)
        assertEquals("Omar Hassan", state.approval?.person?.name)
        assertTrue(state.canAnswer)
        assertFalse(state.canRevoke)

        viewModel.approve()
        viewModel.decision.submit()

        assertEquals(RequestDetailsEvent.Close, viewModel.events.first())
        assertEquals(1, h.records.version.value)
    }

    @Test
    fun `answering from the day of attendance opens at once and closes once taken`() = runTest {
        h.server.approvalDetail = { AttendanceApprovalDetail(pendingLate(it)) }
        val session = signedInSession(kuwaitUser(AccountType.COMPANY))
        val viewModel = AttendanceApprovalDecisionViewModel("a-1", false, h.server, h.changes(session), session, h.messenger)

        assertEquals(listOf("approvalDetail(a-1)"), h.server.calls)
        viewModel.form.reason.type("Not justified")
        viewModel.form.submit()

        assertEquals(listOf<Any>(ApprovalRejectBody("a-1", "Not justified", 1)), h.server.sent)
        assertEquals(RequestDetailsEvent.Close, viewModel.events.first())
        assertEquals(1, h.attendanceChanges.revision.value)
    }
}

private fun manual(id: String, action: Int?, status: ManualEntryStatus = ManualEntryStatus.PENDING) = ManualEntryRequest(
    id = id,
    actionType = action,
    status = status.value,
    checkInTime = "08:00",
    checkOutTime = "16:00",
    penaltyAmount = if (action == ManualEntryAction.PENALTY.value) 5.0 else null,
    person = ApprovalPerson(id = "g-1", name = "Omar Hassan"),
)

@OptIn(ExperimentalCoroutinesApi::class)
class ManualEntriesViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val h = Harness()

    private suspend fun viewModel(
        type: AccountType = AccountType.COMPANY,
        route: ManualEntryRoute = ManualEntryRoute(),
        vararg permissions: Permission,
        signedIn: SessionManager? = null,
    ): ManualEntriesViewModel {
        val session = signedIn ?: signedInSession(kuwaitUser(type), *permissions)
        return ManualEntriesViewModel(
            route, h.server, h.records, h.changes(session), session, pendingCountsOf(session, h.dashboard), TestTime(NOW), testMediaUrls, h.messenger,
        )
    }

    @Test
    fun `opened from a day it starts on the person's tab, searched by name and narrowed to pending`() = runTest {
        viewModel(route = ManualEntryRoute(initialSearch = " Omar Hassan ", status = 1, accountType = AccountType.SITE_SUPERVISOR.value))

        val query = h.server.manualQueries.single()
        assertEquals(Workforce.SITE_SUPERVISORS, query.workforce)
        assertEquals("Omar Hassan", query.search)
        assertEquals(ManualEntryStatus.PENDING, query.filter.status)
        assertEquals(1, h.dashboard.calls)
    }

    @Test
    fun `the filter is kept for the session, and a list opened from a day neither reads nor changes it`() = runTest {
        val session = signedInSession(kuwaitUser(AccountType.COMPANY))
        val general = viewModel(signedIn = session)
        general.openFilter()
        general.chooseStatus(ManualEntryStatus.REJECTED)
        general.applyFilter()

        val fromDay = viewModel(route = ManualEntryRoute(initialSearch = "Omar", status = 1), signedIn = session)
        assertEquals(ManualEntryStatus.PENDING, h.server.manualQueries.last().filter.status)
        fromDay.clearFilter()

        viewModel(signedIn = session)
        assertEquals(ManualEntryStatus.REJECTED, h.server.manualQueries.last().filter.status)
    }

    @Test
    fun `approving a deletion or an edit only confirms it`() = runTest {
        h.server.manualEntries = { listOf(manual("m-4", 4), manual("m-5", 5)) }
        val viewModel = viewModel()
        val (delete, edit) = viewModel.state.value.list.items

        viewModel.approve(delete)
        assertTrue(viewModel.approve.sheet.value!!.isDeleteRequest)
        viewModel.approve.submit()
        viewModel.approve(edit)
        assertTrue(viewModel.approve.sheet.value!!.isConfirmationOnly)
        viewModel.approve.submit()

        assertEquals(listOf<Any>(ManualApproveBody("m-4"), ManualApproveBody("m-5")), h.server.sent)
    }

    @Test
    fun `a request for times alone can be approved as one, with the times corrected`() = runTest {
        h.server.manualEntries = { listOf(manual("m-1", null)) }
        val viewModel = viewModel()

        viewModel.approve(viewModel.state.value.list.items.single())
        val sheet = viewModel.approve.sheet.value!!
        assertNull(sheet.action)
        assertEquals(listOf(null, ManualEntryAction.PENALTY, ManualEntryAction.HALF_DAY, ManualEntryAction.ABSENT), sheet.actionChoices)
        viewModel.approve.setCheckOut(java.time.LocalTime.of(17, 30))
        viewModel.approve.submit()

        assertEquals(listOf<Any>(ManualApproveBody("m-1", appliedCheckInTime = "08:00", appliedCheckOutTime = "17:30")), h.server.sent)
    }

    @Test
    fun `a penalty is approved with its amount, an absence without times`() = runTest {
        h.server.manualEntries = { listOf(manual("m-1", 1)) }
        val viewModel = viewModel()
        val row = viewModel.state.value.list.items.single()

        viewModel.approve(row)
        assertEquals("5", viewModel.approve.amount.text.toString())
        viewModel.approve.amount.type("")
        viewModel.approve.submit()
        assertTrue(viewModel.approve.sheet.value!!.showsErrors)
        assertTrue(h.server.sent.isEmpty())

        viewModel.approve.amount.type("2.5")
        viewModel.approve.submit()
        viewModel.approve(row)
        viewModel.approve.choose(ManualEntryAction.ABSENT)
        viewModel.approve.submit()

        assertEquals(
            listOf<Any>(
                ManualApproveBody("m-1", appliedActionType = 1, appliedCheckInTime = "08:00", appliedCheckOutTime = "16:00", appliedPenaltyAmount = 2.5),
                ManualApproveBody("m-1", appliedActionType = 3),
            ),
            h.server.sent,
        )
    }

    @Test
    fun `a rejection needs a reason of two characters`() = runTest {
        h.server.manualEntries = { listOf(manual("m-1", 2)) }
        val shown = record(h.messenger)
        val viewModel = viewModel()

        viewModel.reject(viewModel.state.value.list.items.single())
        viewModel.reject.reason.type("n")
        viewModel.reject.submit()
        assertTrue(h.server.sent.isEmpty())
        viewModel.reject.reason.type(" No proof ")
        viewModel.reject.submit()

        assertEquals(listOf<Any>(ManualRejectBody("m-1", "No proof")), h.server.sent)
        assertEquals(uiText(R.string.attendance_approval_rejected_success), shown.last().text)
        assertEquals(2, h.server.manualQueries.size)
    }

    @Test
    fun `a manual rejection offers the reason sent last`() = runTest {
        h.server.manualEntries = { listOf(manual("m-1", 2)) }
        val viewModel = viewModel()
        val row = viewModel.state.value.list.items.single()

        viewModel.reject(row)
        assertTrue(viewModel.reject.sheet.value!!.recentReasons.isEmpty())
        viewModel.reject.reason.type("No proof")
        viewModel.reject.submit()
        viewModel.reject(row)

        assertEquals(listOf("No proof"), viewModel.reject.sheet.value!!.recentReasons)
    }

    @Test
    fun `only the company answers, only a site supervisor withdraws`() = runTest {
        h.server.manualEntries = { listOf(manual("m-1", 2)) }
        val supervisor = viewModel(AccountType.SITE_SUPERVISOR)
        val row = supervisor.state.value.list.items.single()

        supervisor.approve(row)
        assertNull(supervisor.approve.sheet.value)
        supervisor.askToCancel(row)
        supervisor.cancel.confirm()
        assertEquals(listOf<Any>("m-1"), h.server.sent)
        assertEquals(1, h.attendanceChanges.revision.value)

        val company = viewModel()
        company.askToCancel(company.state.value.list.items.single())
        assertNull(company.cancel.question.value)

        val staff = viewModel(AccountType.COMPANY_ROLE, ManualEntryRoute(), Permission.MANUAL_ENTRY_LIST)
        staff.approve(staff.state.value.list.items.single())
        assertNull(staff.approve.sheet.value)
    }

    @Test
    fun `an applied action that decides the day is revoked by the company and penalty reviewers`() = runTest {
        val decided = manual("m-1", 3, ManualEntryStatus.APPLIED).copy(isDayFinalAttendanceAction = true, hasPreviousDayFinalAction = true)
        h.server.manualEntries = { listOf(decided) }
        val reviewer = viewModel(AccountType.COMPANY_ROLE, ManualEntryRoute(), Permission.MANUAL_ENTRY_LIST, Permission.PENALTY_REVIEW)

        reviewer.askToRevoke(reviewer.state.value.list.items.single())
        reviewer.revoke.choose(RevokeAttendanceAction.KEEP_PREVIOUS)
        reviewer.revoke.reason.type("Recorded twice")
        reviewer.revoke.confirm()

        assertEquals(listOf<Any>(Triple("m-1", "Recorded twice", RevokeAttendanceAction.KEEP_PREVIOUS)), h.server.sent)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class ManualEntryDetailsViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val h = Harness()

    @Test
    fun `a withdrawal closes the details, and the list loads the request as cancelled`() = runTest {
        h.records.remember(manual("m-1", 2))
        h.server.manualDetail = { solutions.maham.core.model.ManualEntryDetail(manual(it, 2).copy(person = null)) }
        val session = signedInSession(kuwaitUser(AccountType.SITE_SUPERVISOR))
        val viewModel = ManualEntryDetailsViewModel("m-1", h.server, h.records, h.changes(session), session, testMediaUrls, h.messenger)

        assertEquals("Omar Hassan", viewModel.state.value.request?.person?.name)
        assertTrue(viewModel.state.value.canCancel)
        assertFalse(viewModel.state.value.canAnswer)

        viewModel.askToCancel()
        viewModel.cancel.confirm()

        assertEquals(RequestDetailsEvent.Close, viewModel.events.first())
        assertEquals(1, h.records.version.value)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class ManualAttendanceViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val h = Harness()
    private val attendance = ScriptedAttendanceRepository()
    private val opened = OpenedAttendanceDay()

    private val day = DailyAttendance(
        id = "d-1",
        date = Instant.parse("2026-11-30T21:00:00Z"),
        guard = PersonSummary(id = "g-1", name = "Omar Hassan"),
        schedule = AttendanceSchedule(id = "s-1"),
        attendances = listOf(
            AttendancePunch(id = "v-2", checkIn = Instant.parse("2026-12-01T14:00:00Z"), checkOut = Instant.parse("2026-12-01T20:00:00Z"), autoCheckedOut = true),
            AttendancePunch(id = "v-1", checkIn = Instant.parse("2026-12-01T05:00:00Z"), checkOut = Instant.parse("2026-12-01T09:30:00Z")),
        ),
    )

    private suspend fun viewModel(route: ManualAttendanceRoute, type: AccountType = AccountType.COMPANY): ManualAttendanceViewModel {
        val session = signedInSession(kuwaitUser(type))
        return ManualAttendanceViewModel(route, h.server, attendance, opened, h.changes(session), session, testMediaUrls, h.messenger)
    }

    @Test
    fun `adding shows the day's requests first and sends a visit of times alone`() = runTest {
        opened.remember(day)
        h.server.shiftContext = { ManualShiftContext(dayRequests = listOf(ManualDayRequest(requestId = "m-1", actionType = 2, status = 1))) }
        val shown = record(h.messenger)
        val viewModel = viewModel(ManualAttendanceRoute("d-1", editsRecords = false))

        assertEquals("manualShiftContext(g-1, s-1, 2026-12-01)", h.server.calls.single())
        assertTrue(attendance.dayLookups.isEmpty())
        assertEquals(1, viewModel.state.value.dayRequests.size)
        assertTrue(viewModel.state.value.showsScopeNote)

        viewModel.submit()
        assertTrue(viewModel.state.value.timesMissing)
        viewModel.setCheckIn(java.time.LocalTime.of(22, 0))
        // Overnight: the check-out comes before the check-in on the clock.
        viewModel.setCheckOut(java.time.LocalTime.of(6, 0))
        viewModel.submit()

        assertEquals(listOf<Any>(ManualTimesBody("g-1", "s-1", "2026-12-01", "22:00", "06:00")), h.server.sent)
        assertEquals(uiText(R.string.manual_attendance_created_successfully), shown.last().text)
        assertEquals(ManualAttendanceEvent.Close, viewModel.events.first())
        assertEquals(1, h.attendanceChanges.revision.value)
    }

    @Test
    fun `editing starts from the tapped visit, an automatic check-out left blank`() = runTest {
        opened.remember(day)
        val tapped = viewModel(ManualAttendanceRoute("d-1", editsRecords = true, recordId = "v-1"))
        assertEquals(java.time.LocalTime.of(8, 0), tapped.state.value.checkIn)
        assertEquals(java.time.LocalTime.of(12, 30), tapped.state.value.checkOut)

        val automatic = viewModel(ManualAttendanceRoute("d-1", editsRecords = true, recordId = "v-2"))
        assertEquals(java.time.LocalTime.of(17, 0), automatic.state.value.checkIn)
        assertNull(automatic.state.value.checkOut)
        // An edit does not look for the day's other requests.
        assertTrue(h.server.calls.isEmpty())
    }

    @Test
    fun `an edit of times alone sends the check-in, then the check-out, and stops at the first refusal`() = runTest {
        opened.remember(day)
        h.server.changeFailure = { call -> httpFailure(400, "Refused").takeIf { call == "changeManualTime(1)" } }
        val viewModel = viewModel(ManualAttendanceRoute("d-1", editsRecords = true, recordId = "v-1"))

        viewModel.submit()
        assertEquals(listOf("changeManualTime(1)"), h.server.calls)
        assertFalse(viewModel.state.value.isSubmitting)
        assertEquals(0, h.attendanceChanges.revision.value)

        h.server.changeFailure = { null }
        val shown = record(h.messenger)
        viewModel.submit()
        assertEquals(
            listOf<Any>(ManualUpdateBody("v-1", ManualUpdateBody.CHECK_IN, "2026-12-01", "08:00"), ManualUpdateBody("v-1", ManualUpdateBody.CHECK_OUT, "2026-12-01", "12:30")),
            h.server.sent,
        )
        assertEquals(uiText(R.string.attendance_updated_successfully), shown.last().text)
    }

    @Test
    fun `an action needs its reason, and is filed as a request for the edited visit`() = runTest {
        opened.remember(day)
        val viewModel = viewModel(ManualAttendanceRoute("d-1", editsRecords = true, recordId = "v-1"), AccountType.SITE_SUPERVISOR)

        viewModel.choose(ManualEntryAction.PENALTY)
        viewModel.amount.type("3")
        viewModel.submit()
        assertEquals(solutions.maham.core.attendance.RequestReasonProblem.EMPTY, viewModel.reasonProblem(viewModel.state.value))
        assertTrue(h.server.sent.isEmpty())

        viewModel.reason.type("Came late without notice")
        viewModel.submit()

        assertEquals(
            listOf<Any>(ManualCreateBody("g-1", "s-1", "2026-12-01", 1, "08:00", "12:30", 3.0, "Came late without notice", "v-1")),
            h.server.sent,
        )
    }

    @Test
    fun `without the list's copy the day is loaded, and staff need attendance_upsert_manual`() = runTest {
        attendance.dayAnswer = { day }
        val viewModel = viewModel(ManualAttendanceRoute("d-1", editsRecords = false))
        assertEquals(listOf("d-1"), attendance.dayLookups)
        assertEquals("d-1", viewModel.state.value.day?.id)

        val session = signedInSession(kuwaitUser(AccountType.COMPANY_ROLE))
        val staff = ManualAttendanceViewModel(ManualAttendanceRoute("d-1", false), h.server, attendance, opened, h.changes(session), session, testMediaUrls, h.messenger)
        assertFalse(staff.state.value.canSubmit)
        assertEquals(listOf("d-1"), attendance.dayLookups)
    }
}
