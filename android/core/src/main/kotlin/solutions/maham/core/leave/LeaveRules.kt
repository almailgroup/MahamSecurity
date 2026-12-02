package solutions.maham.core.leave

import java.time.LocalDate
import java.time.ZoneId
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Leave
import solutions.maham.core.model.Permission
import solutions.maham.core.session.Access
import solutions.maham.core.time.dayAt

/*
 * Who may do what with a leave. The rules are those of the Flutter helper
 * (`leave_approval_action_helper.dart`) and of the screens that use it; where the server is
 * stricter it answers with its own message. "Today" and the days of a leave are on the
 * company's clock.
 */

/** The overall state; a leave without one counts as pending, as in the Flutter cards. */
val Leave.overallStatus: LeaveStatus
    get() = LeaveStatus.of(status) ?: LeaveStatus.PENDING

/** The site's step: its own value, else read from the overall state of an older record. */
val Leave.siteStep: LeaveStepStatus?
    get() = stepOf(siteStatus)

/** The company's step, read like [siteStep]. */
val Leave.companyStep: LeaveStepStatus?
    get() = stepOf(companyStatus)

private fun Leave.stepOf(value: Int?): LeaveStepStatus? = LeaveStepStatus.of(value) ?: when (LeaveStatus.of(status)) {
    LeaveStatus.PENDING -> LeaveStepStatus.PENDING
    LeaveStatus.APPROVED -> LeaveStepStatus.APPROVED
    LeaveStatus.REJECTED -> LeaveStepStatus.REJECTED
    LeaveStatus.CANCELLED, null -> null
}

/**
 * A cancelled leave. Cancelling rewrites both steps to rejected, so such a leave is shown with
 * one "Cancelled" badge instead of its steps.
 */
val Leave.isCancelledLeave: Boolean
    get() = isCancelled == true || status == LeaveStatus.CANCELLED.value

/** Salary released, policy changed, cancelled or rejected: nothing can be changed any more. */
val Leave.isLocked: Boolean
    get() = isSalaryReleased == true || isPolicyChanged == true || isCancelledLeave || status == LeaveStatus.REJECTED.value

/** The days of the leave on the company's clock, in the order they are stored. */
fun Leave.days(zone: ZoneId): List<LocalDate> = leaveDate.mapNotNull { it.date?.dayAt(zone) }

/** The first day of the leave. */
fun Leave.firstDay(zone: ZoneId): LocalDate? = days(zone).minOrNull()

/** The last day of the leave. */
fun Leave.lastDay(zone: ZoneId): LocalDate? = days(zone).maxOrNull()

/** The leave of a site supervisor, which only the company decides; [workforce] is the list it is shown in. */
fun Leave.isSiteSupervisorLeave(workforce: LeaveWorkforce? = null): Boolean =
    userId?.userType == AccountType.SITE_SUPERVISOR.value || workforce == LeaveWorkforce.SITE_SUPERVISORS

/**
 * Whether every day of the leave is on or after the first day of the previous month, the window
 * in which the company may cancel an approved leave. A leave without readable days is outside.
 */
fun Leave.isWithinCancellationWindow(today: LocalDate, zone: ZoneId): Boolean {
    if (leaveDate.isEmpty() || leaveDate.any { it.date == null }) return false
    val earliestAllowed = today.minusMonths(1).withDayOfMonth(1)
    return days(zone).none { it.isBefore(earliestAllowed) }
}

/** The leave has not started yet. */
fun Leave.isBeforeStart(today: LocalDate, zone: ZoneId): Boolean = firstDay(zone)?.let { today.isBefore(it) } ?: false

/** The signed-in user as the leave rules need them. */
data class LeaveViewer(val accountType: AccountType?, val userId: String?, val access: Access) {

    val isCompanySide: Boolean
        get() = accountType == AccountType.COMPANY || accountType == AccountType.COMPANY_ROLE ||
            accountType == AccountType.ADMIN || accountType == AccountType.SUB_ADMIN

    val isGuard: Boolean
        get() = accountType == AccountType.GUARD

    val isSiteSupervisor: Boolean
        get() = accountType == AccountType.SITE_SUPERVISOR

    /** A company role needs `leave_status_update` to approve or reject; everyone else is decided by type. */
    val mayDecide: Boolean
        get() = access.allows(Permission.LEAVE_STATUS_UPDATE)

    /**
     * Changing a leave needs `leave_update` for a company role, as the server asks. The Flutter
     * form asks for `leave_add` instead, which lets a role open a form the server then refuses.
     */
    val mayUpdate: Boolean
        get() = isSiteSupervisor || access.allows(Permission.LEAVE_UPDATE)

    /** A company role needs both keys to cancel, as on the server. */
    val mayCancelForCompany: Boolean
        get() = access.allowsAll(Permission.LEAVE_LIST, Permission.LEAVE_UPDATE)

    /** The leave is the viewer's own: a site supervisor's leave seen by that supervisor. */
    fun owns(leave: Leave): Boolean {
        val subject = leave.userId?.id?.trim()
        return !subject.isNullOrEmpty() && subject == userId?.trim()
    }

    /** A site supervisor looking at their own leave, which follows the employee's rules. */
    fun isOwnSupervisorLeave(leave: Leave): Boolean = isSiteSupervisor && owns(leave)

    /**
     * Whether the viewer may approve or reject: the company while its step is pending, a site
     * supervisor while both steps are. Never on one's own leave.
     */
    fun canDecide(leave: Leave): Boolean {
        if (leave.isLocked || owns(leave) || !mayDecide) return false
        val site = leave.siteStep
        val company = leave.companyStep
        return when {
            isCompanySide -> company == LeaveStepStatus.PENDING
            isSiteSupervisor -> site == LeaveStepStatus.PENDING && company == LeaveStepStatus.PENDING
            else -> false
        }
    }

    /**
     * Whether the company may cancel: an approved leave whose policy has not changed, inside the
     * cancellation window. A pending leave is rejected instead.
     */
    fun canCancelForCompany(leave: Leave, today: LocalDate, zone: ZoneId): Boolean {
        if (leave.isCancelledLeave || leave.isPolicyChanged == true) return false
        if (leave.companyStep != LeaveStepStatus.APPROVED) return false
        if (!leave.isWithinCancellationWindow(today, zone)) return false
        return when (accountType) {
            AccountType.COMPANY, AccountType.ADMIN, AccountType.SUB_ADMIN -> true
            AccountType.COMPANY_ROLE -> mayCancelForCompany
            else -> false
        }
    }

    /** The edit button of a card in the company's or the supervisor's list. */
    fun canEditInList(leave: Leave): Boolean {
        if (!mayUpdate || leave.isLocked) return false
        val company = leave.companyStep
        return company == LeaveStepStatus.PENDING || company == LeaveStepStatus.APPROVED
    }
}

/** What a card of the company's or the site supervisor's list offers. */
data class LeaveCardRights(val canEdit: Boolean, val canCancel: Boolean, val canDecide: Boolean) {
    val hasActions: Boolean
        get() = canEdit || canCancel || canDecide

    companion object {
        fun of(leave: Leave, viewer: LeaveViewer, today: LocalDate, zone: ZoneId) = LeaveCardRights(
            canEdit = viewer.canEditInList(leave),
            canCancel = viewer.canCancelForCompany(leave, today, zone),
            canDecide = viewer.canDecide(leave),
        )
    }
}

/**
 * The person's own leave, a guard's or a site supervisor's: it can be cancelled while it is
 * pending or approved and has not started. The server also allows a cancel inside the
 * previous-month window after the start.
 */
fun Leave.canCancelOwn(today: LocalDate, zone: ZoneId): Boolean {
    val state = LeaveStatus.of(status)
    return (state == LeaveStatus.PENDING || state == LeaveStatus.APPROVED) && isBeforeStart(today, zone)
}

/** A guard may change their leave while both steps are pending and it has not started. */
fun Leave.canGuardEdit(today: LocalDate, zone: ZoneId): Boolean =
    siteStep == LeaveStepStatus.PENDING && companyStep == LeaveStepStatus.PENDING && isBeforeStart(today, zone)

/**
 * A site supervisor's own leave skips the site step, so the Flutter app offers the edit while
 * the company's step is pending and it has not started.
 */
fun Leave.canSupervisorEditOwn(today: LocalDate, zone: ZoneId): Boolean =
    !isLocked && companyStep == LeaveStepStatus.PENDING && isBeforeStart(today, zone)

/** What the details of a leave offer the signed-in user. */
data class LeaveDetailsRights(
    val canEdit: Boolean,
    val canCancelOwn: Boolean,
    val canCancelForCompany: Boolean,
    val canDecide: Boolean,
) {
    val hasActions: Boolean
        get() = canCancelOwn || canCancelForCompany || canDecide

    companion object {
        fun of(leave: Leave, viewer: LeaveViewer, today: LocalDate, zone: ZoneId): LeaveDetailsRights {
            val own = viewer.isGuard || viewer.isOwnSupervisorLeave(leave)
            val editOwn = (viewer.isGuard && leave.canGuardEdit(today, zone)) ||
                (viewer.isOwnSupervisorLeave(leave) && leave.canSupervisorEditOwn(today, zone))
            val state = LeaveStatus.of(leave.status)
            // Someone else's leave: the details offer the edit for a pending or approved leave
            // whatever the lock, as the Flutter screen does; the server decides the rest.
            val editOther = !own && viewer.mayUpdate && (state == LeaveStatus.PENDING || state == LeaveStatus.APPROVED)
            return LeaveDetailsRights(
                canEdit = editOwn || editOther,
                canCancelOwn = own && leave.canCancelOwn(today, zone),
                canCancelForCompany = !viewer.isGuard && viewer.canCancelForCompany(leave, today, zone),
                canDecide = !own && viewer.canDecide(leave),
            )
        }
    }
}

/** The leave after it was cancelled, as the server stores it: both steps rewritten to rejected. */
fun Leave.afterCancel(): Leave = copy(
    status = LeaveStatus.CANCELLED.value,
    isCancelled = true,
    siteStatus = LeaveStepStatus.REJECTED.value,
    companyStatus = LeaveStepStatus.REJECTED.value,
)

/**
 * The leave after an answer: a site supervisor's answer is a recommendation and changes the
 * site's step only; the company's answer decides the leave.
 */
fun Leave.afterDecision(decision: LeaveDecision, bySite: Boolean, reason: String? = null): Leave {
    val step = if (decision == LeaveDecision.APPROVE) LeaveStepStatus.APPROVED else LeaveStepStatus.REJECTED
    val overall = if (decision == LeaveDecision.APPROVE) LeaveStatus.APPROVED else LeaveStatus.REJECTED
    val rejected = decision == LeaveDecision.REJECT
    return if (bySite) {
        copy(siteStatus = step.value, siteRejectionReason = if (rejected) reason else siteRejectionReason)
    } else {
        copy(
            status = overall.value,
            companyStatus = step.value,
            rejectionReason = if (rejected) reason else rejectionReason,
            companyRejectionReason = if (rejected) reason else companyRejectionReason,
        )
    }
}
