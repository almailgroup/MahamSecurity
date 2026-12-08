package solutions.maham.testing

import java.time.LocalDate
import kotlin.time.Instant
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.leave.LeaveDecision
import solutions.maham.core.leave.LeaveDuration
import solutions.maham.core.leave.LeaveListQuery
import solutions.maham.core.leave.LeaveRequestBody
import solutions.maham.core.leave.LeaveStatus
import solutions.maham.core.leave.LeaveStepStatus
import solutions.maham.core.model.AssignedShift
import solutions.maham.core.model.EmployeeOption
import solutions.maham.core.model.Holiday
import solutions.maham.core.model.Leave
import solutions.maham.core.model.LeaveBalances
import solutions.maham.core.model.LeaveDay
import solutions.maham.core.model.LeavePerson
import solutions.maham.core.model.LeaveTypeOption
import solutions.maham.core.model.SiteSupervisorDetails
import solutions.maham.core.model.SiteSupervisorOption
import solutions.maham.core.paging.Page
import solutions.maham.core.repository.LeaveBulkDecision
import solutions.maham.core.repository.LeaveRepository

/**
 * A leave service over lists the test keeps. It remembers every call as a short text, and every
 * query and body it was given.
 */
class ScriptedLeaveRepository : LeaveRepository {

    val calls = mutableListOf<String>()
    val queries = mutableListOf<LeaveListQuery>()
    val saved = mutableListOf<LeaveRequestBody>()
    val decisions = mutableListOf<Triple<String, LeaveDecision, String?>>()
    val bulkDecisions = mutableListOf<List<LeaveBulkDecision>>()

    var leaves: (LeaveListQuery) -> List<Leave> = { emptyList() }
    var details: suspend (String) -> Leave = { id -> Leave(id = id) }
    var balances: suspend (String) -> LeaveBalances = { LeaveBalances() }
    var types: suspend (policyId: String, assigneeId: String?) -> List<LeaveTypeOption> = { _, _ -> emptyList() }
    var holidays: List<Holiday> = emptyList()
    var employee: suspend (String) -> EmployeeOption = { id -> EmployeeOption(id = id) }
    var supervisors: List<SiteSupervisorOption> = emptyList()
    var supervisor: suspend (String) -> SiteSupervisorDetails = { id -> SiteSupervisorDetails(id = id) }
    var schedules: suspend (String) -> List<AssignedShift> = { emptyList() }

    /** Thrown by every change (save, decide, cancel) while set. */
    var changeFailure: Exception? = null

    private fun change(call: String) {
        calls += call
        changeFailure?.let { throw it }
    }

    override suspend fun leaves(page: Int, pageSize: Int, query: LeaveListQuery): Page<Leave> {
        calls += "leaves(${query.scope}, $page)"
        queries += query
        val all = leaves(query)
        return Page(all.drop((page - 1) * pageSize).take(pageSize), total = all.size)
    }

    override suspend fun exportLeaves(query: LeaveListQuery, format: ExportFormat): ByteArray {
        calls += "export($format)"
        queries += query
        return byteArrayOf(7)
    }

    override suspend fun leave(leaveId: String): Leave {
        calls += "leave($leaveId)"
        return details(leaveId)
    }

    override suspend fun decide(leaveId: String, decision: LeaveDecision, reason: String?) {
        change("decide($leaveId, $decision)")
        decisions += Triple(leaveId, decision, reason)
    }

    override suspend fun decideAll(decisions: List<LeaveBulkDecision>) {
        change("decideAll(${decisions.size})")
        bulkDecisions += decisions
    }

    override suspend fun cancel(leaveId: String) = change("cancel($leaveId)")

    override suspend fun save(request: LeaveRequestBody) {
        change("save")
        saved += request
    }

    override suspend fun balances(personId: String): LeaveBalances {
        calls += "balances($personId)"
        return balances.invoke(personId)
    }

    override suspend fun leaveTypes(policyId: String, assigneeId: String?): List<LeaveTypeOption> {
        calls += "leaveTypes($policyId, $assigneeId)"
        return types(policyId, assigneeId)
    }

    override suspend fun holidays(): List<Holiday> {
        calls += "holidays"
        return holidays
    }

    override suspend fun employee(employeeId: String): EmployeeOption {
        calls += "employee($employeeId)"
        return employee.invoke(employeeId)
    }

    override suspend fun siteSupervisors(): List<SiteSupervisorOption> {
        calls += "siteSupervisors"
        return supervisors
    }

    override suspend fun siteSupervisor(supervisorId: String): SiteSupervisorDetails {
        calls += "siteSupervisor($supervisorId)"
        return supervisor(supervisorId)
    }

    override suspend fun employeeSchedules(employeeId: String): List<AssignedShift> {
        calls += "employeeSchedules($employeeId)"
        return schedules(employeeId)
    }
}

/** The instant a day starts in Kuwait, as the server stores the days of a leave. */
fun kuwaitDay(day: LocalDate): Instant = Instant.parse("${day.minusDays(1)}T21:00:00Z")

/** A leave of [subject] on [days], with its steps. */
fun testLeave(
    id: String,
    vararg days: LocalDate,
    status: LeaveStatus = LeaveStatus.PENDING,
    site: LeaveStepStatus = LeaveStepStatus.PENDING,
    company: LeaveStepStatus = LeaveStepStatus.PENDING,
    subject: LeavePerson = LeavePerson(id = "g-1", name = "Omar", userType = 5),
) = Leave(
    id = id,
    userId = subject,
    status = status.value,
    siteStatus = site.value,
    companyStatus = company.value,
    totalDays = days.size.toDouble(),
    leaveDate = days.map { LeaveDay(kuwaitDay(it), LeaveDuration.FULL_DAY.value) },
)
