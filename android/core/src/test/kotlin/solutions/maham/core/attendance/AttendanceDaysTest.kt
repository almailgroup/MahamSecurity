package solutions.maham.core.attendance

import java.time.LocalDate
import java.time.YearMonth
import java.time.ZoneId
import kotlin.time.Instant
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.ApprovalRequest
import solutions.maham.core.model.ApprovalStatus
import solutions.maham.core.model.AttendancePunch
import solutions.maham.core.model.AttendanceSchedule
import solutions.maham.core.model.DailyAttendance
import solutions.maham.core.model.DailyAttendanceStatus
import solutions.maham.core.model.PendingManualEntryRequest
import solutions.maham.core.model.Permission
import solutions.maham.core.session.Access

class AttendanceDaysTest {

    private val kuwait = ZoneId.of("Asia/Kuwait")
    private val today = LocalDate.of(2026, 11, 12)

    private fun at(text: String) = Instant.parse(text)

    private fun punch(
        id: String = "p-1",
        checkIn: String? = "2026-11-10T05:00:00Z",
        checkOut: String? = "2026-11-10T13:00:00Z",
    ) = AttendancePunch(id = id, checkIn = checkIn?.let(::at), checkOut = checkOut?.let(::at))

    /** A day before today, with a schedule and one finished check-in. */
    private fun day(vararg punches: AttendancePunch = arrayOf(punch())) = DailyAttendance(
        id = "day-1",
        date = at("2026-11-09T21:00:00Z"),
        attendances = punches.toList(),
        schedule = AttendanceSchedule(id = "schedule-1"),
    )

    private fun rights(type: AccountType, vararg permissions: Permission) =
        AttendanceDayRights(Access(type, permissions.map { it.key }.toSet()), today, kuwait)

    // Statuses

    @Test
    fun `the status values are the server's`() {
        assertEquals(listOf(1, 2, 3, 4, 5, 6), DailyAttendanceStatus.entries.map { it.value })
        assertEquals(listOf(1, 2, 3, 4), ApprovalStatus.entries.map { it.value })
        assertNull(DailyAttendanceStatus.of(7))
        assertNull(ApprovalStatus.of(null))
    }

    @Test
    fun `leave, holiday and week off are shown as set, everything else as worked out`() {
        assertEquals(DailyAttendanceStatus.LEAVE, DailyAttendance(status = 3, autoAttendanceStatus = 1).shownStatus)
        assertEquals(DailyAttendanceStatus.HOLIDAY, DailyAttendance(status = 4, autoAttendanceStatus = 2).shownStatus)
        assertEquals(DailyAttendanceStatus.WEEK_OFF, DailyAttendance(status = 5, autoAttendanceStatus = 6).shownStatus)
        assertEquals(DailyAttendanceStatus.ABSENT, DailyAttendance(status = 1, autoAttendanceStatus = 2).shownStatus)
        assertEquals(DailyAttendanceStatus.PRESENT, DailyAttendance(status = 6, autoAttendanceStatus = 1).shownStatus)
        assertNull(DailyAttendance(status = 2).shownStatus)
    }

    @Test
    fun `present and scheduled days are not marked`() {
        assertEquals(
            listOf(DailyAttendanceStatus.ABSENT, DailyAttendanceStatus.LEAVE, DailyAttendanceStatus.HOLIDAY, DailyAttendanceStatus.WEEK_OFF),
            DailyAttendanceStatus.entries.filter { it.isMarked },
        )
    }

    @Test
    fun `the check-ins of a day come in the order they were made, one without a time last`() {
        val sorted = day(
            punch("late", checkIn = "2026-11-10T11:00:00Z"),
            punch("none", checkIn = null),
            punch("early", checkIn = "2026-11-10T05:00:00Z"),
        ).sessions
        assertEquals(listOf("early", "late", "none"), sorted.map { it.id })
    }

    @Test
    fun `worked time is written in hours and minutes`() {
        assertEquals("7h 05m", formatWorkedMinutes(425))
        assertEquals("0h 00m", formatWorkedMinutes(null))
        assertEquals("07h 05m", formatWorkedMinutes(425, padHours = true))
        assertEquals("12h 30m", formatWorkedMinutes(750, padHours = true))
    }

    @Test
    fun `a penalty amount drops a needless fraction`() {
        assertEquals("5", formatPenaltyAmount(5.0))
        assertEquals("2.5", formatPenaltyAmount(2.5))
    }

    // The user's own list

    @Test
    fun `a worked day shows its hours, places and time log`() {
        val line = OwnAttendanceLine.of(day().copy(autoAttendanceStatus = 1, effectiveMinutes = 480))
        assertEquals(OwnAttendanceLine.Worked(label = null, hasPunches = true, effectiveMinutes = 480, mark = null), line)
    }

    @Test
    fun `absent, holiday and leave without work show the status alone`() {
        for (status in listOf(DailyAttendanceStatus.ABSENT, DailyAttendanceStatus.HOLIDAY, DailyAttendanceStatus.LEAVE)) {
            val line = OwnAttendanceLine.of(DailyAttendance(autoAttendanceStatus = status.value))
            assertEquals(OwnAttendanceLine.Outcome(status = status, mark = status), line)
        }
    }

    @Test
    fun `leave on a worked day and a week off are named next to the date`() {
        val leave = OwnAttendanceLine.of(day().copy(autoAttendanceStatus = 3, effectiveMinutes = 120))
        assertEquals(
            OwnAttendanceLine.Worked(DailyAttendanceStatus.LEAVE, hasPunches = true, effectiveMinutes = 120, mark = DailyAttendanceStatus.LEAVE),
            leave,
        )
        val weekOff = OwnAttendanceLine.of(DailyAttendance(autoAttendanceStatus = 5))
        assertEquals(
            OwnAttendanceLine.Worked(DailyAttendanceStatus.WEEK_OFF, hasPunches = false, effectiveMinutes = 0, mark = DailyAttendanceStatus.WEEK_OFF),
            weekOff,
        )
    }

    @Test
    fun `a scheduled day without check-ins is a plain line without places`() {
        val line = OwnAttendanceLine.of(DailyAttendance(status = 6, autoAttendanceStatus = 6))
        assertEquals(OwnAttendanceLine.Worked(label = null, hasPunches = false, effectiveMinutes = 0, mark = null), line)
    }

    @Test
    fun `the periods are the last thirty days and the six months before this one`() {
        val periods = AttendancePeriod.choices(LocalDate.of(2026, 3, 15))

        assertEquals(7, periods.size)
        assertEquals(AttendancePeriod(LocalDate.of(2026, 2, 13), LocalDate.of(2026, 3, 15)), periods[0])
        assertEquals(
            AttendancePeriod(LocalDate.of(2026, 2, 1), LocalDate.of(2026, 2, 28), YearMonth.of(2026, 2)),
            periods[1],
        )
        // Across the turn of the year.
        assertEquals(
            AttendancePeriod(LocalDate.of(2025, 12, 1), LocalDate.of(2025, 12, 31), YearMonth.of(2025, 12)),
            periods[3],
        )
        assertEquals(YearMonth.of(2025, 9), periods[6].month)
    }

    // The outcome of a day

    @Test
    fun `a card names the outcome of a manual entry`() {
        val base = day().copy(hasManualEntryAction = true, manualEntryPenaltyAmount = 5.0)
        assertEquals(DayAction(DayOutcome.PENALTY, 5.0), DayAction.onCard(base.copy(manualEntryActionType = 1)))
        assertEquals(DayAction(DayOutcome.HALF_DAY), DayAction.onCard(base.copy(manualEntryActionType = 2)))
        assertEquals(DayAction(DayOutcome.ABSENT), DayAction.onCard(base.copy(manualEntryActionType = 3)))
        assertNull(DayAction.onCard(base.copy(manualEntryActionType = 9)))
    }

    @Test
    fun `a card names the outcome of a rejected approval, with the highest penalty of the check-ins`() {
        val punches = arrayOf(
            punch("a").copy(checkInPenaltyAmount = 2.0),
            punch("b").copy(checkOutPenaltyAmount = 3.5),
        )
        val base = day(*punches).copy(hasApprovalRejection = true)
        assertEquals(DayAction(DayOutcome.PENALTY, 3.5), DayAction.onCard(base.copy(approvalRejectionActionType = 3)))
        assertEquals(DayAction(DayOutcome.HALF_DAY), DayAction.onCard(base.copy(approvalRejectionActionType = 2)))
        assertEquals(DayAction(DayOutcome.ABSENT), DayAction.onCard(base.copy(approvalRejectionActionType = 1)))
    }

    @Test
    fun `a card names nothing when nothing was decided`() {
        assertNull(DayAction.onCard(day()))
        assertNull(DayAction.onCard(day().copy(hasManualEntryAction = true)))
        // A manual entry without a known outcome does not fall back to the approval.
        assertNull(
            DayAction.onCard(
                day().copy(hasManualEntryAction = true, manualEntryActionType = 0, hasApprovalRejection = true, approvalRejectionActionType = 1),
            ),
        )
    }

    @Test
    fun `the final action of a manual entry names its source`() {
        val base = day().copy(hasManualEntryAction = true, manualEntryActionType = 1)
        assertEquals(DayAction(DayOutcome.PENALTY, null, DayOutcomeSource.MANUAL_ENTRY), DayAction.ofDay(base))
        assertEquals(
            DayAction(DayOutcome.PENALTY, 4.0, DayOutcomeSource.MANUAL_ENTRY),
            DayAction.ofDay(base.copy(manualEntryPenaltyAmount = 4.0)),
        )
        assertNull(DayAction.ofDay(base.copy(manualEntryActionType = null, dayFinalActionType = 1)))
    }

    @Test
    fun `the final action of the day comes from the day's own stamp, then from a rejected approval`() {
        assertEquals(
            DayAction(DayOutcome.PENALTY, 6.0, DayOutcomeSource.MISSED_SELFIE),
            DayAction.ofDay(day().copy(dayFinalActionType = 3, dayFinalActionPenaltyAmount = 6.0, dayFinalActionSource = 2)),
        )
        assertEquals(
            DayAction(DayOutcome.HALF_DAY, null, DayOutcomeSource.EARLY_CHECK_OUT),
            DayAction.ofDay(day().copy(dayFinalActionType = 2, dayFinalActionSource = 1, dayFinalActionApprovalType = 2)),
        )
        assertEquals(
            DayAction(DayOutcome.ABSENT, null, DayOutcomeSource.LATE_CHECK_IN),
            DayAction.ofDay(day().copy(hasApprovalRejection = true, approvalRejectionActionType = 1)),
        )
        // Without a stamped amount the highest penalty of the check-ins is named.
        assertEquals(
            DayAction(DayOutcome.PENALTY, 2.0, null),
            DayAction.ofDay(day(punch().copy(checkInPenaltyAmount = 2.0)).copy(dayFinalActionType = 3)),
        )
        assertNull(DayAction.ofDay(day().copy(approvalRejectionActionType = 1)))
        assertNull(DayAction.ofDay(day()))
    }

    @Test
    fun `a pending manual request is named by its kind`() {
        assertEquals(
            listOf(
                ManualRequestKind.PENALTY,
                ManualRequestKind.HALF_DAY,
                ManualRequestKind.ABSENT,
                ManualRequestKind.DELETE,
                ManualRequestKind.EDITED,
                ManualRequestKind.OTHER,
                ManualRequestKind.OTHER,
            ),
            listOf(1, 2, 3, 4, 5, 6, null).map(ManualRequestKind::of),
        )
    }

    // Approvals

    private fun request(site: ApprovalStatus?, company: ApprovalStatus?, id: String? = "request-1") =
        ApprovalRequest(id = id, siteStatus = site, companyStatus = company)

    @Test
    fun `open approvals are counted by whose turn it is`() {
        val day = day(
            punch("a").copy(
                checkInApprovalRequest = request(ApprovalStatus.PENDING, ApprovalStatus.PENDING),
                checkOutApprovalRequest = request(ApprovalStatus.APPROVED, ApprovalStatus.PENDING),
            ),
            // No request record: the status on the check-in itself counts for the site.
            punch("b").copy(checkInApprovalStatus = ApprovalStatus.PENDING),
            // Decided ones do not count, whatever their request says.
            punch("c").copy(
                checkInApprovalStatus = ApprovalStatus.REJECTED,
                checkInApprovalRequest = request(ApprovalStatus.PENDING, ApprovalStatus.PENDING),
                checkOutApprovalRequest = request(ApprovalStatus.APPROVED, ApprovalStatus.APPROVED),
            ),
        )

        assertEquals(ApprovalPendingSummary(sitePending = 2, awaitingCompany = 1), ApprovalPending.summarize(day))
        assertTrue(ApprovalPending.isOpen(day.attendances[0]))
        assertTrue(ApprovalPending.isOpen(day.attendances[1]))
        assertFalse(ApprovalPending.isOpen(day.attendances[2]))
        assertFalse(ApprovalPending.summarize(day()).hasPending)
    }

    @Test
    fun `the two steps of an approval are shown while it is on its way`() {
        assertTrue(ApprovalPending.isInProgress(request(ApprovalStatus.PENDING, ApprovalStatus.PENDING), null))
        assertTrue(ApprovalPending.isInProgress(request(ApprovalStatus.APPROVED, ApprovalStatus.PENDING), ApprovalStatus.PENDING))
        assertFalse(ApprovalPending.isInProgress(request(ApprovalStatus.APPROVED, ApprovalStatus.APPROVED), null))
        assertFalse(ApprovalPending.isInProgress(request(ApprovalStatus.PENDING, ApprovalStatus.PENDING), ApprovalStatus.APPROVED))
        assertFalse(ApprovalPending.isInProgress(request(ApprovalStatus.REJECTED, ApprovalStatus.PENDING), null))
        assertFalse(ApprovalPending.isInProgress(request(ApprovalStatus.ESCALATED, ApprovalStatus.PENDING), null))
    }

    @Test
    fun `the company answers while its step is open, a site supervisor only before anyone has`() {
        val fresh = request(ApprovalStatus.PENDING, ApprovalStatus.PENDING)
        val passedOn = request(ApprovalStatus.APPROVED, ApprovalStatus.PENDING)
        val closed = request(ApprovalStatus.APPROVED, ApprovalStatus.APPROVED)

        for (type in listOf(AccountType.COMPANY, AccountType.COMPANY_ROLE)) {
            assertTrue(ApprovalPending.canAnswer(fresh, type))
            assertTrue(ApprovalPending.canAnswer(passedOn, type))
            assertFalse(ApprovalPending.canAnswer(closed, type))
        }
        assertTrue(ApprovalPending.canAnswer(fresh, AccountType.SITE_SUPERVISOR))
        assertFalse(ApprovalPending.canAnswer(passedOn, AccountType.SITE_SUPERVISOR))
        assertFalse(ApprovalPending.canAnswer(fresh, AccountType.GUARD))
        assertFalse(ApprovalPending.canAnswer(fresh, null))
    }

    @Test
    fun `a company role answers approvals only with the permission`() {
        val fresh = request(ApprovalStatus.PENDING, ApprovalStatus.PENDING)

        assertTrue(rights(AccountType.COMPANY).canAnswer(fresh))
        assertTrue(rights(AccountType.SITE_SUPERVISOR).canAnswer(fresh))
        assertFalse(rights(AccountType.COMPANY_ROLE).canAnswer(fresh))
        assertTrue(rights(AccountType.COMPANY_ROLE, Permission.ATTENDANCE_APPROVAL_ADD).canAnswer(fresh))
        // Nothing to answer without the id of the request.
        assertFalse(rights(AccountType.COMPANY).canAnswer(fresh.copy(id = null)))
        assertFalse(rights(AccountType.COMPANY).canAnswer(null))
    }

    // Who may change a day

    @Test
    fun `the list is for the company, a site supervisor, and a role with the permission`() {
        assertTrue(rights(AccountType.COMPANY).canViewList)
        assertTrue(rights(AccountType.SITE_SUPERVISOR).canViewList)
        assertFalse(rights(AccountType.COMPANY_ROLE).canViewList)
        assertTrue(rights(AccountType.COMPANY_ROLE, Permission.ATTENDANCE_LIST).canViewList)
    }

    @Test
    fun `a manual entry can be added by the company, a supervisor and a role with the permission`() {
        assertTrue(rights(AccountType.COMPANY).canAddManualEntry(day()))
        assertTrue(rights(AccountType.SITE_SUPERVISOR).canAddManualEntry(day()))
        assertFalse(rights(AccountType.COMPANY_ROLE).canAddManualEntry(day()))
        assertTrue(rights(AccountType.COMPANY_ROLE, Permission.ATTENDANCE_UPSERT_MANUAL).canAddManualEntry(day()))
        assertFalse(rights(AccountType.GUARD).canAddManualEntry(day()))
    }

    @Test
    fun `no manual entry for today, without a schedule, or while something is pending`() {
        val company = rights(AccountType.COMPANY)
        val pendingRequest = listOf(PendingManualEntryRequest(id = "m-1", actionType = 5))

        // 21:30 UTC on the 11th is already the 12th in Kuwait.
        assertFalse(company.canAddManualEntry(day().copy(date = at("2026-11-11T21:30:00Z"))))
        assertFalse(company.canAddManualEntry(day().copy(schedule = null)))
        assertFalse(company.canAddManualEntry(day().copy(schedule = AttendanceSchedule(id = ""))))
        assertFalse(company.canAddManualEntry(day(punch().copy(checkInApprovalStatus = ApprovalStatus.PENDING))))
        assertFalse(company.canAddManualEntry(day().copy(pendingManualEntryRequests = pendingRequest)))
        // A site supervisor may add while a request of the company side is pending.
        assertTrue(rights(AccountType.SITE_SUPERVISOR).canAddManualEntry(day().copy(pendingManualEntryRequests = pendingRequest)))
    }

    @Test
    fun `a check-in can be changed and removed by those who hold the right`() {
        val day = day()
        val punch = day.attendances.single()

        assertTrue(rights(AccountType.COMPANY).canEdit(day, punch))
        assertTrue(rights(AccountType.COMPANY).canDelete(day, punch))
        assertTrue(rights(AccountType.SITE_SUPERVISOR).canEdit(day, punch))
        assertFalse(rights(AccountType.GUARD).canEdit(day, punch))
        assertFalse(rights(AccountType.GUARD).canDelete(day, punch))

        val editor = rights(AccountType.COMPANY_ROLE, Permission.ATTENDANCE_UPSERT_MANUAL)
        assertTrue(editor.canEdit(day, punch))
        assertFalse(editor.canDelete(day, punch))
        val remover = rights(AccountType.COMPANY_ROLE, Permission.ATTENDANCE_DELETE)
        assertFalse(remover.canEdit(day, punch))
        assertTrue(remover.canDelete(day, punch))
        // Removing needs attendance_delete itself, as the server asks for it alone.
        assertFalse(rights(AccountType.COMPANY_ROLE, Permission.ATTENDANCE_LIST, Permission.ATTENDANCE_UPSERT_MANUAL).canDelete(day, punch))
        assertFalse(rights(AccountType.COMPANY_ROLE, Permission.ATTENDANCE_LIST).canEdit(day, punch))
    }

    @Test
    fun `a check-in is locked today, while something is pending, and for a supervisor when the company entered it`() {
        val company = rights(AccountType.COMPANY)
        val supervisor = rights(AccountType.SITE_SUPERVISOR)

        val running = day().copy(date = at("2026-11-11T21:30:00Z"))
        assertFalse(company.canEdit(running, running.attendances.single()))
        assertFalse(company.canDelete(running, running.attendances.single()))

        val requested = day().copy(pendingManualEntryRequests = listOf(PendingManualEntryRequest(actionType = 4)))
        assertFalse(company.canEdit(requested, requested.attendances.single()))
        assertFalse(company.canDelete(requested, requested.attendances.single()))

        val waiting = punch().copy(checkOutApprovalRequest = request(ApprovalStatus.APPROVED, ApprovalStatus.PENDING))
        assertFalse(company.canEdit(day(waiting), waiting))
        assertFalse(company.canDelete(day(waiting), waiting))

        val byCompany = punch().copy(manualCheckOut = true)
        val companyEntry = day(byCompany).copy(manualEntrySource = 2)
        assertFalse(supervisor.canEdit(companyEntry, byCompany))
        assertFalse(supervisor.canDelete(companyEntry, byCompany))
        assertTrue(company.canEdit(companyEntry, byCompany))
        // The supervisor's own manual entry stays the supervisor's to change.
        assertTrue(supervisor.canEdit(companyEntry.copy(manualEntrySource = 1), byCompany))
    }

    // Small things

    @Test
    fun `the name of who entered a time is shortened`() {
        assertEquals("A RAHM", manualEntryInitials("Aisha Rahm"))
        assertEquals("AK", manualEntryInitials("aisha bint khalifah"))
        assertEquals("OMAR", manualEntryInitials("Omar"))
        assertEquals("ABD", manualEntryInitials("Abdullah"))
        assertEquals("S ALI", manualEntryInitials("Sara Ali / سارة علي"))
        assertEquals("?", manualEntryInitials("  "))
        assertEquals("?", manualEntryInitials(null))
    }

    @Test
    fun `the opened day is handed to the next screen only under its own id`() {
        val opened = OpenedAttendanceDay()
        opened.remember(day())

        assertEquals(day(), opened.find("day-1"))
        assertNull(opened.find("day-2"))
        opened.clear()
        assertNull(opened.find("day-1"))
    }

    @Test
    fun `every change of a day raises the revision the list watches`() {
        val changes = AttendanceChanges()
        assertEquals(0, changes.revision.value)

        changes.recordChange()
        changes.recordChange()

        assertEquals(2, changes.revision.value)
    }
}
