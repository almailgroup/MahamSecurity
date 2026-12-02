package solutions.maham.core.task

import java.time.LocalDate
import java.time.ZoneId
import kotlin.time.Instant
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Permission
import solutions.maham.core.model.Task
import solutions.maham.core.model.TaskAttempt
import solutions.maham.core.model.TaskCreator
import solutions.maham.core.model.TaskDay
import solutions.maham.core.model.TaskDaySchedule
import solutions.maham.core.model.TaskPerson
import solutions.maham.core.model.TaskScheduleRef
import solutions.maham.core.model.TaskSiteInfo
import solutions.maham.core.session.Access

class TaskRulesTest {

    private val zone: ZoneId = ZoneId.of("Asia/Kuwait")
    private val now = Instant.parse("2026-12-02T10:00:00Z")
    private val today = LocalDate.of(2026, 12, 2)

    private val company = TaskViewer(AccountType.COMPANY, "company-1")
    private val supervisor = TaskViewer(AccountType.SITE_SUPERVISOR, "ss-1")
    private val guard = TaskViewer(AccountType.GUARD, "g-1")
    private val companyAccess = Access(AccountType.COMPANY, emptySet())

    private fun role(vararg permissions: Permission) = Access(AccountType.COMPANY_ROLE, permissions.mapTo(mutableSetOf()) { it.key })

    private fun task(
        creator: String? = "company-1",
        userType: Int = 5,
        type: Int = TaskType.DAILY.value,
        endDate: Instant? = Instant.parse("2026-12-10T20:59:59Z"),
        started: Boolean = false,
        active: Int? = null,
        assigneeActive: Int = 1,
    ) = Task(
        id = "t-1",
        title = "Patrol",
        type = type,
        userType = userType,
        status = active,
        endDate = endDate,
        createdBy = creator?.let { TaskCreator(id = it) },
        guard = TaskPerson(id = "g-1", name = "Omar", isActive = assigneeActive).takeIf { userType == 5 },
        siteSupervisor = TaskPerson(id = "ss-2", name = "Sara", isActive = assigneeActive).takeIf { userType == 8 },
        hasStartedScheduledTasks = started,
        pendingApprovalCount = 3,
    )

    private fun day(
        status: Int = TaskStatus.PENDING.value,
        task: Task = task(),
        deadline: Instant? = null,
        skip: Int? = null,
        approved: Int? = null,
        attempts: List<TaskAttempt> = emptyList(),
        decision: Int? = null,
    ) = TaskDay(
        id = "d-1",
        status = status,
        task = task,
        guard = TaskPerson(id = "g-1", name = "Omar"),
        deadlineAt = deadline,
        skipReason = skip,
        isApproved = approved,
        attempts = attempts,
        incompletePenaltyDecision = decision,
    )

    private val past = Instant.parse("2026-12-01T10:00:00Z")
    private val future = Instant.parse("2026-12-03T10:00:00Z")

    @Test
    fun `statuses read as the Flutter app reads them`() {
        assertNull(TaskStatus.of(null))
        assertEquals(TaskStatus.RESCHEDULED, TaskStatus.of(5))
        // A number this version does not know is pending, except in the history.
        assertEquals(TaskStatus.PENDING, TaskStatus.of(9))
        assertNull(TaskStatus.exactly(9))
        assertEquals(listOf(1, 2, 3), TaskType.entries.map { it.value })
        assertEquals(listOf(1, 2, 3, 4), TaskPriority.entries.map { it.value })
        assertEquals(listOf(0, 1, 2), TaskApproval.entries.map { it.value })
    }

    @Test
    fun `a task is a site supervisor's by its type, else by which id it has`() {
        assertTrue(task(userType = 8).isSiteAssignee)
        assertFalse(task(userType = 5).isSiteAssignee)
        assertTrue(Task(siteManagementId = "ss-3").isSiteAssignee)
        assertFalse(Task(siteManagementId = "ss-3", guardId = "g-3").isSiteAssignee)
        assertEquals("ss-2", task(userType = 8).assigneeId)
        assertEquals("ss-3", Task(siteSupervisorId = "ss-3", userType = 8).assigneeId)
    }

    @Test
    fun `the creator may edit a running task of an active employee, and delete it before a day started`() {
        val rights = TaskCardRights.of(task(), company, companyAccess, today, zone)
        assertTrue(rights.canEdit)
        assertTrue(rights.canDelete)
        assertTrue(rights.canOpenDays)
        assertEquals(3, rights.pendingApprovals)
    }

    @Test
    fun `edit is hidden once the task ended, for an inactive person or task, and for a started one-time task`() {
        assertFalse(TaskCardRights.of(task(endDate = Instant.parse("2026-11-30T20:00:00Z")), company, companyAccess, today, zone).canEdit)
        assertFalse(TaskCardRights.of(task(assigneeActive = 2), company, companyAccess, today, zone).canEdit)
        assertFalse(TaskCardRights.of(task(active = TaskActiveStatus.INACTIVE.value), company, companyAccess, today, zone).canEdit)
        assertFalse(TaskCardRights.of(task(type = TaskType.ONE_TIME.value, started = true), company, companyAccess, today, zone).canEdit)
        // A started daily task may still be changed, but no longer deleted.
        val started = TaskCardRights.of(task(started = true), company, companyAccess, today, zone)
        assertTrue(started.canEdit)
        assertFalse(started.canDelete)
    }

    @Test
    fun `someone else's task is read only, a task without a creator may be edited but not deleted`() {
        val other = TaskCardRights.of(task(creator = "someone"), company, companyAccess, today, zone)
        assertFalse(other.canEdit)
        assertFalse(other.canDelete)
        assertEquals(0, other.pendingApprovals)
        val orphan = TaskCardRights.of(task(creator = null), company, companyAccess, today, zone)
        assertTrue(orphan.canEdit)
        assertFalse(orphan.canDelete)
    }

    @Test
    fun `a company role needs the keys of each action`() {
        val viewer = TaskViewer(AccountType.COMPANY_ROLE, "company-1")
        val none = TaskCardRights.of(task(), viewer, role(Permission.TASK_MAIN_LIST), today, zone)
        assertFalse(none.canEdit || none.canDelete || none.canOpenDays)
        val all = TaskCardRights.of(
            task(),
            viewer,
            role(Permission.TASK_MAIN_UPDATE, Permission.TASK_MAIN_DELETE, Permission.TASK_SCHEDULED_LIST),
            today,
            zone,
        )
        assertTrue(all.canEdit && all.canDelete && all.canOpenDays)
    }

    @Test
    fun `the schedule line is rebuilt on the company's clock`() {
        val line = TaskScheduleLine.of(
            Task(
                scheduleLabel = "Old | 01-11-2026 to 30-11-2026",
                scheduleObj = TaskScheduleRef(
                    fromDate = Instant.parse("2026-11-30T21:00:00Z"),
                    toDate = Instant.parse("2026-12-30T21:00:00Z"),
                    siteInfo = TaskSiteInfo("North Gate"),
                ),
            ),
            zone,
        )
        assertEquals(TaskScheduleLine("North Gate", LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 31), null), line)
        assertEquals("Raw", TaskScheduleLine.of(Task(scheduleLabel = "Raw"), zone)?.fallback)
        assertNull(TaskScheduleLine.of(Task(), zone))
        // Without a site name the label's first part names the site.
        assertEquals(
            "South",
            TaskScheduleLine.of(Task(scheduleLabel = "South | x", scheduleObj = TaskScheduleRef(fromDate = past, toDate = future)), zone)?.site,
        )
    }

    @Test
    fun `a day is incomplete for the company side only, when open, not skipped and past its deadline`() {
        assertTrue(day(deadline = past).isIncompleteFor(company, now))
        assertFalse(day(deadline = future).isIncompleteFor(company, now))
        assertFalse(day(deadline = past).isIncompleteFor(supervisor, now))
        assertFalse(day(deadline = past).isIncompleteFor(guard, now))
        assertFalse(day(deadline = past, skip = 1).isIncompleteFor(company, now))
        assertFalse(day(deadline = past, status = TaskStatus.COMPLETED.value).isIncompleteFor(company, now))
        assertFalse(day(deadline = null).isIncompleteFor(company, now))
    }

    @Test
    fun `the status tile shows overlays before the plain status`() {
        fun state(day: TaskDay, viewer: TaskViewer = company) = TaskDayStatusView.of(day, day.latestAttemptIndex, viewer, now, zone).state
        assertEquals(TaskDayState.Incomplete, state(day(deadline = past)))
        assertEquals(TaskDayState.Skipped(TaskSkipReason.HOLIDAY), state(day(skip = 2)))
        assertEquals(TaskDayState.HalfDayLeave, state(day().copy(halfDayLeave = true)))
        assertEquals(TaskDayState.Plain(TaskStatus.IN_PROGRESS), state(day(status = 2)))
        // A rescheduled day whose new attempt waits reads "Rescheduled".
        val moved = day(
            status = TaskStatus.RESCHEDULED.value,
            attempts = listOf(TaskAttempt(status = 3, rescheduleReason = "Wrong gate"), TaskAttempt(status = 1)),
        )
        assertEquals(TaskDayState.Plain(TaskStatus.RESCHEDULED), state(moved, guard))
        // The earlier attempt shows its own status.
        assertEquals(TaskDayState.Plain(TaskStatus.COMPLETED), TaskDayStatusView.of(moved, 0, guard, now, zone).state)
        val from = TaskDayStatusView.of(
            day().copy(rescheduledFromDate = Instant.parse("2026-11-30T22:00:00Z"), rescheduledFromSkipReason = 1),
            0,
            company,
            now,
            zone,
        )
        assertEquals(LocalDate.of(2026, 12, 1), from.rescheduledFrom)
        assertEquals(TaskSkipReason.LEAVE, from.rescheduledFromReason)
    }

    @Test
    fun `the approval tile follows the newest attempt, an earlier moved one reads rescheduled`() {
        val approvedAt = Instant.parse("2026-12-01T12:00:00Z")
        val moved = day(
            approved = 1,
            attempts = listOf(TaskAttempt(status = 3, rescheduleReason = "Again", rescheduledAt = past), TaskAttempt(status = 3)),
        ).copy(approvedAt = approvedAt)
        assertEquals(TaskApprovalView(TaskApprovalState.APPROVED, approvedAt, null), TaskApprovalView.of(moved, 1))
        assertEquals(TaskApprovalView(TaskApprovalState.RESCHEDULED, null, past), TaskApprovalView.of(moved, 0))
        assertEquals(TaskApprovalState.PENDING, TaskApprovalView.of(day(), 0).state)
    }

    @Test
    fun `the creator approves or reschedules a completed day waiting for approval, and may add a task`() {
        val completed = day(status = TaskStatus.COMPLETED.value, approved = 0)
        assertEquals(
            listOf(TaskDayAction.RESCHEDULE, TaskDayAction.ADD_TASK, TaskDayAction.APPROVE),
            TaskDayActions.of(completed, 0, company, companyAccess, now),
        )
        // Nobody else may.
        assertEquals(emptyList<TaskDayAction>(), TaskDayActions.of(completed, 0, TaskViewer(AccountType.COMPANY, "other"), companyAccess, now))
        // Nor once it is approved.
        assertEquals(emptyList<TaskDayAction>(), TaskDayActions.of(day(status = 3, approved = 1), 0, company, companyAccess, now))
    }

    @Test
    fun `an overdue employee's day may be moved, penalized and followed up by the company side`() {
        val overdue = day(deadline = past, task = task(creator = "someone"))
        assertEquals(
            listOf(TaskDayAction.RESCHEDULE, TaskDayAction.APPLY_PENALTY, TaskDayAction.ADD_TASK, TaskDayAction.DELETE),
            TaskDayActions.of(overdue, 0, company, companyAccess, now),
        )
        // A decided day takes no further penalty.
        assertFalse(TaskDayAction.APPLY_PENALTY in TaskDayActions.of(overdue.copy(incompletePenaltyDecision = 2), 0, company, companyAccess, now))
        assertFalse(TaskDayAction.APPLY_PENALTY in TaskDayActions.of(overdue.copy(isSalaryReleasedForTaskMonth = true), 0, company, companyAccess, now))
        // A site supervisor's day takes none at all.
        assertFalse(TaskDayAction.APPLY_PENALTY in TaskDayActions.of(day(deadline = past, task = task(userType = 8)), 0, company, companyAccess, now))
    }

    @Test
    fun `a skipped day may be moved or cancelled, not deleted`() {
        val skipped = day(skip = 3, task = task(creator = "someone"))
        assertEquals(listOf(TaskDayAction.RESCHEDULE, TaskDayAction.CANCEL_DAY), TaskDayActions.of(skipped, 0, company, companyAccess, now))
        // A company role cancels only what it created.
        val roleViewer = TaskViewer(AccountType.COMPANY_ROLE, "role-1")
        assertEquals(listOf(TaskDayAction.RESCHEDULE), TaskDayActions.of(skipped, 0, roleViewer, role(), now))
    }

    @Test
    fun `deleting a pending day needs the key of a company role`() {
        val pending = day()
        val roleViewer = TaskViewer(AccountType.COMPANY_ROLE, "company-1")
        assertEquals(emptyList<TaskDayAction>(), TaskDayActions.of(pending, 0, roleViewer, role(), now))
        assertEquals(listOf(TaskDayAction.DELETE), TaskDayActions.of(pending, 0, roleViewer, role(Permission.TASK_SCHEDULED_DELETE), now))
    }

    @Test
    fun `a site supervisor reads an employee's task someone else created without acting on it`() {
        val completed = day(status = 3, approved = 0, task = task(creator = "company-1"))
        assertEquals(emptyList<TaskDayAction>(), TaskDayActions.of(completed, 0, supervisor, Access(AccountType.SITE_SUPERVISOR, emptySet()), now))
        val own = day(status = 3, approved = 0, task = task(creator = "ss-1"))
        assertEquals(
            listOf(TaskDayAction.RESCHEDULE, TaskDayAction.ADD_TASK, TaskDayAction.APPROVE),
            TaskDayActions.of(own, 0, supervisor, Access(AccountType.SITE_SUPERVISOR, emptySet()), now),
        )
    }

    @Test
    fun `actions need the newest attempt to be shown`() {
        val moved = day(status = 3, approved = 0, attempts = listOf(TaskAttempt(status = 3), TaskAttempt(status = 3)))
        assertEquals(emptyList<TaskDayAction>(), TaskDayActions.of(moved, 0, company, companyAccess, now))
        assertTrue(TaskDayAction.APPROVE in TaskDayActions.of(moved, 1, company, companyAccess, now))
    }

    @Test
    fun `the assignee updates an open day before its deadline`() {
        assertTrue(day().canBeUpdatedBy(guard, now))
        assertTrue(day(deadline = future).canBeUpdatedBy(guard, now))
        assertFalse(day(deadline = past).canBeUpdatedBy(guard, now))
        assertFalse(day(status = 3).canBeUpdatedBy(guard, now))
        assertFalse(day(status = 4).canBeUpdatedBy(guard, now))
        assertFalse(day(skip = 1).canBeUpdatedBy(guard, now))
        // A site supervisor updates own days, not an employee's.
        assertTrue(day(task = task(userType = 8)).canBeUpdatedBy(supervisor, now))
        assertFalse(day(task = task(userType = 5)).canBeUpdatedBy(supervisor, now))
    }

    @Test
    fun `a day read again keeps what only the list sent`() {
        val shown = day(deadline = future, decision = 1).copy(schedule = TaskDaySchedule(id = "s-1"))
        val fresh = TaskDay(id = "d-1", status = 2)
        val merged = fresh.mergedInto(shown)
        assertEquals(2, merged.status)
        assertEquals(future, merged.deadlineAt)
        assertEquals("s-1", merged.schedule?.id)
        assertEquals("Omar", merged.guard?.name)
        assertEquals(1, merged.incompletePenaltyDecision)
        assertEquals("t-1", merged.task?.id)
    }
}
