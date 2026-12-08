import Foundation
import MahamCore

/// A kind of request that waits for the signed-in user, in the order the Home "Pending"
/// card lists them.
public enum PendingKind: String, Sendable, Hashable, CaseIterable {
    case attendanceApproval
    case manualEntry
    case leave
    case missedSelfieActions
    case complaints
    case support
    case profileUpdateRequests
    case incidentReports

    /// The words of the menu row that leads to the same list.
    public var title: LKey {
        switch self {
        case .attendanceApproval: return .attendanceApproval
        case .manualEntry: return .attendanceApprovalManualEntry
        case .leave: return .leave
        case .missedSelfieActions: return .missedSelfieActions
        case .complaints: return .complaints
        case .support: return .support
        case .profileUpdateRequests: return .profileUpdateRequests
        case .incidentReports: return .incidentReports
        }
    }

    /// The symbol of the menu row that leads to the same list.
    public var icon: MenuIcon {
        switch self {
        case .attendanceApproval, .manualEntry: return .calendar
        case .leave: return .leave
        case .missedSelfieActions: return .camera
        case .complaints: return .info
        case .support: return .support
        case .profileUpdateRequests: return .profile
        case .incidentReports: return .note
        }
    }

    /// The list on what waits. Complaints and tickets open their kinds first, whose
    /// counted rows open their lists on what waits.
    public var route: Route {
        switch self {
        case .attendanceApproval: return .pendingList(.attendanceApproval)
        case .manualEntry: return .manualEntryReview(ManualEntryListArguments(status: .pending))
        case .leave: return .pendingList(.leaves)
        case .missedSelfieActions: return .pendingList(.missedSelfieActions)
        case .complaints: return .complaints
        case .support: return .supportTickets
        case .profileUpdateRequests: return .pendingList(.profileUpdateRequests)
        case .incidentReports: return .pendingList(.incidentReports)
        }
    }
}

/// One row of the "Pending" card: what waits, and how many.
public struct PendingRow: Sendable, Hashable, Identifiable {
    public let kind: PendingKind
    public let count: Int

    public init(kind: PendingKind, count: Int) {
        self.kind = kind
        self.count = count
    }

    public var id: PendingKind { kind }
}

/// One figure of the "Today" card: how many people are in a status today.
public struct TodayCount: Sendable, Hashable, Identifiable {
    public let status: AttendanceListFilter
    public let count: Int

    public init(status: AttendanceListFilter, count: Int) {
        self.status = status
        self.count = count
    }

    public var id: AttendanceListFilter { status }

    /// The employees' attendance of today, on this status.
    public var route: Route { .todayAttendance(status) }
}

/// What waits for a site supervisor, the company and its staff, read from the dashboard
/// summary the profile menu reads, with the menu's permission rules, so that Home and the
/// menu never disagree. A guard manages no requests and sees neither card. The same rules
/// as on Android.
public enum PendingWork {
    /// The kinds with at least one waiting request that the viewer may open, in card order.
    public static func rows(accountType: AccountType, access: AccessControl, summary: DashboardSummary?) -> [PendingRow] {
        guard let summary else { return [] }
        let candidates: [(PendingKind, Int, Bool)]
        switch accountType {
        case .company, .companyRole:
            candidates = [
                (.attendanceApproval, summary.pendingApprovalsCount, access.allows(.attendanceApprovalList)),
                (.manualEntry, summary.pendingManualEntriesCount, access.allows(.manualEntryList)),
                (.leave, summary.pendingLeaveRequestsCount, access.allows(.leaveList)),
                (.missedSelfieActions, summary[.pendingMissedSelfieActions] ?? 0, access.allows(.missedSelfieList)),
                (.complaints, summary.pendingComplaintsMenuCount, access.allows(.complaintList)),
                // Support sits in the settings menu of every account, without a permission.
                (.support, summary.pendingSupportTicketsMenuCount, true),
                (.profileUpdateRequests, summary[.pendingProfileRequests] ?? 0, access.allows(.profileUpdateRequestList)),
                (.incidentReports, summary.pendingIncidentReportsMenuCount, access.allows(.incidentReportList)),
            ]
        case .siteSupervisor:
            candidates = [
                (.attendanceApproval, summary.pendingApprovalsCount, true),
                (.manualEntry, summary.pendingManualEntriesCount, true),
                (.leave, summary.pendingLeaveRequestsCount, true),
                (.missedSelfieActions, summary[.pendingMissedSelfieActions] ?? 0, true),
                (.complaints, summary.pendingComplaintsMenuCount, true),
                (.support, summary.pendingSupportTicketsMenuCount, true),
                (.profileUpdateRequests, summary[.pendingProfileRequests] ?? 0, true),
                (.incidentReports, summary.pendingSupervisedIncidentReportsCount, true),
            ]
        case .guard, .admin, .subAdmin, .siteManagement, .unknown:
            return []
        }
        return candidates.compactMap { (kind: PendingKind, count: Int, allowed: Bool) -> PendingRow? in
            allowed && count > 0 ? PendingRow(kind: kind, count: count) : nil
        }
    }

    /// Today's attendance of the employees: on time, late, absent and on leave, for those
    /// who may open the employees' attendance list, which each figure opens on its status.
    /// A company role needs `attendance_list`. Nil for a guard, and until the summary is in.
    public static func today(accountType: AccountType, access: AccessControl, summary: DashboardSummary?) -> [TodayCount]? {
        guard let summary else { return nil }
        switch accountType {
        case .company, .companyRole:
            guard access.allows(.attendanceList) else { return nil }
        case .siteSupervisor:
            break
        case .guard, .admin, .subAdmin, .siteManagement, .unknown:
            return nil
        }
        return [
            TodayCount(status: .onTime, count: summary[.onTime] ?? 0),
            TodayCount(status: .late, count: summary[.late] ?? 0),
            TodayCount(status: .absent, count: summary[.notIn] ?? 0),
            TodayCount(status: .leave, count: summary[.onLeave] ?? 0),
        ]
    }
}
