package solutions.maham.core.task

import kotlin.time.Instant
import solutions.maham.core.model.TaskDay
import solutions.maham.core.model.TaskDocument
import solutions.maham.core.model.TaskNote

/**
 * One step of a day's status history.
 *
 * @property status what the step moved the day to; null for a number this version does not
 *   know, which is then shown as [rawStatus].
 * @property files the stored paths of the photos and files of the step.
 */
data class TaskTimelineEntry(
    val status: TaskStatus?,
    val rawStatus: Int?,
    val note: String?,
    val at: Instant?,
    val files: List<String>,
)

/**
 * The status history of a task day for one attempt, as the Flutter timeline builds it: from the
 * attempt's own history, or for a record of the older shape without attempts, from its notes
 * and files.
 */
object TaskTimeline {

    fun of(day: TaskDay, attemptIndex: Int): List<TaskTimelineEntry> {
        if (day.attempts.isNotEmpty()) {
            val index = if (attemptIndex < day.attempts.size) attemptIndex else 0
            val history = day.attempts[index].statusHistory
            if (history.isNotEmpty()) return fromAttempt(day, index)
        }
        return fromNotes(day)
    }

    private fun fromAttempt(day: TaskDay, index: Int): List<TaskTimelineEntry> {
        val history = day.attempts[index].statusHistory
        val latest = day.isLatestAttempt(index)
        val taskFiles = day.taskDocuments.paths()
        return history.mapIndexed { position, change ->
            // The newest step of a rescheduled day is its new pending attempt; it reads "Rescheduled".
            val showsRescheduled = position == history.lastIndex && latest &&
                day.taskStatus == TaskStatus.RESCHEDULED && change.status == TaskStatus.PENDING.value
            val status = if (showsRescheduled) TaskStatus.RESCHEDULED else TaskStatus.exactly(change.status)
            val files = change.documents.filter { it.isNotBlank() }.ifEmpty {
                if (change.status == TaskStatus.PENDING.value) taskFiles else emptyList()
            }
            TaskTimelineEntry(status, change.status, change.note, change.changedAt, files)
        }
    }

    private fun fromNotes(day: TaskDay): List<TaskTimelineEntry> {
        val notes = day.notes
        val pendingNote = notes.firstOrNull { it.type == TaskStatus.PENDING.value }
        var progressNote = notes.firstOrNull { it.type == TaskStatus.IN_PROGRESS.value }
        var completedNote = notes.firstOrNull { it.type == TaskStatus.COMPLETED.value }
        val cancelNote = notes.firstOrNull { it.type == TaskStatus.CANCELED.value }
        val others: MutableList<TaskNote> = notes
            .filterNot { it === pendingNote || it === progressNote || it === completedNote || it === cancelNote }
            .toMutableList()
        if (progressNote == null && others.isNotEmpty()) progressNote = others.removeAt(0)
        if (completedNote == null && others.isNotEmpty()) completedNote = others.removeAt(0)

        val status = day.taskStatus
        val dayFiles = day.scheduledTaskDocuments
        var progressFiles: List<TaskDocument> = emptyList()
        var completedFiles: List<TaskDocument> = emptyList()
        if (dayFiles.isNotEmpty()) {
            val completedAt = completedNote?.addedAt
            when {
                completedNote != null && progressNote != null && completedAt != null -> {
                    progressFiles = dayFiles.filter { it.createdAt?.let { at -> at < completedAt } == true }
                    completedFiles = dayFiles.filter { it.createdAt?.let { at -> at >= completedAt } ?: true }
                    if (progressFiles.isEmpty() && completedFiles.isEmpty()) completedFiles = dayFiles
                }
                status == TaskStatus.IN_PROGRESS -> progressFiles = dayFiles
                else -> completedFiles = dayFiles
            }
        }

        val inProgress = status == TaskStatus.IN_PROGRESS
        val completed = status == TaskStatus.COMPLETED
        return buildList {
            add(
                TaskTimelineEntry(
                    TaskStatus.PENDING,
                    TaskStatus.PENDING.value,
                    pendingNote?.text,
                    pendingNote?.addedAt ?: day.createdAt ?: day.startDate,
                    day.taskDocuments.paths(),
                ),
            )
            if (inProgress || completed || progressNote != null) {
                add(
                    TaskTimelineEntry(
                        TaskStatus.IN_PROGRESS,
                        TaskStatus.IN_PROGRESS.value,
                        progressNote?.text ?: day.note.takeIf { inProgress },
                        progressNote?.addedAt ?: day.startDate.takeIf { inProgress },
                        progressFiles.paths(),
                    ),
                )
            }
            if (completed || completedNote != null) {
                add(
                    TaskTimelineEntry(
                        TaskStatus.COMPLETED,
                        TaskStatus.COMPLETED.value,
                        completedNote?.text ?: day.note.takeIf { completed },
                        completedNote?.addedAt ?: day.endDate ?: day.startDate,
                        completedFiles.paths(),
                    ),
                )
            }
            if (status == TaskStatus.CANCELED || cancelNote != null) {
                add(
                    TaskTimelineEntry(
                        TaskStatus.CANCELED,
                        TaskStatus.CANCELED.value,
                        cancelNote?.text ?: day.note,
                        cancelNote?.addedAt ?: day.endDate,
                        emptyList(),
                    ),
                )
            }
        }
    }

    private fun List<TaskDocument>.paths(): List<String> = mapNotNull { it.fileUrl?.takeIf(String::isNotBlank) }
}
