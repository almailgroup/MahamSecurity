package solutions.maham.core.repository

import solutions.maham.core.model.AccountType
import solutions.maham.core.model.AssignedShift
import solutions.maham.core.model.DailyAttendance
import solutions.maham.core.model.DashboardData
import solutions.maham.core.model.EmployeeAvailability
import solutions.maham.core.model.RunningSchedule
import solutions.maham.core.network.ApiClient
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.HomeService
import solutions.maham.core.network.apiCall
import solutions.maham.core.network.queryParams
import solutions.maham.core.paging.Pager

/** Which people an availability list is about. */
enum class Workforce(val accountType: AccountType) {
    EMPLOYEES(AccountType.GUARD),
    SITE_SUPERVISORS(AccountType.SITE_SUPERVISOR),
}

/**
 * What the home screen loads. Dates are calendar days of the company's clock as `yyyy-MM-dd`.
 * Every call throws [ApiException] on failure.
 */
interface HomeRepository {

    /** The counts of the dashboard. For a company, a company role and a site supervisor. */
    suspend fun dashboard(): DashboardData

    /**
     * The schedule the caller can check in to now; without [RunningSchedule.id] when there is
     * none. For a guard and a site supervisor.
     */
    suspend fun runningSchedule(): RunningSchedule

    /** The caller's schedules that touch the given days, earliest first. First page only. */
    suspend fun assignedShifts(fromDate: String, toDate: String): List<AssignedShift>

    /** The caller's attendance of the given days, newest day first. */
    suspend fun attendance(fromDate: String, toDate: String): List<DailyAttendance>

    /**
     * People of [workforce] by availability.
     *
     * @param daysLeft `free` for people without a schedule, or a number of days: people whose
     *   schedule ends within that many days.
     */
    suspend fun employeeAvailability(daysLeft: String, workforce: Workforce, limit: Int): List<EmployeeAvailability>
}

class DefaultHomeRepository(client: ApiClient) : HomeRepository {

    private val service: HomeService = client.create()

    override suspend fun dashboard(): DashboardData = apiCall { service.dashboard() }.data

    override suspend fun runningSchedule(): RunningSchedule = apiCall { service.runningSchedule() }.data

    override suspend fun assignedShifts(fromDate: String, toDate: String): List<AssignedShift> = apiCall {
        service.assignedShifts(
            queryParams {
                page(1, Pager.DEFAULT_PAGE_SIZE)
                put("fromDate", fromDate)
                put("toDate", toDate)
            },
        )
    }.data

    override suspend fun attendance(fromDate: String, toDate: String): List<DailyAttendance> = apiCall {
        service.attendance(
            queryParams {
                put("fromDate", fromDate)
                put("toDate", toDate)
            },
        )
    }.data

    override suspend fun employeeAvailability(
        daysLeft: String,
        workforce: Workforce,
        limit: Int,
    ): List<EmployeeAvailability> = apiCall {
        service.employeeAvailability(
            queryParams {
                page(1, limit)
                put("daysLeft", daysLeft)
                put("exactMatch", false)
                put("assigneeUserType", workforce.accountType.value)
            },
        )
    }.data
}
