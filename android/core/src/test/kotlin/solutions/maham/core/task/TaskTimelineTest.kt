package solutions.maham.core.task

import kotlin.time.Instant
import org.junit.Assert.assertEquals
import org.junit.Test
import solutions.maham.core.model.TaskAttempt
import solutions.maham.core.model.TaskDay
import solutions.maham.core.model.TaskDocument
import solutions.maham.core.model.TaskNote
import solutions.maham.core.model.TaskStatusChange

class TaskTimelineTest {

    private val t1 = Instant.parse("2026-12-01T08:00:00Z")
    private val t2 = Instant.parse("2026-12-01T09:00:00Z")
    private val t3 = Instant.parse("2026-12-01T10:00:00Z")

    @Test
    fun `the history of an attempt lists each step with its note, time and files`() {
        val day = TaskDay(
            status = TaskStatus.COMPLETED.value,
            taskDocuments = listOf(TaskDocument(fileUrl = "task/brief.pdf")),
            attempts = listOf(
                TaskAttempt(
                    statusHistory = listOf(
                        TaskStatusChange(status = 1, changedAt = t1),
                        TaskStatusChange(status = 2, note = "On it", documents = listOf("day/a.jpg"), changedAt = t2),
                        TaskStatusChange(status = 3, note = "Done", documents = listOf("day/b.jpg", " "), changedAt = t3),
                    ),
                ),
            ),
        )

        assertEquals(
            listOf(
                // The pending step shows the task's own files.
                TaskTimelineEntry(TaskStatus.PENDING, 1, null, t1, listOf("task/brief.pdf")),
                TaskTimelineEntry(TaskStatus.IN_PROGRESS, 2, "On it", t2, listOf("day/a.jpg")),
                TaskTimelineEntry(TaskStatus.COMPLETED, 3, "Done", t3, listOf("day/b.jpg")),
            ),
            TaskTimeline.of(day, 0),
        )
    }

    @Test
    fun `the newest step of a rescheduled day reads rescheduled, an unknown status stays unnamed`() {
        val day = TaskDay(
            status = TaskStatus.RESCHEDULED.value,
            attempts = listOf(
                TaskAttempt(statusHistory = listOf(TaskStatusChange(status = 7, changedAt = t1))),
                TaskAttempt(statusHistory = listOf(TaskStatusChange(status = 1, changedAt = t2))),
            ),
        )

        assertEquals(listOf(TaskTimelineEntry(TaskStatus.RESCHEDULED, 1, null, t2, emptyList())), TaskTimeline.of(day, 1))
        assertEquals(listOf(TaskTimelineEntry(null, 7, null, t1, emptyList())), TaskTimeline.of(day, 0))
    }

    @Test
    fun `a record without attempts is told from its notes and files`() {
        val day = TaskDay(
            status = TaskStatus.COMPLETED.value,
            startDate = t1,
            endDate = t3,
            note = "Finished",
            notes = listOf(TaskNote(text = "Started", addedAt = t2, type = 2)),
            scheduledTaskDocuments = listOf(TaskDocument(fileUrl = "day/c.jpg")),
        )

        assertEquals(
            listOf(
                TaskTimelineEntry(TaskStatus.PENDING, 1, null, t1, emptyList()),
                TaskTimelineEntry(TaskStatus.IN_PROGRESS, 2, "Started", t2, emptyList()),
                TaskTimelineEntry(TaskStatus.COMPLETED, 3, "Finished", t3, listOf("day/c.jpg")),
            ),
            TaskTimeline.of(day, 0),
        )
    }

    @Test
    fun `a cancelled old record ends with the cancellation`() {
        val day = TaskDay(status = TaskStatus.CANCELED.value, createdAt = t1, endDate = t2, note = "Skipped day canceled")
        assertEquals(
            listOf(
                TaskTimelineEntry(TaskStatus.PENDING, 1, null, t1, emptyList()),
                TaskTimelineEntry(TaskStatus.CANCELED, 4, "Skipped day canceled", t2, emptyList()),
            ),
            TaskTimeline.of(day, 0),
        )
    }
}
