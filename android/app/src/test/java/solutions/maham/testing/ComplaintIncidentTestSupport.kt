package solutions.maham.testing

import solutions.maham.core.complaint.ComplaintAssignmentBody
import solutions.maham.core.complaint.ComplaintBody
import solutions.maham.core.complaint.ComplaintListQuery
import solutions.maham.core.complaint.ComplaintReplyBody
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.incident.IncidentAssignmentBody
import solutions.maham.core.incident.IncidentListQuery
import solutions.maham.core.incident.IncidentReportBody
import solutions.maham.core.incident.IncidentResponseBody
import solutions.maham.core.model.AssignableRole
import solutions.maham.core.model.Complaint
import solutions.maham.core.model.ComplaintDefaultSites
import solutions.maham.core.model.IncidentAssignmentRecord
import solutions.maham.core.model.IncidentReport
import solutions.maham.core.model.IncidentType
import solutions.maham.core.model.RoleMember
import solutions.maham.core.model.SiteOption
import solutions.maham.core.paging.Page
import solutions.maham.core.repository.ComplaintRepository
import solutions.maham.core.repository.IncidentReportRepository

private fun <T> paged(all: List<T>, page: Int, pageSize: Int) = Page(all.drop((page - 1) * pageSize).take(pageSize), total = all.size)

/** A complaint service over what the test keeps; it remembers every call and body. */
class ScriptedComplaintRepository : ComplaintRepository {

    val calls = mutableListOf<String>()
    val queries = mutableListOf<ComplaintListQuery>()
    val saved = mutableListOf<ComplaintBody>()
    val replies = mutableListOf<ComplaintReplyBody>()
    val assignments = mutableListOf<ComplaintAssignmentBody>()

    var rows: List<Complaint> = emptyList()
    var details: suspend (String) -> Complaint = { id -> rows.first { it.id == id } }
    var roles: List<AssignableRole> = emptyList()
    var members: Map<String, List<RoleMember>> = emptyMap()
    var defaultSites: ComplaintDefaultSites = ComplaintDefaultSites()

    /** Thrown by every change while set. */
    var changeFailure: Exception? = null

    private fun change(call: String) {
        calls += call
        changeFailure?.let { throw it }
    }

    override suspend fun complaints(page: Int, pageSize: Int, query: ComplaintListQuery): Page<Complaint> {
        calls += "complaints($page)"
        queries += query
        return paged(rows, page, pageSize)
    }

    override suspend fun exportComplaints(query: ComplaintListQuery, format: ExportFormat): ByteArray {
        calls += "export($format)"
        queries += query
        return byteArrayOf(3)
    }

    override suspend fun complaint(complaintId: String): Complaint {
        calls += "complaint($complaintId)"
        return details(complaintId)
    }

    override suspend fun add(body: ComplaintBody) {
        change("add")
        saved += body
    }

    override suspend fun update(body: ComplaintBody) {
        change("update")
        saved += body
    }

    override suspend fun delete(complaintId: String) = change("delete($complaintId)")

    override suspend fun reply(body: ComplaintReplyBody) {
        change("reply")
        replies += body
    }

    override suspend fun approve(body: ComplaintAssignmentBody) {
        change("approve")
        assignments += body
    }

    override suspend fun reassign(body: ComplaintAssignmentBody) {
        change("reassign")
        assignments += body
    }

    override suspend fun roles(): List<AssignableRole> {
        calls += "roles"
        return roles
    }

    override suspend fun members(roleId: String): List<RoleMember> {
        calls += "members($roleId)"
        return members[roleId].orEmpty()
    }

    override suspend fun defaultSites(complaintId: String): ComplaintDefaultSites {
        calls += "defaultSites($complaintId)"
        return defaultSites
    }
}

/** An incident report service over what the test keeps; it remembers every call and body. */
class ScriptedIncidentReportRepository : IncidentReportRepository {

    val calls = mutableListOf<String>()
    val queries = mutableListOf<IncidentListQuery>()
    val saved = mutableListOf<IncidentReportBody>()
    val responses = mutableListOf<Pair<IncidentResponseBody, Boolean>>()
    val assignments = mutableListOf<IncidentAssignmentBody>()

    var rows: List<IncidentReport> = emptyList()
    var details: suspend (String) -> IncidentReport = { id -> rows.first { it.id == id } }
    var types: List<IncidentType> = emptyList()
    var activeSites: List<SiteOption> = emptyList()
    var roles: List<AssignableRole> = emptyList()
    var members: Map<String, List<RoleMember>> = emptyMap()
    var history: List<IncidentAssignmentRecord> = emptyList()

    /** Thrown by every change while set. */
    var changeFailure: Exception? = null

    private fun change(call: String) {
        calls += call
        changeFailure?.let { throw it }
    }

    override suspend fun reports(page: Int, pageSize: Int, query: IncidentListQuery): Page<IncidentReport> {
        calls += "reports($page)"
        queries += query
        return paged(rows, page, pageSize)
    }

    override suspend fun exportReports(query: IncidentListQuery, format: ExportFormat): ByteArray {
        calls += "export($format)"
        queries += query
        return byteArrayOf(5)
    }

    override suspend fun report(reportId: String): IncidentReport {
        calls += "report($reportId)"
        return details(reportId)
    }

    override suspend fun incidentTypes(): List<IncidentType> {
        calls += "types"
        return types
    }

    override suspend fun activeSites(): List<SiteOption> {
        calls += "activeSites"
        return activeSites
    }

    override suspend fun add(body: IncidentReportBody) {
        change("add")
        saved += body
    }

    override suspend fun update(body: IncidentReportBody) {
        change("update")
        saved += body
    }

    override suspend fun delete(reportId: String) = change("delete($reportId)")

    override suspend fun respond(body: IncidentResponseBody, asSite: Boolean) {
        change(if (asSite) "siteResponse" else "companyResponse")
        responses += body to asSite
    }

    override suspend fun assign(body: IncidentAssignmentBody) {
        change("assign")
        assignments += body
    }

    override suspend fun assignmentHistory(reportId: String): List<IncidentAssignmentRecord> {
        calls += "history($reportId)"
        return history
    }

    override suspend fun roles(): List<AssignableRole> {
        calls += "roles"
        return roles
    }

    override suspend fun members(roleId: String): List<RoleMember> {
        calls += "members($roleId)"
        return members[roleId].orEmpty()
    }
}
