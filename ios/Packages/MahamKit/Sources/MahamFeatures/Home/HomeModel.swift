import Foundation
import Observation
import MahamCore

/// The Home destination of every account type.
///
/// A company and its staff see the dashboard counts, the module tiles and the availability
/// overview. A site supervisor sees their attendance card, the running schedule, the
/// employee count and their tiles. A guard sees the attendance card, six buttons and
/// today's assignments. All of them see the active SOS alerts above everything else.
///
/// One instance lives for the whole run of the app, so the last answers stay on screen
/// while Home is not shown; they are emptied when the session ends.
@MainActor
@Observable
public final class HomeModel {
    /// Which Home an account type gets.
    public enum Layout: Sendable, Hashable {
        /// The Security Company owner and a Company role.
        case company
        case siteSupervisor
        case `guard`
        /// An account type the mobile app is not for.
        case none
    }

    /// Where the user stands with today's attendance, in words on the attendance card.
    public enum AttendanceState: Sendable, Hashable {
        case notCheckedIn
        case checkedIn
        /// Checked in and out again today, and not in at the moment.
        case checkedOut

        public var title: LKey {
            switch self {
            case .notCheckedIn: return .attendanceNotCheckedIn
            case .checkedIn: return .attendanceCheckedIn
            case .checkedOut: return .attendanceCheckedOut
            }
        }
    }

    /// What fills the screen under the header.
    public enum Phase: Sendable, Hashable {
        case loading
        /// A Company role without the dashboard permission.
        case denied
        /// The dashboard could not be fetched and there is nothing to show instead.
        case failed(ErrorSummary)
        case ready
    }

    public private(set) var dashboard: HomeDashboard?
    public private(set) var runningSchedule: RunningSchedule?
    public private(set) var attendance: [DailyAttendance] = []
    public private(set) var isCheckedIn = false
    /// When the visit that is open now began. It outlives the visit: `AttendanceFlow`
    /// uses it to refuse a second scan right after a check-in.
    public private(set) var lastCheckIn: Date?
    /// Today's assignments. Nil until the first answer.
    public private(set) var shifts: [AssignedShift]?
    public private(set) var isLoadingShifts = true
    /// True once the server has ever named a running schedule for this user on this
    /// device; the check-in button is hidden before that, as in the Flutter app.
    public private(set) var showsCheckInControl: Bool
    /// True once today's attendance has been read; the card says the state from then on.
    public private(set) var hasLoadedAttendance = false
    /// An unread selfie reminder of today from the first page of notifications. Home shows
    /// it as a card, for a guard who missed the push.
    public private(set) var selfieReminder: AppNotification?

    public let sosAlerts: ActiveSOSAlerts
    public let availability: EmployeeAvailabilityOverview

    private var dashboardFailure: APIError?
    private var shiftsFailure: APIError?

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let unread: UnreadNotifications
    @ObservationIgnored private let realtime: RealtimeSession
    @ObservationIgnored private let dashboards: any DashboardRepository
    @ObservationIgnored private let attendances: any AttendanceRepository
    @ObservationIgnored private let scheduling: any SchedulingRepository
    @ObservationIgnored private let notifications: any NotificationRepository
    @ObservationIgnored private let preferences: any PreferencesStore
    @ObservationIgnored private let timekeeper: Timekeeper
    /// Counts sessions, so that an answer for an earlier one is dropped.
    @ObservationIgnored private var generation = 0
    /// Starts a check-in as the attendance card's button does. `AttendanceFlow` sets it.
    @ObservationIgnored var startsAttendance: (@MainActor () async -> Void)?

    public init(
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        unread: UnreadNotifications,
        realtime: RealtimeSession,
        dashboards: any DashboardRepository,
        attendances: any AttendanceRepository,
        scheduling: any SchedulingRepository,
        notifications: any NotificationRepository,
        preferences: any PreferencesStore,
        timekeeper: Timekeeper = .system
    ) {
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.unread = unread
        self.realtime = realtime
        self.dashboards = dashboards
        self.attendances = attendances
        self.scheduling = scheduling
        self.notifications = notifications
        self.preferences = preferences
        self.timekeeper = timekeeper
        self.sosAlerts = ActiveSOSAlerts(realtime: realtime, session: session, timekeeper: timekeeper)
        self.availability = EmployeeAvailabilityOverview(scheduling: scheduling)
        self.showsCheckInControl = preferences.bool(forKey: PreferenceKey.hasSeenRunningSchedule) ?? false
        session.onStateChange { [weak self] (_: SessionState) in
            self?.reset()
        }
        session.onPermissionsChange { [weak self] in
            Task { [weak self] in await self?.permissionsChanged() }
        }
    }

    // MARK: Who is looking

    public var layout: Layout {
        switch session.accountType {
        case .company, .companyRole: return .company
        case .siteSupervisor: return .siteSupervisor
        case .guard: return .guard
        case .admin, .subAdmin, .siteManagement, .unknown: return .none
        }
    }

    public var clock: CompanyClock {
        session.companyClock(now: timekeeper.now)
    }

    public var phase: Phase {
        switch layout {
        case .none:
            return .denied
        case .guard:
            return .ready
        case .company, .siteSupervisor:
            guard session.access.allows(.companyDashboard) else { return .denied }
            if dashboard != nil { return .ready }
            if let dashboardFailure { return .failed(dashboardFailure.summary) }
            return .loading
        }
    }

    // MARK: Header

    public var userName: String { session.user?.name ?? "" }

    /// The stored path of the profile picture. Nil when there is none.
    public var profileImagePath: String? {
        guard let path = session.user?.profileImage?.trimmingCharacters(in: .whitespacesAndNewlines),
              !path.isEmpty
        else { return nil }
        return path
    }

    /// The number on the bell: nothing at zero, `99+` above 99.
    public var unreadBadge: String? { unread.badgeText }

    /// Guards and site supervisors can raise an SOS from the header.
    public var showsSOS: Bool { layout == .guard || layout == .siteSupervisor }

    public func openProfile() {
        navigation.push(.profileMenu)
    }

    public func openNotifications() {
        navigation.push(.notifications)
    }

    /// A site supervisor can always raise an SOS; a guard only while checked in. The
    /// refusal offers the check-in.
    public func openSOS() {
        guard layout == .siteSupervisor || isCheckedIn else {
            messages.showSOSNeedsCheckIn { [weak self] in
                self?.checkInFromAnywhere()
            }
            return
        }
        navigation.push(.sos)
    }

    /// The "Check-in" button of a message: Home, and the check-in its attendance card's
    /// button starts.
    public func checkInFromAnywhere() {
        navigation.popToRoot(.home)
        navigation.selection = .home
        Task { [weak self] in
            await self?.startsAttendance?()
        }
    }

    // MARK: Sections

    /// A company whose owner has given nobody the CEO role is told so.
    public var showsCEOAlert: Bool {
        session.accountType == .company && dashboard?.isCEOAssigned == false
    }

    public var showsSitesCard: Bool { layout == .company }

    public var showsAttendanceCard: Bool { layout == .siteSupervisor || layout == .guard }

    /// The overview is for the owner, and for staff whose role lists availability.
    public var showsAvailability: Bool {
        layout == .company && session.access.allows(.employeeAvailabilityList)
    }

    public var shortcuts: [HomeShortcut] {
        switch layout {
        case .company: return HomeShortcuts.company(for: session.access)
        case .siteSupervisor: return HomeShortcuts.siteSupervisor
        case .guard: return HomeShortcuts.guard
        case .none: return []
        }
    }

    /// A guard is shown the alerts of the people responsible for the site only.
    public var visibleAlerts: [SOSAlert] {
        layout == .guard ? sosAlerts.visible(from: [.siteSupervisor, .siteManagement]) : sosAlerts.visible()
    }

    public var todaySchedule: TodaySchedule {
        switch layout {
        case .siteSupervisor:
            return .running(runningSchedule, shifts: shifts, isLoading: isLoadingShifts, clock: clock)
        case .guard, .company, .none:
            return .all(shifts: shifts, isLoading: isLoadingShifts, failure: shiftsFailure)
        }
    }

    public func open(_ shortcut: HomeShortcut) {
        switch shortcut.target {
        case .route(let route): navigation.push(route)
        case .destination(let destination): navigation.select(destination)
        }
    }

    public func summary(of alert: SOSAlert, languageCode: String) -> SOSAlertSummary {
        SOSAlertSummary(alert: alert, clock: clock, languageCode: languageCode)
    }

    public func openAlert(_ alert: SOSAlert) {
        navigation.push(.sosAlertDetails(id: alert.id))
    }

    /// The schedule card's button, in the words the Android app uses.
    public nonisolated static let shiftDetailsTitle: LKey = .shiftDetails

    public func openShiftDetails(_ shift: AssignedShift) {
        navigation.push(.shiftDetails(shift))
    }

    public func openAvailabilityList() {
        navigation.push(availability.listRoute)
    }

    public func selectWorkforce(_ workforce: Workforce) async {
        await availability.fetch(workforce: workforce)
    }

    /// Shown when the warning beside a person in the availability overview is tapped.
    public func showGapWarning(for person: EmployeeAvailability) {
        guard let warning = EmployeeAvailabilityOverview.gapWarning(for: person) else { return }
        messages.show(warning)
    }

    // MARK: Attendance card

    /// Today in the company's zone, for example "Monday 5, Jan 2026".
    public func dateText(languageCode: String) -> String {
        clock.text(timekeeper.now(), pattern: "EEEE d, MMM y", languageCode: languageCode)
    }

    /// The company's time of day at a moment, for the running clock.
    public func clockText(at date: Date) -> String {
        clock.text(date, pattern: "hh:mm:ss a")
    }

    /// The hours worked in the visits of the day that holds the open one, up to a moment.
    /// Zero while the user is not checked in.
    public func workedSeconds(at date: Date) -> Int {
        guard isCheckedIn else { return 0 }
        let day = attendance.first { $0.openPeriod != nil } ?? attendance.first
        var total: TimeInterval = 0
        for period in day?.periods ?? [] {
            guard let checkIn = period.checkIn else { continue }
            let length = (period.checkOut ?? date).timeIntervalSince(checkIn)
            // A check-out before its check-in is a broken record, not negative work.
            if length > 0 { total += length }
        }
        return Int(total)
    }

    public func workedText(at date: Date) -> String {
        CompanyClock.durationText(seconds: workedSeconds(at: date))
    }

    /// The attendance record the card's arrow opens. Nil hides the arrow.
    public var attendanceDetailsID: String? {
        guard let id = attendance.first?.id, !id.isEmpty else { return nil }
        return id
    }

    /// The attendance card's button, in the words the Android app uses.
    public nonisolated static let attendanceDetailsTitle: LKey = .viewDetails

    public func openAttendanceDetails() {
        guard let id = attendanceDetailsID else { return }
        navigation.push(.attendanceDetails(attendanceID: id))
    }

    public var attendanceActionTitle: LKey { isCheckedIn ? .attendanceCheckOut : .attendanceCheckIn }

    /// The state the card shows under the clock. Nil until today's attendance has been read.
    public var attendanceState: AttendanceState? {
        guard hasLoadedAttendance else { return nil }
        return Self.attendanceState(of: attendance, clock: clock)
    }

    /// Checked in while a visit is open; checked out when a visit ended today, in the
    /// company's time; not checked in otherwise. The days are yesterday's and today's: a
    /// night shift that began yesterday and ended this morning counts as checked out. The
    /// check-out's own time is read, not the day's date, whose midnight the server writes
    /// in UTC.
    nonisolated static func attendanceState(of days: [DailyAttendance], clock: CompanyClock) -> AttendanceState {
        if days.openPeriod != nil { return .checkedIn }
        let endedToday = days.contains { (day: DailyAttendance) -> Bool in
            day.periods.contains { (period: AttendancePeriod) -> Bool in
                guard period.checkIn != nil, let checkOut = period.checkOut else { return false }
                return clock.daysSince(checkOut) == 0
            }
        }
        return endedToday ? .checkedOut : .notCheckedIn
    }

    // MARK: Selfie reminder card

    /// The reminder's texts, as the notification list writes them.
    public func notificationText(languageCode: String, localize: @escaping NotificationText.Localize) -> NotificationText {
        NotificationText(
            viewerID: session.user?.id,
            viewerType: session.accountType,
            languageCode: languageCode,
            clock: clock,
            localize: localize
        )
    }

    /// "Capture Selfie": opens the reminder as its notification does, and marks it read, as
    /// a tap in the notification list does.
    public func openSelfieReminder() async {
        guard let reminder = selfieReminder else { return }
        selfieReminder = nil
        if case .push(let route) = NotificationRouter.action(for: reminder, viewer: session.accountType) {
            navigation.push(route)
        }
        // The card has gone either way; a reminder the server still counts as unread comes
        // back with the next visit of Home.
        try? await notifications.markRead(id: reminder.id)
    }

    /// The selfie reminders of the server (`SELFIE_REMINDER`, 15, which the app calls
    /// `attendanceAlert`, and its warning) that are unread and arrived today.
    nonisolated static func pendingSelfieReminder(
        in notifications: [AppNotification],
        viewer: AccountType,
        clock: CompanyClock
    ) -> AppNotification? {
        notifications.first { (notification: AppNotification) -> Bool in
            guard !notification.isRead,
                  notification.kind == .attendanceAlert || notification.kind == .selfieReminderWarning,
                  let createdAt = notification.createdAt, clock.daysSince(createdAt) == 0
            else { return false }
            if case .push(.selfieVerification) = NotificationRouter.action(for: notification, viewer: viewer) {
                return true
            }
            return false
        }
    }

    // MARK: Loading

    /// Call every time Home appears, which includes every return to it: connects the
    /// socket and fetches everything the account's Home shows.
    public func appear() async {
        guard session.state == .signedIn else { return }
        await realtime.connect()
        sosAlerts.start()
        await load()
    }

    /// Pull to refresh: the profile first, then everything Home shows.
    public func refresh() async {
        guard session.state == .signedIn else { return }
        let startedIn = generation
        do {
            try await session.refreshProfile()
        } catch {
            guard startedIn == generation else { return }
            messages.showFailure(error)
        }
        guard startedIn == generation, session.state == .signedIn else { return }
        sosAlerts.requestSnapshot()
        await load()
    }

    /// The app came back to the foreground: the socket may have been closed meanwhile.
    public func resumed() async {
        await realtime.connect()
    }

    /// Fetches the running schedule and the attendance again. `AttendanceFlow` calls it
    /// after a check-in or check-out, which is what turns the button and starts or stops
    /// the count of worked time.
    public func reloadAttendance() async {
        async let schedule: Void = loadRunningSchedule()
        async let attendance: Void = loadAttendance()
        _ = await (schedule, attendance)
    }

    /// As in the Flutter app, Home fetches its data again when the role's permissions
    /// change, for example when the dashboard was just allowed.
    private func permissionsChanged() async {
        guard session.state == .signedIn else { return }
        await load()
    }

    private func load() async {
        switch layout {
        case .company:
            guard session.access.allows(.companyDashboard) else { return }
            async let counts: Void = loadDashboard()
            async let overview: Void = loadAvailability()
            _ = await (counts, overview)
        case .siteSupervisor:
            async let counts: Void = loadDashboard()
            async let schedule: Void = loadRunningSchedule()
            async let attendance: Void = loadAttendance()
            async let assignments: Void = loadShifts()
            async let reminder: Void = loadSelfieReminder()
            _ = await (counts, schedule, attendance, assignments, reminder)
        case .guard:
            async let schedule: Void = loadRunningSchedule()
            async let attendance: Void = loadAttendance()
            async let assignments: Void = loadShifts()
            async let reminder: Void = loadSelfieReminder()
            _ = await (schedule, attendance, assignments, reminder)
        case .none:
            return
        }
    }

    private func loadAvailability() async {
        guard showsAvailability else { return }
        await availability.fetch()
    }

    private func loadDashboard() async {
        let startedIn = generation
        do {
            let answer = try await dashboards.dashboard()
            guard startedIn == generation else { return }
            dashboard = answer
            dashboardFailure = nil
        } catch {
            guard startedIn == generation, let failure = Self.reportable(error) else { return }
            dashboardFailure = failure
            messages.showError(failure)
        }
    }

    private func loadRunningSchedule() async {
        let startedIn = generation
        do {
            let answer = try await scheduling.runningSchedule()
            guard startedIn == generation else { return }
            runningSchedule = answer
            if answer != nil, !showsCheckInControl {
                preferences.set(true, forKey: PreferenceKey.hasSeenRunningSchedule)
                showsCheckInControl = true
            }
        } catch {
            guard startedIn == generation, let failure = Self.reportable(error) else { return }
            messages.showError(failure)
        }
    }

    private func loadAttendance() async {
        let startedIn = generation
        let clock = clock
        do {
            // From yesterday, so that a night shift that began before midnight is still
            // found as the open visit.
            let answer = try await attendances.dailyAttendance(from: clock.yesterday, to: clock.today)
            guard startedIn == generation else { return }
            attendance = answer
            hasLoadedAttendance = true
            let open = answer.openPeriod
            isCheckedIn = open != nil
            if let checkIn = open?.checkIn { lastCheckIn = checkIn }
        } catch {
            guard startedIn == generation, let failure = Self.reportable(error) else { return }
            messages.showError(failure)
        }
    }

    /// The first page of notifications, for the selfie reminder card. The card is a
    /// shortcut, so a failure is not shown: the bell still leads to the reminder.
    private func loadSelfieReminder() async {
        let startedIn = generation
        let viewer = session.accountType
        let clock = clock
        guard let answer = try? await notifications.notifications(
            page: PagedList<AppNotification>.firstPageNumber,
            limit: PagedList<AppNotification>.defaultPageSize
        ) else { return }
        guard startedIn == generation else { return }
        selfieReminder = Self.pendingSelfieReminder(in: answer.notifications, viewer: viewer, clock: clock)
    }

    private func loadShifts() async {
        let startedIn = generation
        let today = clock.today
        isLoadingShifts = true
        shiftsFailure = nil
        do {
            let answer = try await scheduling.assignedShifts(
                from: today,
                to: today,
                page: PagedList<AppNotification>.firstPageNumber,
                limit: PagedList<AppNotification>.defaultPageSize
            )
            guard startedIn == generation else { return }
            shifts = answer
        } catch {
            guard startedIn == generation else { return }
            guard let failure = Self.reportable(error) else {
                // Home went off screen before the answer came. A card without assignments
                // goes on showing that it is loading; the next appearance fetches again.
                isLoadingShifts = shifts == nil
                return
            }
            // The card says what went wrong; no banner on top of it.
            shiftsFailure = failure
        }
        isLoadingShifts = false
    }

    /// The failure to show, or nil for a request that was cancelled because Home went off
    /// screen while it was running.
    private static func reportable(_ error: any Error) -> APIError? {
        if error is CancellationError { return nil }
        guard let failure = error as? APIError else { return .transport(String(describing: type(of: error))) }
        return failure == .cancelled ? nil : failure
    }

    private func reset() {
        generation += 1
        dashboard = nil
        dashboardFailure = nil
        runningSchedule = nil
        attendance = []
        hasLoadedAttendance = false
        selfieReminder = nil
        isCheckedIn = false
        lastCheckIn = nil
        shifts = nil
        shiftsFailure = nil
        isLoadingShifts = true
        availability.reset()
        // Sign-out removes the stored flag with the rest of the account's preferences.
        showsCheckInControl = preferences.bool(forKey: PreferenceKey.hasSeenRunningSchedule) ?? false
    }
}
