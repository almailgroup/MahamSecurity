package solutions.maham.core.task

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import solutions.maham.core.model.Task
import solutions.maham.core.model.TaskDay
import solutions.maham.core.session.SessionEndListener

/**
 * The tasks and task days the lists last showed, so that the screen a row opens (a day's
 * details, the edit form) starts from the same record, as the Flutter screens receive the row
 * itself. A day changed on its own screen is announced in [updatedDay], so that the list it came
 * from shows the change. Cleared when the session ends.
 */
class TaskRecords : SessionEndListener {

    @Volatile
    private var days: List<TaskDay> = emptyList()

    @Volatile
    private var tasks: List<Task> = emptyList()

    private val updated = MutableStateFlow<TaskDay?>(null)

    /** The newest day that was changed by its assignee, after the change. */
    val updatedDay: StateFlow<TaskDay?> = updated.asStateFlow()

    fun rememberDay(day: TaskDay) {
        val id = day.id ?: return
        days = listOf(day) + days.filterNot { it.id == id }.take(KEPT - 1)
    }

    fun day(id: String): TaskDay? = days.firstOrNull { it.id == id }

    fun rememberTask(task: Task) {
        val id = task.id ?: return
        tasks = listOf(task) + tasks.filterNot { it.id == id }.take(KEPT - 1)
    }

    fun task(id: String): Task? = tasks.firstOrNull { it.id == id }

    /** Keeps [day] and tells the lists that it changed. */
    fun recordUpdate(day: TaskDay) {
        rememberDay(day)
        updated.value = day
    }

    override suspend fun onSessionEnded() {
        days = emptyList()
        tasks = emptyList()
        updated.value = null
    }

    private companion object {
        // A few are enough: the user goes from a list to one record and back.
        const val KEPT = 10
    }
}
