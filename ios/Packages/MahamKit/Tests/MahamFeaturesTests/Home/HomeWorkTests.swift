import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

@MainActor
@Suite("Home: the header's address")
struct HomeHeaderAddressTests {
    @Test("the phone's address shows under the name, after the location question of the first visit")
    func address() async {
        let harness = await HomeHarness.signedIn(as: .guard)
        harness.location.status = .notAsked
        #expect(harness.home.headerSubtitle == nil)

        await harness.home.appear()
        await harness.home.locating?.value

        #expect(harness.location.permissionRequests == 1)
        #expect(harness.addresses.asked.get() == [AttendanceSample.atSite])
        #expect(harness.home.headerSubtitle == AttendanceSample.address.fullAddress)
    }

    @Test("without the location permission there is no second line and nothing is looked up")
    func refused() async {
        let harness = await HomeHarness.signedIn(as: .company)
        harness.location.status = .refused

        await harness.home.appear()
        await harness.home.locating?.value

        #expect(harness.location.permissionRequests == 0)
        #expect(harness.addresses.asked.get().isEmpty)
        #expect(harness.home.headerSubtitle == nil)
    }

    @Test("an address that cannot be found leaves the name alone")
    func noAddress() async {
        let harness = await HomeHarness.signedIn(as: .siteSupervisor)
        harness.addresses.answer.set(nil)

        await harness.home.appear()
        await harness.home.locating?.value

        #expect(harness.home.headerSubtitle == nil)
    }
}

@MainActor
@Suite("Home: the Pending and Today cards")
struct HomeWorkCardTests {
    private static let summary = DashboardSummary([
        .onTime: 7, .late: 2, .notIn: 3, .onLeave: 1,
        .pendingApprovals: 2, .pendingApprovalsSiteSupervisors: 1,
        .pendingManualEntries: 1,
        .pendingLeaveRequests: 3,
        .pendingMissedSelfieActions: 1,
        .pendingEmployeeComplaints: 1,
        .pendingEmployeeSupportTickets: 2,
        .pendingProfileRequests: 0,
        .pendingSiteManagementIncidentReports: 5,
        .pendingGuardIncidentReports: 4,
    ])

    @Test("a site supervisor's card lists each kind that waits, in order, and each row opens its list on what waits")
    func supervisor() async {
        let harness = await HomeHarness.signedIn(as: .siteSupervisor)
        harness.menu.dashboard.outcome.set(.success(Self.summary))

        await harness.home.appear()

        let rows: [PendingRow] = harness.home.pendingRows
        #expect(rows.map(\.kind) == [
            .attendanceApproval, .manualEntry, .leave, .missedSelfieActions, .complaints, .support, .incidentReports,
        ])
        // The supervisor's incident count is their own reports and their employees', as in the menu.
        #expect(rows.map(\.count) == [3, 1, 3, 1, 1, 2, 4])
        for row in rows { harness.home.openPending(row) }
        #expect(harness.pushed == [
            .pendingList(.attendanceApproval),
            .manualEntryReview(ManualEntryListArguments(status: .pending)),
            .pendingList(.leaves),
            .pendingList(.missedSelfieActions),
            .complaints,
            .supportTickets,
            .pendingList(.incidentReports),
        ])
    }

    @Test("the owner sees every kind that waits; staff only those their role may open, and Support always")
    func company() async {
        let owner = await HomeHarness.signedIn(as: .company)
        owner.menu.dashboard.outcome.set(.success(Self.summary))
        await owner.home.appear()
        #expect(owner.home.pendingRows.map(\.kind) == [
            .attendanceApproval, .manualEntry, .leave, .missedSelfieActions, .complaints, .support, .incidentReports,
        ])
        #expect(owner.home.pendingRows.last?.count == 9)

        let staff = await HomeHarness.signedIn(as: .companyRole, permissions: [.companyDashboard, .leaveList])
        staff.menu.dashboard.outcome.set(.success(Self.summary))
        await staff.home.appear()
        #expect(staff.home.pendingRows.map(\.kind) == [.leave, .support])
    }

    @Test("a guard and an empty summary show no Pending card and no Today card")
    func nothing() async {
        let guardHarness = await HomeHarness.signedIn(as: .guard)
        await guardHarness.home.appear()
        #expect(guardHarness.home.pendingRows.isEmpty)
        #expect(guardHarness.home.todayCounts == nil)

        let supervisor = await HomeHarness.signedIn(as: .siteSupervisor)
        supervisor.menu.dashboard.outcome.set(.success(DashboardSummary()))
        await supervisor.home.appear()
        #expect(supervisor.home.pendingRows.isEmpty)
        #expect(supervisor.home.todayCounts?.map(\.count) == [0, 0, 0, 0])
    }

    @Test("Today: on time, late, absent and on leave; each opens the employees' attendance of today on it")
    func today() async {
        let harness = await HomeHarness.signedIn(as: .siteSupervisor)
        harness.menu.dashboard.outcome.set(.success(Self.summary))

        await harness.home.appear()

        let counts: [TodayCount] = harness.home.todayCounts ?? []
        #expect(counts.map(\.status) == [.onTime, .late, .absent, .leave])
        #expect(counts.map(\.count) == [7, 2, 3, 1])
        #expect(counts.map(\.status.title) == [.onTimeGuards, .lateCheckins, .attendanceApprovalAbsent, .leave])
        for count in counts { harness.home.openToday(count) }
        #expect(harness.pushed == [
            .todayAttendance(.onTime), .todayAttendance(.late), .todayAttendance(.absent), .todayAttendance(.leave),
        ])
    }

    @Test("a company role sees Today only with the attendance list permission")
    func todayPermission() async {
        let without = await HomeHarness.signedIn(as: .companyRole, permissions: [.companyDashboard])
        without.menu.dashboard.outcome.set(.success(Self.summary))
        await without.home.appear()
        #expect(without.home.todayCounts == nil)

        let with = await HomeHarness.signedIn(as: .companyRole, permissions: [.companyDashboard, .attendanceList])
        with.menu.dashboard.outcome.set(.success(Self.summary))
        await with.home.appear()
        #expect(with.home.todayCounts?.count == 4)
    }
}

@Suite("Pending work: the rules")
struct PendingWorkRuleTests {
    @Test("nothing before the summary arrives")
    func noSummary() {
        let access = AccessControl(accountType: .company, permissions: PermissionSet([]))
        #expect(PendingWork.rows(accountType: .company, access: access, summary: nil).isEmpty)
        #expect(PendingWork.today(accountType: .company, access: access, summary: nil) == nil)
    }

    @Test("a kind with nothing waiting has no row")
    func zero() {
        let access = AccessControl(accountType: .siteSupervisor, permissions: PermissionSet([]))
        let rows = PendingWork.rows(
            accountType: .siteSupervisor,
            access: access,
            summary: DashboardSummary([.pendingLeaveRequestsSiteSupervisors: 2, .pendingApprovals: 0])
        )
        #expect(rows == [PendingRow(kind: .leave, count: 2)])
    }

    @Test("each row is named and drawn as the menu row of its list")
    func words() {
        #expect(PendingKind.allCases.map(\.title) == [
            .attendanceApproval, .attendanceApprovalManualEntry, .leave, .missedSelfieActions, .complaints, .support,
            .profileUpdateRequests, .incidentReports,
        ])
        #expect(PendingKind.profileUpdateRequests.route == .pendingList(.profileUpdateRequests))
    }
}
