package solutions.maham.core.task

import java.time.LocalDate
import java.time.ZoneId
import kotlin.time.Instant
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.model.ActiveSchedule
import solutions.maham.core.model.Task
import solutions.maham.core.model.TaskDay
import solutions.maham.core.model.TaskDaySchedule
import solutions.maham.core.model.TaskDocument
import solutions.maham.core.model.TaskNote
import solutions.maham.core.model.TaskPerson

class TaskFormTest {

    private val zone: ZoneId = ZoneId.of("Asia/Kuwait")
    private val start: LocalDate = LocalDate.of(2026, 12, 5)
    private val schedule = ActiveSchedule(scheduleId = "s-1", label = "North | 01-Dec-2026 → 31-Dec-2026")

    private fun filledIn(type: TaskType = TaskType.DAILY) = TaskDraft.add(TaskWorkforce.EMPLOYEES, start)
        .withType(type)
        .copy(
            title = "Check gates",
            titleTouched = true,
            assignee = TaskAssignee("g-1", "Omar (omar@example.com)"),
            schedule = schedule,
            startDate = start,
            endDate = if (type.hasEndDate) start.plusDays(3) else null,
            daysOfWeek = if (type == TaskType.WEEKLY) setOf(4, 0) else emptySet(),
            priority = TaskPriority.HIGH,
            description = "Walk the north gates",
            descriptionTouched = true,
        )

    @Test
    fun `texts are checked trimmed, with the touched limits once changed`() {
        assertEquals(TaskTextError.REQUIRED, TaskTextRule.TITLE.check(""))
        assertEquals(TaskTextError.TOO_SHORT, TaskTextRule.TITLE.check("  abc  "))
        assertEquals(TaskTextError.NO_LETTER, TaskTextRule.TITLE.check("12345"))
        assertEquals(TaskTextError.TOO_LONG, TaskTextRule.DESCRIPTION.check("a".repeat(501)))
        assertNull(TaskTextRule.TITLE.check("دورية ليلية"))
        assertNull(TaskTextRule.UNTOUCHED.check("ab"))
        assertNull(TaskTextRule.note(required = false).check(""))
        assertEquals(TaskTextError.REQUIRED, TaskTextRule.note(required = true).check(""))
        assertEquals(TaskTextError.TOO_SHORT, TaskTextRule.note(required = false).check("a"))
    }

    @Test
    fun `a new task starts as one time, of medium priority, today`() {
        val draft = TaskDraft.add(TaskWorkforce.SITE_SUPERVISORS, start)

        assertEquals(TaskType.ONE_TIME, draft.type)
        assertEquals(TaskPriority.MEDIUM, draft.priority)
        assertEquals(start, draft.startDate)
        assertNull("a one-time task has no end", draft.endDate)
        assertEquals(TaskWorkforce.SITE_SUPERVISORS, draft.workforce)
    }

    @Test
    fun `the form is valid once every required field is filled in`() {
        assertTrue(filledIn().isValid)
        assertFalse(TaskDraft.add(TaskWorkforce.EMPLOYEES, start).isValid)
        assertFalse(filledIn().copy(schedule = null).isValid)
        assertFalse(filledIn().copy(priority = null).isValid)
        assertFalse(filledIn().copy(endDate = null).isValid)
        assertFalse(filledIn().copy(endDate = start.minusDays(1)).isValid)
        assertTrue(filledIn().copy(endDate = start).isValid)
        assertTrue(filledIn(TaskType.ONE_TIME).isValid)
        assertFalse(filledIn(TaskType.WEEKLY).copy(daysOfWeek = emptySet()).isValid)
        assertFalse(filledIn().copy(title = "Gate").isValid)
    }

    @Test
    fun `the missing choices name each empty picker, the schedule once there is an assignee`() {
        assertTrue(filledIn().missingChoices().isEmpty())
        assertEquals(
            "a new task starts with a type, a priority and today",
            setOf(TaskChoice.ASSIGNEE),
            TaskDraft.add(TaskWorkforce.EMPLOYEES, start).missingChoices(),
        )
        assertEquals(setOf(TaskChoice.SCHEDULE, TaskChoice.END_DATE), filledIn().copy(schedule = null, endDate = null).missingChoices())
        assertEquals(setOf(TaskChoice.TYPE, TaskChoice.PRIORITY), filledIn().copy(type = null, priority = null).missingChoices())
    }

    @Test
    fun `a new type drops what it does not use, a later start drops an earlier end`() {
        val weekly = filledIn(TaskType.WEEKLY)
        assertEquals(emptySet<Int>(), weekly.withType(TaskType.DAILY).daysOfWeek)
        assertNull(weekly.withType(TaskType.ONE_TIME).endDate)
        assertNull(weekly.withStartDate(start.plusDays(10)).endDate)
        assertEquals(start.plusDays(3), weekly.withStartDate(start.plusDays(1)).endDate)
        assertEquals(TaskDraft.ALL_DAYS, weekly.withAllDays(true).daysOfWeek)
        assertEquals(setOf(4), weekly.withDayToggled(0).daysOfWeek)
    }

    @Test
    fun `a new employee's task sends the schedule, the dates and the files`() {
        val uploads = listOf(UploadedDocument("document/brief.pdf", "brief.pdf", 120, "document"))
        assertEquals(
            TaskRequest(
                title = "Check gates",
                userType = 5,
                guardId = "g-1",
                scheduleId = "s-1",
                description = "Walk the north gates",
                startDate = "2026-12-05",
                endDate = "2026-12-08",
                type = 1,
                priority = 3,
                taskDocument = uploads,
            ),
            filledIn().request(uploads),
        )
        val weekly = filledIn(TaskType.WEEKLY).request(emptyList())
        assertEquals(listOf(0, 4), weekly.daysOfWeek)
        val oneTime = filledIn(TaskType.ONE_TIME).request(emptyList())
        assertNull(oneTime.endDate)
        assertNull(oneTime.daysOfWeek)
    }

    @Test
    fun `a site supervisor's task names the supervisor`() {
        val request = TaskDraft.extra(TaskWorkforce.SITE_SUPERVISORS, TaskAssignee("ss-1", "Sara"))
            .withType(TaskType.ONE_TIME)
            .copy(title = "Count radios", startDate = start, description = "Count every radio", schedule = schedule)
            .request(emptyList())
        assertEquals(8, request.userType)
        assertEquals("ss-1", request.siteSupervisorId)
        assertNull(request.guardId)
        assertEquals(2, request.priority)
    }

    @Test
    fun `an edit sends the whole task with what may not change as it is stored`() {
        val task = Task(
            id = "t-1",
            title = "Patrol",
            description = "Walk the fence line",
            type = TaskType.WEEKLY.value,
            userType = 8,
            siteSupervisorId = "ss-1",
            siteSupervisor = TaskPerson(id = "ss-1", name = "Sara"),
            scheduleId = "s-9",
            startDate = Instant.parse("2026-12-04T21:00:00Z"),
            endDate = Instant.parse("2026-12-20T21:00:00Z"),
            daysOfWeek = listOf(1, 3),
            priority = 4,
            documents = listOf(TaskDocument(id = "doc-1", fileUrl = "document/a.pdf"), TaskDocument(id = "doc-2", fileUrl = "document/b.jpg")),
        )
        val original = TaskDraft.edit(task, zone)
        assertEquals(LocalDate.of(2026, 12, 5), original.startDate)
        assertEquals(LocalDate.of(2026, 12, 21), original.endDate)
        assertEquals(TaskWorkforce.SITE_SUPERVISORS, original.workforce)
        assertTrue(original.isValid)
        assertFalse(original.differsFrom(original))

        val changed = original.copy(priority = TaskPriority.LOW).withoutExistingFile(task.documents.first())
        assertTrue(changed.differsFrom(original))
        assertTrue(original.withDayToggled(5).differsFrom(original))
        assertEquals(
            TaskRequest(
                taskId = "t-1",
                title = "Patrol",
                userType = 8,
                siteSupervisorId = "ss-1",
                scheduleId = "s-9",
                description = "Walk the fence line",
                startDate = "2026-12-05",
                endDate = "2026-12-21",
                type = 2,
                priority = 1,
                daysOfWeek = listOf(1, 3),
                removeTaskDocument = listOf("doc-1"),
            ),
            changed.request(emptyList(), task),
        )
    }

    @Test
    fun `the update type follows the status change, the note and the files`() {
        val pending = TaskDayUpdateDraft(original = TaskStatus.PENDING)
        assertEquals(listOf(TaskStatus.IN_PROGRESS, TaskStatus.COMPLETED), pending.allowedStatuses)
        assertEquals(TaskUpdateType.STATUS, pending.withStatus(TaskStatus.IN_PROGRESS).updateType())
        assertEquals(TaskUpdateType.BOTH, pending.withStatus(TaskStatus.IN_PROGRESS).withNote("Started").updateType())
        assertEquals(TaskUpdateType.BOTH, pending.copy(hasExistingNotes = true).withStatus(TaskStatus.IN_PROGRESS).updateType())
        assertEquals(TaskUpdateType.BOTH, pending.withStatus(TaskStatus.COMPLETED).updateType())
        assertEquals(TaskUpdateType.NOTES_AND_DOCUMENTS, TaskDayUpdateDraft(original = TaskStatus.IN_PROGRESS).withNote("More").updateType())

        val done = TaskDayUpdateDraft(original = TaskStatus.COMPLETED)
        assertTrue(done.isStatusLocked)
        assertEquals(done, done.withStatus(TaskStatus.IN_PROGRESS))
    }

    @Test
    fun `completing needs a note and a file, and the request leaves out what is not sent`() {
        val file = LocalFile("/cache/picked/1/a.jpg", "a.jpg", "image/jpeg", 2048)
        val completing = TaskDayUpdateDraft(original = TaskStatus.IN_PROGRESS).withStatus(TaskStatus.COMPLETED)
        assertTrue(completing.missesFiles)
        assertEquals(TaskTextError.REQUIRED, completing.noteError)
        assertEquals(TaskTextError.REQUIRED, completing.shownNoteError)
        val ready = completing.withNote(" All gates locked ").copy(files = listOf(file))
        assertNull(ready.noteError)
        assertFalse(ready.missesFiles)
        val upload = UploadedDocument("document/a.jpg", "a.jpg", 2048, "image/jpeg")
        assertEquals(
            TaskDayUpdateRequest(taskId = "d-1", type = 3, status = 3, note = "All gates locked", scheduleDocument = listOf(upload)),
            ready.request("d-1", listOf(upload)),
        )
        assertEquals(
            TaskDayUpdateRequest(taskId = "d-1", type = 2, note = "More"),
            TaskDayUpdateDraft(original = TaskStatus.IN_PROGRESS).withNote("More").request("d-1", emptyList()),
        )
        assertFalse(TaskDayUpdateDraft(original = TaskStatus.IN_PROGRESS).isEdited)
        assertTrue(TaskDayUpdateDraft.of(TaskDay(status = 2, notes = listOf(TaskNote(text = "x")))).hasExistingNotes)
    }

    @Test
    fun `the day's Complete opens the form on Complete, without the note's error yet`() {
        val pending = TaskDayUpdateDraft.of(TaskDay(status = 1), completes = true)
        assertEquals(TaskStatus.COMPLETED, pending.status)
        assertEquals(TaskStatus.PENDING, pending.original)
        assertNull(pending.shownNoteError)
        assertTrue(pending.missesFiles)
        assertEquals(TaskStatus.PENDING, TaskDayUpdateDraft.of(TaskDay(status = 1)).status)
    }

    @Test
    fun `a day can be moved up to the end of its schedule, else of its task, else a year ahead`() {
        val today = LocalDate.of(2026, 12, 2)
        assertEquals(RescheduleError.REASON_REQUIRED, TaskReschedule.reasonError("   "))
        assertEquals(RescheduleError.REASON_TOO_SHORT, TaskReschedule.reasonError("Too short"))
        assertEquals(RescheduleError.REASON_TOO_LONG, TaskReschedule.reasonError("a".repeat(251)))
        assertNull(TaskReschedule.reasonError("The gate was locked all day"))
        val withSchedule = TaskDay(schedule = TaskDaySchedule(toDate = Instant.parse("2026-12-30T21:00:00Z")))
        assertEquals(LocalDate.of(2026, 12, 31), TaskReschedule.latestDay(withSchedule, today, zone))
        val withTask = TaskDay(task = Task(endDate = Instant.parse("2026-12-14T21:00:00Z")))
        assertEquals(LocalDate.of(2026, 12, 15), TaskReschedule.latestDay(withTask, today, zone))
        assertEquals(today.plusDays(365), TaskReschedule.latestDay(TaskDay(), today, zone))
        val ended = TaskDay(task = Task(endDate = Instant.parse("2026-11-01T00:00:00Z")))
        assertEquals(today, TaskReschedule.latestDay(ended, today, zone))
    }

    @Test
    fun `a task penalty needs an amount above zero with two decimals and a comment of five letters`() {
        assertTrue(TaskPenaltyRules.acceptsAmountInput("12.50"))
        assertFalse(TaskPenaltyRules.acceptsAmountInput("12.505"))
        assertFalse(TaskPenaltyRules.acceptsAmountInput("1a"))
        assertEquals(PenaltyAmountError.REQUIRED, TaskPenaltyRules.amountError(" "))
        assertEquals(PenaltyAmountError.INVALID, TaskPenaltyRules.amountError("1.2.3"))
        assertEquals(PenaltyAmountError.OUT_OF_RANGE, TaskPenaltyRules.amountError("0"))
        assertEquals(PenaltyAmountError.OUT_OF_RANGE, TaskPenaltyRules.amountError("100000"))
        assertNull(TaskPenaltyRules.amountError("99999.99"))
        assertEquals(PenaltyCommentError.REQUIRED, TaskPenaltyRules.commentError(""))
        assertEquals(PenaltyCommentError.TOO_SHORT, TaskPenaltyRules.commentError(" late "))
        assertNull(TaskPenaltyRules.commentError("Late again"))
        assertEquals("5.00", TaskPenaltyRules.formatAmount(5.0))
        assertEquals(RevokeReasonError.REQUIRED, TaskPenaltyRules.revokeReasonError(" "))
        assertEquals(RevokeReasonError.NO_LATIN_LETTER, TaskPenaltyRules.revokeReasonError("خطأ ١٢"))
        assertNull(TaskPenaltyRules.revokeReasonError("Wrong day"))
    }

    @Test
    fun `picked files are checked for type, size and room`() {
        fun file(name: String, size: Long = 1024) = LocalFile("/cache/$name", name, "x", size)
        val pick = AttachmentRules.TASK.check(
            listOf(file("a.jpg"), file("b.docx"), file("c.pdf", 31L * 1024 * 1024), file("d.PNG"), file("e.webp")),
            current = 3,
        )
        assertEquals(listOf("a.jpg", "d.PNG"), pick.accepted.map { it.name })
        assertTrue(pick.hadUnsupported && pick.hadOversized && pick.hitLimit)
        assertFalse(AttachmentRules.DAY_UPDATE_FIRST.check(listOf(file("a.pdf")), 0).accepted.isNotEmpty())
        assertEquals(1, AttachmentRules.DAY_UPDATE_MORE.check(listOf(file("a.pdf")), 1).accepted.size)
        assertEquals(AttachmentKind.VIDEO, AttachmentKind.of("https://bucket/x/clip.MP4?sig=1"))
        assertEquals(AttachmentKind.PDF, AttachmentKind.of("doc.pdf"))
        assertEquals("application/pdf", AttachmentKind.mimeTypeOf("a.pdf"))
        assertTrue("image/jpeg" in AttachmentRules.TASK.mimeTypes)
    }
}
