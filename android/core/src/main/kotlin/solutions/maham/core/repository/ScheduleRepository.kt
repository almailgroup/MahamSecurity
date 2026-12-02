package solutions.maham.core.repository

import solutions.maham.core.model.AssignedShift
import solutions.maham.core.network.ApiClient
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.HomeService
import solutions.maham.core.network.QueryParams
import solutions.maham.core.network.apiCall
import solutions.maham.core.network.queryParams
import solutions.maham.core.paging.Page
import solutions.maham.core.paging.toPage
import solutions.maham.core.schedule.MyScheduleQuery

/**
 * The schedules assigned to the signed-in guard or site supervisor
 * (`GET scheduling/assigned-schedules`), earliest first. Every call throws [ApiException].
 */
interface ScheduleRepository {

    /** One page of the caller's schedules narrowed by [query]. */
    suspend fun mySchedules(page: Int, pageSize: Int, query: MyScheduleQuery): Page<AssignedShift>

    /**
     * Every schedule of the caller in one list, for finding one again by its id when the screen
     * that listed it is gone.
     *
     * @param assigneeUserType 8 for a site supervisor's own schedules; see [MyScheduleQuery].
     */
    suspend fun allMySchedules(assigneeUserType: Int?): List<AssignedShift>
}

class DefaultScheduleRepository(client: ApiClient) : ScheduleRepository {

    private val service: HomeService = client.create()

    override suspend fun mySchedules(page: Int, pageSize: Int, query: MyScheduleQuery): Page<AssignedShift> = apiCall {
        service.assignedShifts(
            queryParams {
                page(page, pageSize)
                put("search", query.search)
                put("fromDate", query.fromDate?.toString())
                put("toDate", query.toDate?.toString())
                putAssignee(query.assigneeUserType)
            },
        )
    }.toPage()

    // Without page and limit the server answers the whole list.
    override suspend fun allMySchedules(assigneeUserType: Int?): List<AssignedShift> = apiCall {
        service.assignedShifts(queryParams { putAssignee(assigneeUserType) })
    }.data

    private fun QueryParams.putAssignee(assigneeUserType: Int?) = put("assigneeUserType", assigneeUserType)
}
