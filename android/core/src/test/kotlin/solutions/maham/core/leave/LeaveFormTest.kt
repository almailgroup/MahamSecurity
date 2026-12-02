package solutions.maham.core.leave

import java.time.LocalDate
import java.time.ZoneId
import kotlin.time.Instant
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.model.AdvanceNotice
import solutions.maham.core.model.AssignedShift
import solutions.maham.core.model.Holiday
import solutions.maham.core.model.Leave
import solutions.maham.core.model.LeaveBalance
import solutions.maham.core.model.LeaveBalances
import solutions.maham.core.model.LeaveDay
import solutions.maham.core.model.LeaveDocument
import solutions.maham.core.model.LeavePerson
import solutions.maham.core.model.LeaveTypeOption
import solutions.maham.core.task.LocalFile
import solutions.maham.core.task.TaskTextError
import solutions.maham.core.task.UploadedDocument

private val KUWAIT: ZoneId = ZoneId.of("Asia/Kuwait")
private val TODAY: LocalDate = LocalDate.of(2026, 12, 2) // a Wednesday
private val SICK = LeaveTypeOption(id = "type-1", leaveName = "Sick", leaveType = 1, numberOfDaysPerYear = 12.0)
private val BALANCES = LeaveBalances(
    leaveBalances = listOf(LeaveBalance(companyLeaveTypeId = "type-1", allocatedDays = 12.0, takenDays = 2.0, remainingDays = 10.0)),
)

private fun own() = LeaveDraft.add(
    onBehalf = false,
    workforce = LeaveWorkforce.EMPLOYEES,
    choosesWorkforce = false,
    checksSchedules = false,
    enforcesAdvanceNotice = true,
)

private fun facts(types: List<LeaveTypeOption> = listOf(SICK), balances: LeaveBalances? = BALANCES) =
    LeaveFacts(balances = balances, types = types)

class LeaveFormTest {

    @Test
    fun `own leave reaches five days back and on behalf one month back, both three months ahead, not before joining`() {
        assertEquals(LocalDate.of(2026, 11, 27)..LocalDate.of(2027, 3, 2), LeaveDateWindow.of(false, TODAY, null))
        assertEquals(LocalDate.of(2026, 11, 2)..LocalDate.of(2027, 3, 2), LeaveDateWindow.of(true, TODAY, null))
        assertEquals(LocalDate.of(2026, 11, 30), LeaveDateWindow.of(true, TODAY, LocalDate.of(2026, 11, 30)).start)
        assertEquals(LocalDate.of(2026, 11, 2), LeaveDateWindow.of(true, TODAY, LocalDate.of(2025, 1, 1)).start)
        assertEquals(LocalDate.of(2027, 3, 2), LeaveDateWindow.of(true, TODAY, LocalDate.of(2027, 6, 1)).start)
        // The end of a short month is kept, as the Flutter picker shifts months.
        assertEquals(LocalDate.of(2027, 2, 28), LeaveDateWindow.of(true, LocalDate.of(2027, 3, 31), null).start)
    }

    @Test
    fun `week-offs are not counted, holidays are, and both are shown as runs`() {
        val friday = LocalDate.of(2026, 12, 4)
        val weekOffs = listOf(5, 6) // Friday and Saturday
        val holidays = holidaysByDay(
            listOf(
                Holiday(title = "National Day", date = Instant.parse("2026-12-06T21:00:00Z")),
                Holiday(title = "Second", date = Instant.parse("2026-12-06T21:00:00Z")),
                Holiday(title = " ", date = Instant.parse("2026-12-07T21:00:00Z")),
            ),
            KUWAIT,
        )

        assertEquals(5, friday.serverWeekday)
        assertEquals(listOf(TODAY, TODAY.plusDays(1), TODAY.plusDays(4), TODAY.plusDays(5), TODAY.plusDays(6)), workingDays(TODAY, TODAY.plusDays(6), weekOffs))
        assertEquals(mapOf(LocalDate.of(2026, 12, 7) to "National Day", LocalDate.of(2026, 12, 8) to ""), holidays)
        assertEquals(
            listOf(
                LeaveRangeEntry.Working(LocalDate.of(2026, 12, 3)),
                LeaveRangeEntry.NonWorking(friday, friday.plusDays(1), NonWorkingReason(weekOff = true, holiday = null)),
                LeaveRangeEntry.Working(LocalDate.of(2026, 12, 6)),
                LeaveRangeEntry.NonWorking(LocalDate.of(2026, 12, 7), LocalDate.of(2026, 12, 7), NonWorkingReason(false, "National Day")),
                LeaveRangeEntry.NonWorking(LocalDate.of(2026, 12, 8), LocalDate.of(2026, 12, 8), NonWorkingReason(false, "")),
            ),
            leaveRangeEntries(LocalDate.of(2026, 12, 3), LocalDate.of(2026, 12, 8), weekOffs, holidays),
        )
        assertTrue(onlyWeekOffs(friday, friday.plusDays(1), weekOffs))
        assertFalse(onlyWeekOffs(friday, friday.plusDays(1), emptyList()))
    }

    @Test
    fun `a range is whole days until custom durations are chosen, and half days count a half`() {
        val draft = own().withRange(TODAY, TODAY.plusDays(3), weekOffDays = listOf(5))

        assertEquals(3.0, draft.leaveDays, 0.0)
        assertFalse(draft.custom)

        val custom = draft.withCustom(true, listOf(5))
            .withDuration(TODAY, LeaveDuration.FIRST_HALF)
            .withDuration(TODAY.plusDays(2), LeaveDuration.SECOND_HALF) // a week-off: not part of the leave
        assertEquals(2.5, custom.leaveDays, 0.0)

        assertEquals(3.0, custom.withCustom(false, listOf(5)).leaveDays, 0.0)
        // Week-offs learnt later keep the chosen durations of the days that stay.
        val noWeekOffs = custom.withWeekOffDays(emptyList())
        assertEquals(LeaveDuration.FIRST_HALF, noWeekOffs.durations[TODAY])
        assertEquals(3.5, noWeekOffs.leaveDays, 0.0)
    }

    @Test
    fun `a range before the join date is dropped`() {
        val draft = own().withRange(TODAY, TODAY.plusDays(1), emptyList())

        assertTrue(draft.startsBefore(TODAY.plusDays(1)))
        assertFalse(draft.withoutDatesBefore(TODAY.plusDays(1)).hasRange)
        assertTrue(draft.withoutDatesBefore(TODAY).hasRange)
    }

    @Test
    fun `the note needs two to three hundred characters with a letter once typed`() {
        val draft = own()
        assertEquals(TaskTextError.REQUIRED, draft.noteError)
        assertEquals(TaskTextError.NO_LETTER, draft.copy(note = "12345", noteTouched = true).noteError)
        assertEquals(TaskTextError.TOO_SHORT, draft.copy(note = "a", noteTouched = true).noteError)
        assertEquals(TaskTextError.TOO_LONG, draft.copy(note = "a".repeat(301), noteTouched = true).noteError)
        assertNull(draft.copy(note = "عائلة", noteTouched = true).noteError)
    }

    @Test
    fun `apply is enabled once a type, days and a note are chosen and every rule is met`() {
        val ready = own().withRange(TODAY.plusDays(10), TODAY.plusDays(10), emptyList())
            .withLeaveType(SICK)
            .copy(note = "Family event", noteTouched = true)

        assertTrue(LeaveFormCheck.of(ready, facts(), TODAY).canSubmit)
        assertFalse(LeaveFormCheck.of(ready.copy(note = ""), facts(), TODAY).canSubmit)
        assertFalse(LeaveFormCheck.of(own().withLeaveType(SICK).copy(note = "Family"), facts(), TODAY).canSubmit)
        // No leave type to choose from: no policy.
        val noPolicy = LeaveFormCheck.of(ready, facts(types = emptyList(), balances = LeaveBalances()), TODAY)
        assertTrue(noPolicy.hasNoPolicy)
        assertFalse(noPolicy.canSubmit)
    }

    @Test
    fun `no day left blocks a new request but not a change`() {
        val ready = own().withRange(TODAY.plusDays(10), TODAY.plusDays(10), emptyList()).withLeaveType(SICK)
            .copy(note = "Family event", noteTouched = true)
        val used = LeaveBalances(leaveBalances = listOf(LeaveBalance(companyLeaveTypeId = "type-1", allocatedDays = 2.0, takenDays = 2.0)))

        val check = LeaveFormCheck.of(ready, facts(balances = used), TODAY)
        assertTrue(check.hasNoBalance)
        assertFalse(check.canSubmit)
        assertFalse(check.showsNoPolicyNotice)
        assertTrue(LeaveBalances().hasNoDaysLeft())
        assertFalse(LeaveFormCheck.of(ready.copy(mode = LeaveFormMode.EDIT), facts(balances = used), TODAY).hasNoBalance)
        assertFalse(LeaveFormCheck.of(ready, facts(balances = used).copy(typesLoading = true), TODAY).hasNoBalance)
    }

    @Test
    fun `a type that needs a document blocks apply until a file is added`() {
        val medical = SICK.copy(medicalDocumentRequired = true)
        val ready = own().withRange(TODAY.plusDays(10), TODAY.plusDays(10), emptyList()).withLeaveType(medical)
            .copy(note = "Doctor visit", noteTouched = true)

        assertTrue(LeaveFormCheck.of(ready, facts(listOf(medical)), TODAY).documentMissing)
        val withFile = ready.copy(newFiles = listOf(LocalFile("/cache/a.pdf", "a.pdf", "application/pdf", 10)))
        assertTrue(LeaveFormCheck.of(withFile, facts(listOf(medical)), TODAY).canSubmit)
    }

    @Test
    fun `the advance notice rule is the largest one the request reaches, else the smallest`() {
        val notice = SICK.copy(
            advanceNoticeRequired = true,
            advanceNoticeDays = listOf(AdvanceNotice(5.0, 14), AdvanceNotice(1.0, 3), AdvanceNotice(0.0, 9)),
        )

        assertEquals(AdvanceNoticeShortfall(5.0, 14), AdvanceNoticeShortfall.of(notice, 6.0, TODAY.plusDays(10), TODAY))
        assertNull(AdvanceNoticeShortfall.of(notice, 6.0, TODAY.plusDays(14), TODAY))
        assertEquals(AdvanceNoticeShortfall(1.0, 3), AdvanceNoticeShortfall.of(notice, 0.5, TODAY.plusDays(2), TODAY))
        assertNull(AdvanceNoticeShortfall.of(notice.copy(advanceNoticeRequired = false), 6.0, TODAY, TODAY))

        val draft = own().withRange(TODAY.plusDays(1), TODAY.plusDays(1), emptyList()).withLeaveType(notice)
            .copy(note = "Family event", noteTouched = true)
        assertFalse(LeaveFormCheck.of(draft, facts(listOf(notice)), TODAY).canSubmit)
        // The company's requests are not held to it.
        assertTrue(LeaveFormCheck.of(draft.copy(enforcesAdvanceNotice = false), facts(listOf(notice)), TODAY).canSubmit)
    }

    @Test
    fun `a site supervisor's request for an employee waits for the schedules and needs every working day covered`() {
        val draft = LeaveDraft.add(
            onBehalf = true,
            workforce = LeaveWorkforce.EMPLOYEES,
            choosesWorkforce = false,
            checksSchedules = true,
            enforcesAdvanceNotice = false,
        ).withSubject(LeaveSubject("g-1", "Omar")).withRange(TODAY, TODAY.plusDays(2), emptyList()).withLeaveType(SICK)
            .copy(note = "Family event", noteTouched = true)
        val shifts = scheduleWindows(
            listOf(
                AssignedShift(fromDate = Instant.parse("2026-11-30T21:00:00Z"), toDate = Instant.parse("2026-12-02T21:00:00Z")),
                AssignedShift(fromDate = Instant.parse("2026-12-05T21:00:00Z"), toDate = Instant.parse("2026-12-01T21:00:00Z")),
            ),
            KUWAIT,
        )

        assertTrue(LeaveFormCheck.of(draft, facts(), TODAY).scheduleBlocks)
        val partly = LeaveFormCheck.of(draft, facts().copy(schedules = shifts), TODAY)
        assertEquals(LeaveScheduleConflict(listOf(TODAY.plusDays(2)), noActiveSchedule = false), partly.scheduleConflict)
        assertTrue(partly.scheduleBlocks)
        assertTrue(LeaveFormCheck.of(draft, facts().copy(schedules = emptyList()), TODAY).scheduleConflict!!.noActiveSchedule)
        val covered = LeaveFormCheck.of(draft.withRange(TODAY, TODAY.plusDays(1), emptyList()), facts().copy(schedules = shifts), TODAY)
        assertNull(covered.scheduleConflict)
        assertTrue(covered.canSubmit)
    }

    @Test
    fun `a new request is sent with its days in order and the files as uploaded`() {
        val draft = LeaveDraft.add(true, LeaveWorkforce.SITE_SUPERVISORS, true, false, false)
            .withSubject(LeaveSubject("ss-1", "Sara"))
            .withRange(TODAY.plusDays(1), TODAY.plusDays(2), emptyList())
            .withCustom(true, emptyList())
            .withDuration(TODAY.plusDays(2), LeaveDuration.SECOND_HALF)
            .withLeaveType(SICK)
            .copy(note = "  Family event ")
        val upload = UploadedDocument("document/a.pdf", "a.pdf", 10, "document")

        val body = draft.request(SICK, listOf(upload))

        assertEquals(
            LeaveRequestBody(
                assigneeId = "ss-1",
                leaveType = 1,
                companyLeaveTypeId = "type-1",
                leaveDate = listOf(LeaveDateBody("2026-12-03", 3), LeaveDateBody("2026-12-04", 2)),
                reason = "Family event",
                attachments = listOf(upload),
            ),
            body,
        )
        // One's own leave names nobody; an unknown type is sent as unpaid, as in the Flutter form.
        assertNull(own().request(null, emptyList()).assigneeId)
        assertEquals(LeaveCategory.UNPAID.value, own().request(null, emptyList()).leaveType)
    }

    @Test
    fun `an edit starts from the leave and only a change is sent`() {
        val leave = Leave(
            id = "l-1",
            userId = LeavePerson(id = "g-1", name = "Omar"),
            companyLeaveTypeId = "type-1",
            leaveName = "Sick",
            totalDays = 1.5,
            reason = "Family event",
            leaveDate = listOf(
                LeaveDay(Instant.parse("2026-12-09T21:00:00Z"), 3),
                LeaveDay(Instant.parse("2026-12-10T21:00:00Z"), 1),
            ),
            document = listOf(LeaveDocument(id = "doc-1", fileUrl = "document/a.pdf"), LeaveDocument(id = "doc-2")),
        )
        val draft = LeaveDraft.edit(leave, KUWAIT, onBehalf = true, workforce = LeaveWorkforce.EMPLOYEES, enforcesAdvanceNotice = false, subjectLabel = "Omar", typeLabel = "Sick")

        assertTrue(draft.isReadOnly)
        assertTrue(draft.custom)
        assertEquals(LocalDate.of(2026, 12, 10), draft.start)
        assertEquals(LocalDate.of(2026, 12, 11), draft.end)
        assertEquals(1.5, draft.leaveDays, 0.0)
        assertEquals(LeaveSubject("g-1", "Omar"), draft.subject)
        assertEquals(listOf("doc-1"), draft.existingFiles.map { it.id })
        // The file without an address is not shown, which reads as a change of the files.
        val shownAsStored = draft.copy(existingFiles = draft.existingFiles + LeaveDocument(id = "doc-2"))
        assertFalse(shownAsStored.differsFrom(leave, KUWAIT))
        assertTrue(shownAsStored.withLeaveType(SICK.copy(id = "type-2")).differsFrom(leave, KUWAIT))
        assertTrue(shownAsStored.withDuration(LocalDate.of(2026, 12, 11), LeaveDuration.FULL_DAY).differsFrom(leave, KUWAIT))

        val removed = shownAsStored.withoutExistingFile(shownAsStored.existingFiles.first())
        assertTrue(removed.differsFrom(leave, KUWAIT))
        val body = removed.request(SICK, emptyList())
        assertEquals("l-1", body.id)
        assertEquals("g-1", body.assigneeId)
        assertEquals(listOf("doc-1"), body.removeAttachments)
    }

    @Test
    fun `another person clears the leave type, another kind of person everything`() {
        val draft = LeaveDraft.add(true, LeaveWorkforce.EMPLOYEES, true, false, false)
            .withSubject(LeaveSubject("g-1", "Omar"))
            .withLeaveType(SICK)
            .withRange(TODAY, TODAY, emptyList())

        assertNull(draft.withSubject(LeaveSubject("g-2", "Ali")).leaveTypeId)
        val other = draft.withWorkforce(LeaveWorkforce.SITE_SUPERVISORS)
        assertNull(other.subject)
        assertFalse(other.hasRange)
        assertEquals(0.0, other.leaveDays, 0.0)
    }
}
