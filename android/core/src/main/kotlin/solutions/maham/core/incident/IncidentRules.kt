package solutions.maham.core.incident

import java.time.LocalDate
import kotlin.time.Instant
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.EmployeeOption
import solutions.maham.core.model.IncidentReport
import solutions.maham.core.model.IncidentResponseEntry
import solutions.maham.core.model.Permission
import solutions.maham.core.model.SiteOption
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionEndListener

/*
 * Who may see and do what with incident reports, and how a report's state reads. The rules are
 * those of the Flutter screens (`incident_report_response_data.dart`, the list and the item
 * widget); where the server is stricter it answers with its own message.
 */

/** A step of an answer, and the state of each side: the server's `IncidentActionStatus`. */
enum class IncidentAction(val value: String) {
    PENDING("pending"),
    UNDER_INVESTIGATION("underInvestigation"),
    CLOSE("close");

    companion object {
        /** Read loosely: case, spaces, dashes and underscores do not matter; `closed` is [CLOSE]. */
        fun of(raw: String?): IncidentAction? = when (normalized(raw)) {
            "pending" -> PENDING
            "underinvestigation" -> UNDER_INVESTIGATION
            "close", "closed" -> CLOSE
            else -> null
        }
    }
}

internal fun normalized(raw: String?): String = raw.orEmpty().replace(Regex("[\\s_-]"), "").lowercase()

/** How a state text reads, including the two the server's older records also use. */
enum class IncidentStatusKind { PENDING, UNDER_INVESTIGATION, CLOSE, REJECTED, RESOLVED, OTHER }

/**
 * A state as a chip shows it: one of the known ones, or [raw] with its first letter in capitals.
 * An empty state is pending.
 */
data class IncidentStatusView(val kind: IncidentStatusKind, val raw: String) {
    companion object {
        fun of(raw: String?): IncidentStatusView {
            val kind = when (normalized(raw)) {
                "", "pending" -> IncidentStatusKind.PENDING
                "underinvestigation" -> IncidentStatusKind.UNDER_INVESTIGATION
                "close", "closed" -> IncidentStatusKind.CLOSE
                "rejected" -> IncidentStatusKind.REJECTED
                "resolved" -> IncidentStatusKind.RESOLVED
                else -> IncidentStatusKind.OTHER
            }
            return IncidentStatusView(kind, raw.orEmpty().replaceFirstChar { it.uppercase() })
        }
    }
}

private fun key(value: String?): String = value.orEmpty().trim().lowercase()

private fun nonEmpty(value: String?): String? = value?.trim()?.takeIf { it.isNotEmpty() }

private val byCreation = compareBy<IncidentResponseEntry> { it.createdAt?.toEpochMilliseconds() ?: 0L }

// The last of the newest, as the Flutter model sorts by creation and takes the last.
private fun List<IncidentResponseEntry>.latest(): IncidentResponseEntry? = sortedWith(byCreation).lastOrNull()

private fun IncidentResponseEntry?.hasContent(): Boolean {
    if (this == null) return false
    val action = key(action)
    return (action.isNotEmpty() && action != IncidentAction.PENDING.value) || !response.isNullOrBlank() || document.isNotEmpty()
}

val IncidentReport.attachmentCount: Int
    get() = document.size

val IncidentReport.isAssignedToSiteManagement: Boolean
    get() = assignType == AccountType.SITE_MANAGEMENT.value

/** The site side has a state of its own unless Site Management wrote the report itself. */
val IncidentReport.showsSiteStatus: Boolean
    get() = createdByType != AccountType.SITE_MANAGEMENT.value

val IncidentReport.isAlreadyAssigned: Boolean
    get() = assignedTo.isNotEmpty() || !assignedToRoleId.isNullOrBlank()

/** Assigned to the user themselves, or to their role when no member was picked. */
fun IncidentReport.isAssignedTo(userId: String?, roleId: String?): Boolean {
    val user = userId?.trim().orEmpty()
    if (user.isNotEmpty() && user in assignedTo) return true
    val role = roleId?.trim().orEmpty()
    val assignedRole = assignedToRoleId?.trim().orEmpty()
    return assignedTo.isEmpty() && role.isNotEmpty() && assignedRole.isNotEmpty() && role == assignedRole
}

val IncidentReport.isCompanyResponseClosed: Boolean
    get() = key(companyResponse.lastOrNull()?.action) == IncidentAction.CLOSE.value || key(status) == IncidentAction.CLOSE.value

val IncidentReport.isSiteResponseClosed: Boolean
    get() = key(siteResponse.lastOrNull()?.action) == IncidentAction.CLOSE.value || key(siteStatus) == IncidentAction.CLOSE.value

/** The site side may no longer answer once the company has closed the report or answered it with more than "under investigation". */
val IncidentReport.hasCompanyTakenAction: Boolean
    get() {
        val underInvestigation = IncidentAction.UNDER_INVESTIGATION.value.lowercase()
        companyResponse.lastOrNull()?.let { last ->
            val action = key(last.action)
            if (action == IncidentAction.CLOSE.value) return true
            if (action == underInvestigation) return false
            val blocking = action.isNotEmpty() && action != IncidentAction.PENDING.value && action != OPEN
            val hasContent = !last.response.isNullOrBlank() || last.document.isNotEmpty()
            if (blocking || hasContent) return true
        }
        val reportStatus = key(status)
        if (reportStatus == IncidentAction.CLOSE.value) return true
        if (reportStatus == underInvestigation) return false
        return reportStatus.isNotEmpty() && reportStatus != IncidentAction.PENDING.value && reportStatus != OPEN
    }

private const val OPEN = "open"

val IncidentReport.hasLatestCompanyResponse: Boolean
    get() = companyResponse.latest().hasContent()

val IncidentReport.hasLatestSiteResponse: Boolean
    get() = siteResponse.latest().hasContent()

/** The latest site answer's state, then the stored site state; empty is pending. */
val IncidentReport.resolvedSiteStatus: String
    get() = nonEmpty(siteResponse.latest()?.action) ?: nonEmpty(siteStatus) ?: IncidentAction.PENDING.value

/**
 * The company side's state. While the report is assigned to Site Management and the company
 * has not answered, Site Management's answer shows here.
 */
val IncidentReport.resolvedCompanyStatus: String
    get() {
        nonEmpty(companyResponse.latest()?.action)?.let { return it }
        if (isAssignedToSiteManagement) {
            val siteAction = nonEmpty(siteResponse.latest()?.action) ?: nonEmpty(siteStatus)
            if (siteAction != null && siteAction.lowercase() != IncidentAction.PENDING.value) return siteAction
        }
        return nonEmpty(status) ?: IncidentAction.PENDING.value
    }

/** The answers worth showing, newest first. */
val IncidentReport.visibleCompanyResponses: List<IncidentResponseEntry>
    get() = companyResponse.filter { it.hasVisibleContent }.sortedWith(byCreation.reversed())

val IncidentReport.visibleSiteResponses: List<IncidentResponseEntry>
    get() = siteResponse.filter { it.hasVisibleContent }.sortedWith(byCreation.reversed())

/** The company side has answered with a state past "pending": its form then changes the answer. */
val IncidentReport.isCompanyResponseEdit: Boolean
    get() = normalized(companyResponse.lastOrNull()?.action).let { it.isNotEmpty() && it != "pending" }

val IncidentReport.isSiteResponseEdit: Boolean
    get() = normalized(siteResponse.lastOrNull()?.action).let { it.isNotEmpty() && it != "pending" }

/** When it happened; a report written before the moment was asked for, when it was written. */
val IncidentReport.occurredAt: Instant?
    get() = incidentDate ?: createdAt

/** The position of the report as text: from its stored point, else from the members the app sent. */
val IncidentReport.resolvedLatitude: String?
    get() = location?.latitude?.toString() ?: latitude

val IncidentReport.resolvedLongitude: String?
    get() = location?.longitude?.toString() ?: longitude

/** The site supervisors of the report: those listed, else the one who wrote it or whose site it is. */
val IncidentReport.supervisorNames: List<String>
    get() = (siteSupervisors.ifEmpty { listOfNotNull(siteSupervisorId) }).mapNotNull { it.name?.trim()?.takeIf(String::isNotEmpty) }

/** Whom a report is assigned to, in the parts the app puts into words. */
sealed interface IncidentAssigneeLabel {
    /** Site Management, with the names of its people when known. */
    data class SiteManagement(val names: String) : IncidentAssigneeLabel

    /** A role and its members, as "role - names", or the one of them that is known. */
    data class Named(val text: String) : IncidentAssigneeLabel

    data object Nobody : IncidentAssigneeLabel

    companion object {
        fun of(report: IncidentReport): IncidentAssigneeLabel {
            val names = report.assignedToUsers.mapNotNull { it.name?.trim()?.takeIf(String::isNotEmpty) }.joinToString(", ")
            if (report.isAssignedToSiteManagement) return SiteManagement(names)
            val role = report.assignedToRoleData?.roleName?.trim().orEmpty()
            return when {
                role.isNotEmpty() && names.isNotEmpty() -> Named("$role - $names")
                role.isNotEmpty() -> Named(role)
                names.isNotEmpty() -> Named(names)
                else -> Nobody
            }
        }
    }
}

/** Whose reports a tab lists: the `reportType`, the account type of the writers. */
enum class IncidentReportTab(val reportType: Int) {
    SITE_MANAGEMENT(AccountType.SITE_MANAGEMENT.value),
    SITE_SUPERVISOR(AccountType.SITE_SUPERVISOR.value),
    EMPLOYEE(AccountType.GUARD.value),
}

/** The signed-in user as the incident report rules need them. */
data class IncidentViewer(val access: Access, val userId: String?, val roleId: String?) {
    val accountType: AccountType?
        get() = access.accountType

    val isGuard: Boolean
        get() = accountType == AccountType.GUARD

    val isSiteSupervisor: Boolean
        get() = accountType == AccountType.SITE_SUPERVISOR

    val isCompany: Boolean
        get() = accountType == AccountType.COMPANY

    val isCompanyRole: Boolean
        get() = accountType == AccountType.COMPANY_ROLE

    val isCompanyView: Boolean
        get() = isCompany || isCompanyRole

    /** The site side: a site supervisor, or Site Management. */
    val isSiteUser: Boolean
        get() = isSiteSupervisor || accountType == AccountType.SITE_MANAGEMENT

    /** A company role needs `incident_report_list`. */
    val canView: Boolean
        get() = access.allows(Permission.INCIDENT_REPORT_LIST)

    /** The tabs of the list: three for the company side, two for a site supervisor, none for a guard. */
    val tabs: List<IncidentReportTab>
        get() = when {
            isCompanyView -> IncidentReportTab.entries
            isSiteSupervisor -> listOf(IncidentReportTab.SITE_SUPERVISOR, IncidentReportTab.EMPLOYEE)
            else -> emptyList()
        }

    /** The export is the company's and a site supervisor's. */
    val canExport: Boolean
        get() = isCompany || isSiteSupervisor

    val showsSearchAndFilter: Boolean
        get() = isCompanyView || isSiteSupervisor

    /** The company and a site supervisor answer reports; a role with `incident_report_add_edit_responce`. */
    val answersReports: Boolean
        get() = isCompany || isSiteSupervisor || (isCompanyRole && access.allows(Permission.INCIDENT_REPORT_ADD_EDIT_RESPONSE))

    /** The company assigns reports; a role with `incident_report_assign`. */
    val assignsReports: Boolean
        get() = isCompany || (isCompanyRole && access.allows(Permission.INCIDENT_REPORT_ASSIGN))

    /** The company reads the assignment history; a role with `incident_report_history`. */
    val readsHistory: Boolean
        get() = isCompany || (isCompanyRole && access.allows(Permission.INCIDENT_REPORT_HISTORY))

    /** The report form asks a site supervisor for the site of the report. */
    val picksSite: Boolean
        get() = isSiteSupervisor

    /** The details show the company side who wrote the report and where. */
    val seesReporter: Boolean
        get() = isCompanyView
}

/** What a card of the list offers for one report. */
data class IncidentCardActions(
    val canEditOrDelete: Boolean,
    val canRespond: Boolean,
    val responseIsUpdate: Boolean,
    val canAssign: Boolean,
    val canReadHistory: Boolean,
)

/**
 * What an incident report list is on one tab, and what its viewer may do there.
 *
 * @property fixedSiteId the site the list was opened for from a site's screen.
 */
data class IncidentListSpec(val viewer: IncidentViewer, val tab: IncidentReportTab?, val fixedSiteId: String? = null) {

    /** The tab's writers: the chosen tab, else a site supervisor's own, else Site Management's. */
    val effectiveTab: IncidentReportTab
        get() = tab ?: if (viewer.isSiteSupervisor) IncidentReportTab.SITE_SUPERVISOR else IncidentReportTab.SITE_MANAGEMENT

    val isEmployeeTab: Boolean
        get() = effectiveTab == IncidentReportTab.EMPLOYEE

    /** "Add" for a guard, and for a site supervisor on their own reports. */
    val canAdd: Boolean
        get() = viewer.isGuard || (viewer.isSiteSupervisor && effectiveTab == IncidentReportTab.SITE_SUPERVISOR)

    val showsSiteFilter: Boolean
        get() = viewer.accountType?.showsSiteFilterInLists == true && !isEmployeeTab && fixedSiteId == null

    val showsEmployeeFilter: Boolean
        get() = isEmployeeTab

    /** The company side reads only its own state on Site Management's reports. */
    val showsOnlyCompanyStatus: Boolean
        get() = viewer.isCompanyView && effectiveTab == IncidentReportTab.SITE_MANAGEMENT

    private val isSiteReportList: Boolean
        get() = !isEmployeeTab

    fun actionsFor(report: IncidentReport): IncidentCardActions {
        val ownReports = viewer.isGuard || (viewer.isSiteSupervisor && effectiveTab == IncidentReportTab.SITE_SUPERVISOR)
        val isSiteUser = viewer.isSiteUser
        val mayAnswer = !viewer.isCompanyRole || viewer.access.allows(Permission.INCIDENT_REPORT_ADD_EDIT_RESPONSE)
        val mayAssign = !viewer.isCompanyRole || viewer.access.allows(Permission.INCIDENT_REPORT_ASSIGN)
        val assignedToThisSiteManagement = viewer.accountType == AccountType.SITE_MANAGEMENT &&
            report.isAssignedToSiteManagement && report.isAssignedTo(viewer.userId, viewer.roleId)
        val showsResponseActions = !(isSiteUser && isSiteReportList)
        val respondsAsAssignee = isSiteUser || !report.isAlreadyAssigned || report.isAssignedTo(viewer.userId, viewer.roleId)
        val canManageResponse = !report.isCompanyResponseClosed &&
            !(isSiteUser && report.hasCompanyTakenAction) &&
            !(if (isSiteUser) report.isSiteResponseClosed else report.isCompanyResponseClosed) &&
            (respondsAsAssignee || assignedToThisSiteManagement)
        val canRespond = mayAnswer && canManageResponse &&
            (showsResponseActions || assignedToThisSiteManagement) &&
            (viewer.answersReports || assignedToThisSiteManagement)
        val canAssign = mayAssign && !isSiteUser && !report.isAlreadyAssigned && !report.isCompanyResponseClosed && viewer.assignsReports
        val readsHistory = viewer.readsHistory || (isSiteUser && isEmployeeTab)
        return IncidentCardActions(
            canEditOrDelete = ownReports,
            canRespond = !ownReports && canRespond,
            responseIsUpdate = if (isSiteUser) report.hasLatestSiteResponse else report.hasLatestCompanyResponse,
            canAssign = !ownReports && canAssign,
            canReadHistory = !ownReports && readsHistory,
        )
    }

    /** The page query: everything for the company side and a site supervisor, the site only for a guard. */
    fun query(search: String, filter: IncidentFilter): IncidentListQuery {
        if (!viewer.showsSearchAndFilter) return IncidentListQuery(siteId = fixedSiteId)
        return filtered(search, filter)
    }

    /** The export always names the tab. */
    fun exportQuery(search: String, filter: IncidentFilter): IncidentListQuery = filtered(search, filter)

    private fun filtered(search: String, filter: IncidentFilter) = IncidentListQuery(
        reportType = effectiveTab.reportType,
        search = search.trim().takeIf { it.isNotEmpty() },
        status = filter.status?.value,
        siteId = if (!isEmployeeTab || fixedSiteId != null) fixedSiteId ?: filter.site?.id else null,
        guardId = if (isEmployeeTab) filter.employee?.id else null,
        fromDate = filter.fromDate,
        toDate = filter.toDate,
    )
}

/** The filter of the incident report list. The days narrow when the report was made. */
data class IncidentFilter(
    val status: IncidentAction? = null,
    val site: SiteOption? = null,
    val employee: EmployeeOption? = null,
    val fromDate: LocalDate? = null,
    val toDate: LocalDate? = null,
) {
    val isApplied: Boolean
        get() = status != null || site != null || employee != null || fromDate != null || toDate != null

    /** Moving to the employees' tab drops the site, any other tab the employee. */
    fun forTab(tab: IncidentReportTab, siteIsFixed: Boolean): IncidentFilter = when {
        tab == IncidentReportTab.EMPLOYEE -> if (siteIsFixed) this else copy(site = null)
        else -> copy(employee = null)
    }

    fun withFromDate(date: LocalDate?): IncidentFilter =
        copy(fromDate = date, toDate = toDate?.takeUnless { date != null && it.isBefore(date) })

    fun withToDate(date: LocalDate?): IncidentFilter =
        copy(toDate = date, fromDate = fromDate?.takeUnless { date != null && it.isAfter(date) })

    companion object {
        /** The filter reaches two years back from the company's today, and no further ahead. */
        const val YEARS_BACK = 2L

        /** The employees the filter offers: those with both a name and an email. */
        fun employeesOf(all: List<EmployeeOption>): List<EmployeeOption> =
            all.filter { !it.name.isNullOrBlank() && !it.email.isNullOrBlank() }
    }
}

/**
 * What the incident report list and its export ask for (`GET incident-report/list-incident-reports`,
 * `incident-report/export-incident-reports`).
 *
 * @property status the company side's state, as the server spells it.
 */
data class IncidentListQuery(
    val reportType: Int? = null,
    val search: String? = null,
    val status: String? = null,
    val siteId: String? = null,
    val guardId: String? = null,
    val fromDate: LocalDate? = null,
    val toDate: LocalDate? = null,
)

/**
 * The reports the list handed to the screens above it, so that one shows at once while it is
 * read again; and a counter the list follows to load again after a change elsewhere.
 */
class IncidentReportRecords : SessionEndListener {

    @Volatile
    private var rows: List<IncidentReport> = emptyList()

    private val changes = MutableStateFlow(0)

    /** Raised by one after every added, changed, answered, assigned or deleted report. */
    val version: StateFlow<Int> = changes.asStateFlow()

    fun remember(report: IncidentReport) {
        val id = report.id ?: return
        rows = listOf(report) + rows.filterNot { it.id == id }.take(KEPT - 1)
    }

    fun report(id: String): IncidentReport? = rows.firstOrNull { it.id == id }

    fun markChanged() = changes.update { it + 1 }

    override suspend fun onSessionEnded() {
        rows = emptyList()
    }

    private companion object {
        const val KEPT = 20
    }
}
