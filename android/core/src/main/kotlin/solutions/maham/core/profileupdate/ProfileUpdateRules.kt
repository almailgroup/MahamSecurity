package solutions.maham.core.profileupdate

import java.time.LocalDate
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Permission
import solutions.maham.core.model.ProfileUpdateRequest
import solutions.maham.core.model.ProfileUpdateStatus
import solutions.maham.core.model.SiteOption
import solutions.maham.core.session.Access

/**
 * What the signed-in user may do with employees' profile update requests: the company, its
 * roles and a site supervisor review them. A company role needs `view_request_profile_list` to
 * see them and `request_profile_status_action` to decide.
 */
data class ProfileUpdateRights(val accountType: AccountType?, val canView: Boolean, val canDecide: Boolean) {

    private val isCompanyActor: Boolean
        get() = accountType == AccountType.COMPANY || accountType == AccountType.COMPANY_ROLE

    /** Only the company and its roles narrow the list to one site. */
    val filtersBySite: Boolean
        get() = isCompanyActor

    /**
     * Whether the viewer may approve or reject [request] now: the company side while its own step
     * waits, a site supervisor while the site step waits, as the Flutter screen decides it.
     */
    fun canAct(request: ProfileUpdateRequest): Boolean {
        if (!canDecide) return false
        val companyPending = request.companyStatus == null || request.companyStatus == ProfileUpdateStatus.PENDING.value
        return when {
            isCompanyActor -> companyPending
            accountType == AccountType.SITE_SUPERVISOR ->
                request.siteStatus == ProfileUpdateStatus.PENDING.value || request.companyStatus == null
            else -> false
        }
    }

    companion object {
        fun of(access: Access) = ProfileUpdateRights(
            accountType = access.accountType,
            canView = access.allows(Permission.PROFILE_UPDATE_REQUEST_LIST),
            canDecide = access.allows(Permission.PROFILE_UPDATE_REQUEST_MANAGE),
        )
    }
}

/**
 * How the list is narrowed. The server answers the company only requests the site has passed on,
 * so the site step is "approved" or "escalated".
 *
 * @property companyStatus pending, approved or rejected; null for every one.
 * @property siteStatus approved or escalated; null for both.
 */
data class ProfileUpdateFilter(
    val companyStatus: ProfileUpdateStatus? = null,
    val siteStatus: ProfileUpdateStatus? = null,
    val site: SiteOption? = null,
    val fromDate: LocalDate? = null,
    val toDate: LocalDate? = null,
) {
    val isApplied: Boolean
        get() = companyStatus != null || siteStatus != null || site != null || fromDate != null || toDate != null

    /** The viewer's own step: the site's for a site supervisor, the company's for everybody else. */
    fun ownStatus(viewer: AccountType?): ProfileUpdateStatus? = if (viewer == AccountType.SITE_SUPERVISOR) siteStatus else companyStatus

    companion object {
        /** What waits for [viewer]: the viewer's own step still pending, as the dashboard counts it. */
        fun pendingFor(viewer: AccountType?): ProfileUpdateFilter =
            if (viewer == AccountType.SITE_SUPERVISOR) {
                ProfileUpdateFilter(siteStatus = ProfileUpdateStatus.PENDING)
            } else {
                ProfileUpdateFilter(companyStatus = ProfileUpdateStatus.PENDING)
            }

        /** The first day the date filter offers: the first of January five years back, as in the Flutter filter. */
        fun earliestDay(today: LocalDate): LocalDate = LocalDate.of(today.year - 5, 1, 1)

        val COMPANY_STATUSES = listOf(ProfileUpdateStatus.PENDING, ProfileUpdateStatus.APPROVED, ProfileUpdateStatus.REJECTED)
        val SITE_STATUSES = listOf(ProfileUpdateStatus.APPROVED, ProfileUpdateStatus.ESCALATED)
    }
}

/** @property search matched by the server against the employee's name. */
data class ProfileUpdateQuery(val search: String? = null, val filter: ProfileUpdateFilter = ProfileUpdateFilter())

/** Why a rejection reason is refused. */
enum class RejectionReasonError { REQUIRED, TOO_SHORT }

object ProfileUpdateReasons {
    /** The server takes at least this many characters, and at most [MAX_LENGTH]. */
    const val MIN_LENGTH = 10
    const val MAX_LENGTH = 250

    /** The check of the Flutter sheet, on the trimmed reason. */
    fun check(reason: String): RejectionReasonError? {
        val trimmed = reason.trim()
        return when {
            trimmed.isEmpty() -> RejectionReasonError.REQUIRED
            trimmed.length < MIN_LENGTH -> RejectionReasonError.TOO_SHORT
            else -> null
        }
    }
}
