import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

@MainActor
@Suite("Home: what each account type sees")
struct HomeLayoutTests {
    @Test("the owner sees both count cards, every tile and the availability overview")
    func owner() async {
        let harness = await HomeHarness.signedIn(as: .company)
        let home = harness.home

        #expect(home.layout == .company)
        #expect(home.showsSitesCard)
        #expect(home.showsAttendanceCard == false)
        #expect(home.showsAvailability)
        #expect(home.showsSOS == false)
        #expect(home.shortcuts.map(\.id) == [
            "site", "siteSupervisor", "employee", "shifting", "scheduling", "task", "penalties", "leave",
            "delivery", "deliveryTypes", "payroll", "news",
        ])
        #expect(home.shortcuts.map(\.title) == [
            .site, .siteSupervisorList, .employee, .shifting, .schedulingListTitle, .task, .penalties, .leave,
            .deliveryTitle, .deliveryTypes, .payroll, .newsTitle,
        ])
    }

    @Test("a staff member sees the tiles their role lists", arguments: [
        ([PermissionKey.companyDashboard], [String]()),
        ([.companyDashboard, .siteList, .leaveList, .deliveryTypeList], ["site", "leave", "deliveryTypes"]),
        ([.companyDashboard, .siteSupervisorList, .employeeList, .shiftingList, .schedulingList, .taskMainList,
          .penaltyList, .deliveryList],
         ["siteSupervisor", "employee", "shifting", "scheduling", "task", "penalties", "delivery"]),
        // "Payroll" needs what the month dashboard needs; "News" the right to create news.
        ([.companyDashboard, .payrollSettingList], [String]()),
        ([.companyDashboard, .payrollSettingList, .payrollRelease, .newsCreateList], ["payroll", "news"]),
    ])
    func staffTiles(permissions: [PermissionKey], expected: [String]) async {
        let harness = await HomeHarness.signedIn(as: .companyRole, permissions: permissions)

        #expect(harness.home.shortcuts.map(\.id) == expected)
        #expect(harness.home.showsAvailability == false)
    }

    @Test("staff see the availability overview only with its permission")
    func staffAvailability() async {
        let harness = await HomeHarness.signedIn(
            as: .companyRole, permissions: [.companyDashboard, .employeeAvailabilityList]
        )
        #expect(harness.home.showsAvailability)
    }

    @Test("a site supervisor sees the attendance card, their tiles, SOS, and no site count")
    func siteSupervisor() async {
        let harness = await HomeHarness.signedIn(as: .siteSupervisor)
        let home = harness.home

        #expect(home.layout == .siteSupervisor)
        #expect(home.showsSitesCard == false)
        #expect(home.showsAttendanceCard)
        #expect(home.showsAvailability == false)
        #expect(home.showsSOS)
        #expect(home.shortcuts.map(\.id) == [
            "task", "taskPenalties", "leave", "visitor", "delivery", "shifting", "scheduling",
        ])
    }

    @Test("a guard sees the attendance card and nine buttons by daily use, the last of which opens the menu")
    func guardHome() async {
        let harness = await HomeHarness.signedIn(as: .guard)
        let home = harness.home

        #expect(home.layout == .guard)
        #expect(home.phase == .ready)
        #expect(home.showsAttendanceCard)
        #expect(home.showsSOS)
        // "Tasks And Logs" is the Tasks tab already, so it left the grid.
        #expect(home.shortcuts.map(\.title) == [
            .leave, .payslips, .newsTitle, .visitornlog, .deliveryTitle, .incidentReport, .chat, .assets, .moreActions,
        ])

        for shortcut in home.shortcuts { home.open(shortcut) }
        #expect(harness.menu.navigation.selection == .home)
        #expect(harness.pushed == [
            .leaves, .payslips, .myNews, .visitorLog, .deliveries, .incidentReports, .chat, .assets, .profileMenu,
        ])
    }

    @Test("every tile of the owner and of a site supervisor leads to its module")
    func tileRoutes() async {
        let owner = await HomeHarness.signedIn(as: .company)
        for shortcut in owner.home.shortcuts { owner.home.open(shortcut) }
        #expect(owner.pushed == [
            .sites, .siteSupervisors, .employees, .shiftings, .schedules, .taskList, .penalties, .leaves,
            .deliveries, .deliveryTypes, .managePayslips(.employees), .manageNews,
        ])

        let supervisor = await HomeHarness.signedIn(as: .siteSupervisor)
        for shortcut in supervisor.home.shortcuts { supervisor.home.open(shortcut) }
        #expect(supervisor.pushed == [
            .taskList, .taskPenalties, .leaves, .visitorLog, .deliveries, .shiftings, .schedules,
        ])
    }

    @Test("line breaks meant for the Flutter layout are taken out of a tile's label")
    func singleLine() {
        #expect(HomeShortcuts.singleLine("Tasks &\\nLogs") == "Tasks & Logs")
        #expect(HomeShortcuts.singleLine("Visitor\n Log ") == "Visitor Log")
        #expect(HomeShortcuts.singleLine("Chat") == "Chat")
    }

    @Test("the header shows the user and leads to the profile menu and the notifications")
    func header() async {
        let harness = await HomeHarness.signedIn(as: .company, image: " profile/me.jpg ")
        let home = harness.home

        #expect(home.userName == "sara ahmed")
        #expect(home.profileImagePath == "profile/me.jpg")
        home.openProfile()
        home.openNotifications()
        #expect(harness.pushed == [.profileMenu, .notifications])

        let plain = await HomeHarness.signedIn(as: .company, image: "  ")
        #expect(plain.home.profileImagePath == nil)
    }
}

@MainActor
@Suite("Home: the dashboard of a company")
struct HomeDashboardModelTests {
    @Test("appearing connects the socket and fetches the counts and the overview")
    func appear() async {
        let harness = await HomeHarness.signedIn(as: .company)
        let counts = HomeDashboard(totalSites: 4, todaySites: 1, totalEmployees: 30, todayEmployees: 2, isCEOAssigned: false)
        harness.menu.dashboard.dashboardOutcome.set(.success(counts))
        harness.scheduling.availability.set(["free": .success([]), "7": .success([])])
        #expect(harness.home.phase == .loading)

        await harness.home.appear()

        #expect(harness.socket.authorizations == ["access-1"])
        #expect(harness.home.phase == .ready)
        #expect(harness.home.dashboard == counts)
        #expect(harness.home.showsCEOAlert)
        #expect(harness.scheduling.availabilityRequests.get().count == 2)
        // A company has no attendance and no assignments of its own.
        #expect(harness.attendance.requests.get().isEmpty)
        #expect(harness.scheduling.shiftRequests.get().isEmpty)
        #expect(harness.scheduling.runningCalls.get() == 0)
        #expect(harness.menu.messages.current == nil)
    }

    @Test("the CEO warning is for the owner only, and only when the server says nobody is assigned")
    func ceoAlert() async {
        let owner = await HomeHarness.signedIn(as: .company)
        owner.menu.dashboard.dashboardOutcome.set(.success(HomeDashboard(isCEOAssigned: true)))
        await owner.home.appear()
        #expect(owner.home.showsCEOAlert == false)

        owner.menu.dashboard.dashboardOutcome.set(.success(HomeDashboard()))
        await owner.home.appear()
        #expect(owner.home.showsCEOAlert == false)

        let staff = await HomeHarness.signedIn(as: .companyRole, permissions: [.companyDashboard])
        staff.menu.dashboard.dashboardOutcome.set(.success(HomeDashboard(isCEOAssigned: false)))
        await staff.home.appear()
        #expect(staff.home.phase == .ready)
        #expect(staff.home.showsCEOAlert == false)
    }

    @Test("staff without the dashboard permission are refused and nothing is fetched")
    func denied() async {
        let harness = await HomeHarness.signedIn(as: .companyRole, permissions: [.siteList])

        await harness.home.appear()

        #expect(harness.home.phase == .denied)
        #expect(harness.menu.dashboard.dashboardCalls.get() == 0)
        #expect(harness.scheduling.availabilityRequests.get().isEmpty)
        // The socket is still wanted: the bell and a forced sign-out depend on it.
        #expect(harness.socket.authorizations.count == 1)
    }

    @Test("a failed first fetch shows the error with a banner; a later one keeps the counts")
    func failure() async {
        let harness = await HomeHarness.signedIn(as: .company)
        harness.menu.dashboard.dashboardOutcome.set(.failure(.noConnection))

        await harness.home.appear()

        #expect(harness.home.phase == .failed(APIError.noConnection.summary))
        #expect(harness.menu.errorText == .key(.internetErrorDescription))

        harness.menu.dashboard.dashboardOutcome.set(.success(HomeDashboard(totalSites: 2)))
        await harness.home.appear()
        #expect(harness.home.phase == .ready)

        harness.menu.dashboard.dashboardOutcome.set(.failure(.timeout))
        await harness.home.refresh()
        #expect(harness.home.phase == .ready)
        #expect(harness.home.dashboard?.totalSites == 2)
        #expect(harness.menu.errorText == .key(.timeoutErrorMessage))
    }

    @Test("a fetch that is cancelled because Home went off screen is not a failure")
    func cancelled() async {
        let harness = await HomeHarness.signedIn(as: .company)
        harness.menu.dashboard.dashboardOutcome.set(.failure(.cancelled))

        await harness.home.appear()

        #expect(harness.home.phase == .loading)
        #expect(harness.menu.messages.current == nil)
    }

    @Test("pull to refresh fetches the profile, the counts and the overview, and asks for the alerts again")
    func refresh() async {
        let harness = await HomeHarness.signedIn(as: .company)
        harness.menu.dashboard.dashboardOutcome.set(.success(HomeDashboard()))
        await harness.home.appear()
        harness.socket.establish()
        let profilesBefore = harness.menu.users.calls.get().profiles
        let emittedBefore = harness.socket.emitted.count

        await harness.home.refresh()

        #expect(harness.menu.users.calls.get().profiles == profilesBefore + 1)
        #expect(harness.menu.dashboard.dashboardCalls.get() == 2)
        #expect(harness.scheduling.availabilityRequests.get().count == 4)
        #expect(harness.socket.emitted.count == emittedBefore + 1)
    }

    @Test("the gap warning beside a person is shown as a message, and View more opens the list")
    func availabilityActions() async {
        let harness = await HomeHarness.signedIn(as: .company)

        harness.home.showGapWarning(for: EmployeeAvailability(gapFreeDays: 2))
        #expect(harness.menu.messages.current?.text == .key(.freeDaysBeforeNextScheduling, ["2"]))

        harness.home.openAvailabilityList()
        await harness.home.selectWorkforce(.siteSupervisors)
        harness.home.openAvailabilityList()
        #expect(harness.pushed == [.employeeAvailability, .siteSupervisorAvailability])
    }

    @Test("the answers are emptied when the session ends and an answer for it is dropped")
    func reset() async throws {
        let harness = await HomeHarness.signedIn(as: .company)
        harness.menu.dashboard.dashboardOutcome.set(.success(HomeDashboard(totalSites: 9)))
        await harness.home.appear()
        let gate = Gate()
        harness.menu.dashboard.dashboardGate.set(gate)
        let late = Task { await harness.home.appear() }
        #expect(await eventually { await gate.hasArrival })

        try await harness.session.signOut()
        #expect(harness.home.dashboard == nil)

        await gate.open()
        await late.value
        #expect(harness.home.dashboard == nil)
    }
}

@MainActor
@Suite("Home: attendance and schedule of field staff")
struct HomeAttendanceTests {
    private static func open(since secondsAgo: TimeInterval) -> [DailyAttendance] {
        let now = HomeSample.now
        return [
            DailyAttendance(id: "today", periods: []),
            DailyAttendance(id: "yesterday", periods: [
                AttendancePeriod(id: "v1", checkIn: now.addingTimeInterval(-7_200), checkOut: now.addingTimeInterval(-5_400)),
                AttendancePeriod(id: "broken", checkIn: now, checkOut: now.addingTimeInterval(-60)),
                AttendancePeriod(id: "v2", checkIn: now.addingTimeInterval(-secondsAgo)),
            ]),
        ]
    }

    @Test("a guard's Home fetches the running schedule, two days of attendance and today's assignments")
    func guardLoads() async {
        let harness = await HomeHarness.signedIn(as: .guard)
        harness.scheduling.running.set(.success(HomeSample.running()))
        harness.attendance.outcome.set(.success(Self.open(since: 600)))
        harness.scheduling.shifts.set(.success([HomeSample.shift("a-1")]))

        await harness.home.appear()

        // Kuwait is already on the 15th while UTC is on the 14th.
        #expect(harness.attendance.requests.get() == [.init(from: "2023-11-14", to: "2023-11-15")])
        #expect(harness.scheduling.shiftRequests.get() == [
            .init(from: "2023-11-15", to: "2023-11-15", page: 1, limit: 10),
        ])
        #expect(harness.scheduling.runningCalls.get() == 1)
        // A guard has no dashboard counts.
        #expect(harness.menu.dashboard.dashboardCalls.get() == 0)
        #expect(harness.home.isCheckedIn)
        #expect(harness.home.lastCheckIn == HomeSample.now.addingTimeInterval(-600))
        #expect(harness.home.attendanceActionTitle == .attendanceCheckOut)
        #expect(harness.home.attendanceState == .checkedIn)
        #expect(harness.home.isLoadingShifts == false)
    }

    @Test("a site supervisor's Home fetches the employee count as well")
    func supervisorLoads() async {
        let harness = await HomeHarness.signedIn(as: .siteSupervisor)
        harness.menu.dashboard.dashboardOutcome.set(.success(HomeDashboard(totalEmployees: 6)))
        #expect(harness.home.phase == .loading)

        await harness.home.appear()

        #expect(harness.home.phase == .ready)
        #expect(harness.home.dashboard?.totalEmployees == 6)
        #expect(harness.attendance.requests.get().count == 1)
        #expect(harness.scheduling.shiftRequests.get().count == 1)
        #expect(harness.scheduling.runningCalls.get() == 1)
        #expect(harness.scheduling.availabilityRequests.get().isEmpty)
    }

    @Test("the hours worked are those of the day with the open visit, counted up to now")
    func workedTime() async {
        let harness = await HomeHarness.signedIn(as: .guard)
        #expect(harness.home.workedText(at: HomeSample.now) == "00:00:00")
        harness.attendance.outcome.set(.success(Self.open(since: 600)))
        await harness.home.appear()

        // Thirty minutes earlier, ten minutes in the open visit; the broken record adds nothing.
        #expect(harness.home.workedSeconds(at: HomeSample.now) == 2_400)
        #expect(harness.home.workedText(at: HomeSample.now.addingTimeInterval(5)) == "00:40:05")
        #expect(harness.home.attendanceDetailsID == "today")

        harness.home.openAttendanceDetails()
        #expect(harness.pushed == [.attendanceDetails(attendanceID: "today")])
    }

    @Test("after the check-out the counter is back at zero and the last check-in is remembered")
    func checkedOut() async {
        let harness = await HomeHarness.signedIn(as: .guard)
        harness.attendance.outcome.set(.success(Self.open(since: 600)))
        await harness.home.appear()

        let closed = AttendancePeriod(id: "v2", checkIn: HomeSample.now.addingTimeInterval(-600), checkOut: HomeSample.now)
        harness.attendance.outcome.set(.success([DailyAttendance(id: "today", periods: [closed])]))
        await harness.home.reloadAttendance()

        #expect(harness.home.isCheckedIn == false)
        #expect(harness.home.attendanceActionTitle == .attendanceCheckIn)
        #expect(harness.home.attendanceState == .checkedOut)
        #expect(harness.home.workedSeconds(at: HomeSample.now) == 0)
        #expect(harness.home.lastCheckIn == HomeSample.now.addingTimeInterval(-600))
        #expect(harness.scheduling.runningCalls.get() == 2)
    }

    @Test("without attendance there is no arrow to the details")
    func noDetails() async {
        let harness = await HomeHarness.signedIn(as: .guard)
        await harness.home.appear()

        #expect(harness.home.attendanceDetailsID == nil)
        harness.home.openAttendanceDetails()
        #expect(harness.pushed.isEmpty)
    }

    @Test("the card's date and clock are the company's")
    func dateAndClock() async {
        let harness = await HomeHarness.signedIn(as: .guard)

        #expect(harness.home.dateText(languageCode: "en") == "Wednesday 15, Nov 2023")
        #expect(harness.home.clockText(at: HomeSample.now.addingTimeInterval(1)) == "01:13:21 AM")
    }

    @Test("the check-in button appears once the server has named a running schedule, and stays")
    func checkInControl() async {
        let harness = await HomeHarness.signedIn(as: .guard)
        #expect(harness.home.showsCheckInControl == false)

        await harness.home.appear()
        #expect(harness.home.showsCheckInControl == false)

        harness.scheduling.running.set(.success(HomeSample.running()))
        await harness.home.appear()
        #expect(harness.home.showsCheckInControl)
        #expect(harness.menu.base.preferences.bool(forKey: PreferenceKey.hasSeenRunningSchedule) == true)

        harness.scheduling.running.set(.success(nil))
        await harness.home.appear()
        #expect(harness.home.runningSchedule == nil)
        #expect(harness.home.showsCheckInControl)
    }

    @Test("a guard can raise an SOS only while checked in; a site supervisor always can")
    func sos() async {
        let harness = await HomeHarness.signedIn(as: .guard)
        await harness.home.appear()

        harness.home.openSOS()
        #expect(harness.menu.errorText == .key(.sosAlertMessage))
        #expect(harness.menu.messages.current?.actionTitle == .attendanceCheckIn)
        #expect(harness.pushed.isEmpty)

        harness.attendance.outcome.set(.success(Self.open(since: 60)))
        await harness.home.appear()
        harness.home.openSOS()
        #expect(harness.pushed == [.sos])

        let supervisor = await HomeHarness.signedIn(as: .siteSupervisor)
        supervisor.home.openSOS()
        #expect(supervisor.pushed == [.sos])
    }

    @Test("the check-in a message offers brings Home to the front and starts the card's check-in")
    func checkInFromAnywhere() async {
        let harness = await HomeHarness.signedIn(as: .guard)
        await harness.home.appear()
        let starts = Locked(0)
        harness.home.startsAttendance = { starts.update { $0 += 1 } }
        harness.menu.navigation.push(.notifications)
        harness.menu.navigation.select(.tasks)

        harness.home.openSOS()
        harness.menu.messages.performAction()

        #expect(harness.menu.navigation.selection == .home)
        #expect(harness.menu.navigation.path(for: .home).isEmpty)
        #expect(await eventually { starts.get() == 1 })
    }

    @Test("the card's state: checked in while a visit is open, checked out after a visit ended today")
    func attendanceStateRule() {
        let clock = CompanyClock(timeZoneName: "Asia/Kuwait", now: { HomeSample.now })
        let now = HomeSample.now
        func day(_ periods: [AttendancePeriod]) -> [DailyAttendance] { [DailyAttendance(id: "today", periods: periods)] }

        #expect(HomeModel.attendanceState(of: [], clock: clock) == .notCheckedIn)
        #expect(HomeModel.attendanceState(of: Self.open(since: 60), clock: clock) == .checkedIn)
        let endedNow = AttendancePeriod(id: "v1", checkIn: now.addingTimeInterval(-600), checkOut: now)
        #expect(HomeModel.attendanceState(of: day([endedNow]), clock: clock) == .checkedOut)
        // Kuwait's day began at 21:00 UTC: a check-out at 20:00 UTC was yesterday's.
        let endedYesterday = AttendancePeriod(
            id: "v0",
            checkIn: now.addingTimeInterval(-12_000),
            checkOut: now.addingTimeInterval(-8_000)
        )
        #expect(HomeModel.attendanceState(of: day([endedYesterday]), clock: clock) == .notCheckedIn)
        // A night shift begun yesterday and ended after midnight was today's.
        let night = AttendancePeriod(id: "n1", checkIn: now.addingTimeInterval(-30_000), checkOut: now.addingTimeInterval(-3_000))
        #expect(HomeModel.attendanceState(of: day([night]), clock: clock) == .checkedOut)
    }

    @Test("the card shows no state before today's attendance has been read")
    func attendanceStateUnknown() async {
        let harness = await HomeHarness.signedIn(as: .guard)
        #expect(harness.home.attendanceState == nil)

        await harness.home.appear()
        #expect(harness.home.attendanceState == .notCheckedIn)
    }

    @Test("failures of the schedule and the attendance are shown as a banner")
    func failures() async {
        let harness = await HomeHarness.signedIn(as: .guard)
        harness.attendance.outcome.set(.failure(.http(HTTPFailure(status: 400, message: "Bad dates"))))

        await harness.home.appear()

        #expect(harness.menu.errorText == .verbatim("Bad dates"))
        #expect(harness.home.isCheckedIn == false)
    }
}

@MainActor
@Suite("Home: the Today Schedule card")
struct TodayScheduleTests {
    private let clock = CompanyClock(timeZoneName: "Asia/Kuwait", now: { HomeSample.now })

    @Test("a guard's card lists every assignment of today, and the info button opens the first")
    func guardList() async {
        let harness = await HomeHarness.signedIn(as: .guard)
        #expect(harness.home.todaySchedule == .loading)
        let first = HomeSample.shift("a-1")
        let second = HomeSample.shift("a-2", siteName: "Mall", name: " ", start: "22:00", end: "06:00")
        harness.scheduling.shifts.set(.success([first, second]))

        await harness.home.appear()

        guard case .assignments(let entries, let details) = harness.home.todaySchedule else {
            Issue.record("Expected the assignments.")
            return
        }
        #expect(details == first)
        #expect(entries.map(\.title) == [.verbatim("Morning Shift"), .key(.todaySchedule)])
        #expect(entries.map(\.time) == ["08:00 AM to 04:30 PM", "10:00 PM to 06:00 AM"])
        #expect(entries.map(\.siteName) == ["Tower A", "Mall"])
        #expect(entries.map(\.address) == ["Tower A, Kuwait City", "Mall, Kuwait City"])

        harness.home.openShiftDetails(first)
        #expect(harness.pushed == [.shiftDetails(first)])
    }

    @Test("no assignments, no connection and other failures each have their own card")
    func guardPlaceholders() async {
        let harness = await HomeHarness.signedIn(as: .guard)

        await harness.home.appear()
        #expect(harness.home.todaySchedule == .empty)

        let offline = await HomeHarness.signedIn(as: .guard)
        offline.scheduling.shifts.set(.failure(.noConnection))
        await offline.home.appear()
        #expect(offline.home.todaySchedule == .offline)
        // The card says it; there is no banner for the assignments.
        #expect(offline.menu.messages.current == nil)

        let broken = await HomeHarness.signedIn(as: .guard)
        broken.scheduling.shifts.set(.failure(.timeout))
        await broken.home.appear()
        #expect(broken.home.todaySchedule == .empty)
    }

    @Test("a cancelled fetch leaves the card loading, and a later one fills it")
    func cancelledShifts() async {
        let harness = await HomeHarness.signedIn(as: .guard)
        harness.scheduling.shifts.set(.failure(.cancelled))
        harness.scheduling.running.set(.failure(.cancelled))
        harness.attendance.outcome.set(.failure(.cancelled))

        await harness.home.appear()
        #expect(harness.home.todaySchedule == .loading)
        #expect(harness.menu.messages.current == nil)

        harness.scheduling.shifts.set(.success([]))
        await harness.home.appear()
        #expect(harness.home.todaySchedule == .empty)
    }

    @Test("a failed refresh keeps the assignments that were shown")
    func keepsOnFailure() async {
        let harness = await HomeHarness.signedIn(as: .guard)
        harness.scheduling.shifts.set(.success([HomeSample.shift("a-1")]))
        await harness.home.appear()

        harness.scheduling.shifts.set(.failure(.noConnection))
        await harness.home.appear()

        guard case .assignments(let entries, _) = harness.home.todaySchedule else {
            Issue.record("Expected the assignments.")
            return
        }
        #expect(entries.count == 1)
    }

    @Test("a site supervisor's card shows the running schedule only, with the hours of its assignment")
    func supervisorRunning() async {
        let harness = await HomeHarness.signedIn(as: .siteSupervisor)
        harness.menu.dashboard.dashboardOutcome.set(.success(HomeDashboard()))
        #expect(harness.home.todaySchedule == .loading)
        let other = HomeSample.shift("a-0", site: "site-9", siteName: "Elsewhere")
        let match = HomeSample.shift("sched-1", siteName: "Tower A")
        harness.scheduling.shifts.set(.success([other, match]))

        await harness.home.appear()
        #expect(harness.home.todaySchedule == .empty)

        harness.scheduling.running.set(.success(HomeSample.running("sched-1")))
        await harness.home.appear()

        guard case .assignments(let entries, let details) = harness.home.todaySchedule else {
            Issue.record("Expected the running schedule.")
            return
        }
        #expect(details == match)
        #expect(entries.count == 1)
        #expect(entries[0].title == .verbatim("Morning Shift"))
        #expect(entries[0].time == "08:00 AM to 04:30 PM")
        #expect(entries[0].siteName == "Tower A")
    }

    @Test("a running schedule without a matching assignment shows its own dates and site, and no info button")
    func supervisorUnmatched() {
        let running = HomeSample.running(
            "sched-1",
            from: HomeSample.date("2023-11-01T21:00:00Z"),
            to: HomeSample.date("2023-11-30T20:59:00Z")
        )

        let card = TodaySchedule.running(running, shifts: [], isLoading: false, clock: clock)

        guard case .assignments(let entries, let details) = card else {
            Issue.record("Expected the running schedule.")
            return
        }
        #expect(details == nil)
        #expect(entries[0].title == .key(.todaySchedule))
        // In Kuwait the first of these moments is already the 2nd of November.
        #expect(entries[0].time == "2023-11-02 - 2023-11-30")
        #expect(entries[0].siteName == "Running Site")
        #expect(entries[0].address == "Running Road")
    }

    @Test("the running schedule's assignment is found by id, else by its site, else by its site and period")
    func matching() {
        let from = HomeSample.date("2023-11-01T00:00:00Z")
        let to = HomeSample.date("2023-11-30T00:00:00Z")
        let running = HomeSample.running("sched-1", site: "site-1", from: from, to: to)
        let byID = HomeSample.shift("sched-1", site: "site-7")
        let onlyAtSite = HomeSample.shift("x", site: "site-1")
        let samePeriod = HomeSample.shift("y", site: "site-1", from: from, to: to)
        let otherPeriod = HomeSample.shift("z", site: "site-1", from: from, to: from)

        #expect(TodaySchedule.assignment(of: running, in: [onlyAtSite, byID]) == byID)
        #expect(TodaySchedule.assignment(of: running, in: [onlyAtSite]) == onlyAtSite)
        #expect(TodaySchedule.assignment(of: running, in: [otherPeriod, samePeriod]) == samePeriod)
        #expect(TodaySchedule.assignment(of: running, in: [samePeriod, samePeriod]) == nil)
        #expect(TodaySchedule.assignment(of: running, in: [HomeSample.shift("q", site: "site-2")]) == nil)
        #expect(TodaySchedule.assignment(of: HomeSample.running("none", site: nil), in: [onlyAtSite]) == nil)
        #expect(TodaySchedule.assignment(of: running, in: []) == nil)
    }
}
