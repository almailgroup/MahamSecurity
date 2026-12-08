package solutions.maham.core.attendance

import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import kotlin.time.Instant
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.dashboard.PendingCounts
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.ApprovalHistoryEntry
import solutions.maham.core.model.ApprovalVisit
import solutions.maham.core.model.AttendanceApproval
import solutions.maham.core.model.AttendancePunch
import solutions.maham.core.model.AttendanceSchedule
import solutions.maham.core.model.DailyAttendance
import solutions.maham.core.model.DashboardSummary
import solutions.maham.core.model.ManualEntryRequest
import solutions.maham.core.model.PendingManualEntryRequest
import solutions.maham.core.model.Permission
import solutions.maham.core.model.PersonSummary
import solutions.maham.core.model.User
import solutions.maham.core.repository.DashboardRepository
import solutions.maham.core.repository.Workforce
import solutions.maham.core.selfie.ApprovalActionLabel
import solutions.maham.core.selfie.ApprovalStep
import solutions.maham.core.selfie.DayFinalOwnership
import solutions.maham.core.session.Access

private val KUWAIT: ZoneId = ZoneId.of("Asia/Kuwait")

private fun access(type: AccountType, vararg permissions: Permission) = Access(type, permissions.map { it.key }.toSet())

class AttendanceApprovalRulesTest {

    @Test
    fun `the company and site supervisors see and answer, staff by their keys, and only the company side revokes`() {
        val company = AttendanceApprovalRights.of(access(AccountType.COMPANY))
        assertTrue(company.canView && company.canAnswer && company.canRevoke)

        val supervisor = AttendanceApprovalRights.of(access(AccountType.SITE_SUPERVISOR))
        assertTrue(supervisor.canView && supervisor.canAnswer)
        assertFalse(supervisor.canRevoke)
        assertTrue(supervisor.isSiteSide)

        val staff = AttendanceApprovalRights.of(access(AccountType.COMPANY_ROLE, Permission.ATTENDANCE_APPROVAL_LIST))
        assertTrue(staff.canView)
        assertFalse(staff.canAnswer || staff.canRevoke)
        val reviewer = AttendanceApprovalRights.of(
            access(AccountType.COMPANY_ROLE, Permission.ATTENDANCE_APPROVAL_ADD, Permission.PENALTY_REVIEW),
        )
        assertTrue(reviewer.canAnswer && reviewer.canRevoke)
        assertTrue(staff.showsWorkforceTabs)

        val guard = AttendanceApprovalRights.of(access(AccountType.GUARD))
        assertFalse(guard.canView || guard.canAnswer || guard.showsWorkforceTabs)
    }

    @Test
    fun `the company is not offered Pending for the site's step`() {
        val company = AttendanceApprovalRights.of(access(AccountType.COMPANY))
        assertEquals(listOf(ApprovalStep.APPROVED, ApprovalStep.REJECTED, ApprovalStep.ESCALATED), company.siteStatusChoices)
        assertEquals(ApprovalStep.entries, AttendanceApprovalRights.of(access(AccountType.SITE_SUPERVISOR)).siteStatusChoices)
        assertEquals(listOf(ApprovalStep.PENDING, ApprovalStep.APPROVED, ApprovalStep.REJECTED), company.companyStatusChoices)
    }

    @Test
    fun `a site supervisor answers while both steps wait, the company once the site has answered`() {
        val waiting = AttendanceApproval(id = "a", siteStatus = null, companyStatus = 1)
        val siteApproved = waiting.copy(siteStatus = 2)
        assertTrue(AttendanceApprovalRules.isOpen(waiting, AccountType.SITE_SUPERVISOR))
        assertFalse(AttendanceApprovalRules.isOpen(siteApproved, AccountType.SITE_SUPERVISOR))
        assertTrue(AttendanceApprovalRules.isOpen(siteApproved, AccountType.COMPANY_ROLE))
        assertTrue(AttendanceApprovalRules.isOpen(waiting.copy(siteStatus = 3), AccountType.COMPANY))
        assertTrue(AttendanceApprovalRules.isOpen(waiting.copy(siteStatus = 4), AccountType.COMPANY))
        assertFalse(AttendanceApprovalRules.isOpen(siteApproved.copy(companyStatus = 2), AccountType.COMPANY))
        assertFalse(AttendanceApprovalRules.isOpen(waiting, AccountType.GUARD))
        // The server answers Site_approval_required while the site still waits: read-only for the company.
        assertFalse(AttendanceApprovalRules.isOpen(waiting, AccountType.COMPANY))
        assertFalse(AttendanceApprovalRules.isOpen(waiting.copy(siteStatus = 1), AccountType.COMPANY_ROLE))
    }

    @Test
    fun `only a day's final rejection that was not revoked can be revoked`() {
        val final = AttendanceApproval(id = "a", companyStatus = 3, rejectionActionType = 1, isDayFinalAttendanceAction = true)
        assertTrue(AttendanceApprovalRules.mayRevokeDayFinal(final))
        assertFalse(AttendanceApprovalRules.mayRevokeDayFinal(final.copy(penaltyRevoked = true)))
        assertFalse(AttendanceApprovalRules.mayRevokeDayFinal(final.copy(companyStatus = 2)))
        assertFalse(AttendanceApprovalRules.mayRevokeDayFinal(final.copy(rejectionActionType = 4)))

        assertEquals(DayFinalOwnership.CURRENT, AttendanceApprovalRules.ownership(final))
        assertEquals(DayFinalOwnership.REPLACED, AttendanceApprovalRules.ownership(final.copy(isDayFinalAttendanceAction = false)))
        assertEquals(DayFinalOwnership.REVOKED, AttendanceApprovalRules.ownership(final.copy(isDayFinalAttendanceAction = null, penaltyRevoked = true)))
        assertNull(AttendanceApprovalRules.ownership(AttendanceApproval(id = "a", companyStatus = 2)))
    }

    @Test
    fun `reasons need two characters after trimming, amounts a number above zero`() {
        assertEquals(RequestReasonProblem.EMPTY, AttendanceRequestRules.reasonProblem("   "))
        assertEquals(RequestReasonProblem.TOO_SHORT, AttendanceRequestRules.reasonProblem(" a "))
        assertNull(AttendanceRequestRules.reasonProblem(" ab "))

        assertEquals(RequestAmountProblem.EMPTY, AttendanceRequestRules.amountProblem(" "))
        assertEquals(RequestAmountProblem.INVALID, AttendanceRequestRules.amountProblem("0"))
        assertEquals(RequestAmountProblem.INVALID, AttendanceRequestRules.amountProblem("1.2.3"))
        assertNull(AttendanceRequestRules.amountProblem("2.5"))
        assertFalse(AttendanceRequestRules.acceptsAmountInput("2,5"))
    }

    @Test
    fun `durations and times read as on the Flutter cards`() {
        assertEquals("0m", AttendanceRequestRules.duration(null))
        assertEquals("45m", AttendanceRequestRules.duration(45))
        assertEquals("2h", AttendanceRequestRules.duration(120))
        assertEquals("1h 20m", AttendanceRequestRules.duration(80))
        assertEquals("08:00 - 16:00", AttendanceRequestRules.sessionTimes("08:00", " 16:00 "))
        assertEquals("16:00", AttendanceRequestRules.sessionTimes("", "16:00"))
        assertNull(AttendanceRequestRules.sessionTimes(null, " "))
    }

    @Test
    fun `a rejection sends the penalty's option and amount only with a penalty`() {
        val penalty = ApprovalRejectBody.of("a", AttendanceRejectionAction.PENALTY, " Late ", " p1 ", 2.0)
        assertEquals(ApprovalRejectBody("a", "Late", 3, "p1", 2.0), penalty)
        val absent = ApprovalRejectBody.of("a", AttendanceRejectionAction.FULL_DAY_ABSENT, "Late", "p1", 2.0)
        assertNull(absent.penaltyOptionId)
        assertNull(absent.penaltyAmount)
    }

    @Test
    fun `the date filter keeps its two days in order`() {
        val filter = AttendanceApprovalFilter(fromDate = LocalDate.of(2026, 12, 5), toDate = LocalDate.of(2026, 12, 8))
        assertNull(filter.withToDate(LocalDate.of(2026, 12, 1)).fromDate)
        assertNull(filter.withFromDate(LocalDate.of(2026, 12, 9)).toDate)
        assertEquals(LocalDate.of(2024, 1, 1), earliestRequestDay(LocalDate.of(2026, 3, 4)))
        assertEquals(mapOf("assigneeUserType" to "5"), AttendanceApprovalQuery(workforce = Workforce.EMPLOYEES, search = " ").parameters())
    }

    @Test
    fun `a history change names the action before and after, and a revoke as revoked`() {
        val rejected = ApprovalHistoryRules.change(ApprovalHistoryEntry(previousStatus = 1, newRejectionActionType = 3, newPenaltyAmount = 5.0))
        assertEquals(ApprovalActionLabel.Pending, rejected.previous)
        assertEquals(ApprovalActionLabel.RejectedPenaltyAmount("5"), rejected.next)

        val revoke = ApprovalHistoryEntry(eventType = 4, previousRejectionActionType = 1)
        assertTrue(ApprovalHistoryRules.isRevoke(revoke))
        assertEquals(ApprovalHistoryChange(ApprovalActionLabel.Absent, ApprovalActionLabel.Revoked), ApprovalHistoryRules.change(revoke))

        val labelled = ApprovalHistoryRules.change(ApprovalHistoryEntry(previousActionLabel = "—", newActionLabel = "Approved"))
        assertEquals(ApprovalHistoryChange(null, ApprovalActionLabel.Approved), labelled)
        val same = ApprovalHistoryRules.change(ApprovalHistoryEntry(previousActionLabel = "Approved", newStatus = 2))
        assertNull(same.previous)
    }
}

class ManualEntryRulesTest {

    @Test
    fun `the company answers, a site supervisor withdraws, and the company side revokes`() {
        val company = ManualEntryRights.of(access(AccountType.COMPANY))
        assertTrue(company.canView && company.canAnswer && company.canRevoke && company.showsSite)
        assertFalse(company.canCancel)

        val supervisor = ManualEntryRights.of(access(AccountType.SITE_SUPERVISOR))
        assertTrue(supervisor.canView && supervisor.canCancel)
        assertFalse(supervisor.canAnswer || supervisor.canRevoke || supervisor.showsSite)

        val staff = ManualEntryRights.of(access(AccountType.COMPANY_ROLE, Permission.MANUAL_ENTRY_LIST, Permission.MANUAL_ENTRY_ADD))
        assertTrue(staff.canView && staff.canAnswer)
        assertFalse(staff.canRevoke || staff.canCancel)
        assertFalse(ManualEntryRights.of(access(AccountType.COMPANY_ROLE)).canView)

        val pending = ManualEntryRequest(id = "m", status = 1)
        assertTrue(company.canAnswer(pending))
        assertFalse(company.canAnswer(pending.copy(status = 4)))
        assertTrue(supervisor.canCancel(pending))
    }

    @Test
    fun `an applied action of the day that decides the day can be revoked`() {
        val final = ManualEntryRequest(id = "m", status = 2, actionType = null, appliedActionType = 2, isDayFinalAttendanceAction = true)
        assertTrue(ManualEntryRules.mayRevokeDayFinal(final))
        assertFalse(ManualEntryRules.mayRevokeDayFinal(final.copy(appliedActionType = null, actionType = 5)))
        assertFalse(ManualEntryRules.mayRevokeDayFinal(final.copy(status = 6)))

        assertEquals(DayFinalOwnership.CURRENT, ManualEntryRules.ownership(final))
        assertEquals(DayFinalOwnership.REVOKED, ManualEntryRules.ownership(final.copy(isDayFinalAttendanceAction = false, status = 6)))
        assertEquals(DayFinalOwnership.REPLACED, ManualEntryRules.ownership(final.copy(isDayFinalAttendanceAction = false, status = 5)))
        assertNull(ManualEntryRules.ownership(final.copy(appliedActionType = 4)))
    }

    @Test
    fun `the comparison shows both sides when the company applied another action, with its own times`() {
        val changed = ManualEntryRequest(
            id = "m",
            status = 2,
            actionType = 1,
            penaltyAmount = 3.0,
            checkInTime = "08:00",
            checkOutTime = "16:00",
            appliedActionType = 2,
            appliedCheckInTime = "09:00",
            appliedCheckOutTime = "15:00",
            reason = "  Late bus ",
        )
        val comparison = ManualEntryRules.comparison(changed)
        assertEquals(ManualActionText(1, 3.0), comparison.siteAction)
        assertEquals("08:00 - 16:00", comparison.siteTimes)
        assertEquals(ManualActionText(2, null), comparison.companyAction)
        assertEquals("09:00 - 15:00", comparison.companyTimes)
        assertEquals("Late bus", comparison.reason)

        val timesOnly = ManualEntryRules.comparison(changed.copy(actionType = null, appliedActionType = 3, appliedCheckInTime = null))
        assertEquals(ManualActionText(null, 3.0), timesOnly.siteAction)
        assertNull(timesOnly.companyTimes)

        val asked = ManualEntryRules.comparison(changed.copy(appliedActionType = 1))
        assertNull(asked.siteAction)
        assertNull(asked.companyAction)
    }

    @Test
    fun `a deletion shows the visit it is about, an absence no times`() {
        val delete = ManualEntryRequest(
            id = "m",
            actionType = 4,
            targetAttendance = ApprovalVisit(checkIn = Instant.parse("2026-12-01T05:00:00Z")),
        )
        assertEquals(ManualSession.WithoutCheckOut("08:00"), ManualEntryRules.session(delete, KUWAIT))
        val closed = delete.copy(targetAttendance = ApprovalVisit(Instant.parse("2026-12-01T05:00:00Z"), Instant.parse("2026-12-01T13:30:00Z")))
        assertEquals(ManualSession.Times("08:00 - 16:30"), ManualEntryRules.session(closed, KUWAIT))
        assertEquals(ManualSession.None, ManualEntryRules.session(ManualEntryRequest(actionType = 3, checkInTime = "08:00"), KUWAIT))
        assertEquals(ManualSession.Times("08:00"), ManualEntryRules.session(ManualEntryRequest(checkInTime = "08:00"), KUWAIT))
    }

    @Test
    fun `the applied action shows once the company applied one`() {
        val applied = ManualEntryRequest(status = 2, actionType = 1, penaltyAmount = 3.0, appliedActionType = 1, appliedPenaltyAmount = 5.0)
        assertEquals(1, ManualEntryRules.effectiveAction(applied))
        assertEquals(5.0, ManualEntryRules.effectivePenalty(applied))
        val pending = applied.copy(status = 1)
        assertEquals(3.0, ManualEntryRules.effectivePenalty(pending))
        assertNull(ManualEntryRules.actionTimes(ManualEntryRequest(status = 2, actionType = 3, checkInTime = "08:00")))
    }

    @Test
    fun `approving a delete or an edit only confirms it, times alone correct the times`() {
        assertEquals(ManualApproveBody("m"), ManualApproveBody.of("m", null, null, null, null))
        assertEquals(ManualApproveBody("m", null, "08:00", "17:00", null), ManualApproveBody.of("m", null, "08:00", "17:00", 2.0))
        assertEquals(ManualApproveBody("m", 3), ManualApproveBody.of("m", ManualEntryAction.ABSENT, "08:00", "17:00", 2.0))
        assertEquals(ManualApproveBody("m", 1, "08:00", "17:00", 2.0), ManualApproveBody.of("m", ManualEntryAction.PENALTY, "08:00", "17:00", 2.0))
    }

    @Test
    fun `the changes reach the lists, the days and the counts`() = runBlocking {
        val records = AttendanceRequestRecords()
        val attendance = AttendanceChanges()
        var asked = 0
        val dashboard = object : DashboardRepository {
            override suspend fun summary(): DashboardSummary {
                asked++
                return DashboardSummary(pendingApprovals = 2)
            }
        }
        val counts = PendingCounts(dashboard) { User(id = "u", accountType = AccountType.COMPANY) }
        records.remember(AttendanceApproval(id = "a"))
        records.remember(ManualEntryRequest(id = "m"))

        AttendanceRequestChanges(records, attendance, counts).record()

        assertEquals(1, records.version.value)
        assertEquals(1, attendance.revision.value)
        assertEquals(1, asked)
        assertEquals(2, counts.summary.value?.pendingApprovals)
        assertEquals("a", records.approval("a")?.id)
        records.onSessionEnded()
        assertNull(records.manualEntry("m"))
    }
}

class ManualAttendanceRulesTest {

    private val day = DailyAttendance(
        id = "d1",
        date = Instant.parse("2026-11-30T21:00:00Z"),
        guard = PersonSummary(id = "g1", name = "Omar"),
        schedule = AttendanceSchedule(id = "s1"),
        attendances = listOf(
            AttendancePunch(id = "v2", checkIn = Instant.parse("2026-12-01T14:00:00Z"), checkOut = Instant.parse("2026-12-01T20:00:00Z"), autoCheckedOut = true),
            AttendancePunch(id = "v1", checkIn = Instant.parse("2026-12-01T05:00:00Z"), checkOut = Instant.parse("2026-12-01T09:30:00Z")),
        ),
    )

    @Test
    fun `the company, site supervisors and staff with attendance_upsert_manual submit`() {
        assertTrue(ManualAttendanceRules.canSubmit(access(AccountType.COMPANY)))
        assertTrue(ManualAttendanceRules.canSubmit(access(AccountType.SITE_SUPERVISOR)))
        assertFalse(ManualAttendanceRules.canSubmit(access(AccountType.COMPANY_ROLE)))
        assertTrue(ManualAttendanceRules.canSubmit(access(AccountType.COMPANY_ROLE, Permission.ATTENDANCE_UPSERT_MANUAL)))
        assertFalse(ManualAttendanceRules.canSubmit(access(AccountType.GUARD)))
    }

    @Test
    fun `a site supervisor is told of a pending request, everybody of an applied one`() {
        val pending = day.copy(pendingManualEntryRequests = listOf(PendingManualEntryRequest(id = "p")), hasManualEntryAction = true)
        assertEquals(ManualDayNotice.PENDING, ManualAttendanceRules.dayNotice(AccountType.SITE_SUPERVISOR, pending))
        assertNull(ManualAttendanceRules.dayNotice(AccountType.COMPANY, pending))
        val applied = day.copy(hasManualEntryAction = true)
        assertEquals(ManualDayNotice.APPLIED_SITE, ManualAttendanceRules.dayNotice(AccountType.SITE_SUPERVISOR, applied))
        assertEquals(ManualDayNotice.APPLIED_COMPANY, ManualAttendanceRules.dayNotice(AccountType.COMPANY_ROLE, applied))
        assertNull(ManualAttendanceRules.dayNotice(AccountType.COMPANY, day))
    }

    @Test
    fun `an edit starts from the visit tapped and leaves an automatic check-out blank`() {
        assertEquals("v2", ManualAttendanceRules.editedVisit(day, "v2")?.id)
        assertEquals("v2", ManualAttendanceRules.editedVisit(day, null)?.id)
        assertEquals("v1", ManualAttendanceRules.editedVisit(day, "v1")?.id)
        assertEquals(LocalTime.of(8, 0) to LocalTime.of(12, 30), ManualAttendanceRules.prefill(ManualAttendanceRules.editedVisit(day, "v1"), KUWAIT))
        assertEquals(LocalTime.of(17, 0) to null, ManualAttendanceRules.prefill(ManualAttendanceRules.editedVisit(day, "v2"), KUWAIT))
    }

    @Test
    fun `times alone add a visit, or change the two times of the visit edited, overnight included`() {
        val input = ManualAttendanceInput(checkIn = LocalTime.of(22, 0), checkOut = LocalTime.of(6, 0))
        assertEquals(
            ManualAttendanceSubmission.Visit(ManualTimesBody("g1", "s1", "2026-12-01", "22:00", "06:00")),
            ManualAttendanceRules.submission(day, KUWAIT, editedVisitId = null, isEditing = false, input = input),
        )
        assertEquals(
            ManualAttendanceSubmission.Times(
                listOf(ManualUpdateBody("v1", 1, "2026-12-01", "22:00"), ManualUpdateBody("v1", 2, "2026-12-01", "06:00")),
            ),
            ManualAttendanceRules.submission(day, KUWAIT, editedVisitId = "v1", isEditing = true, input = input),
        )
        assertNull(ManualAttendanceRules.submission(day, KUWAIT, editedVisitId = null, isEditing = true, input = input))
    }

    @Test
    fun `an action files a request with its reason, without times for an absence`() {
        val absent = ManualAttendanceInput(action = ManualEntryAction.ABSENT, checkIn = LocalTime.of(8, 0), reason = "  Sick leave ")
        assertTrue(absent.isComplete)
        assertEquals(
            ManualAttendanceSubmission.Request(ManualCreateBody("g1", "s1", "2026-12-01", 3, reason = "Sick leave")),
            ManualAttendanceRules.submission(day, KUWAIT, editedVisitId = null, isEditing = false, input = absent),
        )
        val penalty = ManualAttendanceInput(ManualEntryAction.PENALTY, LocalTime.of(8, 0), LocalTime.of(16, 0), "2.5", "Late")
        assertEquals(
            ManualAttendanceSubmission.Request(ManualCreateBody("g1", "s1", "2026-12-01", 1, "08:00", "16:00", 2.5, "Late", attendanceId = "v1")),
            ManualAttendanceRules.submission(day, KUWAIT, editedVisitId = "v1", isEditing = true, input = penalty),
        )
    }

    @Test
    fun `missing times, amounts and reasons hold the form back`() {
        val noTimes = ManualAttendanceInput(checkIn = LocalTime.of(8, 0))
        assertTrue(noTimes.timesMissing)
        assertNull(noTimes.reasonProblem)
        val penalty = ManualAttendanceInput(ManualEntryAction.PENALTY, LocalTime.of(8, 0), LocalTime.of(16, 0), "0", "x")
        assertEquals(RequestAmountProblem.INVALID, penalty.amountProblem)
        assertEquals(RequestReasonProblem.TOO_SHORT, penalty.reasonProblem)
        assertNull(ManualAttendanceRules.submission(day, KUWAIT, null, false, penalty))
        val complete = ManualAttendanceInput(checkIn = LocalTime.of(8, 0), checkOut = LocalTime.of(9, 0))
        assertNull(ManualAttendanceRules.submission(day.copy(schedule = null), KUWAIT, null, false, complete))
        assertEquals(listOf(null, ManualEntryAction.PENALTY, ManualEntryAction.HALF_DAY, ManualEntryAction.ABSENT), ManualAttendanceRules.ACTION_CHOICES)
    }
}
