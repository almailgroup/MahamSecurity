package solutions.maham.core.accountdeletion

import solutions.maham.core.model.AccountDeleteRequest
import solutions.maham.core.model.AccountDeletionStatus
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Permission
import solutions.maham.core.session.Access

/** A reason a request carries, with what it is: the user's own, or why a step refused it. */
enum class AccountDeletionReasonKind { REQUESTED, SITE_REJECTED, COMPANY_REJECTED }

data class AccountDeletionReason(val kind: AccountDeletionReasonKind, val text: String)

/**
 * The account delete requests one list shows, and what the viewer may do with them, as the
 * Flutter list decides it.
 *
 * @property requesterType the account type of the requests listed, when the list was opened for
 *   one type; null for the site supervisor's list and a notification, which list every type.
 */
class AccountDeletionRules(private val access: Access, private val requesterType: Int?) {

    /** A company role needs `account_delete_req_list`; the server refuses the list otherwise. */
    val canView: Boolean
        get() = access.allows(Permission.ACCOUNT_DELETE_REQUEST_LIST)

    private val canDecide: Boolean
        get() = access.allows(Permission.ACCOUNT_DELETE_REQUEST_APPROVE_REJECT)

    /**
     * Whether the viewer may approve or reject [request] now: the company while its step is
     * pending; a company role likewise, for employees, site managements and site supervisors
     * only; a site supervisor while the site step of an employee's request is pending.
     */
    fun canAct(request: AccountDeleteRequest): Boolean {
        if (!canDecide) return false
        val requester = request.requesterUserType ?: AccountType.GUARD.value
        val companyPending = request.companyStatus == AccountDeletionStatus.PENDING.value
        return when (access.accountType) {
            AccountType.COMPANY -> companyPending
            AccountType.COMPANY_ROLE -> companyPending && requester in COMPANY_ROLE_REQUESTERS
            AccountType.SITE_SUPERVISOR ->
                request.siteStatus == AccountDeletionStatus.PENDING.value && requester == AccountType.GUARD.value
            else -> false
        }
    }

    /** The type of who asked: the list's type, else the request's, else an employee. */
    fun requesterOf(request: AccountDeleteRequest): Int =
        requesterType ?: request.requesterUserType ?: AccountType.GUARD.value

    /** Only an employee's request goes through the site supervisor first. */
    fun showsSiteStatus(request: AccountDeleteRequest): Boolean = requesterOf(request) == AccountType.GUARD.value

    /** A site supervisor's request belongs to no single site. */
    fun showsSite(request: AccountDeleteRequest): Boolean = requesterOf(request) != AccountType.SITE_SUPERVISOR.value

    companion object {
        private val COMPANY_ROLE_REQUESTERS = setOf(
            AccountType.GUARD.value,
            AccountType.SITE_MANAGEMENT.value,
            AccountType.SITE_SUPERVISOR.value,
        )

        /** The reasons [request] carries, trimmed, in the order the Flutter list shows them. */
        fun reasonsOf(request: AccountDeleteRequest): List<AccountDeletionReason> = listOfNotNull(
            request.accountDeleteReason.reason(AccountDeletionReasonKind.REQUESTED),
            request.siteRejectReason.reason(AccountDeletionReasonKind.SITE_REJECTED),
            request.companyRejectReason.reason(AccountDeletionReasonKind.COMPANY_REJECTED),
        )

        private fun String?.reason(kind: AccountDeletionReasonKind): AccountDeletionReason? =
            this?.trim()?.takeIf { it.isNotEmpty() }?.let { AccountDeletionReason(kind, it) }
    }
}
