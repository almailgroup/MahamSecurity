package solutions.maham.core.dashboard

import solutions.maham.core.attendance.AttendanceStatusFilter
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.DashboardSummary
import solutions.maham.core.model.Permission
import solutions.maham.core.session.Access

/** A kind of request that waits for the signed-in user, in the order the Home "Pending" card lists them. */
enum class PendingKind {
    ATTENDANCE_APPROVAL,
    MANUAL_ENTRY,
    LEAVE,
    MISSED_SELFIE_ACTIONS,
    COMPLAINTS,
    SUPPORT,
    PROFILE_UPDATE_REQUESTS,
    INCIDENT_REPORTS,
}

/** One line of the "Pending" card: what waits, and how many. */
data class PendingRow(val kind: PendingKind, val count: Int)

/** One figure of the "Today" row: how many people are in [status] today. */
data class TodayCount(val status: AttendanceStatusFilter, val count: Int)

/**
 * What waits for a site supervisor, the company and its roles, read from the same dashboard
 * summary and with the same permission rules as the badges of the profile menu, so that Home
 * and the menu never disagree. A guard manages no requests and sees neither card.
 */
object PendingWork {

    /** The kinds with at least one waiting request that [access] may open, in card order. */
    fun rows(access: Access, summary: DashboardSummary?): List<PendingRow> {
        val counts = summary ?: return emptyList()
        val candidates = when (access.accountType) {
            AccountType.COMPANY, AccountType.COMPANY_ROLE -> listOf(
                row(PendingKind.ATTENDANCE_APPROVAL, counts.pendingApprovalsCount, access.allows(Permission.ATTENDANCE_APPROVAL_LIST)),
                row(PendingKind.MANUAL_ENTRY, counts.pendingManualEntriesCount, access.allows(Permission.MANUAL_ENTRY_LIST)),
                row(PendingKind.LEAVE, counts.pendingLeaveRequestsCount, access.allows(Permission.LEAVE_LIST)),
                row(PendingKind.MISSED_SELFIE_ACTIONS, counts.pendingMissedSelfieActions ?: 0, access.allows(Permission.MISSED_SELFIE_LIST)),
                row(PendingKind.COMPLAINTS, counts.pendingComplaintsMenuCount, access.allows(Permission.COMPLAINT_LIST)),
                // Support sits in the settings menu of every account, without a permission.
                row(PendingKind.SUPPORT, counts.pendingSupportTicketsMenuCount, true),
                row(
                    PendingKind.PROFILE_UPDATE_REQUESTS,
                    counts.pendingProfileRequests ?: 0,
                    access.allows(Permission.PROFILE_UPDATE_REQUEST_LIST),
                ),
                row(PendingKind.INCIDENT_REPORTS, counts.pendingIncidentReportsMenuCount, access.allows(Permission.INCIDENT_REPORT_LIST)),
            )
            AccountType.SITE_SUPERVISOR -> listOf(
                row(PendingKind.ATTENDANCE_APPROVAL, counts.pendingApprovalsCount, true),
                row(PendingKind.MANUAL_ENTRY, counts.pendingManualEntriesCount, true),
                row(PendingKind.LEAVE, counts.pendingLeaveRequestsCount, true),
                row(PendingKind.MISSED_SELFIE_ACTIONS, counts.pendingMissedSelfieActions ?: 0, true),
                row(PendingKind.COMPLAINTS, counts.pendingComplaintsMenuCount, true),
                row(PendingKind.SUPPORT, counts.pendingSupportTicketsMenuCount, true),
                row(PendingKind.PROFILE_UPDATE_REQUESTS, counts.pendingProfileRequests ?: 0, true),
                row(PendingKind.INCIDENT_REPORTS, counts.pendingSupervisorIncidentReportsCount, true),
            )
            else -> emptyList()
        }
        return candidates.filterNotNull()
    }

    /**
     * Today's attendance of the employees: on time, late, absent and on leave. For those who
     * may open the employees' attendance list, which each figure opens on that status; a
     * company role needs `attendance_list`. Null for a guard, and until the summary is in.
     */
    fun today(access: Access, summary: DashboardSummary?): List<TodayCount>? {
        val counts = summary ?: return null
        val allowed = when (access.accountType) {
            AccountType.COMPANY, AccountType.COMPANY_ROLE -> access.allows(Permission.ATTENDANCE_LIST)
            AccountType.SITE_SUPERVISOR -> true
            else -> false
        }
        if (!allowed) return null
        return listOf(
            TodayCount(AttendanceStatusFilter.ON_TIME, counts.onTime ?: 0),
            TodayCount(AttendanceStatusFilter.LATE, counts.late ?: 0),
            TodayCount(AttendanceStatusFilter.ABSENT, counts.notIn ?: 0),
            TodayCount(AttendanceStatusFilter.LEAVE, counts.onLeave ?: 0),
        )
    }

    private fun row(kind: PendingKind, count: Int, allowed: Boolean): PendingRow? =
        PendingRow(kind, count).takeIf { allowed && count > 0 }
}
