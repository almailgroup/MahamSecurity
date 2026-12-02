package solutions.maham.testing

import solutions.maham.core.model.AssignedShift
import solutions.maham.core.model.Payslip
import solutions.maham.core.model.Policy
import solutions.maham.core.model.PolicyTemplate
import solutions.maham.core.model.RoleTemplate
import solutions.maham.core.paging.Page
import solutions.maham.core.policy.PolicyListQuery
import solutions.maham.core.repository.PayslipRepository
import solutions.maham.core.repository.PolicyRepository
import solutions.maham.core.repository.PolicyRequest
import solutions.maham.core.repository.ScheduleRepository
import solutions.maham.core.schedule.MyScheduleQuery

/** A schedule service that hands out the stored schedules page by page and remembers every query. */
class ScriptedScheduleRepository : ScheduleRepository {

    data class PageRequest(val page: Int, val pageSize: Int, val query: MyScheduleQuery)

    val pageRequests = mutableListOf<PageRequest>()
    val allRequests = mutableListOf<Int?>()

    var stored: (MyScheduleQuery) -> List<AssignedShift> = { emptyList() }
    var failure: Exception? = null
    var allAnswer: suspend (assigneeUserType: Int?) -> List<AssignedShift> = { emptyList() }

    override suspend fun mySchedules(page: Int, pageSize: Int, query: MyScheduleQuery): Page<AssignedShift> {
        pageRequests += PageRequest(page, pageSize, query)
        failure?.let { throw it }
        val all = stored(query)
        return Page(all.drop((page - 1) * pageSize).take(pageSize), total = all.size)
    }

    override suspend fun allMySchedules(assigneeUserType: Int?): List<AssignedShift> {
        allRequests += assigneeUserType
        return allAnswer(assigneeUserType)
    }
}

/** A payslip service that answers what the test tells it to. */
class ScriptedPayslipRepository : PayslipRepository {

    data class Download(val subjectId: String, val month: Int, val year: Int)

    val requests = mutableListOf<Pair<Int, Int>>()
    val downloads = mutableListOf<Download>()

    var answer: suspend (month: Int, year: Int) -> Payslip? = { _, _ -> null }
    var downloadAnswer: suspend () -> ByteArray = { "%PDF".encodeToByteArray() }

    override suspend fun payslip(month: Int, year: Int): Payslip? {
        requests += month to year
        return answer(month, year)
    }

    override suspend fun downloadPayslip(subjectId: String, month: Int, year: Int): ByteArray {
        downloads += Download(subjectId, month, year)
        return downloadAnswer()
    }
}

/** A policy service over a list the test keeps; it remembers every call as a short text. */
class ScriptedPolicyRepository : PolicyRepository {

    val calls = mutableListOf<String>()
    val queries = mutableListOf<PolicyListQuery>()
    val saved = mutableListOf<PolicyRequest>()

    var stored: (PolicyListQuery) -> List<Policy> = { emptyList() }
    var listFailure: Exception? = null
    var templatesAnswer: suspend () -> List<PolicyTemplate> = { emptyList() }
    var rolesAnswer: suspend () -> List<RoleTemplate> = { emptyList() }
    var saveAnswer: suspend (PolicyRequest) -> Unit = {}
    var changeAnswer: suspend (String) -> Unit = {}

    override suspend fun policies(page: Int, pageSize: Int, query: PolicyListQuery): Page<Policy> {
        calls += "policies($page)"
        queries += query
        listFailure?.let { throw it }
        val all = stored(query)
        return Page(all.drop((page - 1) * pageSize).take(pageSize), total = all.size)
    }

    override suspend fun templates(): List<PolicyTemplate> {
        calls += "templates"
        return templatesAnswer()
    }

    override suspend fun roles(): List<RoleTemplate> {
        calls += "roles"
        return rolesAnswer()
    }

    override suspend fun save(request: PolicyRequest) {
        calls += "save"
        saved += request
        saveAnswer(request)
    }

    override suspend fun delete(policyId: String) {
        calls += "delete($policyId)"
        changeAnswer(policyId)
    }

    override suspend fun toggleStatus(policyId: String) {
        calls += "toggleStatus($policyId)"
        changeAnswer(policyId)
    }
}
