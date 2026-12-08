#if DEBUG
import Foundation
import MahamCore

/// A run of the app on sample data instead of a server, for screenshots and for showing
/// the app to people who have no account. Debug builds only: everything under `Demo/`
/// is compiled out of Release builds, so TestFlight and App Store builds cannot contain it.
///
/// The app starts in demo mode when it is launched with `-MahamDemo YES`. The other
/// arguments choose what it shows; each one is optional and has a default.
///
/// | Argument | Values | Default |
/// | --- | --- | --- |
/// | `-MahamDemo` | `YES`, `NO` | off |
/// | `-MahamDemoAccount` | `guard`, `siteSupervisor`, `company`, `companyStaff` | `guard` |
/// | `-MahamDemoSignedOut` | `intro`, `signIn`, `forgotPassword` | signed in |
/// | `-MahamDemoTab` | `home`, `tasks`, `shift`, `shifting`, `instruction`, `setting` | `home` |
/// | `-MahamDemoScreen` | a `Screen` name, pushed on the tab | none |
/// | `-MahamDemoLanguage` | `en`, `ar`, `hi`, `ur` | `en` |
/// | `-MahamDemoAppearance` | `light`, `dark`, `system` | `light` |
/// | `-MahamDemoAttendance` | `notCheckedIn`, `checkedIn` (guard and site supervisor) | `checkedIn` |
/// | `-MahamDemoAttendanceButton` | `YES`: taps Home's check-in button, whose card then tells why it cannot go on | `NO` |
///
/// For example, a guard's Home in Arabic in the dark appearance:
///
/// ```
/// xcrun simctl launch booted solutions.maham -MahamDemo YES -MahamDemoAccount guard \
///     -MahamDemoLanguage ar -MahamDemoAppearance dark
/// ```
///
/// Arguments that are not `-MahamDemo…` arguments are left to the system, which reads
/// them as it always does: `-UIPreferredContentSizeCategoryName UICTContentSizeCategoryXXL`
/// shows the demo at a larger text size, as the screenshot scenarios of the owner's text
/// size do.
///
/// A value that is not in the table, an unknown `-MahamDemo…` argument, or a combination
/// that cannot be shown is refused with a `DemoArgumentError` that names the argument, so
/// a typo in a screenshot run shows on the screenshot instead of a different screen.
public struct DemoScenario: Sendable, Hashable {
    /// Whose account the demo is signed in to. Each is a person of the sample company.
    public enum Account: String, Sendable, Hashable, CaseIterable {
        case `guard`
        case siteSupervisor
        /// The Security Company owner.
        case company
        /// A member of the company's staff with a role (Company role).
        case companyStaff

        public var accountType: AccountType {
            switch self {
            case .guard: return .guard
            case .siteSupervisor: return .siteSupervisor
            case .company: return .company
            case .companyStaff: return .companyRole
            }
        }

        /// Guards and site supervisors check in and out.
        public var checksIn: Bool { self == .guard || self == .siteSupervisor }
    }

    /// A screen of the signed-out flow.
    public enum SignedOutStep: String, Sendable, Hashable, CaseIterable {
        case intro
        case signIn
        case forgotPassword
    }

    /// A screen pushed on the selected tab at launch.
    public enum Screen: String, Sendable, Hashable, CaseIterable {
        case profileMenu
        case notifications
        /// The user's own attendance, day by day.
        case ownAttendance
        /// "Attendance Info": the most recent finished day of the user's own attendance.
        case attendanceInfo
        /// The attendance of the people a manager looks after.
        case employeeAttendance
        /// One day of one employee in full, as a manager opens it from the list.
        case attendanceDay
        case language
        case changePassword
        case legal
        case privacyPolicy

        /// Whether the account has the screen at all.
        public func isAvailable(to account: Account) -> Bool {
            switch self {
            case .profileMenu, .notifications, .language, .changePassword, .legal, .privacyPolicy:
                return true
            case .ownAttendance, .attendanceInfo:
                return account.checksIn
            case .employeeAttendance, .attendanceDay:
                return account != .guard
            }
        }
    }

    /// What the app shows once launch has read the seeded session.
    public enum Start: Sendable, Hashable {
        case signedOut(SignedOutStep)
        /// The main shell on `tab`, with `screen` pushed on it when there is one.
        case signedIn(tab: MainDestination, screen: Screen?)
    }

    public enum AttendanceState: String, Sendable, Hashable, CaseIterable {
        case notCheckedIn
        case checkedIn
    }

    public var account: Account
    public var start: Start
    public var language: AppLanguage
    public var appearance: ThemeMode
    /// Only read for a guard and a site supervisor.
    public var attendance: AttendanceState
    /// Taps Home's attendance button once Home has loaded. Only where the tap stops on Home:
    /// the sample guard has no profile photo, so their check-in is refused on the card with
    /// "Edit Profile". Every other tap opens the scanner, which needs a camera.
    public var tapsAttendanceButton: Bool

    public init(
        account: Account = .guard,
        start: Start = .signedIn(tab: .home, screen: nil),
        language: AppLanguage = .english,
        appearance: ThemeMode = .light,
        attendance: AttendanceState = .checkedIn,
        tapsAttendanceButton: Bool = false
    ) {
        self.account = account
        self.start = start
        self.language = language
        self.appearance = appearance
        self.attendance = attendance
        self.tapsAttendanceButton = tapsAttendanceButton
    }

    public var isSignedIn: Bool {
        if case .signedIn = start { return true }
        return false
    }

    /// The guard or site supervisor has a visit open. Always false for the company side.
    public var isCheckedIn: Bool {
        account.checksIn && attendance == .checkedIn
    }
}

// MARK: - Launch arguments

/// Why the demo's launch arguments cannot be used. The text names the argument and says
/// what it accepts; Debug builds show it on screen.
public struct DemoArgumentError: Error, Sendable, Equatable, CustomStringConvertible {
    public let message: String

    public init(_ message: String) {
        self.message = message
    }

    public var description: String { "Demo mode: \(message)" }
}

extension DemoScenario {
    /// The names of the launch arguments, with the leading dash.
    public enum Argument: String, Sendable, CaseIterable {
        case demo = "-MahamDemo"
        case account = "-MahamDemoAccount"
        case signedOut = "-MahamDemoSignedOut"
        case tab = "-MahamDemoTab"
        case screen = "-MahamDemoScreen"
        case language = "-MahamDemoLanguage"
        case appearance = "-MahamDemoAppearance"
        case attendance = "-MahamDemoAttendance"
        case attendanceButton = "-MahamDemoAttendanceButton"

        /// A flag may be given without a value, which means `YES`.
        var isFlag: Bool { self == .demo || self == .attendanceButton }
    }

    /// True when the launch asks for demo mode, whether or not its demo arguments are
    /// valid: arguments that cannot be used are shown as an error, not ignored. The app
    /// delegate reads it to leave push notifications alone.
    public static func isRequested(in arguments: [String]) -> Bool {
        do {
            return try DemoScenario(launchArguments: arguments) != nil
        } catch {
            return true
        }
    }

    /// Reads the scenario from the process's launch arguments
    /// (`ProcessInfo.processInfo.arguments`). Nil when demo mode is not asked for, which
    /// leaves the app exactly as it is without the arguments. Throws `DemoArgumentError`
    /// when demo mode is asked for and an argument cannot be used.
    public init?(launchArguments arguments: [String]) throws {
        let values = try Self.values(in: arguments)
        guard let demo = values[.demo] else {
            guard values.isEmpty else {
                let names = values.keys.map(\.rawValue).sorted().joined(separator: ", ")
                throw DemoArgumentError("\(names) needs \(Argument.demo.rawValue) YES.")
            }
            return nil
        }
        guard try Self.flag(demo, of: .demo) else { return nil }

        var scenario = DemoScenario()
        if let text = values[.account] {
            // "companyRole" is the account type's name in the code; both are accepted.
            let account = text == "companyRole" ? .companyStaff : Account(rawValue: text)
            scenario.account = try Self.require(account, text, of: .account, Account.allCases.map(\.rawValue))
        }
        if let text = values[.language] {
            scenario.language = try Self.require(
                AppLanguage(rawValue: text), text, of: .language, AppLanguage.allCases.map(\.rawValue)
            )
        }
        if let text = values[.appearance] {
            scenario.appearance = try Self.require(
                ThemeMode(rawValue: text), text, of: .appearance, ThemeMode.allCases.map(\.rawValue)
            )
        }
        if let text = values[.attendance] {
            scenario.attendance = try Self.require(
                AttendanceState(rawValue: text), text, of: .attendance, AttendanceState.allCases.map(\.rawValue)
            )
            guard scenario.account.checksIn else {
                throw DemoArgumentError("\(Argument.attendance.rawValue) is for a guard or a site supervisor only.")
            }
        }
        if let text = values[.attendanceButton] {
            scenario.tapsAttendanceButton = try Self.flag(text, of: .attendanceButton)
        }
        scenario.start = try Self.start(from: values, account: scenario.account)
        try scenario.checkAttendanceButton()
        self = scenario
    }

    private static func start(from values: [Argument: String], account: Account) throws -> Start {
        if let text = values[.signedOut] {
            let step = try require(SignedOutStep(rawValue: text), text, of: .signedOut, SignedOutStep.allCases.map(\.rawValue))
            for other in [Argument.tab, .screen, .attendanceButton] where values[other] != nil {
                throw DemoArgumentError("\(other.rawValue) cannot be combined with \(Argument.signedOut.rawValue).")
            }
            return .signedOut(step)
        }

        var tab = MainDestination.home
        if let text = values[.tab] {
            let tabs = MainDestination.destinations(for: account.accountType)
            let chosen = MainDestination(rawValue: text).flatMap { tabs.contains($0) ? $0 : nil }
            tab = try require(chosen, text, of: .tab, tabs.map(\.rawValue), forAccount: account)
        }
        var screen: Screen?
        if let text = values[.screen] {
            let available = Screen.allCases.filter { $0.isAvailable(to: account) }
            let chosen = Screen(rawValue: text).flatMap { available.contains($0) ? $0 : nil }
            screen = try require(chosen, text, of: .screen, available.map(\.rawValue), forAccount: account)
        }
        return .signedIn(tab: tab, screen: screen)
    }

    private func checkAttendanceButton() throws {
        guard tapsAttendanceButton else { return }
        let name = Argument.attendanceButton.rawValue
        guard account.checksIn else {
            throw DemoArgumentError("\(name) is for a guard or a site supervisor only.")
        }
        guard start == .signedIn(tab: .home, screen: nil) else {
            throw DemoArgumentError("\(name) needs Home without a pushed screen.")
        }
        // The app refuses a guard's check-in until a profile photo is uploaded, and the
        // sample guard has none so that no picture is fetched from the network. Any other
        // tap opens the scanner, which a screenshot run has no camera for.
        guard account == .guard, attendance == .notCheckedIn else {
            throw DemoArgumentError(
                "\(name) needs the guard with \(Argument.attendance.rawValue) notCheckedIn "
                    + "(a check-in refused for the missing profile photo); any other tap opens the camera."
            )
        }
    }

    // MARK: Reading the list

    /// The value of every `-MahamDemo…` argument. A flag given without a value reads `YES`.
    private static func values(in arguments: [String]) throws -> [Argument: String] {
        var values: [Argument: String] = [:]
        var index = 0
        while index < arguments.count {
            let token = arguments[index]
            index += 1
            guard token.hasPrefix(Argument.demo.rawValue) else { continue }
            guard let argument = Argument(rawValue: token) else {
                let known = Argument.allCases.map(\.rawValue).joined(separator: ", ")
                throw DemoArgumentError("\(token) is not a demo argument. They are: \(known).")
            }
            guard values[argument] == nil else {
                throw DemoArgumentError("\(token) is given twice.")
            }
            let next = index < arguments.count ? arguments[index] : nil
            if let next, !next.hasPrefix("-") {
                values[argument] = next.trimmingCharacters(in: .whitespacesAndNewlines)
                index += 1
            } else if argument.isFlag {
                values[argument] = "YES"
            } else {
                throw DemoArgumentError("\(token) needs a value.")
            }
        }
        return values
    }

    private static func flag(_ text: String, of argument: Argument) throws -> Bool {
        switch text.lowercased() {
        case "yes", "true", "1": return true
        case "no", "false", "0": return false
        default: throw DemoArgumentError("\(argument.rawValue) takes YES or NO, not \"\(text)\".")
        }
    }

    private static func require<Value>(
        _ value: Value?,
        _ text: String,
        of argument: Argument,
        _ allowed: [String],
        forAccount account: Account? = nil
    ) throws -> Value {
        if let value { return value }
        let scope = account.map { " for \($0.rawValue)" } ?? ""
        throw DemoArgumentError(
            "\(argument.rawValue) \"\(text)\" is not one of the values\(scope): \(allowed.joined(separator: ", "))."
        )
    }
}
#endif
