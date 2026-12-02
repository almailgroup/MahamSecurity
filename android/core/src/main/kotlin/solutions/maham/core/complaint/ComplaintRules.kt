package solutions.maham.core.complaint

import java.time.LocalDate
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Complaint
import solutions.maham.core.model.ComplaintReviewStatus
import solutions.maham.core.model.ComplaintStatus
import solutions.maham.core.model.Permission
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionEndListener

/*
 * Who may see and do what with complaints. The rules are those of the Flutter complaint
 * screens (`complaint_flow.dart`, the list, the details and the item widget); where the
 * server is stricter it answers with its own message.
 */

/** Whose complaints a list holds: the server's `ComplainType`. */
enum class ComplaintType(val value: Int) {
    EMPLOYEE(1),

    /** Formerly stored as "site". */
    SITE_MANAGEMENT(2),
    SITE_SUPERVISOR(3);

    companion object {
        fun of(value: Int?): ComplaintType? = entries.firstOrNull { it.value == value }
    }
}

/** How urgent a complaint is; a complaint without one is [MEDIUM]. */
enum class ComplaintPriority(val value: Int) {
    LOW(1),
    MEDIUM(2),
    HIGH(3),
    URGENT(4);

    companion object {
        fun of(value: Int?): ComplaintPriority = entries.firstOrNull { it.value == value } ?: MEDIUM
    }
}

/** Whom a complaint is handed to: the server's `ComplainAssignType`, the account type of the assignee. */
enum class ComplaintAssignType(val value: Int) {
    ROLE(AccountType.COMPANY_ROLE.value),
    SITE_MANAGEMENT(AccountType.SITE_MANAGEMENT.value),
    SITE_SUPERVISOR(AccountType.SITE_SUPERVISOR.value),
}

/** A step of a complaint's history: the server's `ComplainHistoryAction`. */
enum class ComplaintHistoryAction(val key: String) {
    COMPLAINT_CREATED("COMPLAINT_CREATED"),
    COMPLAINT_UPDATED("COMPLAINT_UPDATED"),
    COMPLAINT_DELETED("COMPLAINT_DELETED"),
    STATUS_CHANGED("STATUS_CHANGED"),
    REPLY_ADDED("REPLY_ADDED"),
    REPLY_AND_STATUS_CHANGED("REPLY_AND_STATUS_CHANGED"),
    AUTO_ESCALATED_TO_COMPANY("AUTO_ESCALATED_TO_COMPANY"),
    APPROVED("APPROVED"),
    ASSIGNED("ASSIGNED"),
    REASSIGNED("REASSIGNED"),
    ESCALATED("ESCALATED"),
    CLOSED("CLOSED");

    /** The Flutter timeline names only the first seven; the others keep the server's word. */
    val hasOwnTitle: Boolean
        get() = ordinal <= AUTO_ESCALATED_TO_COMPANY.ordinal

    companion object {
        fun of(raw: String?): ComplaintHistoryAction? {
            val key = raw?.trim()?.uppercase() ?: return null
            return entries.firstOrNull { it.key == key }
        }
    }
}

/** Where a complaint's review stands; a complaint without one is still waiting for review. */
val Complaint.review: ComplaintReviewStatus
    get() = reviewStatus ?: ComplaintReviewStatus.PENDING_REVIEW

/** Approved or escalated: the complaint has gone past the company's review. */
val Complaint.isPostApproval: Boolean
    get() = review == ComplaintReviewStatus.APPROVED || review == ComplaintReviewStatus.ESCALATED

val Complaint.hasAssignment: Boolean
    get() = !assignToRoleId.isNullOrEmpty() || !assignToSiteManagementId.isNullOrEmpty() ||
        !assignToSiteSupervisorId.isNullOrEmpty() || !assignToSiteId.isNullOrEmpty()

/** The company only reads a complaint that is waiting, approved, or escalated with an assignee. */
val Complaint.isCompanyViewOnly: Boolean
    get() = when (review) {
        ComplaintReviewStatus.PENDING_REVIEW, ComplaintReviewStatus.APPROVED -> true
        ComplaintReviewStatus.ESCALATED -> hasAssignment
    }

/** The signed-in user as the complaint rules need them. */
data class ComplaintViewer(val access: Access) {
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

    /** A company role needs `complaint_list` for any complaint screen. */
    val canView: Boolean
        get() = access.allows(Permission.COMPLAINT_LIST)

    /** A company role needs `complaint_view_details` to open one. */
    val canViewDetails: Boolean
        get() = access.allows(Permission.COMPLAINT_VIEW_DETAILS)

    /** The company and its roles see whom a complaint is assigned to. */
    val seesAssignee: Boolean
        get() = isCompany || isCompanyRole

    /** Whether "reply" (change the status, answer, attach files) is offered for [complaint]. */
    fun canReply(complaint: Complaint): Boolean {
        if (complaint.status == ComplaintStatus.RESOLVED || complaint.status == ComplaintStatus.CLOSED) return false
        if (complaint.review == ComplaintReviewStatus.PENDING_REVIEW) return false
        return when (accountType) {
            AccountType.COMPANY -> !complaint.isCompanyViewOnly
            AccountType.COMPANY_ROLE -> access.allows(Permission.COMPLAINT_REPLY) && complaint.isPostApproval
            AccountType.SITE_SUPERVISOR -> !complaint.assignToSiteSupervisorId.isNullOrEmpty() && complaint.isPostApproval
            else -> false
        }
    }

    /**
     * Whether "approve" (or "assign" again) is offered: the company while the complaint waits
     * or was escalated, a role whenever the server says it may.
     */
    fun canApprove(complaint: Complaint): Boolean = when (accountType) {
        AccountType.COMPANY -> complaint.canApprove == true &&
            (complaint.review == ComplaintReviewStatus.PENDING_REVIEW || complaint.review == ComplaintReviewStatus.ESCALATED)
        AccountType.COMPANY_ROLE -> complaint.canApprove == true
        else -> false
    }

    /** A role, and the company for an escalated complaint, assign again instead of approving. */
    fun reassigns(complaint: Complaint): Boolean =
        isCompanyRole || (isCompany && complaint.review == ComplaintReviewStatus.ESCALATED)
}

/**
 * What a complaint list is: whose complaints, which ones, and what its viewer may do there.
 * Built from the route the list was opened with (the Flutter `ComplaintListArgument`).
 *
 * @property complainType the list's type from the route, or null for a guard's own list.
 * @property fixedSiteId the site the list was opened for from a site's screen.
 */
data class ComplaintListSpec(
    val viewer: ComplaintViewer,
    val complainType: ComplaintType?,
    val creatorUserType: Int? = null,
    val listScope: String? = null,
    val fixedSiteId: String? = null,
) {
    /** The type the list shows: the route's, else the site supervisor's own, else site management. */
    val effectiveType: ComplaintType
        get() = complainType ?: if (viewer.isSiteSupervisor) ComplaintType.SITE_SUPERVISOR else ComplaintType.SITE_MANAGEMENT

    /** What is asked for as `complainType`: nothing for a guard, who sees their own. */
    val requestType: ComplaintType?
        get() = when (viewer.accountType) {
            AccountType.GUARD -> null
            AccountType.COMPANY, AccountType.COMPANY_ROLE, AccountType.SITE_SUPERVISOR -> effectiveType
            else -> ComplaintType.EMPLOYEE
        }

    /** The account type of whoever made the complaints, as the list asks for it. */
    val requestCreatorUserType: Int?
        get() {
            creatorUserType?.let { return it }
            if (listScope == SCOPE_OWN || listScope == SCOPE_ASSIGNED) return null
            return when (requestType) {
                ComplaintType.SITE_SUPERVISOR -> AccountType.SITE_SUPERVISOR.value
                ComplaintType.SITE_MANAGEMENT -> AccountType.SITE_MANAGEMENT.value
                else -> null
            }
        }

    /** The site sent with the list: none for site supervisors' complaints, nor for employees' unless the list is for one site. */
    fun requestSiteId(chosenSiteId: String?): String? = when {
        requestType == ComplaintType.SITE_SUPERVISOR -> null
        requestType == ComplaintType.EMPLOYEE && fixedSiteId == null -> null
        else -> fixedSiteId ?: chosenSiteId
    }

    /** A site supervisor's own complaints, which they write and change themselves. */
    val isOwnSupervisorList: Boolean
        get() = viewer.isSiteSupervisor && (listScope?.let { it == SCOPE_OWN } ?: (effectiveType == ComplaintType.SITE_SUPERVISOR))

    /** "Add" for a guard, and for a site supervisor on their own complaints. */
    val canAdd: Boolean
        get() = viewer.isGuard || isOwnSupervisorList

    /** The site filter is the company's and its roles', on site management complaints of all sites. */
    val showsSiteFilter: Boolean
        get() = viewer.accountType?.showsSiteFilterInLists == true && !viewer.isGuard &&
            effectiveType == ComplaintType.SITE_MANAGEMENT && fixedSiteId == null

    /** The writer changes or deletes their own complaint until the company has reviewed it. */
    fun canManage(complaint: Complaint): Boolean =
        complaint.reviewStatus == ComplaintReviewStatus.PENDING_REVIEW && (viewer.isGuard || isOwnSupervisorList)

    companion object {
        const val SCOPE_OWN = "own"
        const val SCOPE_ASSIGNED = "assigned"
    }
}

/**
 * The filter of a complaint list. The days narrow when the complaint was made.
 *
 * @property siteId with [siteLabel], the site management whose complaints are shown.
 */
data class ComplaintFilter(
    val status: ComplaintStatus? = null,
    val siteId: String? = null,
    val siteLabel: String? = null,
    val fromDate: LocalDate? = null,
    val toDate: LocalDate? = null,
) {
    val isApplied: Boolean
        get() = status != null || siteId != null || fromDate != null || toDate != null

    fun withFromDate(date: LocalDate?): ComplaintFilter =
        copy(fromDate = date, toDate = toDate?.takeUnless { date != null && it.isBefore(date) })

    fun withToDate(date: LocalDate?): ComplaintFilter =
        copy(toDate = date, fromDate = fromDate?.takeUnless { date != null && it.isAfter(date) })
}

/**
 * What a complaint list and its export ask for (`GET complain/get-complain`,
 * `complain/export-complain`).
 */
data class ComplaintListQuery(
    val search: String? = null,
    val status: ComplaintStatus? = null,
    val siteId: String? = null,
    val complainType: Int? = null,
    val creatorUserType: Int? = null,
    val listScope: String? = null,
    val fromDate: LocalDate? = null,
    val toDate: LocalDate? = null,
) {
    companion object {
        /**
         * The query of [spec] with [search] and [filter]. The search is sent trimmed and in lower
         * case, as the Flutter list does.
         */
        fun of(spec: ComplaintListSpec, search: String, filter: ComplaintFilter): ComplaintListQuery = ComplaintListQuery(
            search = search.trim().lowercase().takeIf { it.isNotEmpty() },
            status = filter.status,
            siteId = spec.requestSiteId(filter.siteId),
            complainType = spec.requestType?.value,
            creatorUserType = spec.requestCreatorUserType,
            listScope = spec.listScope,
            fromDate = filter.fromDate,
            toDate = filter.toDate,
        )
    }
}

/**
 * Whom a complaint is assigned to, in the parts the Flutter label is made of; the app puts
 * the words around them.
 */
sealed interface ComplaintAssigneeLabel {
    /** The server's own words. */
    data class Text(val text: String) : ComplaintAssigneeLabel

    /** Still in review: the role chosen when the complaint was made, else "Pending". */
    data class AwaitingReview(val roleName: String?) : ComplaintAssigneeLabel

    /** "Name (Role)", with the chosen members after a dash. */
    data class Role(val roleName: String, val memberNames: List<String>) : ComplaintAssigneeLabel

    data class SiteSupervisor(val name: String) : ComplaintAssigneeLabel

    data class SiteManagement(val name: String) : ComplaintAssigneeLabel

    /** Escalated without an assignee: it is with the company's management. */
    data object CompanyManagement : ComplaintAssigneeLabel

    data object Nobody : ComplaintAssigneeLabel

    companion object {
        fun of(complaint: Complaint): ComplaintAssigneeLabel {
            complaint.assignedTo?.trim()?.takeIf { it.isNotEmpty() }?.let { return Text(it) }
            if (complaint.review == ComplaintReviewStatus.PENDING_REVIEW) {
                return AwaitingReview(complaint.assignToRoleData?.roleName)
            }
            if (!complaint.isPostApproval) return Nobody
            complaint.assignToRoleData?.roleName?.takeIf { it.isNotEmpty() }?.let { roleName ->
                return Role(roleName, complaint.assignToUsersData.mapNotNull { it.name?.takeIf(String::isNotEmpty) })
            }
            complaint.assignToSiteSupervisorData?.name?.takeIf { it.isNotEmpty() }?.let { return SiteSupervisor(it) }
            (complaint.assignToSiteManagementData?.name ?: complaint.assignToSiteData?.name)?.takeIf { it.isNotEmpty() }
                ?.let { return SiteManagement(it) }
            return if (complaint.review == ComplaintReviewStatus.ESCALATED) CompanyManagement else Nobody
        }
    }
}

/**
 * The complaints the lists handed to the screens above them, so that one shows at once while
 * it is read again; and a counter the lists follow to load again after a change elsewhere.
 */
class ComplaintRecords : SessionEndListener {

    @Volatile
    private var rows: List<Complaint> = emptyList()

    private val changes = MutableStateFlow(0)

    /** Raised by one after every added, changed, answered, assigned or deleted complaint. */
    val version: StateFlow<Int> = changes.asStateFlow()

    fun remember(complaint: Complaint) {
        val id = complaint.id ?: return
        rows = listOf(complaint) + rows.filterNot { it.id == id }.take(KEPT - 1)
    }

    fun complaint(id: String): Complaint? = rows.firstOrNull { it.id == id }

    fun markChanged() = changes.update { it + 1 }

    override suspend fun onSessionEnded() {
        rows = emptyList()
    }

    private companion object {
        const val KEPT = 20
    }
}
