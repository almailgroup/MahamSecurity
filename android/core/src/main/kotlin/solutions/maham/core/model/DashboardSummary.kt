package solutions.maham.core.model

import kotlinx.serialization.Serializable

/**
 * The numbers of `GET dashboard/today-attendance-summary`: today's attendance and what waits
 * for the signed-in user. The menus show the `pending…` members as badges.
 *
 * Every member may be missing. The server sends the split counts (`…SiteManagement…`,
 * `…SiteSupervisor…`) in newer versions and only the combined ones in older versions, which is
 * why the menu counts below look at both.
 */
@Serializable
data class DashboardSummary(
    @Serializable(with = LenientIntSerializer::class) val onTime: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val notIn: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val late: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val onLeave: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val onDuty: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val pendingApprovals: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val pendingApprovalsSiteSupervisors: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val pendingLeaveRequests: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val pendingLeaveRequestsSiteSupervisors: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val pendingManualEntries: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val pendingManualEntriesSiteSupervisors: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val pendingProfileRequests: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val pendingEmployeeComplaints: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val pendingSiteComplaints: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val pendingSiteManagementComplaints: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val pendingSiteSupervisorComplaints: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val pendingEmployeeSupportTickets: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val pendingSiteSupportTickets: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val pendingSiteManagementSupportTickets: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val pendingSiteSupervisorSupportTickets: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val pendingAdminSupportTickets: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val pendingPenalties: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val pendingPenaltiesSiteSupervisors: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val pendingPenaltyAttendanceApprovals: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val pendingPenaltyManualEntries: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val pendingMissedSelfieActions: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val pendingAccountDeleteRequests: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val pendingAccountDeleteRequestsEmployee: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val pendingAccountDeleteRequestsSiteManagement: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val pendingAccountDeleteRequestsSiteSupervisor: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val pendingAccountDeleteRequestsCompanyRole: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val pendingSiteManagementIncidentReports: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val pendingSiteSupervisorIncidentReports: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val pendingGuardIncidentReports: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val pendingSiteTasks: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val pendingEmployeeTasks: Int? = null,
) {
    /** Employees plus site supervisors, as the web sidebar counts them. */
    val pendingApprovalsCount: Int
        get() = pendingApprovals.orZero() + pendingApprovalsSiteSupervisors.orZero()

    val pendingLeaveRequestsCount: Int
        get() = pendingLeaveRequests.orZero() + pendingLeaveRequestsSiteSupervisors.orZero()

    val pendingManualEntriesCount: Int
        get() = pendingManualEntries.orZero() + pendingManualEntriesSiteSupervisors.orZero()

    val pendingAttendanceMenuCount: Int
        get() = pendingApprovalsCount + pendingManualEntriesCount

    val pendingPenaltiesMenuCount: Int
        get() = pendingPenalties.orZero() + pendingPenaltiesSiteSupervisors.orZero() +
            pendingPenaltyAttendanceApprovals.orZero() + pendingPenaltyManualEntries.orZero()

    val pendingSiteManagementComplaintsCount: Int
        get() = pendingSiteManagementComplaints ?: pendingSiteComplaints.orZero()

    val pendingSiteSupervisorComplaintsCount: Int
        get() = pendingSiteSupervisorComplaints.orZero()

    val pendingComplaintsMenuCount: Int
        get() {
            val hasSplit = pendingSiteManagementComplaints != null || pendingSiteSupervisorComplaints != null
            val sites = if (hasSplit) {
                pendingSiteManagementComplaintsCount + pendingSiteSupervisorComplaintsCount
            } else {
                pendingSiteComplaints.orZero()
            }
            return pendingEmployeeComplaints.orZero() + sites
        }

    val pendingIncidentReportsMenuCount: Int
        get() = pendingSiteManagementIncidentReports.orZero() + pendingSiteSupervisorIncidentReports.orZero() +
            pendingGuardIncidentReports.orZero()

    /** What a site supervisor has waiting: the own reports and those of the guards. */
    val pendingSupervisorIncidentReportsCount: Int
        get() = pendingSiteSupervisorIncidentReports.orZero() + pendingGuardIncidentReports.orZero()

    val pendingTasksMenuCount: Int
        get() = pendingSiteTasks.orZero() + pendingEmployeeTasks.orZero()

    val pendingSupportTicketsMenuCount: Int
        get() {
            val hasSplit = pendingSiteManagementSupportTickets != null || pendingSiteSupervisorSupportTickets != null
            val sites = if (hasSplit) {
                (pendingSiteManagementSupportTickets ?: pendingSiteSupportTickets.orZero()) +
                    pendingSiteSupervisorSupportTickets.orZero()
            } else {
                pendingSiteSupportTickets.orZero()
            }
            return pendingEmployeeSupportTickets.orZero() + sites
        }

    /**
     * The badge of the company's "Account Delete Request" group: the sum of its rows, or the
     * combined count when the server sends no split.
     *
     * @param includeCompanyRole false for a company role, which has no "Company Role" row.
     */
    fun pendingAccountDeleteRequestsMenuCount(includeCompanyRole: Boolean): Int {
        val split = listOf(
            pendingAccountDeleteRequestsEmployee,
            pendingAccountDeleteRequestsSiteManagement,
            pendingAccountDeleteRequestsSiteSupervisor,
            pendingAccountDeleteRequestsCompanyRole,
        )
        if (split.all { it == null }) return pendingAccountDeleteRequests.orZero()
        return pendingAccountDeleteRequestsEmployee.orZero() +
            pendingAccountDeleteRequestsSiteManagement.orZero() +
            pendingAccountDeleteRequestsSiteSupervisor.orZero() +
            if (includeCompanyRole) pendingAccountDeleteRequestsCompanyRole.orZero() else 0
    }
}

private fun Int?.orZero(): Int = this ?: 0
