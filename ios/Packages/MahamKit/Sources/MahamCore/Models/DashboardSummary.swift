import Foundation

/// The numbers of `GET /dashboard/today-attendance-summary`: today's attendance and what is
/// waiting for the user in each module. The menus show the waiting counts as badges.
///
/// The server leaves out whatever does not apply to the caller, and older servers send the
/// site counts unsplit, so every number is optional and the menu counts below fall back the
/// way the Flutter app does.
public struct DashboardSummary: Sendable, Equatable, Decodable {
    /// One number of the answer. The raw value is the server's member name.
    public enum Field: String, CodingKey, CaseIterable, Sendable {
        case onTime
        case notIn
        case late
        case onLeave
        case onDuty
        case pendingApprovals
        case pendingApprovalsSiteSupervisors
        case pendingLeaveRequests
        case pendingLeaveRequestsSiteSupervisors
        case pendingManualEntries
        case pendingManualEntriesSiteSupervisors
        case pendingProfileRequests
        case pendingEmployeeComplaints
        case pendingSiteComplaints
        case pendingSiteManagementComplaints
        case pendingSiteSupervisorComplaints
        case pendingEmployeeSupportTickets
        case pendingSiteSupportTickets
        case pendingSiteManagementSupportTickets
        case pendingSiteSupervisorSupportTickets
        case pendingAdminSupportTickets
        case pendingPenalties
        case pendingPenaltiesSiteSupervisors
        case pendingPenaltyAttendanceApprovals
        case pendingPenaltyManualEntries
        case pendingMissedSelfieActions
        case pendingAccountDeleteRequests
        case pendingAccountDeleteRequestsEmployee
        case pendingAccountDeleteRequestsSiteManagement
        case pendingAccountDeleteRequestsSiteSupervisor
        case pendingAccountDeleteRequestsCompanyRole
        case pendingSiteManagementIncidentReports
        case pendingSiteSupervisorIncidentReports
        case pendingGuardIncidentReports
        case pendingSiteTasks
        case pendingEmployeeTasks
    }

    private let values: [Field: Int]

    public init(_ values: [Field: Int] = [:]) {
        self.values = values
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: Field.self)
        var values: [Field: Int] = [:]
        for field in Field.allCases {
            values[field] = container.lenientInt(field)
        }
        self.values = values
    }

    /// The number as the server sent it, or nil when it sent none.
    public subscript(field: Field) -> Int? {
        values[field]
    }

    private func count(_ field: Field) -> Int {
        values[field] ?? 0
    }

    // MARK: Menu counts

    /// Employees and site supervisors together, as on the web sidebar.
    public var pendingApprovalsCount: Int {
        count(.pendingApprovals) + count(.pendingApprovalsSiteSupervisors)
    }

    public var pendingLeaveRequestsCount: Int {
        count(.pendingLeaveRequests) + count(.pendingLeaveRequestsSiteSupervisors)
    }

    public var pendingManualEntriesCount: Int {
        count(.pendingManualEntries) + count(.pendingManualEntriesSiteSupervisors)
    }

    public var pendingPenaltiesCount: Int {
        count(.pendingPenalties) + count(.pendingPenaltiesSiteSupervisors)
    }

    public var pendingAttendanceMenuCount: Int {
        pendingApprovalsCount + pendingManualEntriesCount
    }

    public var pendingPenaltiesMenuCount: Int {
        pendingPenaltiesCount + count(.pendingPenaltyAttendanceApprovals) + count(.pendingPenaltyManualEntries)
    }

    /// Falls back to the unsplit site count of older servers.
    public var pendingSiteManagementComplaintsCount: Int {
        values[.pendingSiteManagementComplaints] ?? values[.pendingSiteComplaints] ?? 0
    }

    public var pendingSiteSupervisorComplaintsCount: Int {
        count(.pendingSiteSupervisorComplaints)
    }

    public var pendingComplaintsMenuCount: Int {
        let isSplit = values[.pendingSiteManagementComplaints] != nil || values[.pendingSiteSupervisorComplaints] != nil
        let sites = isSplit
            ? pendingSiteManagementComplaintsCount + pendingSiteSupervisorComplaintsCount
            : count(.pendingSiteComplaints)
        return count(.pendingEmployeeComplaints) + sites
    }

    public var pendingIncidentReportsMenuCount: Int {
        count(.pendingSiteManagementIncidentReports)
            + count(.pendingSiteSupervisorIncidentReports)
            + count(.pendingGuardIncidentReports)
    }

    /// What a site supervisor's menu shows: their own reports and their employees'.
    public var pendingSupervisedIncidentReportsCount: Int {
        count(.pendingSiteSupervisorIncidentReports) + count(.pendingGuardIncidentReports)
    }

    public var pendingTasksMenuCount: Int {
        count(.pendingSiteTasks) + count(.pendingEmployeeTasks)
    }

    /// Falls back to the unsplit site count of older servers.
    public var pendingSiteManagementSupportTicketsCount: Int {
        values[.pendingSiteManagementSupportTickets] ?? values[.pendingSiteSupportTickets] ?? 0
    }

    public var pendingSiteSupervisorSupportTicketsCount: Int {
        count(.pendingSiteSupervisorSupportTickets)
    }

    public var pendingSupportTicketsMenuCount: Int {
        let isSplit = values[.pendingSiteManagementSupportTickets] != nil
            || values[.pendingSiteSupervisorSupportTickets] != nil
        let siteManagement = values[.pendingSiteManagementSupportTickets] ?? values[.pendingSiteSupportTickets] ?? 0
        let sites = isSplit
            ? siteManagement + count(.pendingSiteSupervisorSupportTickets)
            : count(.pendingSiteSupportTickets)
        return count(.pendingEmployeeSupportTickets) + sites
    }

    /// The badge of the company's "Account Delete Request" group: the sum of the requester
    /// types it lists, or the unsplit total when the server sends no split. Only the owner
    /// sees the requests of the company's own staff.
    public func pendingAccountDeleteRequestsMenuCount(includingCompanyRole: Bool) -> Int? {
        let split: [Field] = [
            .pendingAccountDeleteRequestsEmployee,
            .pendingAccountDeleteRequestsSiteManagement,
            .pendingAccountDeleteRequestsSiteSupervisor,
            .pendingAccountDeleteRequestsCompanyRole,
        ]
        guard split.contains(where: { values[$0] != nil }) else {
            return values[.pendingAccountDeleteRequests]
        }
        return count(.pendingAccountDeleteRequestsEmployee)
            + count(.pendingAccountDeleteRequestsSiteManagement)
            + count(.pendingAccountDeleteRequestsSiteSupervisor)
            + (includingCompanyRole ? count(.pendingAccountDeleteRequestsCompanyRole) : 0)
    }
}
