package solutions.maham.core.task

import java.time.LocalDate
import java.time.ZoneId
import kotlinx.serialization.Serializable
import solutions.maham.core.model.TaskDay
import solutions.maham.core.time.dayAt

/**
 * The assignee's update of a task day ("Update Task"): a new status, a note and files.
 *
 * @property original the day's status when the form opened.
 * @property status the status chosen in the form; [original] until the user picks one.
 * @property noteChecked whether the note's error is shown: once it was typed in, the status was
 *   changed or a submit was tried, as the Flutter form marks the field.
 * @property hasExistingNotes the day has notes of the older record shape, which count as a note.
 */
data class TaskDayUpdateDraft(
    val original: TaskStatus?,
    val status: TaskStatus? = original,
    val note: String = "",
    val noteChecked: Boolean = false,
    val files: List<LocalFile> = emptyList(),
    val hasExistingNotes: Boolean = false,
    val submitted: Boolean = false,
) {
    /** A completed day can only stay completed; there is no way back to pending. */
    val allowedStatuses: List<TaskStatus>
        get() = if (original == TaskStatus.COMPLETED) listOf(TaskStatus.COMPLETED) else listOf(TaskStatus.IN_PROGRESS, TaskStatus.COMPLETED)

    val isStatusLocked: Boolean
        get() = original == TaskStatus.COMPLETED

    /** Completing needs a note and at least one file. */
    val completes: Boolean
        get() = status == TaskStatus.COMPLETED

    val noteError: TaskTextError?
        get() = TaskTextRule.note(required = completes).check(note)

    val shownNoteError: TaskTextError?
        get() = noteError.takeIf { noteChecked }

    val missesFiles: Boolean
        get() = completes && files.isEmpty()

    /** Something changed at all; without a change the form closes as if it had saved. */
    val isEdited: Boolean
        get() = note.trim().isNotEmpty() || status != original || files.isNotEmpty()

    fun withStatus(status: TaskStatus): TaskDayUpdateDraft =
        if (isStatusLocked || status !in allowedStatuses) this else copy(status = status, noteChecked = true)

    fun withNote(note: String): TaskDayUpdateDraft = copy(note = note, noteChecked = true)

    /**
     * What the update changes. A new status of "completed" always sends both; "in progress"
     * sends both when there is a note or a file, else the status alone. An unchanged status
     * sends the note and files only.
     */
    fun updateType(): TaskUpdateType = when {
        status == original -> TaskUpdateType.NOTES_AND_DOCUMENTS
        status == TaskStatus.COMPLETED -> TaskUpdateType.BOTH
        status == TaskStatus.IN_PROGRESS -> {
            val hasNote = note.trim().isNotEmpty() || hasExistingNotes
            if (!hasNote && files.isEmpty()) TaskUpdateType.STATUS else TaskUpdateType.BOTH
        }
        else -> TaskUpdateType.NOTES_AND_DOCUMENTS
    }

    /** The body of `PUT task/guard/update-task` for the day [dayId]. */
    fun request(dayId: String, uploads: List<UploadedDocument>): TaskDayUpdateRequest {
        val type = updateType()
        return TaskDayUpdateRequest(
            taskId = dayId,
            type = type.value,
            status = status?.value.takeIf { type != TaskUpdateType.NOTES_AND_DOCUMENTS },
            note = note.trim().takeIf { it.isNotEmpty() },
            scheduleDocument = uploads.takeIf { it.isNotEmpty() },
        )
    }

    companion object {
        /** The most files one update takes, and the largest one, in megabytes. */
        const val MAX_FILES = 6

        /**
         * The form of [day]. [completes] opens it with "Complete" already chosen, as the day's
         * "Complete" button does; the note's error waits for the note as usual.
         */
        fun of(day: TaskDay, completes: Boolean = false): TaskDayUpdateDraft {
            val draft = TaskDayUpdateDraft(original = day.taskStatus, hasExistingNotes = day.notes.isNotEmpty())
            val canComplete = !draft.isStatusLocked && TaskStatus.COMPLETED in draft.allowedStatuses
            return if (completes && canComplete) draft.copy(status = TaskStatus.COMPLETED) else draft
        }
    }
}

/**
 * The body of `PUT task/guard/update-task`. Null members are left out.
 *
 * @property taskId the task day's id, despite the name.
 * @property status sent only when the update changes it.
 */
@Serializable
data class TaskDayUpdateRequest(
    val taskId: String,
    val type: Int,
    val status: Int? = null,
    val note: String? = null,
    val scheduleDocument: List<UploadedDocument>? = null,
)

/** Why a reschedule is refused before it is sent. */
enum class RescheduleError { REASON_REQUIRED, REASON_TOO_SHORT, REASON_TOO_LONG, DATE_REQUIRED }

/** The reschedule of a day: a reason and the new day. */
object TaskReschedule {
    private const val MIN_REASON = 10
    const val MAX_REASON = 250
    private const val DAYS_AHEAD_WITHOUT_END = 365L

    fun reasonError(reason: String): RescheduleError? {
        val trimmed = reason.trim()
        return when {
            trimmed.isEmpty() -> RescheduleError.REASON_REQUIRED
            trimmed.length < MIN_REASON -> RescheduleError.REASON_TOO_SHORT
            trimmed.length > MAX_REASON -> RescheduleError.REASON_TOO_LONG
            else -> null
        }
    }

    /**
     * The last day a day can be moved to: the end of its schedule, else the end of its task,
     * else a year from today; never before today.
     */
    fun latestDay(day: TaskDay, today: LocalDate, zone: ZoneId): LocalDate {
        val end = (day.schedule?.toDate ?: day.task?.endDate)?.dayAt(zone) ?: today.plusDays(DAYS_AHEAD_WITHOUT_END)
        return if (end.isBefore(today)) today else end
    }
}

/** Why an amount or a comment of a task penalty is refused. */
enum class PenaltyAmountError { REQUIRED, INVALID, OUT_OF_RANGE }

enum class PenaltyCommentError { REQUIRED, TOO_SHORT }

/** The checks of the penalty sheet in its task mode. */
object TaskPenaltyRules {
    const val MAX_AMOUNT = 99_999.99
    private const val MIN_COMMENT = 5
    private val AMOUNT_PATTERN = Regex("^\\d*\\.?\\d{0,2}$")
    private val LATIN_LETTER = Regex("[A-Za-z]")

    /** What may be typed into the amount: digits with at most one point and two decimals. */
    fun acceptsAmountInput(text: String): Boolean = AMOUNT_PATTERN.matches(text)

    fun amountError(text: String): PenaltyAmountError? {
        val trimmed = text.trim()
        if (trimmed.isEmpty()) return PenaltyAmountError.REQUIRED
        if (!trimmed.replace(".", "").all { it in '0'..'9' }) return PenaltyAmountError.INVALID
        val amount = trimmed.toDoubleOrNull() ?: return PenaltyAmountError.INVALID
        return if (amount <= 0 || amount > MAX_AMOUNT) PenaltyAmountError.OUT_OF_RANGE else null
    }

    fun commentError(text: String): PenaltyCommentError? {
        val trimmed = text.trim()
        return when {
            trimmed.isEmpty() -> PenaltyCommentError.REQUIRED
            trimmed.length < MIN_COMMENT -> PenaltyCommentError.TOO_SHORT
            else -> null
        }
    }

    /** A preset amount as the field shows it: two decimals. */
    fun formatAmount(amount: Double): String = String.format(java.util.Locale.ROOT, "%.2f", amount)

    /** The revoke reason must contain a Latin letter, as on the server. */
    fun revokeReasonError(text: String): RevokeReasonError? {
        val trimmed = text.trim()
        return when {
            trimmed.isEmpty() -> RevokeReasonError.REQUIRED
            !LATIN_LETTER.containsMatchIn(trimmed) -> RevokeReasonError.NO_LATIN_LETTER
            else -> null
        }
    }
}

enum class RevokeReasonError { REQUIRED, NO_LATIN_LETTER }

/**
 * The body of `POST penalties` for an incomplete task day. The penalty is stored on the day.
 *
 * @property guardId the employee of the day.
 * @property latitude where the reviewer is; required from everybody but the company itself.
 */
@Serializable
data class TaskPenaltyRequest(
    val scheduledTaskId: String,
    val guardId: String,
    val penaltyAmount: Double,
    val comments: String,
    val penaltyOptionId: String,
    val latitude: Double? = null,
    val longitude: Double? = null,
)
