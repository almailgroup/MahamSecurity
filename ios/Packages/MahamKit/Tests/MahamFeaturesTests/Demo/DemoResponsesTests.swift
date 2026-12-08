#if DEBUG
import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

/// The sample answers are read by the app's own client and repositories here, exactly as
/// the app reads the server's, so a shape the app does not expect fails a test instead of
/// leaving a screen empty. Decoding is lenient, so every test also checks the values.
private struct DemoAPI {
    let scenario: DemoScenario
    let now: Date
    let client: APIClient
    let tokens: InMemoryTokenStore

    init(_ scenario: DemoScenario, at time: String = "2026-12-01T09:41:00", signedIn: Bool = true) throws {
        let now = try kuwaitTime(time)
        self.scenario = scenario
        self.now = now
        self.tokens = InMemoryTokenStore(tokens: signedIn ? DemoEnvironment.tokens : nil)
        self.client = try APIClient(
            configuration: DemoEnvironment.configuration.apiConfiguration(preferences: InMemoryPreferencesStore()),
            transport: DemoTransport(scenario: scenario, now: { now }),
            tokenStore: tokens
        )
    }

    var calendar: DemoCalendar { DemoCalendar(now: now) }
    var clock: CompanyClock { CompanyClock(timeZoneName: DemoCalendar.timeZoneIdentifier, now: { [now] in now }) }
    var users: LiveUserRepository { LiveUserRepository(client: client) }
    var dashboards: LiveDashboardRepository { LiveDashboardRepository(client: client) }
    var scheduling: LiveSchedulingRepository { LiveSchedulingRepository(client: client) }
    var attendances: LiveAttendanceRepository { LiveAttendanceRepository(client: client) }
    var notifications: LiveNotificationRepository { LiveNotificationRepository(client: client) }
    var directory: LiveDirectoryRepository { LiveDirectoryRepository(client: client) }
    var employees: LiveEmployeeRepository { LiveEmployeeRepository(client: client) }
    var sites: LiveSiteRepository { LiveSiteRepository(client: client) }
    var siteSupervisors: LiveSiteSupervisorRepository { LiveSiteSupervisorRepository(client: client) }
    var auth: LiveAuthRepository {
        LiveAuthRepository(client: client, tokenStore: tokens, device: DemoDeviceIdentity(), pushTokenRetryDelays: [])
    }
}

private func status(of error: any Error) -> Int? {
    (error as? APIError)?.statusCode
}

/// The status a call is refused with; nil when it goes through.
@MainActor
private func refusal(_ call: () async throws -> Void) async -> Int? {
    do {
        try await call()
        return nil
    } catch {
        return status(of: error)
    }
}

/// Times of day across the three shifts, in Kuwait.
private let timesOfDay = ["2026-12-01T09:41:00", "2026-12-01T15:20:00", "2026-12-01T23:10:00", "2026-12-02T02:30:00"]

@MainActor
@Suite("Demo mode: the sample answers read as the app reads the server's")
struct DemoResponsesTests {
    // MARK: Session and profile

    @Test("each account's profile is a whole person of the sample company", arguments: DemoScenario.Account.allCases)
    func profile(account: DemoScenario.Account) async throws {
        let api = try DemoAPI(DemoScenario(account: account))
        let user = try await api.users.profile()
        let person = DemoCompany.person(for: account)

        #expect(user.id == person.id)
        #expect(user.name == person.name)
        #expect(user.email.hasSuffix("@najmsecurity.com.kw"))
        #expect(user.mobile?.hasPrefix("+965 ") == true)
        #expect(user.accountType == account.accountType)
        #expect(user.status == .active)
        #expect(user.twoFactorStatus == .disabled)
        #expect(user.profileImage == nil)
        #expect(user.companyDetails?.companyName == "Najm Security Services")
        #expect(user.notificationCount == DemoEnvironment.unreadNotificationCount(for: api.scenario, now: api.now))
        let zone = user.attendanceTimezone ?? user.companyDetails?.attendanceTimezone
        #expect(zone == "Asia/Kuwait")

        switch account {
        case .guard:
            #expect(user.guardDetails?.guardNumber == "NSS-1042")
            #expect(user.guardDetails?.weekOffDays == [5])
            #expect(user.guardDetails?.siteManagementID == DemoSite.alHamraTower.id)
            #expect(user.lastSalary?.month == 11)
        case .siteSupervisor:
            #expect(user.allowedRadius == 0.5)
        case .company:
            #expect(user.companyDetails?.address?.fullAddress?.contains("Shuwaikh") == true)
            #expect(user.guardLimit == 150)
            #expect(user.expiryDate.map { $0 > api.now } == true)
        case .companyStaff:
            #expect(user.roleID == DemoCompany.roleID)
            #expect(user.companyStartDate != nil)
        }
    }

    @Test("only the staff member's role has permission keys; the others are refused as by the server")
    func permissions() async throws {
        let staff = try await DemoAPI(DemoScenario(account: .companyStaff)).users.rolePermissions()
        for key: PermissionKey in [.companyDashboard, .employeeAvailabilityList, .attendanceList, .companyProfileView] {
            #expect(staff.contains(key))
        }
        #expect(!staff.contains(.payrollSettingList))

        for account: DemoScenario.Account in [.guard, .siteSupervisor, .company] {
            await #expect(throws: APIError.self) {
                _ = try await DemoAPI(DemoScenario(account: account)).users.rolePermissions()
            }
        }
    }

    @Test("signing in with anything opens the scenario's account", arguments: DemoScenario.Account.allCases)
    func signIn(account: DemoScenario.Account) async throws {
        let api = try DemoAPI(DemoScenario(account: account, start: .signedOut(.signIn)), signedIn: false)
        let credentials = SignInCredentials(identifier: .email("someone@example.com"), password: "anything")

        let result = try await api.auth.signIn(credentials)

        guard case .signedIn(let session) = result else {
            Issue.record("Expected a session, got \(result).")
            return
        }
        #expect(session.user.accountType == account.accountType)
        #expect(session.user.name == DemoCompany.person(for: account).name)
        #expect(await api.tokens.tokens() == DemoEnvironment.tokens)

        try await api.auth.signOut()
        #expect(await api.tokens.tokens() == nil)
    }

    @Test("the forgotten-password steps go through")
    func passwordRecovery() async throws {
        let api = try DemoAPI(DemoScenario(start: .signedOut(.forgotPassword)), signedIn: false)

        let challenge = try await api.auth.requestPasswordReset(for: .mobile("+965 65551042"))
        #expect(challenge.token == "demo-otp-token")
        #expect(challenge.purpose == .forgotPassword)
        #expect(challenge.loginType == .mobile)
        let resent = try await api.auth.resendOneTimeCode(for: challenge)
        #expect(resent.token == "demo-otp-token")
        let token = try await api.auth.verifyOneTimeCode("1234", for: resent)
        #expect(token == "demo-reset-token")
        try await api.auth.resetPassword(token: token, loginType: .mobile, newPassword: "Secret#123", confirmPassword: "Secret#123")
    }

    // MARK: Home

    @Test("the company dashboard counts the sample company")
    func companyDashboard() async throws {
        let api = try DemoAPI(DemoScenario(account: .company))
        let dashboard = try await api.dashboards.dashboard()
        #expect(dashboard == HomeDashboard(
            totalSites: 5, todaySites: 0, totalEmployees: DemoCompany.employees.count, todayEmployees: 2, isCEOAssigned: true
        ))

        let summary = try await api.dashboards.summary()
        #expect(summary[.onDuty] == 10)
        #expect(summary.pendingLeaveRequestsCount == 1)
        #expect(summary.pendingAttendanceMenuCount == 3)
        #expect(summary.pendingIncidentReportsMenuCount == 2)
        #expect(summary.pendingComplaintsMenuCount == 1)
    }

    @Test("a site supervisor's dashboard counts the employees of their two sites")
    func supervisorDashboard() async throws {
        let api = try DemoAPI(DemoScenario(account: .siteSupervisor))
        let dashboard = try await api.dashboards.dashboard()
        #expect(dashboard == HomeDashboard(totalEmployees: 6))
        #expect(dashboard.isCEOAssigned == nil)
        #expect(try await api.dashboards.summary().pendingApprovalsCount == 1)
    }

    @Test("a guard's summary is refused, as by the server")
    func guardSummary() async throws {
        let api = try DemoAPI(DemoScenario(account: .guard))
        do {
            _ = try await api.dashboards.summary()
            Issue.record("Expected a refusal.")
        } catch {
            #expect(status(of: error) == 406)
        }
    }

    @Test("the running schedule and today's assignment are at the person's site", arguments: [
        (DemoScenario.Account.guard, DemoSite.alHamraTower),
        (DemoScenario.Account.siteSupervisor, DemoSite.avenuesGate3),
    ])
    func schedule(account: DemoScenario.Account, site: DemoSite) async throws {
        let api = try DemoAPI(DemoScenario(account: account, attendance: .notCheckedIn))
        let running = try #require(try await api.scheduling.runningSchedule())
        #expect(running.id == DemoCompany.person(for: account).scheduleID)
        #expect(running.site?.name == site.name)
        #expect(running.site?.allowedRadius == site.allowedRadius)
        #expect(running.site?.location == GeoPoint(longitude: site.longitude, latitude: site.latitude))
        #expect(running.fromDate == api.calendar.startOfDay(0))
        #expect(running.toDate.map { $0 > api.now } == true)

        let today = api.clock.today
        let shifts = try await api.scheduling.assignedShifts(from: today, to: today, page: 1, limit: 10)
        let shift = try #require(shifts.first)
        #expect(shifts.count == 1)
        #expect(shift.id == running.id)
        #expect(shift.site?.address?.fullAddress?.hasSuffix("Kuwait") == true)
        // Not checked in at 09:41: the next shift, the afternoon one.
        #expect(shift.shift == ShiftTiming(id: "demo-shift-afternoon", name: "Afternoon", startTime: "14:00", endTime: "22:00"))
        #expect(shift.instructions.count == 2)
        #expect(TodaySchedule.running(running, shifts: shifts, isLoading: false, clock: api.clock) != .empty)
    }

    @Test("the company has no running schedule and no assignments")
    func companySchedule() async throws {
        let api = try DemoAPI(DemoScenario(account: .company))
        #expect(try await api.scheduling.runningSchedule() == nil)
        #expect(try await api.scheduling.assignedShifts(from: "2026-12-01", to: "2026-12-01", page: 1, limit: 10).isEmpty)
    }

    @Test("the availability overview has people free now and schedules ending this week")
    func availability() async throws {
        let api = try DemoAPI(DemoScenario(account: .company))
        let free = try await api.scheduling.employeeAvailability(daysLeft: "free", workforce: .employees, page: 1, limit: 5)
        #expect(free.map(\.name) == ["Vikram Shrestha", "Kevin Mendoza"])
        #expect(free.allSatisfy { $0.isFree })

        let soon = try await api.scheduling.employeeAvailability(daysLeft: "7", workforce: .employees, page: 1, limit: 5)
        #expect(soon.map(\.daysLeft) == [0, 2, 5, 6])
        #expect(soon.allSatisfy { !$0.isFree && $0.siteName?.isEmpty == false })
        #expect(EmployeeAvailabilityOverview.gapWarning(for: soon[2]) != nil)

        let supervisors = try await api.scheduling.employeeAvailability(
            daysLeft: "7", workforce: .siteSupervisors, page: 1, limit: 5
        )
        #expect(supervisors.map(\.name) == ["Faisal Al-Ajmi"])
        #expect(try await api.scheduling.employeeAvailability(
            daysLeft: "free", workforce: .siteSupervisors, page: 1, limit: 5
        ).isEmpty)
    }

    // MARK: Own attendance

    @Test("a checked-in guard has a visit open since six minutes before the running shift", arguments: timesOfDay)
    func checkedIn(time: String) async throws {
        let api = try DemoAPI(DemoScenario(account: .guard, attendance: .checkedIn), at: time)
        let days = try await api.attendances.dailyAttendance(from: api.clock.yesterday, to: api.clock.today)

        let open = try #require(days.openPeriod)
        let shift = api.calendar.currentShift
        #expect(open.checkIn == shift.start.addingTimeInterval(-6 * 60))
        #expect(open.checkInPlace?.address?.fullAddress?.hasPrefix("Al Hamra Tower, Al Shuhada Street") == true)
        let day = try #require(days.first { $0.openPeriod != nil })
        #expect(day.shift?.name == shift.shift.name)
        #expect(day.site?.name == "Al Hamra Tower")
        #expect(day.person == nil)
        #expect(days.map(\.date) == days.map(\.date).sorted { ($0 ?? .distantPast) > ($1 ?? .distantPast) })
    }

    @Test("a guard who is not checked in has nothing open, and is due for the next shift", arguments: timesOfDay)
    func notCheckedIn(time: String) async throws {
        let api = try DemoAPI(DemoScenario(account: .guard, attendance: .notCheckedIn), at: time)
        let days = try await api.attendances.dailyAttendance(from: api.clock.yesterday, to: api.clock.today)
        #expect(days.openPeriod == nil)
        #expect(!days.isEmpty)

        let today = api.clock.today
        let assigned = try await api.scheduling.assignedShifts(from: today, to: today, page: 1, limit: 10)
        #expect(assigned.first?.shift?.name == api.calendar.nextShift.shift.name)
    }

    @Test("the last thirty days read as the own attendance list shows them")
    func ownMonth() async throws {
        let api = try DemoAPI(DemoScenario(account: .guard))
        let days = try await api.attendances.dailyAttendance(from: api.calendar.dayText(-30), to: api.calendar.dayText(0))

        #expect(days.count == 31)
        #expect(days.first?.date == api.calendar.startOfDay(0))
        #expect(days.last?.date == api.calendar.startOfDay(-30))
        let shown = days.compactMap(AttendanceDayReader.shownStatus(of:))
        #expect(shown.contains(.weekOff))
        #expect(shown.contains(.leave))
        #expect(shown.contains(.absent))
        #expect(shown.filter { $0 == .present }.count > 20)
        // A break: two visits on one day.
        #expect(days.contains { $0.periods.count == 2 })
        #expect(days.contains { $0.periods.contains(where: \.isAutoCheckedOut) })
        #expect(days.contains { $0.periods.first?.checkInApprovalStatus == .approved })
        for day in days where !day.periods.isEmpty && day.openPeriod == nil {
            #expect((day.effectiveMinutes ?? 0) > 7 * 60, "\(day.id ?? "")")
        }

        let rows = OwnAttendanceModel.row(for: days[1], index: 1, clock: api.clock, languageCode: "en")
        #expect(rows.dateText == "Nov 30, Mon")
    }

    @Test("a month further back is there too, as the screen's month strip asks for it")
    func earlierMonth() async throws {
        let api = try DemoAPI(DemoScenario(account: .guard))
        let days = try await api.attendances.dailyAttendance(from: "2026-06-01", to: "2026-06-30")
        #expect(days.count == 30)
    }

    @Test("Attendance Info opens the guard's latest finished day, read in full")
    func attendanceInfo() async throws {
        let api = try DemoAPI(DemoScenario(account: .guard))
        let route = DemoDirector.route(for: .attendanceInfo, in: api.scenario, now: api.now)
        guard case .attendanceDetails(let id?) = route else {
            Issue.record("Expected a day, got \(route).")
            return
        }
        let day = try await api.attendances.attendanceDay(id: id)
        #expect(day.id == id)
        #expect(day.periods.count >= 1)
        #expect(day.periods.allSatisfy { $0.checkOut != nil })
        #expect(day.person?.name == "Ahmed Saeed")
        #expect(day.shift?.startTime != nil)
        #expect(day.periods.first?.checkOutPlace?.address?.fullAddress?.contains("Kuwait") == true)
    }

    // MARK: Managers' attendance

    @Test("the company's list pages through every employee's days, newest first")
    func employeeList() async throws {
        let api = try DemoAPI(DemoScenario(account: .company))
        let page = try await api.attendances.employeeAttendance(AttendanceListQuery(workforce: .employees), page: 1, limit: 10)

        #expect(page.days.count == 10)
        let total = try #require(page.total)
        #expect(total > 14 * 25)
        #expect(page.days.allSatisfy { $0.date == api.calendar.startOfDay(0) })
        #expect(page.days.allSatisfy { $0.person?.accountType == .guard })
        #expect(page.days.contains { $0.openPeriod != nil })
        let card = AttendanceDayCard(day: page.days[0], clock: api.clock)
        #expect(card.personName == "Ahmed Saeed")
        #expect(card.siteName == "Al Hamra Tower")

        let second = try await api.attendances.employeeAttendance(AttendanceListQuery(workforce: .employees), page: 2, limit: 10)
        #expect(second.days.count == 10)
        #expect(Set(second.days.compactMap(\.id)).isDisjoint(with: page.days.compactMap(\.id)))
    }

    @Test("the list's filters narrow it as the server's do")
    func employeeListFilters() async throws {
        let api = try DemoAPI(DemoScenario(account: .company))
        let supervisors = try await api.attendances.employeeAttendance(
            AttendanceListQuery(workforce: .siteSupervisors), page: 1, limit: 50
        )
        #expect(supervisors.days.allSatisfy { $0.person?.accountType == .siteSupervisor })

        let marina = try await api.attendances.employeeAttendance(
            AttendanceListQuery(siteID: DemoSite.marinaMall.id, fromDate: "2026-11-25", toDate: "2026-12-01", workforce: .employees),
            page: 1, limit: 50
        )
        #expect(!marina.days.isEmpty)
        #expect(marina.days.allSatisfy { $0.site?.name == "Marina Mall Car Park" })
        #expect(marina.days.allSatisfy { ($0.date ?? .distantPast) >= api.calendar.startOfDay(-6) })

        let late = try await api.attendances.employeeAttendance(
            AttendanceListQuery(filter: .late, workforce: .employees), page: 1, limit: 50
        )
        #expect(!late.days.isEmpty)
        #expect(late.days.allSatisfy { $0.periods.first?.checkInApproval != nil })
    }

    @Test("a site supervisor sees the employees of their own two sites only")
    func supervisorList() async throws {
        let api = try DemoAPI(DemoScenario(account: .siteSupervisor))
        let page = try await api.attendances.employeeAttendance(AttendanceListQuery(workforce: .employees), page: 1, limit: 100)
        let sites = Set(page.days.compactMap { $0.site?.name })
        #expect(sites == ["Al Hamra Tower", "Avenues Mall Gate 3"])
    }

    @Test("the company's sample day is a late arrival waiting for the company, and reads the same in full")
    func sampleDay() async throws {
        let api = try DemoAPI(DemoScenario(account: .company))
        let route = DemoDirector.route(for: .attendanceDay, in: api.scenario, now: api.now)
        guard case .attendanceDay(let day) = route else {
            Issue.record("Expected a day, got \(route).")
            return
        }
        #expect(day.person?.name == "Bilal Hussain")
        #expect(day.site?.name == "Avenues Mall Gate 3")
        let request = try #require(day.periods.first?.checkInApproval)
        #expect(request.siteStatus == .approved)
        #expect(request.companyStatus == .pending)
        #expect(AttendanceDayReader.canAnswer(request, as: .company))

        let fetched = try await api.attendances.attendanceDay(id: try #require(day.id))
        #expect(fetched == day)
    }

    @Test("a day that does not exist is not found")
    func unknownDay() async throws {
        let api = try DemoAPI(DemoScenario(account: .company))
        do {
            _ = try await api.attendances.attendanceDay(id: "demo-day-nobody-20261201")
            Issue.record("Expected a refusal.")
        } catch {
            #expect(status(of: error) == 404)
        }
    }

    @Test("the filter's lists hold the sites and employees the manager may choose")
    func directory() async throws {
        let company = try DemoAPI(DemoScenario(account: .company))
        let sites = try await company.directory.sites()
        #expect(sites.map(\.name) == DemoSite.all.map(\.name))
        let employees = try await company.directory.employees()
        #expect(employees.count == DemoCompany.employees.count)
        #expect(employees.first { $0.name == "Ahmed Saeed" }?.siteID == DemoSite.alHamraTower.id)
        #expect(employees.allSatisfy { $0.email?.hasSuffix("@najmsecurity.com.kw") == true })

        let supervisor = try DemoAPI(DemoScenario(account: .siteSupervisor))
        #expect(try await supervisor.directory.sites().count == 2)
        #expect(try await supervisor.directory.employees().count == 6)
    }

    @Test("a punch and its selfie upload are accepted")
    func punch() async throws {
        let api = try DemoAPI(DemoScenario(account: .siteSupervisor))
        let site = DemoSite.avenuesGate3
        let punch = AttendancePunch(
            target: .checkIn(schedulingID: "demo-schedule-abdullah"),
            deviceInfo: "iPhone",
            location: PunchLocation(longitude: site.longitude, latitude: site.latitude, fullAddress: site.fullAddress),
            qrKey: "site-code"
        )
        let receipt = try await api.attendances.submit(punch)
        #expect(receipt.attendanceID == "demo-new-visit")
        #expect(receipt.message == "Checked in successfully.")

        let uploads = LiveUploadRepository(client: api.client, storage: DemoTransport(scenario: api.scenario))
        let file = try await uploads.upload(Data([0xFF, 0xD8]), fileName: "selfie.jpg", contentType: "image/jpeg", folder: "attendance-selfie")
        #expect(file.key == "attendance-selfie/demo-selfie.jpg")
        #expect(file.thumbnailKey == "attendance-selfie/thumbnail/demo-selfie.jpg")
    }

    // MARK: Notifications and settings

    @Test("each account's notifications are newest first, with a few unread", arguments: [
        (DemoScenario.Account.guard, 7, 3),
        (DemoScenario.Account.siteSupervisor, 5, 3),
        (DemoScenario.Account.company, 7, 4),
        (DemoScenario.Account.companyStaff, 7, 4),
    ])
    func notifications(account: DemoScenario.Account, count: Int, unread: Int) async throws {
        let api = try DemoAPI(DemoScenario(account: account))
        let page = try await api.notifications.notifications(page: 1, limit: 10)

        #expect(page.notifications.count == count)
        #expect(page.total == count)
        #expect(page.notifications.filter { !$0.isRead }.count == unread)
        #expect(DemoEnvironment.unreadNotificationCount(for: api.scenario, now: api.now) == unread)
        #expect(page.notifications.allSatisfy { $0.kind != nil })
        let dates = page.notifications.compactMap(\.createdAt)
        #expect(dates.count == count)
        #expect(dates == dates.sorted(by: >))
        #expect(try await api.notifications.notifications(page: 2, limit: 10).notifications.isEmpty)
    }

    @Test("every notification has a title and a message with no blank part", arguments: DemoScenario.Account.allCases)
    func notificationTexts(account: DemoScenario.Account) async throws {
        let api = try DemoAPI(DemoScenario(account: account))
        let page = try await api.notifications.notifications(page: 1, limit: 10)
        let person = DemoCompany.person(for: account)
        for languageCode in ["en", "ar"] {
            var blank: [String] = []
            let text = NotificationText(
                viewerID: person.id,
                viewerType: account.accountType,
                languageCode: languageCode,
                clock: api.clock,
                localize: { (key: LKey, arguments: [String]) -> String in
                    if arguments.contains(where: { $0.trimmingCharacters(in: .whitespaces).isEmpty }) {
                        blank.append(key.rawValue)
                    }
                    return ([key.rawValue] + arguments).joined(separator: " ")
                }
            )
            for notification in page.notifications {
                #expect(!text.title(of: notification).isEmpty, "\(notification.id)")
                #expect(!text.message(of: notification).isEmpty, "\(notification.id)")
            }
            #expect(blank.isEmpty, "\(blank)")
        }
    }

    @Test("a broadcast is written in English and in Arabic")
    func broadcast() async throws {
        let api = try DemoAPI(DemoScenario(account: .guard))
        let page = try await api.notifications.notifications(page: 1, limit: 10)
        let broadcast = try #require(page.notifications.first { $0.kind == .sendNotification })
        #expect(broadcast.contents["en"]?.title == "Uniform inspection tomorrow")
        #expect(broadcast.contents["ar"]?.title?.isEmpty == false)
    }

    @Test("marking and deleting notifications, and the push token, are accepted")
    func notificationWrites() async throws {
        let repository = try DemoAPI(DemoScenario(account: .guard)).notifications
        try await repository.markRead(id: "demo-notification-g1")
        try await repository.markAllRead()
        try await repository.delete(id: "demo-notification-g2")
        try await repository.deleteAll()
        try await repository.registerPushToken("", deviceID: "DEMO-DEVICE")
    }

    @Test("the legal pages come in the language asked for", arguments: [("en", "Privacy Policy"), ("ar", "سياسة الخصوصية")])
    func legal(languageCode: String, title: String) async throws {
        let api = try DemoAPI(DemoScenario(account: .guard))
        let document = try await LiveLegalRepository(client: api.client).document(.privacyPolicy, languageCode: languageCode)
        #expect(document.description?.contains("<h2>\(title)</h2>") == true)
        #expect(document.description?.contains("Najm Security Services") == true)
    }

    @Test("the account's own settings calls are accepted")
    func settingsWrites() async throws {
        let users = try DemoAPI(DemoScenario(account: .guard)).users
        try await users.saveLanguage("ar")
        try await users.changePassword(current: "Old#12345", new: "New#12345", confirmation: "New#12345")
        try await users.requestAccountDeletion()
    }

    // MARK: Employees, sites and site supervisors

    @Test("an employee's details are their whole record, for each manager")
    func employeeRecord() async throws {
        let ramesh = try #require(DemoCompany.person(key: "ramesh"))
        for account in [DemoScenario.Account.company, .companyStaff, .siteSupervisor] {
            let employee = try await DemoAPI(DemoScenario(account: account)).employees.employee(id: ramesh.id)
            #expect(employee.id == ramesh.id)
            #expect(employee.name == "Ramesh Thapa")
            #expect(employee.email == ramesh.email)
            #expect(employee.mobile == ramesh.mobile)
            #expect(employee.isActiveStatus)
            #expect(employee.details?.guardNumber == "NSS-1017")
            #expect(employee.employeeType?.title == "Security Guard")
            #expect(employee.site?.name == "Al Hamra Tower")
            #expect(employee.siteID == DemoSite.alHamraTower.id)
        }

        let company = try DemoAPI(DemoScenario(account: .company))
        let missing = await refusal { _ = try await company.employees.employee(id: "demo-emp-nobody") }
        #expect(missing == 404)
        let securityGuard = try DemoAPI(DemoScenario(account: .guard))
        let refused = await refusal { _ = try await securityGuard.employees.employee(id: ramesh.id) }
        #expect(refused == 406)
    }

    @Test("the company sees a site's check-in code, and a new one replaces it; staff without the QR key do not")
    func siteQRCode() async throws {
        let site = DemoSite.marinaMall
        let company = try DemoAPI(DemoScenario(account: .company))
        let stored = try await company.sites.qrCode(siteID: site.id)
        #expect(stored.isScannable)
        #expect(stored.key?.hasPrefix(site.id + ".") == true)
        #expect(stored.generatedAt == company.calendar.startOfDay(-90))

        let renewed = try await company.sites.regenerateQRCode(siteID: site.id)
        #expect(renewed.isScannable)
        #expect(renewed.key != stored.key)
        #expect(renewed.generatedAt == company.now)

        let missing = await refusal { _ = try await company.sites.qrCode(siteID: "demo-site-nowhere") }
        #expect(missing == 404)

        let staff = try DemoAPI(DemoScenario(account: .companyStaff))
        let hidden = try await staff.sites.qrCode(siteID: site.id)
        #expect(hidden.key == nil)
        #expect(hidden.generatedAt == nil)
        let staffRenewal = await refusal { _ = try await staff.sites.regenerateQRCode(siteID: site.id) }
        #expect(staffRenewal == 406)

        let supervisor = try DemoAPI(DemoScenario(account: .siteSupervisor))
        let refused = await refusal { _ = try await supervisor.sites.qrCode(siteID: site.id) }
        #expect(refused == 406)
    }

    @Test("the site supervisor list pages through the three supervisors and their sites")
    func siteSupervisorList() async throws {
        let company = try DemoAPI(DemoScenario(account: .company))
        let first = try await company.siteSupervisors.supervisors(SiteSupervisorQuery(), page: 1, limit: 2)
        #expect(first.total == 3)
        #expect(first.supervisors.map(\.name) == ["Abdullah Al-Enezi", "Faisal Al-Ajmi"])
        #expect(first.supervisors.first?.sites.map(\.id) == DemoCompany.supervisedSites.map(\.id))
        #expect(first.supervisors.allSatisfy { $0.isActive == 1 && $0.supervisorNumber?.hasPrefix("NSS-S-") == true })
        let second = try await company.siteSupervisors.supervisors(SiteSupervisorQuery(), page: 2, limit: 2)
        #expect(second.supervisors.map(\.name) == ["Saad Al-Dosari"])
        #expect(second.supervisors.first?.sites.map(\.id) == [DemoSite.shuwaikhPort.id])

        let found = try await company.siteSupervisors.supervisors(SiteSupervisorQuery(search: "Faisal"), page: 1, limit: 10)
        #expect(found.supervisors.map(\.name) == ["Faisal Al-Ajmi"])
        let inactive = try await company.siteSupervisors.supervisors(SiteSupervisorQuery(activeStatus: 2), page: 1, limit: 10)
        #expect(inactive.supervisors.isEmpty)
        #expect(inactive.total == 0)

        let staff = try DemoAPI(DemoScenario(account: .companyStaff))
        let staffList = try await staff.siteSupervisors.supervisors(SiteSupervisorQuery(), page: 1, limit: 10)
        #expect(staffList.supervisors.count == 3)
        let supervisor = try DemoAPI(DemoScenario(account: .siteSupervisor))
        let refused = await refusal {
            _ = try await supervisor.siteSupervisors.supervisors(SiteSupervisorQuery(), page: 1, limit: 10)
        }
        #expect(refused == 406)
    }

    @Test("a site supervisor's details are their whole record")
    func siteSupervisorRecord() async throws {
        let company = try DemoAPI(DemoScenario(account: .company))
        let faisal = try #require(DemoCompany.person(key: "faisal"))
        let record = try await company.siteSupervisors.supervisor(id: faisal.id)
        #expect(record.id == faisal.id)
        #expect(record.name == "Faisal Al-Ajmi")
        #expect(record.mobile == faisal.mobile)
        #expect(record.isActiveStatus)
        #expect(record.profile?.supervisorNumber == "NSS-S-11")
        #expect(record.profile?.weekOffDays == [6])
        #expect(record.siteIDs == [DemoSite.marinaMall.id])
        #expect(record.sites.map(\.name) == ["Marina Mall Car Park"])

        let signedIn = try await company.siteSupervisors.supervisor(id: DemoCompany.supervisor.id)
        #expect(signedIn.siteIDs == DemoCompany.supervisedSites.map(\.id))
        let missing = await refusal { _ = try await company.siteSupervisors.supervisor(id: "demo-sup-nobody") }
        #expect(missing == 404)
    }

    @Test("a screen outside the demo gets a plain refusal, not a crash")
    func unknownEndpoint() async throws {
        let api = try DemoAPI(DemoScenario(account: .company))
        do {
            try await api.client.perform(.get("/payroll/list"))
            Issue.record("Expected a refusal.")
        } catch let error as APIError {
            #expect(error.statusCode == 404)
            #expect(error.serverMessage == DemoServer.notInDemo)
        }
    }

    @Test("nothing is sent towards a real host")
    func hosts() {
        let configuration = DemoEnvironment.configuration
        #expect(configuration.apiBaseURL.host == "api.demo.maham.invalid")
        #expect(configuration.socketURL.host?.hasSuffix(".invalid") == true)
        #expect(DemoEnvironment.storageHost.hasSuffix(".invalid"))
        #expect(!configuration.isProduction)
    }
}
#endif
