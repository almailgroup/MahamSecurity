package solutions.maham.testing

import solutions.maham.core.employee.Employee
import solutions.maham.core.employee.EmployeeDraft
import solutions.maham.core.employee.EmployeeFormDefaults
import solutions.maham.core.employee.EmployeeQuery
import solutions.maham.core.employee.EmployeeSite
import solutions.maham.core.employee.EmployeeType
import solutions.maham.core.employee.LeaveBalanceOverride
import solutions.maham.core.employee.LeavePolicyChangeCheck
import solutions.maham.core.employee.LeavePolicyChangePreview
import solutions.maham.core.employee.LeavePolicyOption
import solutions.maham.core.employee.PlaceOption
import solutions.maham.core.employee.SelfieReminderSettings
import solutions.maham.core.paging.Page
import solutions.maham.core.repository.AccountPasswordRepository
import solutions.maham.core.repository.EmployeeRepository

/**
 * An employee server over lists the test keeps. It remembers every call as a short text, and
 * every query and body it was given.
 */
class ScriptedEmployeeRepository : EmployeeRepository {

    data class Update(val employeeId: String, val draft: EmployeeDraft)

    data class PolicyConfirmation(val employeeId: String, val policyId: String, val overrides: List<LeaveBalanceOverride>)

    val calls = mutableListOf<String>()
    val queries = mutableListOf<EmployeeQuery>()
    val typeQueries = mutableListOf<Pair<String?, Int?>>()
    val created = mutableListOf<EmployeeDraft>()
    val updated = mutableListOf<Update>()
    val createdTypes = mutableListOf<String>()
    val renamedTypes = mutableListOf<Pair<EmployeeType, String>>()
    val confirmations = mutableListOf<PolicyConfirmation>()

    var rows: (EmployeeQuery) -> List<Employee> = { emptyList() }
    var details: suspend (String) -> Employee = { id -> Employee(id = id) }
    var typeRows: List<EmployeeType> = emptyList()
    var sites: suspend () -> List<EmployeeSite> = { emptyList() }
    var policies: List<LeavePolicyOption> = emptyList()
    var states: suspend (String) -> List<PlaceOption> = { emptyList() }
    var cities: suspend (String) -> List<PlaceOption> = { emptyList() }
    var defaults: suspend () -> EmployeeFormDefaults = { EmployeeFormDefaults() }
    var selfieSettings: suspend (Boolean) -> SelfieReminderSettings = { SelfieReminderSettings() }
    var policyCheck: suspend () -> LeavePolicyChangeCheck = { LeavePolicyChangeCheck(canChange = true) }
    var preview: suspend (String) -> LeavePolicyChangePreview = { LeavePolicyChangePreview() }

    /** Thrown by every change (save, delete, switch, notify, confirm) while set. */
    var changeFailure: Exception? = null

    private fun change(call: String) {
        calls += call
        changeFailure?.let { throw it }
    }

    override suspend fun employees(page: Int, pageSize: Int, query: EmployeeQuery): Page<Employee> {
        calls += "employees($page)"
        queries += query
        val all = rows(query)
        return Page(all.drop((page - 1) * pageSize).take(pageSize), total = all.size)
    }

    override suspend fun employee(employeeId: String): Employee {
        calls += "employee($employeeId)"
        return details(employeeId)
    }

    override suspend fun create(draft: EmployeeDraft) {
        change("create")
        created += draft
    }

    override suspend fun update(employeeId: String, draft: EmployeeDraft) {
        change("update($employeeId)")
        updated += Update(employeeId, draft)
    }

    override suspend fun delete(employeeId: String) = change("delete($employeeId)")

    override suspend fun toggleStatus(employeeId: String) = change("toggleStatus($employeeId)")

    override suspend fun sendDocumentNotification(employeeId: String) = change("sendDocumentNotification($employeeId)")

    override suspend fun types(page: Int, pageSize: Int, search: String?, isActive: Int?): Page<EmployeeType> {
        calls += "types($page)"
        typeQueries += search to isActive
        val all = typeRows.filter { isActive == null || it.isActive == isActive }
        return Page(all.drop((page - 1) * pageSize).take(pageSize), total = all.size)
    }

    override suspend fun allTypes(isActive: Int?): List<EmployeeType> {
        calls += "allTypes($isActive)"
        return typeRows.filter { isActive == null || it.isActive == isActive }
    }

    override suspend fun createType(title: String) {
        change("createType")
        createdTypes += title
    }

    override suspend fun renameType(type: EmployeeType, title: String) {
        change("renameType(${type.id})")
        renamedTypes += type to title
    }

    override suspend fun deleteType(typeId: String) = change("deleteType($typeId)")

    override suspend fun toggleType(typeId: String) = change("toggleType($typeId)")

    override suspend fun sites(): List<EmployeeSite> {
        calls += "sites"
        return sites.invoke()
    }

    override suspend fun leavePolicies(): List<LeavePolicyOption> {
        calls += "leavePolicies"
        return policies
    }

    override suspend fun states(countryId: String): List<PlaceOption> {
        calls += "states($countryId)"
        return states.invoke(countryId)
    }

    override suspend fun cities(stateId: String): List<PlaceOption> {
        calls += "cities($stateId)"
        return cities.invoke(stateId)
    }

    override suspend fun formDefaults(): EmployeeFormDefaults {
        calls += "formDefaults"
        return defaults()
    }

    override suspend fun selfieReminderSettings(skipsPermission: Boolean): SelfieReminderSettings {
        calls += "selfieReminderSettings($skipsPermission)"
        return selfieSettings(skipsPermission)
    }

    override suspend fun leavePolicyChangeCheck(employeeId: String): LeavePolicyChangeCheck {
        calls += "leavePolicyChangeCheck($employeeId)"
        return policyCheck()
    }

    override suspend fun previewLeavePolicyChange(employeeId: String, policyId: String): LeavePolicyChangePreview {
        calls += "previewLeavePolicyChange($employeeId, $policyId)"
        return preview(policyId)
    }

    override suspend fun confirmLeavePolicyChange(employeeId: String, policyId: String, overrides: List<LeaveBalanceOverride>) {
        change("confirmLeavePolicyChange($employeeId, $policyId)")
        confirmations += PolicyConfirmation(employeeId, policyId, overrides)
    }
}

/** Sets passwords as the test tells it to and remembers each one. */
class ScriptedAccountPasswordRepository : AccountPasswordRepository {

    data class Reset(val userId: String, val newPassword: String, val confirmPassword: String)

    val resets = mutableListOf<Reset>()
    var failure: Exception? = null

    override suspend fun resetPassword(userId: String, newPassword: String, confirmPassword: String) {
        failure?.let { throw it }
        resets += Reset(userId, newPassword, confirmPassword)
    }
}
