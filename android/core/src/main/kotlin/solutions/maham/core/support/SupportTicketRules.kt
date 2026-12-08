package solutions.maham.core.support

import kotlinx.coroutines.channels.BufferOverflow
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.DashboardSummary
import solutions.maham.core.model.Permission
import solutions.maham.core.model.SupportTicket
import solutions.maham.core.model.SupportTicketReviewStatus
import solutions.maham.core.model.SupportTicketStatus
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionEndListener
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user

/**
 * Who is looking at support tickets: the account type with its role's permissions, the user
 * and the user's role (`support_ticket_flow.dart`).
 */
data class SupportViewer(val access: Access, val userId: String?, val roleId: String?) {

    val accountType: AccountType?
        get() = access.accountType

    val isCompanyRole: Boolean
        get() = accountType == AccountType.COMPANY_ROLE

    /** A company role sees a ticket's conversation only with `supervisor_support_ticket_view_chat`. */
    val canViewChats: Boolean
        get() = !isCompanyRole || access.allows(Permission.SUPERVISOR_SUPPORT_TICKET_VIEW_CHAT)

    /** The company manages the tickets of its employees and sites; a role needs `supervisor_support_ticket_list`. */
    val canManageTickets: Boolean
        get() = accountType == AccountType.COMPANY ||
            (isCompanyRole && access.allows(Permission.SUPERVISOR_SUPPORT_TICKET_LIST))

    /** The server exports the lists of the company, its roles and site supervisors only. */
    val canExport: Boolean
        get() = accountType == AccountType.COMPANY || accountType == AccountType.COMPANY_ROLE || accountType == AccountType.SITE_SUPERVISOR

    /** The history button of a ticket, for the accounts that see who handles it. */
    val seesHistory: Boolean
        get() = accountType in MANAGING_TYPES

    /** The ticket number, assignee and writer of a card, for the same accounts. */
    val seesTicketDetails: Boolean
        get() = accountType in MANAGING_TYPES

    /** Whether the conversation of a ticket opens at all for this viewer (`canShowSupportTicketChat`). */
    fun canShowChat(reviewStatus: Int?, ticketUserType: Int?): Boolean {
        val viewer = accountType
        // The writer can open the own thread while it still waits for approval.
        if (viewer == AccountType.GUARD || viewer == AccountType.SITE_SUPERVISOR) return true
        if (viewer == AccountType.SITE_MANAGEMENT && ticketUserType == AccountType.SITE_MANAGEMENT.value) return true
        val companyTicket = ticketUserType == AccountType.COMPANY.value || ticketUserType == AccountType.COMPANY_ROLE.value
        if ((viewer == AccountType.COMPANY || viewer == AccountType.COMPANY_ROLE) && companyTicket) return true
        if (reviewStatus == null) return true
        return reviewStatus != SupportTicketReviewStatus.PENDING_REVIEW.value
    }

    /** The conversation opens: the rule above, and a company role needs the view permission. */
    fun canOpenChat(ticket: SupportTicket): Boolean = canShowChat(ticket.reviewStatus, ticket.userType) && canViewChats

    /** The ticket is assigned to this viewer, by user, by site or by role. */
    fun isAssigned(ticket: SupportTicket): Boolean {
        val id = userId?.takeIf { it.isNotEmpty() } ?: return false
        val assignedUsers = ticket.assignToUserIds
        if (id in assignedUsers) return true
        return when (accountType) {
            AccountType.SITE_MANAGEMENT -> ticket.assignToSiteManagementId != null && ticket.assignToSiteManagementId == id
            AccountType.SITE_SUPERVISOR -> ticket.assignToSiteSupervisorId != null && ticket.assignToSiteSupervisorId == id
            AccountType.COMPANY_ROLE, AccountType.SUB_ADMIN -> {
                if (assignedUsers.isNotEmpty()) return false
                val expected = if (accountType == AccountType.COMPANY_ROLE) AccountType.COMPANY_ROLE.value else AccountType.SUB_ADMIN.value
                if (ticket.assignType != null && ticket.assignType != expected) return false
                val role = roleId?.takeIf { it.isNotEmpty() } ?: return false
                ticket.assignToRoleId != null && ticket.assignToRoleId == role
            }
            else -> false
        }
    }

    /** Whether the viewer may write in the ticket's conversation (`canSendSupportTicketMessage`). */
    fun canSend(ticket: SupportTicket): Boolean {
        if (ticket.status == SupportTicketStatus.CLOSED.value) return false
        if (isAssigned(ticket)) return true
        if (accountType == AccountType.COMPANY && companyViewOnly(ticket)) return false
        if (accountType == AccountType.SITE_MANAGEMENT && ticket.userType == AccountType.GUARD.value && ticket.assignToSiteManagementId != userId) {
            return false
        }
        if (isCompanyRole) {
            val restrictedWriter = ticket.userType == AccountType.GUARD.value || ticket.userType == AccountType.SITE_MANAGEMENT.value
            if (restrictedWriter && !access.allows(Permission.SUPERVISOR_SUPPORT_TICKET_SEND_MESSAGE)) return false
        }
        return canShowChat(ticket.reviewStatus, ticket.userType)
    }

    /** Whether the viewer may close the ticket (`canCloseSupportTicket`). */
    fun canClose(ticket: SupportTicket): Boolean {
        if (ticket.status == SupportTicketStatus.CLOSED.value) return false
        return when (accountType) {
            AccountType.COMPANY -> !companyViewOnly(ticket)
            AccountType.COMPANY_ROLE -> access.allows(Permission.SUPERVISOR_SUPPORT_TICKET_CLOSE)
            AccountType.SITE_MANAGEMENT -> ticket.assignToSiteManagementId != null && ticket.assignToSiteManagementId == userId
            AccountType.SITE_SUPERVISOR -> ticket.assignToSiteSupervisorId != null && ticket.assignToSiteSupervisorId == userId
            else -> false
        }
    }

    /** The approve (or assign) button: the server's answer, for the company and a role that may view chats. */
    fun canApprove(ticket: SupportTicket): Boolean =
        ticket.canApprove == true && (accountType == AccountType.COMPANY || (isCompanyRole && access.allows(Permission.SUPERVISOR_SUPPORT_TICKET_VIEW_CHAT)))

    /**
     * Whether a message sits on the viewer's side of the conversation, as on the web: the
     * writer of the ticket stays on the other side, and the company and the platform see every
     * other reply on their side (`isSupportTicketMessageOnViewerSide`).
     */
    fun isOnViewerSide(messageUserType: Int?, ticketWriterType: Int?): Boolean {
        val viewer = accountType?.value
        val writerIsLowerLevel = ticketWriterType == AccountType.GUARD.value ||
            ticketWriterType == AccountType.SITE_MANAGEMENT.value ||
            ticketWriterType == AccountType.SITE_SUPERVISOR.value
        val viewerIsObserver = (isCompanyFamily(viewer) || isAdminFamily(viewer)) && writerIsLowerLevel
        if (viewerIsObserver) return messageUserType != ticketWriterType
        return messageUserType == viewer ||
            (isAdminFamily(messageUserType) && isAdminFamily(viewer)) ||
            (isCompanyFamily(messageUserType) && isCompanyFamily(viewer))
    }

    companion object {
        private val MANAGING_TYPES = setOf(AccountType.COMPANY, AccountType.COMPANY_ROLE, AccountType.SITE_SUPERVISOR, AccountType.SITE_MANAGEMENT)

        fun of(session: SessionState): SupportViewer =
            SupportViewer(Access.of(session), session.user?.id, session.user?.roleId)

        private fun isAdminFamily(type: Int?) = type == AccountType.ADMIN.value || type == AccountType.SUB_ADMIN.value

        private fun isCompanyFamily(type: Int?) = type == AccountType.COMPANY.value || type == AccountType.COMPANY_ROLE.value

        /**
         * The company only watches an approved ticket, and an escalated one that someone
         * already handles (`companySupportTicketIsViewOnly`).
         */
        fun companyViewOnly(ticket: SupportTicket): Boolean = when (ticket.reviewStatus) {
            SupportTicketReviewStatus.APPROVED.value -> true
            SupportTicketReviewStatus.ESCALATED.value -> hasAssignee(ticket)
            else -> false
        }

        private fun hasAssignee(ticket: SupportTicket): Boolean =
            !ticket.assignToRoleId.isNullOrEmpty() || !ticket.assignToSiteManagementId.isNullOrEmpty() || !ticket.assignToSiteSupervisorId.isNullOrEmpty()
    }
}

/** Who handles a ticket, as its card says (`ticketAssignedToLabel`). */
sealed interface SupportAssigneeLabel {
    data class Name(val name: String) : SupportAssigneeLabel

    data object PendingApproval : SupportAssigneeLabel

    data class SiteSupervisor(val name: String) : SupportAssigneeLabel

    data class SiteManagement(val name: String) : SupportAssigneeLabel

    data object Nobody : SupportAssigneeLabel

    companion object {
        fun of(ticket: SupportTicket): SupportAssigneeLabel {
            val review = ticket.reviewStatus
            val roleName = ticket.assignToRoleData?.roleName?.trim().orEmpty()
            if (review == null || review == SupportTicketReviewStatus.PENDING_REVIEW.value) {
                return if (roleName.isNotEmpty()) Name(roleName) else PendingApproval
            }
            if (review != SupportTicketReviewStatus.APPROVED.value && review != SupportTicketReviewStatus.ESCALATED.value) return Nobody
            ticket.assignedTo?.trim()?.takeIf { it.isNotEmpty() }?.let { return Name(it) }
            if (roleName.isNotEmpty()) return Name(roleName)
            ticket.assignToSiteSupervisorData?.name?.trim()?.takeIf { it.isNotEmpty() }?.let { return SiteSupervisor(it) }
            ticket.assignToSiteManagementData?.name?.trim()?.takeIf { it.isNotEmpty() }?.let { return SiteManagement(it) }
            return Nobody
        }
    }
}

/**
 * Which tickets a list shows (the Flutter `SupportTicketListArgument`).
 *
 * @property filterUserType the account type of the tickets' writers.
 * @property listScope [SCOPE_OWN], the viewer's own tickets, or [SCOPE_ASSIGNED], those handed to the viewer.
 * @property adminTickets the company's own tickets to the platform.
 * @property pending the list was opened from a count and starts on the tickets that wait for an answer.
 */
data class SupportListArgs(
    val filterUserType: Int? = null,
    val listScope: String? = null,
    val adminTickets: Boolean = false,
    val pending: Boolean = false,
) {

    val isOwnList: Boolean
        get() = listScope == SCOPE_OWN

    /** The `userType` query: a company's tickets to the platform are those of the company and its roles. */
    val userTypeQuery: String?
        get() = if (adminTickets || filterUserType == AccountType.COMPANY_ROLE.value) "3,4" else filterUserType?.toString()

    /** A company list of its employees', site managements' or site supervisors' tickets. */
    val isManagedCompanyList: Boolean
        get() = !adminTickets && filterUserType in MANAGED_TYPES

    companion object {
        const val SCOPE_OWN = "own"
        const val SCOPE_ASSIGNED = "assigned"

        private val MANAGED_TYPES = setOf(AccountType.GUARD.value, AccountType.SITE_MANAGEMENT.value, AccountType.SITE_SUPERVISOR.value)
    }
}

/** The title of a ticket list. */
enum class SupportListTitle { ADMIN, SITE_MANAGEMENT, SITE_SUPERVISOR, EMPLOYEE_TICKETS, SITE_MANAGEMENT_TICKETS, SITE_SUPERVISOR_TICKETS, SUPPORT_TICKET }

/** A ticket list as one viewer sees it: its title and what it allows. */
data class SupportListSpec(val viewer: SupportViewer, val args: SupportListArgs) {

    val title: SupportListTitle
        get() {
            if (args.adminTickets) return SupportListTitle.ADMIN
            if (args.isOwnList) {
                return when (viewer.accountType) {
                    AccountType.SITE_MANAGEMENT -> SupportListTitle.SITE_MANAGEMENT
                    AccountType.SITE_SUPERVISOR -> SupportListTitle.SITE_SUPERVISOR
                    else -> SupportListTitle.SUPPORT_TICKET
                }
            }
            return when (args.filterUserType) {
                AccountType.ADMIN.value -> SupportListTitle.ADMIN
                AccountType.GUARD.value -> SupportListTitle.EMPLOYEE_TICKETS
                AccountType.SITE_MANAGEMENT.value -> SupportListTitle.SITE_MANAGEMENT_TICKETS
                AccountType.SITE_SUPERVISOR.value -> SupportListTitle.SITE_SUPERVISOR_TICKETS
                else -> SupportListTitle.SUPPORT_TICKET
            }
        }

    /** A company role opens a managed list only with `supervisor_support_ticket_list`. */
    val accessDenied: Boolean
        get() = viewer.isCompanyRole && args.isManagedCompanyList && !viewer.access.allows(Permission.SUPERVISOR_SUPPORT_TICKET_LIST)

    /** The company filters its managed lists by review status too. */
    val showsReviewStatus: Boolean
        get() = viewer.accountType == AccountType.COMPANY && args.isManagedCompanyList

    /** The company and its roles write to the platform; a site writes its own; a guard always. */
    val canCreate: Boolean
        get() = when (viewer.accountType) {
            AccountType.COMPANY, AccountType.COMPANY_ROLE -> args.adminTickets
            AccountType.SITE_MANAGEMENT, AccountType.SITE_SUPERVISOR -> args.isOwnList
            AccountType.GUARD -> true
            else -> false
        }
}

/** A line of the support menu of the company, its roles and a site supervisor. */
data class SupportMenuLine(val kind: Kind, val args: SupportListArgs, val badge: Int) {
    enum class Kind { ADMIN, EMPLOYEE, SITE_MANAGEMENT, SITE_SUPERVISOR }

    /** The list a tap opens: on the tickets that wait while some do, as a count does. */
    val opens: SupportListArgs
        get() = args.copy(pending = badge > 0)

    companion object {
        /**
         * The lines for [viewer]: the company side has its own tickets to the platform and,
         * when it manages tickets, those of employees and sites; a site supervisor its own and
         * the employees' handed to it. A guard has no menu. Site Management cannot sign in to
         * the app, so it has none either.
         */
        fun of(viewer: SupportViewer, counts: DashboardSummary?): List<SupportMenuLine> = when (viewer.accountType) {
            AccountType.COMPANY, AccountType.COMPANY_ROLE -> buildList {
                add(SupportMenuLine(Kind.ADMIN, SupportListArgs(adminTickets = true), counts?.pendingAdminSupportTickets ?: 0))
                if (viewer.canManageTickets) {
                    add(SupportMenuLine(Kind.EMPLOYEE, SupportListArgs(AccountType.GUARD.value), counts?.pendingEmployeeSupportTickets ?: 0))
                    add(
                        SupportMenuLine(
                            Kind.SITE_MANAGEMENT,
                            SupportListArgs(AccountType.SITE_MANAGEMENT.value),
                            counts?.let { it.pendingSiteManagementSupportTickets ?: it.pendingSiteSupportTickets } ?: 0,
                        ),
                    )
                    add(
                        SupportMenuLine(
                            Kind.SITE_SUPERVISOR,
                            SupportListArgs(AccountType.SITE_SUPERVISOR.value),
                            counts?.pendingSiteSupervisorSupportTickets ?: 0,
                        ),
                    )
                }
            }
            AccountType.SITE_SUPERVISOR -> listOf(
                SupportMenuLine(Kind.SITE_SUPERVISOR, SupportListArgs(listScope = SupportListArgs.SCOPE_OWN), 0),
                SupportMenuLine(
                    Kind.EMPLOYEE,
                    SupportListArgs(AccountType.GUARD.value, SupportListArgs.SCOPE_ASSIGNED),
                    counts?.pendingEmployeeSupportTickets ?: 0,
                ),
            )
            else -> emptyList()
        }
    }
}

/** A step of a ticket's history, the server's `SupportTicketHistoryAction`. */
enum class SupportHistoryAction(val key: String) {
    TICKET_CREATED("TICKET_CREATED"),
    APPROVED("APPROVED"),
    ASSIGNED("ASSIGNED"),
    REASSIGNED("REASSIGNED"),
    ESCALATED("ESCALATED"),
    CLOSED("CLOSED");

    companion object {
        fun of(action: String?): SupportHistoryAction? {
            val normalized = action?.trim()?.uppercase() ?: return null
            return entries.firstOrNull { it.key == normalized }
        }
    }
}

/** A ticket whose status changed on one screen, for the lists on the others. */
data class SupportStatusChange(val ticketId: String, val status: Int)

/**
 * What the support screens tell each other: the tickets a list handed to the screens above it,
 * a new status of a ticket, and a counter the lists follow to load again after a ticket was
 * created, approved or assigned.
 */
class SupportTicketUpdates : SessionEndListener {

    @Volatile
    private var rows: List<SupportTicket> = emptyList()

    private val changes = MutableStateFlow(0)

    /** Raised by one after every created, approved or assigned ticket. */
    val version: StateFlow<Int> = changes.asStateFlow()

    private val statuses = MutableSharedFlow<SupportStatusChange>(extraBufferCapacity = 16, onBufferOverflow = BufferOverflow.DROP_OLDEST)

    /** A ticket's new status, as a conversation or a push reports it. Not replayed. */
    val statusChanges: SharedFlow<SupportStatusChange> = statuses.asSharedFlow()

    fun remember(ticket: SupportTicket) {
        val id = ticket.ticketId ?: return
        rows = listOf(ticket) + rows.filterNot { it.ticketId == id }.take(KEPT - 1)
    }

    fun ticket(id: String): SupportTicket? = rows.firstOrNull { it.ticketId == id }

    fun markChanged() = changes.update { it + 1 }

    fun reportStatus(ticketId: String, status: Int) {
        if (ticketId.isEmpty() || SupportTicketStatus.of(status) == null) return
        rows = rows.map { if (it.ticketId == ticketId) it.copy(status = status) else it }
        statuses.tryEmit(SupportStatusChange(ticketId, status))
    }

    override suspend fun onSessionEnded() {
        rows = emptyList()
    }

    private companion object {
        const val KEPT = 20
    }
}
