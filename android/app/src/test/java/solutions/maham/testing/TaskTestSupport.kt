package solutions.maham.testing

import solutions.maham.core.export.ExportFormat
import solutions.maham.core.model.ActiveSchedule
import solutions.maham.core.model.PenaltyOption
import solutions.maham.core.model.SiteSupervisorOption
import solutions.maham.core.model.Task
import solutions.maham.core.model.TaskDay
import solutions.maham.core.model.TaskPenaltyRecord
import solutions.maham.core.paging.Page
import solutions.maham.core.repository.TaskRepository
import solutions.maham.core.task.AssignedTaskFilter
import solutions.maham.core.task.TaskDayFilter
import solutions.maham.core.task.TaskDayUpdateRequest
import solutions.maham.core.task.TaskListQuery
import solutions.maham.core.task.TaskPenaltyQuery
import solutions.maham.core.task.TaskPenaltyRequest
import solutions.maham.core.task.TaskRequest

/**
 * A task service over lists the test keeps. It remembers every call as a short text, and every
 * query and body it was given.
 */
class ScriptedTaskRepository : TaskRepository {

    val calls = mutableListOf<String>()
    val taskQueries = mutableListOf<TaskListQuery>()
    val dayFilters = mutableListOf<TaskDayFilter>()
    val assignedQueries = mutableListOf<Pair<String?, AssignedTaskFilter>>()
    val penaltyQueries = mutableListOf<TaskPenaltyQuery>()
    val saved = mutableListOf<TaskRequest>()
    val updates = mutableListOf<TaskDayUpdateRequest>()
    val penalties = mutableListOf<TaskPenaltyRequest>()

    var tasks: (TaskListQuery) -> List<Task> = { emptyList() }
    var days: List<TaskDay> = emptyList()
    var assigned: List<TaskDay> = emptyList()
    var dayAnswer: suspend (String) -> TaskDay = { id -> TaskDay(id = id) }
    var schedules: suspend (String) -> List<ActiveSchedule> = { emptyList() }
    var supervisors: List<SiteSupervisorOption> = emptyList()
    var options: List<PenaltyOption> = emptyList()
    var penaltyRows: List<TaskPenaltyRecord> = emptyList()

    /** Thrown by every change (save, delete, decide, update, penalty, revoke) while set. */
    var changeFailure: Exception? = null

    private fun <T> paged(all: List<T>, page: Int, pageSize: Int) = Page(all.drop((page - 1) * pageSize).take(pageSize), total = all.size)

    private fun change(call: String) {
        calls += call
        changeFailure?.let { throw it }
    }

    override suspend fun tasks(page: Int, pageSize: Int, query: TaskListQuery): Page<Task> {
        calls += "tasks($page)"
        taskQueries += query
        return paged(tasks(query), page, pageSize)
    }

    override suspend fun exportTasks(query: TaskListQuery, format: ExportFormat): ByteArray {
        calls += "exportTasks($format)"
        taskQueries += query
        return byteArrayOf(1)
    }

    override suspend fun taskDays(taskId: String, page: Int, pageSize: Int, filter: TaskDayFilter): Page<TaskDay> {
        calls += "taskDays($taskId, $page)"
        dayFilters += filter
        return paged(days, page, pageSize)
    }

    override suspend fun exportTaskDays(taskId: String, format: ExportFormat): ByteArray {
        calls += "exportTaskDays($taskId, $format)"
        return byteArrayOf(2)
    }

    override suspend fun assignedDays(page: Int, pageSize: Int, search: String?, filter: AssignedTaskFilter): Page<TaskDay> {
        calls += "assignedDays($page)"
        assignedQueries += search to filter
        return paged(assigned, page, pageSize)
    }

    override suspend fun assignedDay(dayId: String): TaskDay {
        calls += "assignedDay($dayId)"
        return dayAnswer(dayId)
    }

    override suspend fun activeSchedules(assigneeId: String): List<ActiveSchedule> {
        calls += "activeSchedules($assigneeId)"
        return schedules(assigneeId)
    }

    override suspend fun siteSupervisors(): List<SiteSupervisorOption> {
        calls += "siteSupervisors"
        return supervisors
    }

    override suspend fun save(request: TaskRequest) {
        change("save")
        saved += request
    }

    override suspend fun deleteTask(taskId: String) = change("deleteTask($taskId)")

    override suspend fun deleteDay(dayId: String) = change("deleteDay($dayId)")

    override suspend fun approveDay(dayId: String) = change("approveDay($dayId)")

    override suspend fun rescheduleDay(dayId: String, reason: String, date: String) = change("rescheduleDay($dayId, $reason, $date)")

    override suspend fun cancelSkippedDay(dayId: String) = change("cancelSkippedDay($dayId)")

    override suspend fun updateDay(request: TaskDayUpdateRequest) {
        change("updateDay")
        updates += request
    }

    override suspend fun applyPenalty(request: TaskPenaltyRequest) {
        change("applyPenalty")
        penalties += request
    }

    override suspend fun taskPenalties(page: Int, pageSize: Int, query: TaskPenaltyQuery): Page<TaskPenaltyRecord> {
        calls += "taskPenalties($page)"
        penaltyQueries += query
        return paged(penaltyRows, page, pageSize)
    }

    override suspend fun revokeTaskPenalty(dayId: String, reason: String) = change("revoke($dayId, $reason)")

    override suspend fun activePenaltyOptions(): List<PenaltyOption> {
        calls += "options"
        return options
    }
}
