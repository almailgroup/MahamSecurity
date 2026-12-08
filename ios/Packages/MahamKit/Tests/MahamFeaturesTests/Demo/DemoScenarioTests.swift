#if DEBUG
import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

/// The process's arguments as `xcrun simctl launch` passes them: the executable first.
private func launch(_ arguments: String) -> [String] {
    ["/private/var/containers/Bundle/Application/MahamSecurity.app/MahamSecurity"]
        + arguments.split(separator: " ").map(String.init)
}

private func scenario(_ arguments: String) throws -> DemoScenario? {
    try DemoScenario(launchArguments: launch(arguments))
}

private func refusal(_ arguments: String) -> DemoArgumentError? {
    do {
        _ = try scenario(arguments)
        return nil
    } catch let error as DemoArgumentError {
        return error
    } catch {
        return nil
    }
}

@Suite("Demo mode: launch arguments")
struct DemoScenarioTests {
    @Test("without demo arguments nothing changes, whatever else is passed")
    func notRequested() throws {
        #expect(try DemoScenario(launchArguments: []) == nil)
        #expect(try scenario("-AppleLanguages (ar) -AppleLocale ar_KW") == nil)
        #expect(try scenario("-MahamDemo NO -MahamDemoAccount company") == nil)
        #expect(DemoScenario.isRequested(in: launch("-AppleLanguages (ar)")) == false)
        #expect(DemoScenario.isRequested(in: launch("-MahamDemo NO")) == false)
    }

    @Test("-MahamDemo alone starts a checked-in guard on Home, in English and light")
    func defaults() throws {
        let expected = DemoScenario(
            account: .guard,
            start: .signedIn(tab: .home, screen: nil),
            language: .english,
            appearance: .light,
            attendance: .checkedIn,
            tapsAttendanceButton: false
        )
        #expect(try scenario("-MahamDemo YES") == expected)
        #expect(try scenario("-MahamDemo") == expected)
        #expect(try scenario("-MahamDemo true") == expected)
        #expect(DemoScenario.isRequested(in: launch("-MahamDemo YES")))
    }

    @Test("every argument is read", arguments: [
        ("-MahamDemo YES -MahamDemoAccount company", DemoScenario(account: .company)),
        ("-MahamDemo YES -MahamDemoAccount companyStaff", DemoScenario(account: .companyStaff)),
        ("-MahamDemo YES -MahamDemoAccount companyRole", DemoScenario(account: .companyStaff)),
        ("-MahamDemo YES -MahamDemoAccount siteSupervisor -MahamDemoAttendance notCheckedIn",
         DemoScenario(account: .siteSupervisor, attendance: .notCheckedIn)),
        ("-MahamDemo YES -MahamDemoSignedOut forgotPassword -MahamDemoLanguage ar",
         DemoScenario(start: .signedOut(.forgotPassword), language: .arabic)),
        ("-MahamDemo YES -MahamDemoTab setting -MahamDemoScreen language -MahamDemoAppearance dark",
         DemoScenario(start: .signedIn(tab: .setting, screen: .language), appearance: .dark)),
        ("-MahamDemo YES -MahamDemoAccount company -MahamDemoTab shifting",
         DemoScenario(account: .company, start: .signedIn(tab: .shifting, screen: nil))),
        ("-MahamDemo YES -MahamDemoAttendance notCheckedIn -MahamDemoAttendanceButton",
         DemoScenario(attendance: .notCheckedIn, tapsAttendanceButton: true)),
        ("-MahamDemo YES -MahamDemoLanguage ur -MahamDemoAppearance system",
         DemoScenario(language: .urdu, appearance: .system)),
    ])
    func readsArguments(arguments: String, expected: DemoScenario) throws {
        #expect(try scenario(arguments) == expected)
    }

    @Test("the order of the arguments does not matter, and other arguments are skipped")
    func order() throws {
        let shuffled = try scenario(
            "-MahamDemoScreen notifications -NSDocumentRevisionsDebugMode YES -MahamDemoAccount company -MahamDemo YES"
        )
        #expect(shuffled == DemoScenario(account: .company, start: .signedIn(tab: .home, screen: .notifications)))
    }

    @Test("the system's text-size argument is left to UIKit and changes nothing in the demo")
    func textSize() throws {
        let larger = try scenario(
            "-MahamDemo YES -MahamDemoAccount guard -MahamDemoScreen notifications "
                + "-UIPreferredContentSizeCategoryName UICTContentSizeCategoryXXL"
        )
        let plain = try scenario("-MahamDemo YES -MahamDemoAccount guard -MahamDemoScreen notifications")
        #expect(larger == plain)
        let first = try scenario(
            "-UIPreferredContentSizeCategoryName UICTContentSizeCategoryXXL -MahamDemo YES "
                + "-MahamDemoAttendance notCheckedIn -MahamDemoAttendanceButton"
        )
        #expect(first == DemoScenario(attendance: .notCheckedIn, tapsAttendanceButton: true))
        #expect(try scenario("-UIPreferredContentSizeCategoryName UICTContentSizeCategoryXXL") == nil)
    }

    @Test("a mistake is refused with the argument's name, and still counts as demo mode", arguments: [
        ("-MahamDemo YES -MahamDemoAccount admin", "-MahamDemoAccount \"admin\""),
        ("-MahamDemo YES -MahamDemoLanguage fr", "-MahamDemoLanguage \"fr\""),
        ("-MahamDemo YES -MahamDemoAppearance sepia", "-MahamDemoAppearance \"sepia\""),
        ("-MahamDemo YES -MahamDemoAcount guard", "-MahamDemoAcount is not a demo argument"),
        ("-MahamDemo YES -MahamDemoAccount", "-MahamDemoAccount needs a value"),
        ("-MahamDemo YES -MahamDemoAccount guard -MahamDemoAccount company", "given twice"),
        ("-MahamDemo maybe", "takes YES or NO"),
        ("-MahamDemoAccount guard", "needs -MahamDemo YES"),
        ("-MahamDemo YES -MahamDemoSignedOut signIn -MahamDemoScreen notifications", "cannot be combined"),
        ("-MahamDemo YES -MahamDemoAccount guard -MahamDemoTab shifting", "for guard: home, tasks, shift, setting"),
        ("-MahamDemo YES -MahamDemoAccount guard -MahamDemoScreen employeeAttendance", "for guard"),
        ("-MahamDemo YES -MahamDemoAccount company -MahamDemoScreen ownAttendance", "for company"),
        ("-MahamDemo YES -MahamDemoAccount company -MahamDemoAttendance checkedIn", "guard or a site supervisor"),
        ("-MahamDemo YES -MahamDemoAccount company -MahamDemoAttendanceButton YES", "guard or a site supervisor"),
        ("-MahamDemo YES -MahamDemoAttendanceButton YES -MahamDemoScreen notifications", "Home without"),
        ("-MahamDemo YES -MahamDemoAttendance checkedIn -MahamDemoAttendanceButton YES", "opens the camera"),
        ("-MahamDemo YES -MahamDemoAccount siteSupervisor -MahamDemoAttendance notCheckedIn -MahamDemoAttendanceButton YES",
         "opens the camera"),
    ])
    func refusesMistakes(arguments: String, mentions: String) throws {
        let error = try #require(refusal(arguments))
        #expect(error.message.contains(mentions), "\(error.message)")
        #expect(error.description.hasPrefix("Demo mode: "))
        #expect(DemoScenario.isRequested(in: launch(arguments)))
    }

    @Test("each account signs in as its own kind of account")
    func accountTypes() {
        #expect(DemoScenario.Account.guard.accountType == .guard)
        #expect(DemoScenario.Account.siteSupervisor.accountType == .siteSupervisor)
        #expect(DemoScenario.Account.company.accountType == .company)
        #expect(DemoScenario.Account.companyStaff.accountType == .companyRole)
        for account in DemoScenario.Account.allCases {
            #expect(account.accountType.allowsMobileSignIn)
        }
    }

    @Test("only the field accounts are ever checked in")
    func checkedIn() {
        #expect(DemoScenario(account: .guard, attendance: .checkedIn).isCheckedIn)
        #expect(!DemoScenario(account: .guard, attendance: .notCheckedIn).isCheckedIn)
        #expect(DemoScenario(account: .siteSupervisor, attendance: .checkedIn).isCheckedIn)
        #expect(!DemoScenario(account: .company, attendance: .checkedIn).isCheckedIn)
        #expect(!DemoScenario(account: .companyStaff, attendance: .checkedIn).isCheckedIn)
    }
}

/// `ios/Screenshots/scenarios.txt`, which the screenshot workflow launches the app with.
@Suite("Demo mode: the screenshot scenarios")
struct DemoScreenshotScenarioTests {
    struct Line: Sendable {
        let name: String
        let arguments: String
    }

    static func lines() throws -> [Line] {
        // ios/Packages/MahamKit/Tests/MahamFeaturesTests/Demo/<this file> up to ios/.
        var folder = URL(fileURLWithPath: #filePath)
        for _ in 0..<6 {
            folder = folder.deletingLastPathComponent()
        }
        let file = folder.appendingPathComponent("Screenshots/scenarios.txt")
        let text = try String(contentsOf: file, encoding: .utf8)
        return text.split(separator: "\n").compactMap { raw in
            let line = raw.trimmingCharacters(in: .whitespaces)
            guard !line.isEmpty, !line.hasPrefix("#") else { return nil }
            let parts = line.split(separator: "|", maxSplits: 1).map { $0.trimmingCharacters(in: .whitespaces) }
            return Line(name: parts[0], arguments: parts.count > 1 ? parts[1] : "")
        }
    }

    private static let guardHome = DemoScenario(account: .guard, attendance: .checkedIn)

    private static func guardScreen(
        _ screen: DemoScenario.Screen,
        _ language: AppLanguage = .english,
        _ appearance: ThemeMode = .light
    ) -> DemoScenario {
        DemoScenario(account: .guard, start: .signedIn(tab: .home, screen: screen), language: language, appearance: appearance)
    }

    private static func guardSettings(_ language: AppLanguage = .english, _ appearance: ThemeMode = .light) -> DemoScenario {
        DemoScenario(account: .guard, start: .signedIn(tab: .setting, screen: nil), language: language, appearance: appearance)
    }

    /// What each screenshot's name promises.
    static let expected: [String: DemoScenario] = [
        "01-intro": DemoScenario(start: .signedOut(.intro)),
        "02-sign-in": DemoScenario(start: .signedOut(.signIn)),
        "03-forgot-password": DemoScenario(start: .signedOut(.forgotPassword)),
        "04-guard-home-not-checked-in": DemoScenario(account: .guard, attendance: .notCheckedIn),
        "05-guard-home-checked-in": guardHome,
        "06-guard-check-in-blocked": DemoScenario(account: .guard, attendance: .notCheckedIn, tapsAttendanceButton: true),
        "07-site-supervisor-home": DemoScenario(account: .siteSupervisor, attendance: .checkedIn),
        "08-site-supervisor-home-not-checked-in": DemoScenario(account: .siteSupervisor, attendance: .notCheckedIn),
        "09-company-owner-home": DemoScenario(account: .company),
        "10-company-staff-home": DemoScenario(account: .companyStaff),
        "11-guard-notifications": guardScreen(.notifications),
        "12-guard-own-attendance": guardScreen(.ownAttendance),
        "13-guard-attendance-day": guardScreen(.attendanceInfo),
        "14-company-employee-attendance": DemoScenario(
            account: .company, start: .signedIn(tab: .home, screen: .employeeAttendance)
        ),
        "15-company-employee-attendance-day": DemoScenario(
            account: .company, start: .signedIn(tab: .home, screen: .attendanceDay)
        ),
        "16-guard-profile-menu": guardScreen(.profileMenu),
        "17-company-owner-profile-menu": DemoScenario(account: .company, start: .signedIn(tab: .home, screen: .profileMenu)),
        "18-guard-settings": guardSettings(),
        "19-sign-in-en-dark": DemoScenario(start: .signedOut(.signIn), language: .english, appearance: .dark),
        "20-sign-in-ar-light": DemoScenario(start: .signedOut(.signIn), language: .arabic, appearance: .light),
        "21-guard-home-checked-in-en-dark": DemoScenario(account: .guard, appearance: .dark, attendance: .checkedIn),
        "22-guard-home-checked-in-ar-light": DemoScenario(account: .guard, language: .arabic, attendance: .checkedIn),
        "23-guard-own-attendance-en-dark": guardScreen(.ownAttendance, .english, .dark),
        "24-guard-own-attendance-ar-light": guardScreen(.ownAttendance, .arabic, .light),
        "25-guard-attendance-day-en-dark": guardScreen(.attendanceInfo, .english, .dark),
        "26-guard-attendance-day-ar-light": guardScreen(.attendanceInfo, .arabic, .light),
        "27-guard-profile-menu-en-dark": guardScreen(.profileMenu, .english, .dark),
        "28-guard-profile-menu-ar-light": guardScreen(.profileMenu, .arabic, .light),
        "29-guard-settings-en-dark": guardSettings(.english, .dark),
        "30-guard-settings-ar-light": guardSettings(.arabic, .light),
        "31-guard-notifications-xxl": guardScreen(.notifications),
        "32-guard-home-checked-in-xxl": guardHome,
        "33-guard-profile-menu-xxl": guardScreen(.profileMenu),
        "34-company-owner-home-xxl": DemoScenario(account: .company),
        "35-company-employee-attendance-day-xxl": DemoScenario(
            account: .company, start: .signedIn(tab: .home, screen: .attendanceDay)
        ),
        "36-guard-notifications-ar-xxl": guardScreen(.notifications, .arabic, .light),
    ]

    /// The system's argument for the owner's text size, "XXL".
    static let largerTextArguments = "-UIPreferredContentSizeCategoryName UICTContentSizeCategoryXXL"

    /// The lines whose name ends in "-xxl" show the app at the owner's larger text size.
    static func isLargerText(_ name: String) -> Bool {
        name.hasSuffix("-xxl")
    }

    @Test("every line maps to the scenario its name promises")
    func everyLineMaps() throws {
        let lines = try Self.lines()
        #expect(lines.count == Self.expected.count)
        for line in lines {
            let expected = try #require(Self.expected[line.name], "No expectation for \(line.name).")
            let parsed = try DemoScenario(launchArguments: launch(line.arguments))
            #expect(parsed == expected, "\(line.name)")
        }
    }

    @Test("the larger text lines pass the text size to UIKit, and only they do")
    func largerText() throws {
        let lines = try Self.lines()
        let larger = lines.filter { Self.isLargerText($0.name) }
        #expect(larger.count == 6)
        for line in lines {
            let words = line.arguments.split(separator: " ").map(String.init)
            let index = words.firstIndex(of: "-UIPreferredContentSizeCategoryName")
            if Self.isLargerText(line.name) {
                let found = try #require(index, "\(line.name) has no text size.")
                #expect(words.indices.contains(found + 1) && words[found + 1] == "UICTContentSizeCategoryXXL", "\(line.name)")
                #expect(line.arguments.hasSuffix(Self.largerTextArguments), "\(line.name)")
            } else {
                #expect(index == nil, "\(line.name)")
            }
        }
        let arabic = try larger.map { try #require(try DemoScenario(launchArguments: launch($0.arguments))) }
            .filter { $0.language == .arabic }
        #expect(arabic.map(\.start) == [.signedIn(tab: .home, screen: .notifications)])
    }

    @Test("the names are unique, numbered in order and safe as file names")
    func names() throws {
        let names = try Self.lines().map(\.name)
        #expect(Set(names).count == names.count)
        #expect(names == names.sorted())
        for (index, name) in names.enumerated() {
            #expect(name.hasPrefix(String(format: "%02d-", index + 1)), "\(name)")
            #expect(name.allSatisfy { $0.isLowercase || $0.isNumber || $0 == "-" }, "\(name)")
        }
    }

    @Test("the base set has the screens asked for, and each variant names its language and appearance")
    func coverage() throws {
        let scenarios = try Self.lines().map { try #require(try DemoScenario(launchArguments: launch($0.arguments))) }
        let starts = Set(scenarios.map(\.start))
        for step in DemoScenario.SignedOutStep.allCases {
            #expect(starts.contains(.signedOut(step)))
        }
        for screen: DemoScenario.Screen in [.notifications, .ownAttendance, .attendanceInfo, .employeeAttendance, .profileMenu] {
            #expect(scenarios.contains { $0.start == .signedIn(tab: .home, screen: screen) })
        }
        #expect(scenarios.contains { $0.start == .signedIn(tab: .setting, screen: nil) })
        #expect(scenarios.contains { $0.account == .guard && $0.isSignedIn && $0.attendance == .notCheckedIn })
        #expect(scenarios.contains { $0.tapsAttendanceButton })
        let homes = Set(scenarios.filter { $0.start == .signedIn(tab: .home, screen: nil) }.map(\.account))
        #expect(homes == Set(DemoScenario.Account.allCases))
        #expect(scenarios.contains { $0.language == .arabic })
        #expect(scenarios.contains { $0.appearance == .dark })
    }
}
#endif
