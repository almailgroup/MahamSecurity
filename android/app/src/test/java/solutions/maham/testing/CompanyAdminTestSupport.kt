package solutions.maham.testing

import java.time.LocalDate
import solutions.maham.core.broadcast.BroadcastOption
import solutions.maham.core.broadcast.EmailDraft
import solutions.maham.core.broadcast.NotificationDraft
import solutions.maham.core.broadcast.SentEmail
import solutions.maham.core.broadcast.SentEmailQuery
import solutions.maham.core.broadcast.SentNotification
import solutions.maham.core.companysettings.CommonSettings
import solutions.maham.core.companysettings.CommonSettingsDraft
import solutions.maham.core.companysettings.CompanySettings
import solutions.maham.core.companysettings.CompanySettingsDraft
import solutions.maham.core.companysettings.SelfieReminderConfiguration
import solutions.maham.core.leavepolicy.CompanyLeavePolicy
import solutions.maham.core.leavepolicy.CompanyLeavePolicyDraft
import solutions.maham.core.leavepolicy.CompanyLeaveType
import solutions.maham.core.leavepolicy.CompanyLeaveTypeDraft
import solutions.maham.core.leavepolicy.LeavePolicyAudience
import solutions.maham.core.leavepolicy.LeavePolicyQuery
import solutions.maham.core.leavepolicy.LeaveYearType
import solutions.maham.core.model.Holiday
import solutions.maham.core.model.RoleTemplate
import solutions.maham.core.model.SiteOption
import solutions.maham.core.paging.Page
import solutions.maham.core.repository.BroadcastRepository
import solutions.maham.core.repository.CompanyLeavePolicyRepository
import solutions.maham.core.repository.CompanySettingsRepository
import solutions.maham.core.repository.HolidayRepository

/** A holiday repository that answers what the test tells it to and remembers what it was asked. */
class ScriptedHolidayRepository : HolidayRepository {

    val calls = mutableListOf<String>()
    val added = mutableListOf<Pair<String, LocalDate>>()

    var rows: List<Holiday> = emptyList()

    /** Thrown by every change while set. */
    var changeFailure: Exception? = null

    override suspend fun holidays(page: Int, pageSize: Int): Page<Holiday> {
        calls += "holidays($page)"
        return Page(rows.drop((page - 1) * pageSize).take(pageSize), total = rows.size)
    }

    override suspend fun addHoliday(title: String, day: LocalDate) {
        calls += "addHoliday"
        changeFailure?.let { throw it }
        added += title to day
    }

    override suspend fun deleteHoliday(holidayId: String) {
        calls += "deleteHoliday($holidayId)"
        changeFailure?.let { throw it }
    }
}

/** A broadcast repository that answers what the test tells it to and remembers what it was asked. */
class ScriptedBroadcastRepository : BroadcastRepository {

    val calls = mutableListOf<String>()
    val sentNotifications = mutableListOf<NotificationDraft>()
    val sentEmails = mutableListOf<EmailDraft>()
    val emailQueries = mutableListOf<SentEmailQuery>()
    val searches = mutableListOf<String?>()

    var roleRows: suspend () -> List<RoleTemplate> = { emptyList() }
    var siteRows: suspend () -> List<BroadcastOption> = { emptyList() }
    var supervisorRows: suspend () -> List<BroadcastOption> = { emptyList() }
    var employeeRows: suspend () -> List<BroadcastOption> = { emptyList() }
    var notificationRows: List<SentNotification> = emptyList()
    var emailRows: (SentEmailQuery) -> List<SentEmail> = { emptyList() }

    /** Thrown by every send while set. */
    var changeFailure: Exception? = null

    private fun change(call: String) {
        calls += call
        changeFailure?.let { throw it }
    }

    override suspend fun roles(): List<RoleTemplate> {
        calls += "roles"
        return roleRows()
    }

    override suspend fun sites(): List<BroadcastOption> {
        calls += "sites"
        return siteRows()
    }

    override suspend fun supervisors(): List<BroadcastOption> {
        calls += "supervisors"
        return supervisorRows()
    }

    override suspend fun employees(activeOnly: Boolean): List<BroadcastOption> {
        calls += if (activeOnly) "activeEmployees" else "employees"
        return employeeRows()
    }

    override suspend fun notifications(page: Int, pageSize: Int, search: String?): Page<SentNotification> {
        calls += "notifications($page)"
        searches += search
        return Page(notificationRows.drop((page - 1) * pageSize).take(pageSize), total = notificationRows.size)
    }

    override suspend fun sendNotification(draft: NotificationDraft) {
        change("sendNotification")
        sentNotifications += draft
    }

    override suspend fun resendNotification(notificationId: String) = change("resendNotification($notificationId)")

    override suspend fun emails(page: Int, pageSize: Int, query: SentEmailQuery): Page<SentEmail> {
        calls += "emails($page)"
        emailQueries += query
        val all = emailRows(query)
        return Page(all.drop((page - 1) * pageSize).take(pageSize), total = all.size)
    }

    override suspend fun sendEmail(draft: EmailDraft) {
        change("sendEmail")
        sentEmails += draft
    }
}

/** A company settings server that answers what the test tells it to and remembers what it was asked. */
class ScriptedCompanySettingsRepository : CompanySettingsRepository {

    val calls = mutableListOf<String>()
    val savedCompany = mutableListOf<CompanySettingsDraft>()
    val savedCommon = mutableListOf<CommonSettingsDraft>()
    val savedSelfie = mutableListOf<SelfieReminderConfiguration>()

    var company: suspend () -> CompanySettings = { CompanySettings() }
    var common: suspend () -> CommonSettings = { CommonSettings() }
    var selfie: suspend () -> SelfieReminderConfiguration = { SelfieReminderConfiguration() }
    var siteRows: suspend () -> List<SiteOption> = { emptyList() }

    /** Thrown by every save while set. */
    var changeFailure: Exception? = null

    override suspend fun companySettings(): CompanySettings {
        calls += "companySettings"
        return company()
    }

    override suspend fun saveCompanySettings(draft: CompanySettingsDraft) {
        calls += "saveCompanySettings"
        changeFailure?.let { throw it }
        savedCompany += draft
    }

    override suspend fun commonSettings(): CommonSettings {
        calls += "commonSettings"
        return common()
    }

    override suspend fun saveCommonSettings(draft: CommonSettingsDraft) {
        calls += "saveCommonSettings"
        changeFailure?.let { throw it }
        savedCommon += draft
    }

    override suspend fun selfieReminders(): SelfieReminderConfiguration {
        calls += "selfieReminders"
        return selfie()
    }

    override suspend fun saveSelfieReminders(configuration: SelfieReminderConfiguration) {
        calls += "saveSelfieReminders"
        changeFailure?.let { throw it }
        savedSelfie += configuration
    }

    override suspend fun sites(): List<SiteOption> {
        calls += "sites"
        return siteRows()
    }
}

/** A leave policy server that answers what the test tells it to and remembers what it was asked. */
class ScriptedCompanyLeavePolicyRepository : CompanyLeavePolicyRepository {

    val calls = mutableListOf<String>()
    val queries = mutableListOf<LeavePolicyQuery>()
    val addedPolicies = mutableListOf<CompanyLeavePolicyDraft>()
    val addedTypes = mutableListOf<CompanyLeaveTypeDraft>()
    val updatedTypes = mutableListOf<Pair<String, CompanyLeaveTypeDraft>>()

    var rows: List<CompanyLeavePolicy> = emptyList()
    var types: suspend (String) -> List<CompanyLeaveType> = { emptyList() }
    var yearIsFree: (LeaveYearType, LeavePolicyAudience) -> Boolean = { _, _ -> true }

    /** Thrown by every change while set. */
    var changeFailure: Exception? = null

    private fun change(call: String) {
        calls += call
        changeFailure?.let { throw it }
    }

    override suspend fun policies(page: Int, pageSize: Int, query: LeavePolicyQuery): Page<CompanyLeavePolicy> {
        calls += "policies($page)"
        queries += query
        return Page(rows.drop((page - 1) * pageSize).take(pageSize), total = rows.size)
    }

    override suspend fun leaveTypes(policyId: String): List<CompanyLeaveType> {
        calls += "leaveTypes($policyId)"
        return types(policyId)
    }

    override suspend fun canAddPolicy(yearType: LeaveYearType, audience: LeavePolicyAudience): Boolean {
        calls += "canAddPolicy(${yearType.code},${audience.code})"
        return yearIsFree(yearType, audience)
    }

    override suspend fun addPolicy(draft: CompanyLeavePolicyDraft) {
        change("addPolicy")
        addedPolicies += draft
    }

    override suspend fun addLeaveType(draft: CompanyLeaveTypeDraft, policyId: String) {
        change("addLeaveType($policyId)")
        addedTypes += draft
    }

    override suspend fun updateLeaveType(draft: CompanyLeaveTypeDraft, leaveTypeId: String) {
        change("updateLeaveType($leaveTypeId)")
        updatedTypes += leaveTypeId to draft
    }

    override suspend fun toggleLeaveTypeStatus(leaveTypeId: String) = change("toggleLeaveTypeStatus($leaveTypeId)")
}
