#if DEBUG
import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

/// The app's objects wired as `AppEnvironment` wires them in demo mode: the real client,
/// repositories and view models over the demo transport and the demo stand-ins.
@MainActor
private struct DemoApp {
    let scenario: DemoScenario
    let now: Date
    let preferences: InMemoryPreferencesStore
    let session: SessionStore
    let navigation: NavigationState
    let authFlow: AuthFlow
    let counts: PendingCounts
    let unread: UnreadNotifications
    let realtime: RealtimeSession
    let home: HomeModel
    let attendance: AttendanceFlow
    let director: DemoDirector

    init(_ scenario: DemoScenario, at time: String = "2026-12-01T09:41:00") throws {
        let now = try kuwaitTime(time)
        let preferences = InMemoryPreferencesStore()
        DemoEnvironment.prepare(preferences, for: scenario, now: now)
        let tokenStore = InMemoryTokenStore(tokens: DemoEnvironment.storedTokens(for: scenario))
        let transport = DemoTransport(scenario: scenario, now: { now })
        let client = try APIClient(
            configuration: DemoEnvironment.configuration.apiConfiguration(preferences: preferences),
            transport: transport,
            tokenStore: tokenStore
        )
        let auth = LiveAuthRepository(
            client: client,
            tokenStore: tokenStore,
            device: PushTokenRecorder(DemoDeviceIdentity()),
            pushTokenRetryDelays: []
        )
        let session = SessionStore(
            auth: auth,
            users: LiveUserRepository(client: client),
            tokenStore: tokenStore,
            preferences: preferences,
            sessionEvents: client.sessionEvents
        )
        let navigation = NavigationState()
        navigation.follow(session)
        let messages = MessageCenter()
        let dashboards = LiveDashboardRepository(client: client)
        let counts = PendingCounts(session: session, dashboard: dashboards)
        let unread = UnreadNotifications()
        let realtime = RealtimeSession(
            socket: DemoRealtimeSocket(scenario: scenario, now: now),
            session: session,
            tokenStore: tokenStore,
            unread: unread,
            counts: counts
        )
        // The models' pauses never end, so their background checks stay idle; the
        // director's pass at once, so that its wait for Home ends as soon as Home is ready.
        let timekeeper = Timekeeper(now: { now }, sleep: { _ in try await Task.sleep(for: .seconds(86_400)) })
        let instant = Timekeeper(now: { now }, sleep: { _ in await Task.yield() })
        let attendances = LiveAttendanceRepository(client: client)
        let home = HomeModel(
            session: session,
            navigation: navigation,
            messages: messages,
            unread: unread,
            realtime: realtime,
            dashboards: dashboards,
            attendances: attendances,
            scheduling: LiveSchedulingRepository(client: client),
            preferences: preferences,
            timekeeper: timekeeper
        )
        let site = DemoEnvironment.site(for: scenario)
        let attendance = AttendanceFlow(
            session: session,
            navigation: navigation,
            messages: messages,
            home: home,
            attendances: attendances,
            uploads: LiveUploadRepository(client: client, storage: transport),
            location: DemoLocationService(position: site.position),
            addresses: DemoAddressLookup(address: site.placeAddress),
            device: FakeDevice(),
            settings: FakeSettings(),
            timekeeper: timekeeper
        )
        let authFlow = AuthFlow(session: session, auth: auth, messages: messages, timekeeper: timekeeper)
        let director = DemoDirector(
            scenario: scenario,
            session: session,
            navigation: navigation,
            authFlow: authFlow,
            home: home,
            attendance: attendance,
            timekeeper: instant
        )
        director.install()

        self.scenario = scenario
        self.now = now
        self.preferences = preferences
        self.session = session
        self.navigation = navigation
        self.authFlow = authFlow
        self.counts = counts
        self.unread = unread
        self.realtime = realtime
        self.home = home
        self.attendance = attendance
        self.director = director
    }

    /// What the app does at launch: reads the stored session.
    func launch() async {
        await session.restore()
    }

    func path(on tab: MainDestination) -> [Route] {
        navigation.path(for: tab)
    }
}

/// Lets queued work run until the condition holds, for a bounded number of turns.
@MainActor
private func settle(_ condition: () -> Bool) async {
    var turns = 0
    while !condition(), turns < 1_000 {
        await Task.yield()
        turns += 1
    }
}

@MainActor
@Suite("Demo mode: launching into a scenario")
struct DemoLaunchTests {
    // MARK: Signed in

    @Test("a signed-in scenario opens the shell at once, as the seeded account", arguments: DemoScenario.Account.allCases)
    func signedIn(account: DemoScenario.Account) async throws {
        let app = try DemoApp(DemoScenario(account: account))
        #expect(SessionCache(preferences: app.preferences).user()?.accountType == account.accountType)

        await app.launch()

        #expect(app.session.state == .signedIn)
        #expect(app.session.user?.name == DemoCompany.person(for: account).name)
        #expect(app.session.accountType == account.accountType)
        #expect(app.session.showsIntro == false)
        #expect(app.navigation.selection == .home)
        #expect(app.navigation.paths.isEmpty)
        #expect(app.navigation.destinations == MainDestination.destinations(for: account.accountType))
    }

    @Test("the staff member starts with the role's permissions and the dashboard allowed")
    func staffPermissions() async throws {
        let app = try DemoApp(DemoScenario(account: .companyStaff))
        await app.launch()
        #expect(app.session.access.allows(.companyDashboard))
        #expect(app.session.access.allows(.attendanceList))
        #expect(!app.session.access.allows(.payrollSettingList))
    }

    @Test("a checked-in guard's Home: the open visit, the timer, the bell and today's shift")
    func guardCheckedIn() async throws {
        let app = try DemoApp(DemoScenario(account: .guard, attendance: .checkedIn))
        await app.launch()
        await app.home.appear()

        #expect(app.home.layout == .guard)
        #expect(app.home.phase == .ready)
        #expect(app.home.isCheckedIn)
        #expect(app.home.showsCheckInControl)
        #expect(app.home.attendanceActionTitle == .checkout)
        // Checked in at 05:54 for the 06:00 shift; it is 09:41.
        #expect(app.home.workedText(at: app.now) == "03:47:00")
        #expect(app.home.dateText(languageCode: "en") == "Tuesday 1, Dec 2026")
        #expect(app.home.attendanceDetailsID != nil)
        #expect(app.unread.count == 3)
        #expect(app.home.unreadBadge == "3")
        guard case .assignments(let entries, let details) = app.home.todaySchedule else {
            Issue.record("Expected today's assignment, got \(app.home.todaySchedule).")
            return
        }
        #expect(entries.map(\.siteName) == ["Al Hamra Tower"])
        #expect(entries.first?.time == "06:00 AM to 02:00 PM")
        #expect(details?.instructions.count == 2)
    }

    @Test("a guard who is not checked in: the check-in button and the next shift")
    func guardNotCheckedIn() async throws {
        let app = try DemoApp(DemoScenario(account: .guard, attendance: .notCheckedIn))
        await app.launch()
        await app.home.appear()

        #expect(!app.home.isCheckedIn)
        #expect(app.home.showsCheckInControl)
        #expect(app.home.attendanceActionTitle == .checkin)
        #expect(app.home.workedSeconds(at: app.now) == 0)
        guard case .assignments(let entries, _) = app.home.todaySchedule else {
            Issue.record("Expected today's assignment, got \(app.home.todaySchedule).")
            return
        }
        #expect(entries.first?.time == "02:00 PM to 10:00 PM")
    }

    @Test("both attendance states hold at any time of day", arguments: ["2026-12-01T15:20:00", "2026-12-01T23:10:00", "2026-12-02T02:30:00"])
    func aroundTheClock(time: String) async throws {
        for state in DemoScenario.AttendanceState.allCases {
            let app = try DemoApp(DemoScenario(account: .guard, attendance: state), at: time)
            await app.launch()
            await app.home.appear()
            #expect(app.home.isCheckedIn == (state == .checkedIn), "\(state) at \(time)")
            if state == .checkedIn {
                let worked = app.home.workedSeconds(at: app.now)
                #expect(worked > 0 && worked <= 8 * 3600 + 6 * 60, "\(worked) at \(time)")
            }
        }
    }

    @Test("a site supervisor's Home has the dashboard, the attendance card and the running schedule")
    func supervisorHome() async throws {
        let app = try DemoApp(DemoScenario(account: .siteSupervisor, attendance: .checkedIn))
        await app.launch()
        await app.home.appear()

        #expect(app.home.layout == .siteSupervisor)
        #expect(app.home.phase == .ready)
        #expect(app.home.dashboard?.totalEmployees == 6)
        #expect(app.home.isCheckedIn)
        guard case .assignments(let entries, _) = app.home.todaySchedule else {
            Issue.record("Expected the running schedule, got \(app.home.todaySchedule).")
            return
        }
        #expect(entries.map(\.siteName) == ["Avenues Mall Gate 3"])
        #expect(app.unread.count == 3)
    }

    @Test("the company owner's Home has the counts, the shortcuts and the availability overview")
    func companyHome() async throws {
        let app = try DemoApp(DemoScenario(account: .company))
        await app.launch()
        await app.home.appear()
        await app.counts.refresh()

        #expect(app.home.layout == .company)
        #expect(app.home.phase == .ready)
        #expect(app.home.dashboard?.totalSites == 5)
        #expect(!app.home.showsCEOAlert)
        #expect(app.home.showsAvailability)
        #expect(!app.home.shortcuts.isEmpty)
        #expect(app.home.availability.free.count == 2)
        #expect(app.home.availability.freeingSoon.count == 4)
        #expect(app.counts.summary?.pendingLeaveRequestsCount == 1)
        #expect(app.unread.count == 4)
    }

    // MARK: Starting screens

    @Test("a screen is pushed on the tab it is asked for", arguments: [
        (DemoScenario.Account.guard, MainDestination.home, DemoScenario.Screen.notifications, Route.notifications),
        (DemoScenario.Account.guard, MainDestination.home, DemoScenario.Screen.profileMenu, Route.profileMenu),
        (DemoScenario.Account.guard, MainDestination.home, DemoScenario.Screen.ownAttendance, Route.ownAttendance),
        (DemoScenario.Account.company, MainDestination.home, DemoScenario.Screen.employeeAttendance, Route.attendance),
        (DemoScenario.Account.company, MainDestination.home, DemoScenario.Screen.profileMenu, Route.profileMenu),
        (DemoScenario.Account.siteSupervisor, MainDestination.setting, DemoScenario.Screen.language, Route.language),
        (DemoScenario.Account.guard, MainDestination.setting, DemoScenario.Screen.privacyPolicy, Route.legalDocument(.privacyPolicy)),
    ])
    func pushedScreen(
        account: DemoScenario.Account,
        tab: MainDestination,
        screen: DemoScenario.Screen,
        route: Route
    ) async throws {
        let app = try DemoApp(DemoScenario(account: account, start: .signedIn(tab: tab, screen: screen)))
        await app.launch()

        #expect(app.navigation.selection == tab)
        #expect(app.path(on: tab) == [route])
        #expect(app.navigation.paths.count == 1)
    }

    @Test("the two attendance days are pushed with their records")
    func dayScreens() async throws {
        let guardApp = try DemoApp(DemoScenario(account: .guard, start: .signedIn(tab: .home, screen: .attendanceInfo)))
        await guardApp.launch()
        guard case .attendanceDetails(let id?) = guardApp.path(on: .home).first else {
            Issue.record("Expected Attendance Info, got \(guardApp.path(on: .home)).")
            return
        }
        #expect(id.hasPrefix("demo-day-ahmed-"))

        let companyApp = try DemoApp(DemoScenario(account: .company, start: .signedIn(tab: .home, screen: .attendanceDay)))
        await companyApp.launch()
        guard case .attendanceDay(let day) = companyApp.path(on: .home).first else {
            Issue.record("Expected a day, got \(companyApp.path(on: .home)).")
            return
        }
        #expect(day.person?.name == "Bilal Hussain")
    }

    @Test("Settings is a tab of its own, with nothing pushed")
    func settingsTab() async throws {
        let app = try DemoApp(DemoScenario(account: .guard, start: .signedIn(tab: .setting, screen: nil)))
        await app.launch()
        #expect(app.navigation.selection == .setting)
        #expect(app.navigation.paths.isEmpty)
    }

    // MARK: Signed out

    @Test("the intro comes first on a fresh device")
    func intro() async throws {
        let app = try DemoApp(DemoScenario(start: .signedOut(.intro)))
        await app.launch()
        #expect(app.session.state == .signedOut)
        #expect(app.authFlow.showsIntro)
        #expect(app.authFlow.path.isEmpty)
    }

    @Test("sign-in comes without the intro")
    func signInScreen() async throws {
        let app = try DemoApp(DemoScenario(start: .signedOut(.signIn)))
        await app.launch()
        #expect(app.session.state == .signedOut)
        #expect(!app.authFlow.showsIntro)
        #expect(app.authFlow.path.isEmpty)
    }

    @Test("forgot password is pushed on the sign-in screen")
    func forgotPassword() async throws {
        let app = try DemoApp(DemoScenario(start: .signedOut(.forgotPassword)))
        await app.launch()
        #expect(app.session.state == .signedOut)
        #expect(!app.authFlow.showsIntro)
        #expect(app.authFlow.path == [.forgotPassword])
        #expect(app.authFlow.forgotPassword != nil)
    }

    @Test("signing in from the signed-out demo opens the scenario's account, and nothing is pushed")
    func signInFromDemo() async throws {
        let app = try DemoApp(DemoScenario(account: .siteSupervisor, start: .signedOut(.signIn)))
        await app.launch()
        let credentials = SignInCredentials(identifier: .email("abdullah.enezi@najmsecurity.com.kw"), password: "Demo#2026")

        let outcome = try await app.session.signIn(credentials)

        #expect(outcome == .signedIn)
        #expect(app.session.accountType == .siteSupervisor)
        #expect(app.navigation.selection == .home)
        #expect(app.navigation.paths.isEmpty)
    }

    // MARK: The attendance question

    @Test("a checked-in guard is asked whether to check out, from the site's address")
    func checkOutQuestion() async throws {
        let app = try DemoApp(DemoScenario(account: .guard, attendance: .checkedIn, opensAttendanceQuestion: true))
        await app.launch()
        await app.home.appear()
        await app.director.attendanceQuestion?.value
        await settle { app.attendance.canConfirm }

        #expect(app.attendance.confirmation == .checkOut)
        #expect(app.attendance.canConfirm)
        #expect(app.attendance.place?.fullAddress.hasPrefix("Al Hamra Tower, Al Shuhada Street, Sharq") == true)
        #expect(app.attendance.permissionAlert == nil)
    }

    @Test("a site supervisor who is not checked in is asked whether to check in")
    func checkInQuestion() async throws {
        let app = try DemoApp(DemoScenario(account: .siteSupervisor, attendance: .notCheckedIn, opensAttendanceQuestion: true))
        await app.launch()
        await app.home.appear()
        await app.director.attendanceQuestion?.value
        await settle { app.attendance.canConfirm }

        #expect(app.attendance.confirmation == .checkIn)
        #expect(app.attendance.canConfirm)
        #expect(app.attendance.place?.fullAddress.hasPrefix("Avenues Mall Gate 3") == true)
    }

    @Test("without the question nothing is asked")
    func noQuestion() async throws {
        let app = try DemoApp(DemoScenario(account: .guard))
        await app.launch()
        await app.home.appear()
        #expect(app.director.attendanceQuestion == nil)
        #expect(app.attendance.confirmation == nil)
    }

    // MARK: Chat

    @Test("the chat screen shows the account's conversations at once, and the badge counts their unread messages",
          arguments: DemoScenario.Account.allCases)
    func chatInbox(account: DemoScenario.Account) async throws {
        let app = try DemoApp(DemoScenario(account: account))
        await app.launch()
        let hub = ChatHub(realtime: app.realtime, session: app.session)
        let now = app.now
        let model = ChatModel(
            hub: hub,
            session: app.session,
            messages: MessageCenter(),
            uploads: StubUploadRepository(),
            shrinker: StubImageShrinker(),
            configuration: nil,
            clock: CompanyClock(timeZoneName: DemoCalendar.timeZoneIdentifier, now: { now }),
            timekeeper: Timekeeper(now: { now }, sleep: { _ in try await Task.sleep(for: .seconds(86_400)) })
        )
        await model.start()

        #expect(model.inboxStatus == .ready)
        #expect(model.threads.count >= 3)
        #expect(model.visibleThreads().count == model.threads.count)
        #expect(model.threads.contains { $0.isGroup })
        #expect(model.threads.allSatisfy { !($0.peer?.name ?? $0.group?.name ?? "").isEmpty })
        let company = DemoCompany.fieldStaff + [DemoCompany.owner, DemoCompany.staff]
        let peers = model.threads.compactMap { $0.peer?.id }
        #expect(peers.allSatisfy { id in company.contains { $0.id == id } })
        #expect(!peers.contains(DemoCompany.person(for: account).id))
        #expect(model.unreadTotal > 0)
        #expect(hub.unreadCount == model.unreadTotal)
        model.close()
    }

    @Test("an Arabic run writes its chat in Arabic")
    func arabicChat() async throws {
        let app = try DemoApp(DemoScenario(account: .guard, language: .arabic))
        await app.launch()
        var inbox: JSONValue?
        app.realtime.on(ChatServerEvent.inbox.rawValue) { payload in inbox = payload }
        await app.realtime.connect()
        let rows = try #require(inbox?["data"]?.arrayValue)
        let texts = rows.compactMap { $0["lastMessage"]?["messageData"]?["msg"]?.stringValue }
        #expect(texts.count == rows.count)
        #expect(texts.allSatisfy { text in text.unicodeScalars.contains { (0x0600...0x06FF).contains($0.value) } })
    }

    // MARK: Stand-ins

    @Test("the stand-ins never ask and never connect")
    func standIns() async throws {
        #expect(await DemoNotificationAuthorization().requestAuthorization() == false)
        let device = DemoDeviceIdentity()
        #expect(await device.deviceID() == "DEMO-DEVICE")
        #expect(try await device.pushToken() == nil)

        let socket = DemoRealtimeSocket(unreadCount: 2)
        var reported: [Int] = []
        socket.on(RealtimeEvent.notificationCount) { payload in
            if let count = payload["count"]?.intValue { reported.append(count) }
        }
        socket.connect(authorization: "demo-access-token")
        #expect(reported == [2])
        #expect(!socket.isConnected)

        let site = DemoSite.alHamraTower
        let location = DemoLocationService(position: site.position)
        #expect(await location.permission() == .granted)
        #expect(try await location.currentPosition(precision: .high, timeout: .seconds(1)) == site.position)
        #expect(await DemoAddressLookup(address: site.placeAddress).address(at: site.position)?.name == "Al Hamra Tower")
    }
}
#endif
