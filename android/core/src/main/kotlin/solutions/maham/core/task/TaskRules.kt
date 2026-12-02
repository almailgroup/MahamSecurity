package solutions.maham.core.task

import java.time.LocalDate
import java.time.ZoneId
import kotlin.time.Instant
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Permission
import solutions.maham.core.model.Task
import solutions.maham.core.model.TaskAttempt
import solutions.maham.core.model.TaskDay
import solutions.maham.core.session.Access
import solutions.maham.core.time.dayAt

/*
 * Who may see and do what with tasks and task days. The rules are the Flutter ones
 * (`task_skip_reason.dart`, the task list and task details widgets); where the server is
 * stricter it answers with its own message.
 */

/** The signed-in user as the task rules need them. */
data class TaskViewer(val accountType: AccountType?, val userId: String?) {

    /** The "Incomplete" overlay is shown to the company side only; an assignee never sees it. */
    val seesIncomplete: Boolean
        get() = accountType == AccountType.COMPANY || accountType == AccountType.COMPANY_ROLE ||
            accountType == AccountType.SUB_ADMIN || accountType == AccountType.SITE_MANAGEMENT

    /** Who may move a day that was skipped for leave, a holiday or a week off. */
    val canRescheduleSkippedDay: Boolean
        get() = seesIncomplete || accountType == AccountType.SITE_SUPERVISOR

    /** Who may cancel a skipped day: always the company and a site supervisor, a role only as creator. */
    fun canCancelSkippedDay(isCreator: Boolean): Boolean = when (accountType) {
        AccountType.COMPANY, AccountType.SITE_SUPERVISOR, AccountType.SUB_ADMIN -> true
        AccountType.SITE_MANAGEMENT, AccountType.COMPANY_ROLE -> isCreator
        else -> false
    }

    val isSiteSupervisor: Boolean
        get() = accountType == AccountType.SITE_SUPERVISOR
}

/** True for a task of a site supervisor, false for one of an employee. */
val Task.isSiteAssignee: Boolean
    get() = when (userType) {
        TaskWorkforce.SITE_SUPERVISORS.userType -> true
        TaskWorkforce.EMPLOYEES.userType -> false
        else -> !supervisorId.isNullOrEmpty() && guardId.isNullOrEmpty()
    }

val Task.workforce: TaskWorkforce
    get() = if (isSiteAssignee) TaskWorkforce.SITE_SUPERVISORS else TaskWorkforce.EMPLOYEES

/** The id of the person the task is for. */
val Task.assigneeId: String?
    get() = assignee?.id?.takeIf { it.isNotEmpty() }
        ?: if (isSiteAssignee) supervisorId else guardId?.takeIf { it.isNotEmpty() }

fun Task.isCreatedBy(userId: String?): Boolean {
    val creator = createdBy?.id
    return !userId.isNullOrEmpty() && !creator.isNullOrEmpty() && creator == userId
}

/** A task without a known creator may be managed by anyone who may manage tasks at all. */
fun Task.canBeManagedBy(userId: String?): Boolean {
    val creator = createdBy?.id
    if (creator.isNullOrEmpty()) return true
    return !userId.isNullOrEmpty() && creator == userId
}

val Task.taskType: TaskType?
    get() = TaskType.of(type)

val Task.taskPriority: TaskPriority?
    get() = TaskPriority.of(priority)

/**
 * Whether the task is switched on. The server sends it as `status`; a task without it is on.
 * The Flutter card reads a member the server never sends and so treats every task as on.
 */
val Task.isSwitchedOn: Boolean
    get() = status == null || status == TaskActiveStatus.ACTIVE.value

/**
 * The schedule line of a task card. The dates are the schedule's own, on the company's clock;
 * a record without them keeps the server's text in [fallback].
 */
data class TaskScheduleLine(val site: String?, val from: LocalDate?, val to: LocalDate?, val fallback: String?) {
    companion object {
        fun of(task: Task, zone: ZoneId): TaskScheduleLine? {
            val raw = task.scheduleLabel?.trim()
            val from = task.scheduleObj?.fromDate
            val to = task.scheduleObj?.toDate
            if (from == null || to == null) {
                return raw?.takeIf { it.isNotEmpty() }?.let { TaskScheduleLine(null, null, null, it) }
            }
            val site = task.scheduleObj.siteInfo?.name?.trim()?.takeIf { it.isNotEmpty() }
                ?: raw?.takeIf { '|' in it }?.substringBefore('|')?.trim()?.takeIf { it.isNotEmpty() }
            return TaskScheduleLine(site, from.dayAt(zone), to.dayAt(zone), null)
        }
    }
}

/** What a card of the list of tasks offers the signed-in user. */
data class TaskCardRights(val canEdit: Boolean, val canDelete: Boolean, val canOpenDays: Boolean, val pendingApprovals: Int) {
    companion object {
        /**
         * @param today the company's today; a task that has ended cannot be changed.
         */
        fun of(task: Task, viewer: TaskViewer, access: Access, today: LocalDate, zone: ZoneId): TaskCardRights {
            val started = task.hasStartedScheduledTasks == true
            val endsTodayOrLater = task.endDate?.dayAt(zone)?.let { !it.isBefore(today) } ?: false
            val assigneeActive = task.assignee?.isActive == TaskActiveStatus.ACTIVE.value
            val canEdit = !(task.taskType == TaskType.ONE_TIME && started) &&
                task.canBeManagedBy(viewer.userId) &&
                access.allows(Permission.TASK_MAIN_UPDATE) &&
                endsTodayOrLater && assigneeActive && task.isSwitchedOn
            val canDelete = !started && task.isCreatedBy(viewer.userId) && access.allows(Permission.TASK_MAIN_DELETE)
            val pending = if (task.isCreatedBy(viewer.userId)) task.pendingApprovalCount ?: 0 else 0
            return TaskCardRights(canEdit, canDelete, access.allows(Permission.TASK_SCHEDULED_LIST), pending)
        }
    }
}

// Task days

val TaskDay.taskStatus: TaskStatus?
    get() = TaskStatus.of(status)

val TaskDay.skip: TaskSkipReason?
    get() = TaskSkipReason.of(skipReason)

val TaskDay.hasSkipReason: Boolean
    get() = skip != null

/** A day skipped for leave, a holiday or a week off that is still waiting. */
val TaskDay.isSkippedPending: Boolean
    get() = hasSkipReason && (taskStatus == TaskStatus.PENDING || taskStatus == TaskStatus.RESCHEDULED)

/** The index of the newest attempt; 0 when the day has none. */
val TaskDay.latestAttemptIndex: Int
    get() = (attempts.size - 1).coerceAtLeast(0)

fun TaskDay.attemptAt(index: Int): TaskAttempt? = attempts.getOrNull(index)

fun TaskDay.isLatestAttempt(index: Int): Boolean = attempts.size <= 1 || index >= attempts.size - 1

/**
 * True when the day shows as "Incomplete": the viewer is on the company side, the day was not
 * skipped, it is still open and its deadline has passed.
 */
fun isIncomplete(status: TaskStatus?, deadlineAt: Instant?, skip: TaskSkipReason?, viewer: TaskViewer, now: Instant): Boolean {
    if (skip != null || !viewer.seesIncomplete) return false
    if (status?.isOpen != true || deadlineAt == null) return false
    return now > deadlineAt
}

fun TaskDay.isIncompleteFor(viewer: TaskViewer, now: Instant): Boolean = isIncomplete(taskStatus, deadlineAt, skip, viewer, now)

/** A penalty has been decided, linked or locked for the day; no further penalty can be applied. */
val TaskDay.hasPenaltyDecision: Boolean
    get() = hasTaskLinkedPenalty == true ||
        incompletePenaltyDecision == TaskPenaltyDecision.APPLIED.value ||
        incompletePenaltyDecision == TaskPenaltyDecision.WAIVED.value ||
        isIncompletePenaltyLocked == true ||
        isSalaryReleasedForTaskMonth == true

/**
 * Whether the viewer may apply a penalty for the day: an employee's day, not skipped, overdue or
 * rescheduled, with no decision yet and the month's salary not released.
 */
fun TaskDay.canApplyPenalty(viewer: TaskViewer, isEmployeeTask: Boolean, now: Instant): Boolean {
    if (!isEmployeeTask || hasSkipReason || !viewer.seesIncomplete) return false
    if (isIncompletePenaltyLocked == true || isSalaryReleasedForTaskMonth == true || hasTaskLinkedPenalty == true) return false
    if (TaskPenaltyDecision.of(incompletePenaltyDecision) != null) return false
    return isIncompleteFor(viewer, now) || taskStatus == TaskStatus.RESCHEDULED
}

/** What the status tile of a day says, first match wins. */
sealed interface TaskDayState {
    data object Incomplete : TaskDayState

    data class Skipped(val reason: TaskSkipReason) : TaskDayState

    data object HalfDayLeave : TaskDayState

    /** The status itself; null when the server sent none. */
    data class Plain(val status: TaskStatus?) : TaskDayState
}

/**
 * The status tile of a day for one of its attempts.
 *
 * @property rescheduledFrom the day the task was moved from, with [rescheduledFromReason] when
 *   that day had been skipped.
 */
data class TaskDayStatusView(
    val state: TaskDayState,
    val rescheduledFrom: LocalDate?,
    val rescheduledFromReason: TaskSkipReason?,
) {
    /** True for an overlay that is shown as a badge on the card as well. */
    val isOverlay: Boolean
        get() = state !is TaskDayState.Plain

    companion object {
        fun of(day: TaskDay, attemptIndex: Int, viewer: TaskViewer, now: Instant, zone: ZoneId): TaskDayStatusView {
            val latest = day.isLatestAttempt(attemptIndex)
            val status = day.attemptAt(attemptIndex)?.status?.let(TaskStatus::of) ?: day.taskStatus
            val from = day.rescheduledFromDate?.dayAt(zone)
            val fromReason = TaskSkipReason.of(day.rescheduledFromSkipReason)
            fun view(state: TaskDayState) = TaskDayStatusView(state, from, fromReason)

            if (latest && isIncomplete(status, day.deadlineAt, day.skip, viewer, now)) return view(TaskDayState.Incomplete)
            // After a reschedule the day stays rescheduled while its new attempt is pending.
            val shown = if (latest && day.taskStatus == TaskStatus.RESCHEDULED && status == TaskStatus.PENDING) {
                TaskStatus.RESCHEDULED
            } else {
                status
            }
            val skip = day.skip
            return when {
                skip != null && shown == TaskStatus.PENDING -> view(TaskDayState.Skipped(skip))
                day.halfDayLeave == true && shown == TaskStatus.PENDING -> view(TaskDayState.HalfDayLeave)
                else -> view(TaskDayState.Plain(shown))
            }
        }
    }
}

/** What the approval tile of a day says for one of its attempts. */
enum class TaskApprovalState { PENDING, APPROVED, REJECTED, RESCHEDULED }

/**
 * @property approvedAt shown as "Approved On" for the newest attempt of an approved day.
 * @property rescheduledAt shown as "Rescheduled On" for an attempt that was moved.
 */
data class TaskApprovalView(val state: TaskApprovalState, val approvedAt: Instant?, val rescheduledAt: Instant?) {
    companion object {
        fun of(day: TaskDay, attemptIndex: Int): TaskApprovalView {
            val attempt = day.attemptAt(attemptIndex)
            val latest = day.isLatestAttempt(attemptIndex)
            val wasMoved = !attempt?.rescheduleReason?.trim().isNullOrEmpty()
            val approval = TaskApproval.of(day.isApproved) ?: TaskApproval.PENDING
            val state = when {
                !latest && wasMoved -> TaskApprovalState.RESCHEDULED
                latest -> when (approval) {
                    TaskApproval.PENDING -> TaskApprovalState.PENDING
                    TaskApproval.APPROVED -> TaskApprovalState.APPROVED
                    TaskApproval.REJECTED -> TaskApprovalState.REJECTED
                }
                else -> TaskApprovalState.PENDING
            }
            val approvedAt = day.approvedAt.takeIf { latest && approval == TaskApproval.APPROVED }
            return TaskApprovalView(state, approvedAt, attempt?.rescheduledAt)
        }
    }
}

/** The reason an attempt was moved, with when; shown above the history. */
data class TaskRescheduleNote(val reason: String, val at: Instant?) {
    companion object {
        fun of(day: TaskDay, attemptIndex: Int): TaskRescheduleNote? {
            val attempt = day.attemptAt(attemptIndex)
            val reason = attempt?.rescheduleReason ?: day.rescheduledReason
            if (reason.isNullOrEmpty()) return null
            return TaskRescheduleNote(reason, attempt?.rescheduledAt ?: day.rescheduledAt ?: day.startDate)
        }
    }
}

/** What a day's card offers the reviewer on the task's own list of days. */
enum class TaskDayAction { RESCHEDULE, CANCEL_DAY, APPLY_PENALTY, ADD_TASK, APPROVE, DELETE }

object TaskDayActions {

    /**
     * The actions of [day] for the shown attempt, in the order the card lists them. Every action
     * but delete needs the newest attempt to be shown.
     */
    fun of(day: TaskDay, attemptIndex: Int, viewer: TaskViewer, access: Access, now: Instant): List<TaskDayAction> {
        val type = viewer.accountType
        val task = day.task
        val isSiteTask = task?.isSiteAssignee == true || task?.userType == TaskWorkforce.SITE_SUPERVISORS.userType
        val manages = type == AccountType.COMPANY || type == AccountType.COMPANY_ROLE ||
            type == AccountType.SUB_ADMIN || type == AccountType.SITE_SUPERVISOR
        val isAdmin = type == AccountType.COMPANY || type == AccountType.COMPANY_ROLE || type == AccountType.SUB_ADMIN
        val isCreator = task?.isCreatedBy(viewer.userId) == true
        // A site supervisor reads an employee's task that somebody else created without acting on it.
        val readOnly = viewer.isSiteSupervisor && !isSiteTask && !isCreator
        val canApproveTask = manages && isCreator && !readOnly
        val incomplete = day.isIncompleteFor(viewer, now)
        val isEmployeeTask = task?.userType == TaskWorkforce.EMPLOYEES.userType || !isSiteTask
        val skippedPending = day.isSkippedPending
        val skipped = day.hasSkipReason
        val canPenalize = day.canApplyPenalty(viewer, isEmployeeTask, now)
        val canRescheduleSkipped = skippedPending && viewer.canRescheduleSkippedDay
        val canCancelSkipped = skippedPending && viewer.canCancelSkippedDay(isCreator)
        val canRescheduleIncomplete = incomplete || (if (isSiteTask) isAdmin && isCreator else canApproveTask)
        val offersReschedule = canApproveTask || incomplete || canRescheduleSkipped
        val offersAddTask = !skipped && (canApproveTask || incomplete)

        val latest = day.isLatestAttempt(attemptIndex)
        val attempt = day.attemptAt(attemptIndex)
        val attemptCompleted = if (attempt != null) {
            attempt.status == TaskStatus.COMPLETED.value
        } else {
            day.taskStatus == TaskStatus.COMPLETED
        }
        val approval = TaskApproval.of(day.isApproved)
        val awaitsApproval = latest && attemptCompleted && (day.isApproved == null || approval == TaskApproval.PENDING)

        val deletable = !readOnly && !skipped && day.taskStatus == TaskStatus.PENDING &&
            access.allows(Permission.TASK_SCHEDULED_DELETE)

        return buildList {
            if (latest && (awaitsApproval || (incomplete && canRescheduleIncomplete) || skippedPending) && offersReschedule) {
                add(TaskDayAction.RESCHEDULE)
            }
            if (latest && skippedPending && canCancelSkipped) add(TaskDayAction.CANCEL_DAY)
            if (latest && !skipped && (incomplete || day.taskStatus == TaskStatus.RESCHEDULED) && !day.hasPenaltyDecision && canPenalize) {
                add(TaskDayAction.APPLY_PENALTY)
            }
            if (latest && !skipped && (awaitsApproval || incomplete) && offersAddTask) add(TaskDayAction.ADD_TASK)
            if (awaitsApproval && canApproveTask) add(TaskDayAction.APPROVE)
            if (deletable) add(TaskDayAction.DELETE)
        }
    }
}

/**
 * Whether the assignee may update [day] ("Update Task"): not after it was completed or canceled,
 * not on a skipped day, not after its deadline, and not by a site supervisor on an employee's task.
 */
fun TaskDay.canBeUpdatedBy(viewer: TaskViewer, now: Instant): Boolean {
    val status = taskStatus
    if (status == TaskStatus.COMPLETED || status == TaskStatus.CANCELED) return false
    if (hasSkipReason) return false
    if (deadlineAt?.let { it < now } == true) return false
    val task = task
    if (viewer.isSiteSupervisor && task != null && !task.isSiteAssignee) return false
    return true
}

/**
 * Brings a day the server answered after an update together with the day the list showed. The
 * single-day request leaves out the deadline, the assignee, the schedule, the task's files and
 * the penalty facts, which the list's copy still has.
 */
fun TaskDay.mergedInto(shown: TaskDay): TaskDay = copy(
    guard = guard ?: shown.guard,
    schedule = schedule ?: shown.schedule,
    taskDocuments = taskDocuments.ifEmpty { shown.taskDocuments },
    deadlineAt = deadlineAt ?: shown.deadlineAt,
    incompletePenaltyDecision = incompletePenaltyDecision ?: shown.incompletePenaltyDecision,
    incompletePenaltyAmount = incompletePenaltyAmount ?: shown.incompletePenaltyAmount,
    incompletePenaltyComments = incompletePenaltyComments ?: shown.incompletePenaltyComments,
    incompletePenaltyDecidedAt = incompletePenaltyDecidedAt ?: shown.incompletePenaltyDecidedAt,
    isIncompletePenaltyLocked = isIncompletePenaltyLocked ?: shown.isIncompletePenaltyLocked,
    isSalaryReleasedForTaskMonth = isSalaryReleasedForTaskMonth ?: shown.isSalaryReleasedForTaskMonth,
    hasTaskLinkedPenalty = hasTaskLinkedPenalty ?: shown.hasTaskLinkedPenalty,
    task = task ?: shown.task,
)
