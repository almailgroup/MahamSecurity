#if DEBUG
import Foundation
import MahamCore

/// Opens the scenario's first screen once launch has read the seeded session: the
/// forgot-password step of the signed-out flow, or a tab with a screen pushed on it, and
/// Home's check-in question when the scenario asks for it.
///
/// It acts once, at launch. After that the demo is the app: whatever the user taps works
/// as it would, on the sample data.
@MainActor
public final class DemoDirector {
    private let scenario: DemoScenario
    private let session: SessionStore
    private let navigation: NavigationState
    private let authFlow: AuthFlow
    private let home: HomeModel
    private let attendance: AttendanceFlow
    private let timekeeper: Timekeeper
    private var hasStarted = false

    /// The wait for Home before the question is asked. Exposed for tests.
    public private(set) var attendanceQuestion: Task<Void, Never>?

    public init(
        scenario: DemoScenario,
        session: SessionStore,
        navigation: NavigationState,
        authFlow: AuthFlow,
        home: HomeModel,
        attendance: AttendanceFlow,
        timekeeper: Timekeeper = .system
    ) {
        self.scenario = scenario
        self.session = session
        self.navigation = navigation
        self.authFlow = authFlow
        self.home = home
        self.attendance = attendance
        self.timekeeper = timekeeper
    }

    /// Starts following the session. Call it after the app's own state observers are in
    /// place, so that the shell has been reset for the session when this runs. The session
    /// keeps the director alive.
    public func install() {
        session.onStateChange { [self] (state: SessionState) in
            self.sessionChanged(to: state)
        }
    }

    private func sessionChanged(to state: SessionState) {
        guard !hasStarted, state != .launching else { return }
        hasStarted = true
        switch (scenario.start, state) {
        case (.signedOut(.forgotPassword), .signedOut):
            authFlow.openForgotPassword()
        case (.signedIn(let tab, let screen), .signedIn):
            if navigation.selection != tab {
                navigation.select(tab)
            }
            if let screen {
                navigation.push(Self.route(for: screen, in: scenario))
            }
            if scenario.opensAttendanceQuestion {
                attendanceQuestion = Task { [self] in
                    await self.askAttendanceQuestion()
                }
            }
        default:
            break
        }
    }

    /// The question is presented over Home's attendance card, so it waits for Home to
    /// show its content, and it needs the running schedule.
    private func askAttendanceQuestion() async {
        await home.reloadAttendance()
        var waited = 0
        while home.phase != .ready, waited < 100 {
            try? await timekeeper.sleep(.milliseconds(100))
            waited += 1
        }
        // Lets the card be drawn before the sheet is presented over it.
        try? await timekeeper.sleep(.milliseconds(600))
        await attendance.start()
    }

    /// The route a screen argument opens. Two of them show a day of the sample
    /// attendance: the signed-in person's latest finished day, and a late arrival that
    /// waits for the company's approval.
    public nonisolated static func route(
        for screen: DemoScenario.Screen,
        in scenario: DemoScenario,
        now: Date = Date()
    ) -> Route {
        switch screen {
        case .profileMenu: return .profileMenu
        case .notifications: return .notifications
        case .ownAttendance: return .ownAttendance
        case .employeeAttendance: return .attendance
        case .language: return .language
        case .changePassword: return .changePassword
        case .legal: return .legal
        case .privacyPolicy: return .legalDocument(.privacyPolicy)
        case .attendanceInfo:
            let calendar = DemoCalendar(now: now)
            let book = DemoAttendanceBook(scenario: scenario, calendar: calendar)
            let day = book.latestFinishedDay(of: DemoCompany.person(for: scenario.account))
            return .attendanceDetails(attendanceID: day.map { DemoPayloads.dayID(of: $0, calendar: calendar) })
        case .attendanceDay:
            return .attendanceDay(sampleDay(in: scenario, now: now))
        }
    }

    /// Yesterday's late arrival of an employee at Avenues Mall Gate 3, approved by the
    /// site supervisor and waiting for the company. Every manager sees that site.
    nonisolated static func sampleDay(in scenario: DemoScenario, now: Date) -> DailyAttendance {
        let payloads = DemoPayloads(scenario: scenario, calendar: DemoCalendar(now: now))
        let employee = DemoCompany.person(key: "bilal") ?? DemoCompany.securityGuard
        guard let day = payloads.book.day(of: employee, offset: -1),
              let record = DemoEnvironment.decode(
                DailyAttendance.self,
                from: payloads.dayRecord(day, includesManagerDetails: true)
              )
        else { return DailyAttendance() }
        return record
    }
}
#endif
