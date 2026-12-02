package solutions.maham.core.repository

import java.io.File
import kotlinx.serialization.Serializable
import okhttp3.ResponseBody
import retrofit2.http.Body
import retrofit2.http.DELETE
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.PUT
import retrofit2.http.Query
import retrofit2.http.QueryMap
import retrofit2.http.Streaming
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.model.ActiveSchedule
import solutions.maham.core.model.PenaltyOption
import solutions.maham.core.model.SiteSupervisorOption
import solutions.maham.core.model.Task
import solutions.maham.core.model.TaskDay
import solutions.maham.core.model.TaskPenaltyRecord
import solutions.maham.core.network.ApiClient
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.ApiResult
import solutions.maham.core.network.QueryParams
import solutions.maham.core.network.apiCall
import solutions.maham.core.network.queryParams
import solutions.maham.core.paging.Page
import solutions.maham.core.paging.toPage
import solutions.maham.core.task.AssignedTaskFilter
import solutions.maham.core.task.LocalFile
import solutions.maham.core.task.TaskApproval
import solutions.maham.core.task.TaskDayFilter
import solutions.maham.core.task.TaskDayUpdateRequest
import solutions.maham.core.task.TaskListQuery
import solutions.maham.core.task.TaskPenaltyQuery
import solutions.maham.core.task.TaskPenaltyRequest
import solutions.maham.core.task.TaskRequest
import solutions.maham.core.task.UploadedDocument

/**
 * Tasks, their days, the assignee's updates and the decisions on incomplete days. Every call
 * throws [ApiException]; a refusal carries the server's translated text.
 */
interface TaskRepository {

    /** One page of the tasks the caller manages, newest first. A company role needs `task_main_list`. */
    suspend fun tasks(page: Int, pageSize: Int, query: TaskListQuery): Page<Task>

    /** Every task [tasks] would list for [query], as the bytes of an Excel or PDF file. */
    suspend fun exportTasks(query: TaskListQuery, format: ExportFormat): ByteArray

    /** One page of the days of the task [taskId], newest first. */
    suspend fun taskDays(taskId: String, page: Int, pageSize: Int, filter: TaskDayFilter): Page<TaskDay>

    /** Every day of the task [taskId] as the bytes of an Excel or PDF file. */
    suspend fun exportTaskDays(taskId: String, format: ExportFormat): ByteArray

    /**
     * One page of the days assigned to the caller, a guard or a site supervisor, newest first.
     * A day shows up once the caller has checked in on it.
     */
    suspend fun assignedDays(page: Int, pageSize: Int, search: String?, filter: AssignedTaskFilter): Page<TaskDay>

    /** One day assigned to the caller, as it is now. It comes without its deadline. */
    suspend fun assignedDay(dayId: String): TaskDay

    /** The schedules of the employee or site supervisor [assigneeId] that a task can be tied to. */
    suspend fun activeSchedules(assigneeId: String): List<ActiveSchedule>

    /** The active site supervisors a task can be for. */
    suspend fun siteSupervisors(): List<SiteSupervisorOption>

    /** Creates a task, or changes the one [TaskRequest.taskId] names. */
    suspend fun save(request: TaskRequest)

    suspend fun deleteTask(taskId: String)

    /** Removes one pending day of a task. */
    suspend fun deleteDay(dayId: String)

    /** Accepts a completed day. Only its task's creator may. */
    suspend fun approveDay(dayId: String)

    /** Moves a day to [date] (`yyyy-MM-dd`), which starts a new attempt. */
    suspend fun rescheduleDay(dayId: String, reason: String, date: String)

    /** Cancels a day that was skipped for leave, a holiday or a week off. */
    suspend fun cancelSkippedDay(dayId: String)

    /** The assignee's update of one of their days. */
    suspend fun updateDay(request: TaskDayUpdateRequest)

    /** Applies a penalty for an incomplete employee's day; it is stored on the day. */
    suspend fun applyPenalty(request: TaskPenaltyRequest)

    /** One page of the decisions on incomplete days, newest decision first. */
    suspend fun taskPenalties(page: Int, pageSize: Int, query: TaskPenaltyQuery): Page<TaskPenaltyRecord>

    /** Takes back an applied penalty of the day [dayId]. Company and company roles with `penalty_review` only. */
    suspend fun revokeTaskPenalty(dayId: String, reason: String)

    /** The penalty options that may be picked now. */
    suspend fun activePenaltyOptions(): List<PenaltyOption>
}

/** The body of `PUT task/approve-scheduled-task`, which approves, moves or cancels a day. */
@Serializable
internal data class TaskDayDecisionBody(
    val scheduledTaskId: String,
    val isApproved: Int? = null,
    val rescheduleReason: String? = null,
    val rescheduleDate: String? = null,
    val cancelSkipped: Boolean? = null,
)

@Serializable
internal data class RevokeTaskPenaltyBody(val scheduledTaskId: String, val revokeReason: String)

internal interface TaskService {

    @GET("task/get-task")
    suspend fun tasks(@QueryMap query: Map<String, String>): ApiResult<List<Task>>

    /** Not encrypted. */
    @Streaming
    @GET("task/export-task-summary")
    suspend fun exportTasks(@QueryMap query: Map<String, String>): ResponseBody

    @GET("task/get-task-details")
    suspend fun taskDays(@QueryMap query: Map<String, String>): ApiResult<List<TaskDay>>

    @Streaming
    @GET("task/export-scheduled-task-detail")
    suspend fun exportTaskDays(@QueryMap query: Map<String, String>): ResponseBody

    /** For a guard and a site supervisor only. */
    @GET("task/get-scheduled-task")
    suspend fun assignedDays(@QueryMap query: Map<String, String>): ApiResult<List<TaskDay>>

    @GET("task/schedule-task-details")
    suspend fun assignedDay(@Query("scheduledTaskId") dayId: String): ApiResult<TaskDay>

    /** The id may be an employee's or a site supervisor's. */
    @GET("task/active-schedules")
    suspend fun activeSchedules(@Query("guardId") assigneeId: String): ApiResult<List<ActiveSchedule>>

    @GET("site-supervisor/list")
    suspend fun siteSupervisors(@QueryMap query: Map<String, String>): ApiResult<List<SiteSupervisorOption>>

    @POST("task/task-add-update")
    suspend fun save(@Body body: TaskRequest): ApiResult<Unit>

    @DELETE("task/delete-task")
    suspend fun deleteTask(@Query("_id") taskId: String): ApiResult<Unit>

    @DELETE("task/delete-scheduled-task")
    suspend fun deleteDay(@Query("_id") dayId: String): ApiResult<Unit>

    @PUT("task/approve-scheduled-task")
    suspend fun decide(@Body body: TaskDayDecisionBody): ApiResult<Unit>

    @PUT("task/guard/update-task")
    suspend fun updateDay(@Body body: TaskDayUpdateRequest): ApiResult<Unit>

    @POST("penalties")
    suspend fun applyPenalty(@Body body: TaskPenaltyRequest): ApiResult<Unit>

    @GET("task/incomplete-task-penalties")
    suspend fun taskPenalties(@QueryMap query: Map<String, String>): ApiResult<List<TaskPenaltyRecord>>

    @POST("task/incomplete-task-penalties/revoke")
    suspend fun revokeTaskPenalty(@Body body: RevokeTaskPenaltyBody): ApiResult<Unit>

    // `isPermission` lets an account that may not manage options read them to pick one.
    @GET("penalty-options/active?isPermission=true")
    suspend fun activePenaltyOptions(): ApiResult<List<PenaltyOption>>
}

class DefaultTaskRepository(client: ApiClient) : TaskRepository {

    private val service: TaskService = client.create()

    override suspend fun tasks(page: Int, pageSize: Int, query: TaskListQuery): Page<Task> = apiCall {
        service.tasks(
            queryParams {
                page(page, pageSize)
                put("search", query.search)
                put("guardId", query.filter.employee?.id)
                put("siteId", query.siteId)
                putTaskChoices(query)
            },
        )
    }.toPage()

    override suspend fun exportTasks(query: TaskListQuery, format: ExportFormat): ByteArray = apiCall {
        // Read inside the call, so that a connection lost halfway reads as no connection.
        service.exportTasks(
            queryParams {
                put("search", query.search)
                put("siteManagementId", query.siteId)
                put("guardId", query.filter.employee?.id)
                putTaskChoices(query)
                put("exportType", format.value)
            },
        ).use { it.bytes() }
    }

    // The list and its export are narrowed the same way. The task's on or off state is `status`
    // on the server; the Flutter app sends it as `isActive`, which the server does not read.
    private fun QueryParams.putTaskChoices(query: TaskListQuery) {
        val filter = query.filter
        put("startDate", filter.fromDate?.toString())
        put("endDate", filter.toDate?.toString())
        put("type", filter.type?.value)
        put("userType", query.workforce?.userType)
        put("status", filter.active?.value)
        put("pendingApproval", TaskApproval.PENDING.value.takeIf { filter.awaitingApproval })
    }

    override suspend fun taskDays(taskId: String, page: Int, pageSize: Int, filter: TaskDayFilter): Page<TaskDay> = apiCall {
        service.taskDays(
            queryParams {
                put("taskId", taskId)
                page(page, pageSize)
                put("status", filter.status.query)
                put("isApproved", filter.approval.approval?.value)
                put("startDate", filter.fromDate?.toString())
                put("endDate", filter.toDate?.toString())
            },
        )
    }.toPage()

    override suspend fun exportTaskDays(taskId: String, format: ExportFormat): ByteArray = apiCall {
        service.exportTaskDays(
            queryParams {
                put("taskId", taskId)
                put("exportType", format.value)
            },
        ).use { it.bytes() }
    }

    override suspend fun assignedDays(page: Int, pageSize: Int, search: String?, filter: AssignedTaskFilter): Page<TaskDay> =
        apiCall {
            service.assignedDays(
                queryParams {
                    page(page, pageSize)
                    put("search", search)
                    put("type", filter.type?.value)
                    put("status", filter.status?.value)
                    put("isApproved", TaskApproval.PENDING.value.takeIf { filter.awaitingApproval })
                    put("startDate", filter.fromDate?.toString())
                    put("endDate", filter.toDate?.toString())
                },
            )
        }.toPage()

    override suspend fun assignedDay(dayId: String): TaskDay = apiCall { service.assignedDay(dayId) }.data

    override suspend fun activeSchedules(assigneeId: String): List<ActiveSchedule> =
        apiCall { service.activeSchedules(assigneeId) }.data

    override suspend fun siteSupervisors(): List<SiteSupervisorOption> =
        apiCall { service.siteSupervisors(queryParams { put("isActive", ACTIVE) }) }.data

    override suspend fun save(request: TaskRequest) {
        apiCall { service.save(request) }
    }

    override suspend fun deleteTask(taskId: String) {
        apiCall { service.deleteTask(taskId) }
    }

    override suspend fun deleteDay(dayId: String) {
        apiCall { service.deleteDay(dayId) }
    }

    override suspend fun approveDay(dayId: String) {
        apiCall { service.decide(TaskDayDecisionBody(scheduledTaskId = dayId, isApproved = TaskApproval.APPROVED.value)) }
    }

    override suspend fun rescheduleDay(dayId: String, reason: String, date: String) {
        apiCall {
            service.decide(
                TaskDayDecisionBody(
                    scheduledTaskId = dayId,
                    isApproved = TaskApproval.PENDING.value,
                    rescheduleReason = reason,
                    rescheduleDate = date,
                ),
            )
        }
    }

    override suspend fun cancelSkippedDay(dayId: String) {
        apiCall { service.decide(TaskDayDecisionBody(scheduledTaskId = dayId, cancelSkipped = true)) }
    }

    override suspend fun updateDay(request: TaskDayUpdateRequest) {
        apiCall { service.updateDay(request) }
    }

    override suspend fun applyPenalty(request: TaskPenaltyRequest) {
        apiCall { service.applyPenalty(request) }
    }

    override suspend fun taskPenalties(page: Int, pageSize: Int, query: TaskPenaltyQuery): Page<TaskPenaltyRecord> = apiCall {
        service.taskPenalties(
            queryParams {
                page(page, pageSize)
                put("decision", query.filter.decision?.value)
                put("startDate", query.filter.fromDate?.toString())
                put("endDate", query.filter.toDate?.toString())
                put("search", query.search)
                put("assigneeUserType", query.workforce?.userType)
            },
        )
    }.toPage()

    override suspend fun revokeTaskPenalty(dayId: String, reason: String) {
        apiCall { service.revokeTaskPenalty(RevokeTaskPenaltyBody(scheduledTaskId = dayId, revokeReason = reason)) }
    }

    override suspend fun activePenaltyOptions(): List<PenaltyOption> = apiCall { service.activePenaltyOptions() }.data

    private companion object {
        const val ACTIVE = 1
    }
}

/** The storage folder of task files, as the Flutter app names it. */
const val TASK_UPLOAD_FOLDER = "document"

/**
 * Uploads [files] one after another and lists them as the task requests take them.
 *
 * @param typeOf what a file is called in the request: the Flutter task form writes `document`,
 *   the day update the file's media type.
 */
suspend fun UploadRepository.uploadTaskFiles(files: List<LocalFile>, typeOf: (LocalFile) -> String): List<UploadedDocument> =
    files.map { file ->
        val key = uploadFile(File(file.path), file.mimeType, TASK_UPLOAD_FOLDER)
        UploadedDocument(path = key, name = file.name, size = file.size, type = typeOf(file))
    }
