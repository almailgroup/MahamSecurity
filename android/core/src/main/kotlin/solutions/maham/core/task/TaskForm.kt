package solutions.maham.core.task

import java.time.LocalDate
import java.time.ZoneId
import kotlinx.serialization.Serializable
import solutions.maham.core.model.ActiveSchedule
import solutions.maham.core.model.Task
import solutions.maham.core.model.TaskDocument
import solutions.maham.core.time.dayAt
import solutions.maham.core.validation.Validators

/** Why a text of a task form is refused. [NOT_A_NAME]: not a person's name ([Validators.isPersonName]). */
enum class TaskTextError { REQUIRED, TOO_SHORT, TOO_LONG, NO_LETTER, NOT_A_NAME }

/**
 * The limits of a text of the task forms (the Flutter `ExtraInput`). A value is measured
 * trimmed; an empty value is "required" when [required]; with [personName] the trimmed value
 * has to be the name of a person.
 */
data class TaskTextRule(
    val minLength: Int,
    val maxLength: Int,
    val needsLetter: Boolean,
    val required: Boolean = true,
    val personName: Boolean = false,
) {

    fun check(value: String): TaskTextError? {
        if (value.isEmpty()) return if (required) TaskTextError.REQUIRED else null
        val trimmed = value.trim()
        return when {
            trimmed.length < minLength -> TaskTextError.TOO_SHORT
            trimmed.length > maxLength -> TaskTextError.TOO_LONG
            needsLetter && !value.codePoints().anyMatch(Character::isLetter) -> TaskTextError.NO_LETTER
            personName && !Validators.isPersonName(trimmed) -> TaskTextError.NOT_A_NAME
            else -> null
        }
    }

    companion object {
        /** A title the user typed. The field takes at most [TITLE_INPUT_LIMIT] characters. */
        val TITLE = TaskTextRule(minLength = 5, maxLength = 500, needsLetter = true)

        /** A description the user typed. */
        val DESCRIPTION = TaskTextRule(minLength = 10, maxLength = 500, needsLetter = true)

        /** A stored value the user has not touched, which the Flutter form checks with its defaults. */
        val UNTOUCHED = TaskTextRule(minLength = 2, maxLength = 10000, needsLetter = false)

        /** The note of a task day update; [required] only when the day is being completed. */
        fun note(required: Boolean) = TaskTextRule(minLength = 2, maxLength = 255, needsLetter = false, required = required)

        const val TITLE_INPUT_LIMIT = 500
        const val DESCRIPTION_INPUT_LIMIT = 500
        const val NOTE_INPUT_LIMIT = 255
    }
}

/** Which form the task form is. */
enum class TaskFormMode {
    /** A new task, from the list. */
    ADD,

    /** Changing a task. Its type, assignee and schedule stay as they are. */
    EDIT,

    /** A new task for the assignee of a day ("Add Task" on a task's day): the assignee is fixed. */
    EXTRA,
}

/** The person a task is for, as the form shows them. */
data class TaskAssignee(val id: String, val label: String)

/** A file picked on the phone that has not been uploaded yet. */
data class LocalFile(val path: String, val name: String, val mimeType: String, val size: Long)

/** A file after it was uploaded, as the task requests list it (`{path, name, size, type}`). */
@Serializable
data class UploadedDocument(val path: String, val name: String, val size: Long, val type: String)

/** A choice of the task form made in a picker; it is only ever missing. */
enum class TaskChoice { TYPE, ASSIGNEE, SCHEDULE, START_DATE, END_DATE, PRIORITY }

/**
 * What the add and edit form of a task holds.
 *
 * @property taskId the task being changed; empty otherwise.
 * @property workforce whether the task is for an employee or a site supervisor; fixed by where
 *   the form was opened from.
 * @property titleTouched whether the title was changed, so that it is checked with
 *   [TaskTextRule.TITLE] and its error is shown; [descriptionTouched] likewise.
 * @property existingFiles the files the task already has; [removedFileIds] those taken out.
 */
data class TaskDraft(
    val mode: TaskFormMode,
    val taskId: String = "",
    val type: TaskType? = null,
    val title: String = "",
    val titleTouched: Boolean = false,
    val workforce: TaskWorkforce = TaskWorkforce.EMPLOYEES,
    val assignee: TaskAssignee? = null,
    val schedule: ActiveSchedule? = null,
    val startDate: LocalDate? = null,
    val endDate: LocalDate? = null,
    val daysOfWeek: Set<Int> = emptySet(),
    val priority: TaskPriority? = null,
    val description: String = "",
    val descriptionTouched: Boolean = false,
    val existingFiles: List<TaskDocument> = emptyList(),
    val removedFileIds: List<String> = emptyList(),
    val newFiles: List<LocalFile> = emptyList(),
) {
    val showsEndDate: Boolean
        get() = type?.hasEndDate == true

    val showsWeekdays: Boolean
        get() = type == TaskType.WEEKLY

    /** The schedule is chosen once there is an assignee, except while editing. */
    val showsSchedule: Boolean
        get() = mode != TaskFormMode.EDIT && assignee != null

    val fileCount: Int
        get() = existingFiles.size + newFiles.size

    val titleError: TaskTextError?
        get() = (if (titleTouched) TaskTextRule.TITLE else TaskTextRule.UNTOUCHED).check(title)

    val descriptionError: TaskTextError?
        get() = (if (descriptionTouched) TaskTextRule.DESCRIPTION else TaskTextRule.UNTOUCHED).check(description)

    val isEndBeforeStart: Boolean
        get() = startDate != null && endDate != null && endDate.isBefore(startDate)

    val missesWeekdays: Boolean
        get() = showsWeekdays && daysOfWeek.isEmpty()

    /**
     * The choices still to be made, for the messages a tap on the unfinished form shows. The
     * schedule is asked for once there is an assignee, and the end once the type has one.
     */
    fun missingChoices(): Set<TaskChoice> = buildSet {
        if (type == null) add(TaskChoice.TYPE)
        if (assignee == null) add(TaskChoice.ASSIGNEE)
        if (showsSchedule && schedule?.scheduleId.isNullOrEmpty()) add(TaskChoice.SCHEDULE)
        if (startDate == null) add(TaskChoice.START_DATE)
        if (showsEndDate && endDate == null) add(TaskChoice.END_DATE)
        if (priority == null) add(TaskChoice.PRIORITY)
    }

    /** The Flutter form enables its button only when everything is filled in and fine. */
    val isValid: Boolean
        get() = type != null && titleError == null && assignee != null && priority != null &&
            descriptionError == null && startDate != null &&
            (!showsEndDate || (endDate != null && !isEndBeforeStart)) &&
            (!showsSchedule || !schedule?.scheduleId.isNullOrEmpty()) &&
            !missesWeekdays

    /** A new type; a one-time task has no end date, only a weekly one keeps its weekdays. */
    fun withType(type: TaskType): TaskDraft = copy(
        type = type,
        endDate = if (type == TaskType.ONE_TIME) null else endDate,
        daysOfWeek = if (type == TaskType.WEEKLY) daysOfWeek else emptySet(),
    )

    /** A new start; an end that is now before it is cleared. */
    fun withStartDate(date: LocalDate): TaskDraft =
        copy(startDate = date, endDate = endDate?.takeUnless { it.isBefore(date) })

    fun withDayToggled(day: Int): TaskDraft =
        copy(daysOfWeek = if (day in daysOfWeek) daysOfWeek - day else daysOfWeek + day)

    fun withAllDays(selected: Boolean): TaskDraft = copy(daysOfWeek = if (selected) ALL_DAYS else emptySet())

    fun withoutExistingFile(document: TaskDocument): TaskDraft = copy(
        existingFiles = existingFiles - document,
        removedFileIds = removedFileIds + listOfNotNull(document.id?.takeIf { it.isNotEmpty() }),
    )

    /**
     * Whether an edit changed anything. Without a change the Flutter form reports success
     * without asking the server.
     */
    fun differsFrom(original: TaskDraft): Boolean =
        title.trim() != original.title.trim() || description.trim() != original.description.trim() ||
            startDate != original.startDate || endDate != original.endDate || priority != original.priority ||
            daysOfWeek != original.daysOfWeek || newFiles.isNotEmpty() || removedFileIds.isNotEmpty()

    /**
     * The body of `POST task/task-add-update`.
     *
     * @param original the task being changed, whose type, assignee and schedule an edit sends as
     *   they are stored; the server checks that they did not change.
     * @param uploads the new files after they were uploaded.
     */
    fun request(uploads: List<UploadedDocument>, original: Task? = null): TaskRequest {
        val type = requireNotNull(if (mode == TaskFormMode.EDIT) original?.taskType ?: type else type)
        val forSupervisor = workforce == TaskWorkforce.SITE_SUPERVISORS
        val assigneeId = if (mode == TaskFormMode.EDIT) original?.assigneeId ?: assignee?.id else assignee?.id
        return TaskRequest(
            taskId = taskId.takeIf { mode == TaskFormMode.EDIT && it.isNotEmpty() },
            title = title.trim(),
            userType = workforce.userType,
            guardId = assigneeId.takeUnless { forSupervisor },
            siteSupervisorId = assigneeId.takeIf { forSupervisor },
            scheduleId = if (mode == TaskFormMode.EDIT) original?.scheduleId else schedule?.scheduleId,
            description = description.trim(),
            startDate = startDate?.toString(),
            endDate = endDate?.toString().takeIf { type.hasEndDate },
            type = type.value,
            priority = priority?.value,
            daysOfWeek = daysOfWeek.sorted().takeIf { type == TaskType.WEEKLY },
            taskDocument = uploads,
            removeTaskDocument = removedFileIds,
        )
    }

    companion object {
        val ALL_DAYS: Set<Int> = (0..6).toSet()

        /** The most files a task takes. */
        const val MAX_FILES = 5

        /**
         * The form of a new task for [workforce], with what most tasks are: one time, of medium
         * priority, starting [today] on the company's clock. Each stays changeable.
         */
        fun add(workforce: TaskWorkforce, today: LocalDate) = TaskDraft(
            mode = TaskFormMode.ADD,
            workforce = workforce,
            type = TaskType.ONE_TIME,
            startDate = today,
            priority = TaskPriority.MEDIUM,
        )

        /** The form filled in with [task], for changing it. Days are read on the company's clock. */
        fun edit(task: Task, zone: ZoneId) = TaskDraft(
            mode = TaskFormMode.EDIT,
            taskId = task.id.orEmpty(),
            type = task.taskType,
            title = task.title.orEmpty(),
            workforce = task.workforce,
            assignee = task.assigneeId?.let { TaskAssignee(it, task.assignee?.name.orEmpty()) },
            startDate = task.startDate?.dayAt(zone),
            endDate = task.endDate?.dayAt(zone),
            daysOfWeek = task.daysOfWeek.filter { it in 0..6 }.toSet(),
            priority = task.taskPriority ?: TaskPriority.MEDIUM,
            description = task.description.orEmpty(),
            existingFiles = task.documents.filter { !it.fileUrl.isNullOrEmpty() },
        )

        /** A new task for the person [assignee] of a task of [workforce], with medium priority. */
        fun extra(workforce: TaskWorkforce, assignee: TaskAssignee) = TaskDraft(
            mode = TaskFormMode.EXTRA,
            workforce = workforce,
            assignee = assignee,
            priority = TaskPriority.MEDIUM,
        )
    }
}

/**
 * The body of `POST task/task-add-update`. Null members are left out.
 *
 * @property taskId the task being changed; null creates a new one.
 */
@Serializable
data class TaskRequest(
    val taskId: String? = null,
    val title: String,
    val userType: Int,
    val guardId: String? = null,
    val siteSupervisorId: String? = null,
    val scheduleId: String? = null,
    val description: String,
    val startDate: String? = null,
    val endDate: String? = null,
    val type: Int,
    val priority: Int? = null,
    val daysOfWeek: List<Int>? = null,
    val taskDocument: List<UploadedDocument> = emptyList(),
    val removeTaskDocument: List<String> = emptyList(),
)

/** The last day a task can start or end on, as the Flutter date pickers offer it. */
val TASK_LATEST_DAY: LocalDate = LocalDate.of(2100, 1, 1)
