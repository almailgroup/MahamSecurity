import Foundation
import Observation
import MahamCore

/// Who may do what with the company's payroll. Only the company's own accounts reach it;
/// the owner may do everything, a staff role what its permissions allow. The server checks
/// the same keys.
public enum PayrollRules {
    /// The payroll list (`payroll_setting_list`).
    public static let list = AccessRule.company(.key(.payrollSettingList))
    /// "Edit" on a person's wages (`payroll_setting_update`).
    public static let update = AccessRule.company(.key(.payrollSettingUpdate))
    /// The history of a person's wages (`payroll_setting_history_list`).
    public static let history = AccessRule.company(.key(.payrollSettingHistoryList))
    /// A person's payslips (`payroll_summary`).
    public static let payslips = AccessRule.company(.key(.payrollSummary))
    /// The month dashboard and everything under it: releasing salaries needs both keys,
    /// as the server's routes do.
    public static let manage = AccessRule.company(.all([.payrollRelease, .payrollSettingList]))

    /// The bank account holder is a person to the server (`PERSON_NAME_PATTERN`): letters of
    /// any alphabet, spaces and hyphens, never a hyphen first. Nil for an empty name, which
    /// the required rule of each form reports.
    public static func accountHolderNameError(_ text: String) -> DisplayText? {
        let trimmed = InputValidator.dartTrimmed(text)
        guard !trimmed.isEmpty else { return nil }
        return InputValidator.isPersonName(trimmed) ? nil : .key(.nameLettersOnly)
    }
}

/// Tells the payroll screens that wages, bank details, bonuses or releases were saved on a
/// screen above them.
@MainActor
@Observable
public final class PayrollChangeLog {
    public private(set) var revision = 0

    public init() {}

    public func recordChange() {
        revision += 1
    }
}

/// One payroll month of one workforce: what the month dashboard opens its lists with.
public struct PayrollMonth: Sendable, Hashable {
    /// 1 to 12.
    public let month: Int
    public let year: Int
    public let workforce: Workforce

    public init(month: Int, year: Int, workforce: Workforce) {
        self.month = month
        self.year = year
        self.workforce = workforce
    }
}

/// Whose payslips a payslip viewer shows.
public struct PayrollPayslipArguments: Sendable, Hashable {
    /// The person's user id.
    public let personID: String
    public let workforce: Workforce

    public init(personID: String, workforce: Workforce) {
        self.personID = personID
        self.workforce = workforce
    }
}

/// The amounts of the payroll screens, written as the Flutter screens write them. Amounts
/// are in Kuwaiti dinars, and the screens put "KWD" before them in every language, as
/// the Flutter app and the payslip screen do.
public enum PayrollAmountText {
    /// A whole amount without decimals, any other with two (Dart `toAmountString`).
    public nonisolated static func amount(_ value: Double?) -> String {
        let value = value ?? 0
        if let whole = wholeNumber(value) { return String(whole) }
        return String(format: "%.2f", locale: Locale(identifier: "en_US_POSIX"), value)
    }

    /// A whole amount without decimals, any other as it came (Dart `toRound`).
    public nonisolated static func rounded(_ value: Double?) -> String {
        let value = value ?? 0
        if let whole = wholeNumber(value) { return String(whole) }
        return String(value)
    }

    /// Two decimals, always (the payslip and the bonus editor).
    public nonisolated static func decimal(_ value: Double?) -> String {
        String(format: "%.2f", locale: Locale(identifier: "en_US_POSIX"), value ?? 0)
    }

    /// The amount as a bonus field shows it: empty for none, whole without decimals, any
    /// other with two (Flutter `bonusAmountText`).
    public nonisolated static func editable(_ value: Double?) -> String {
        guard let value, value != 0 else { return "" }
        return amount(value)
    }

    /// What an amount field holds, rounded to two decimals; anything unreadable is zero
    /// (Flutter `parseBonusAmount`).
    public nonisolated static func parse(_ text: String) -> Double {
        guard let value = Double(text.trimmingCharacters(in: .whitespacesAndNewlines)), value.isFinite else { return 0 }
        return (value * 100).rounded() / 100
    }

    private nonisolated static func wholeNumber(_ value: Double) -> Int? {
        guard value.isFinite, value == value.rounded() else { return nil }
        return Int(exactly: value)
    }
}

/// Which workforce a payroll record belongs to.
public extension Workforce {
    /// The workforce a user type belongs to: 8 is a site supervisor, anything else an
    /// employee, as the Flutter payroll screens read it.
    nonisolated static func payroll(userType: Int?) -> Workforce {
        userType == Workforce.siteSupervisors.rawValue ? .siteSupervisors : .employees
    }
}

/// Text helpers shared by the payroll screens.
enum PayrollText {
    /// "-" stands for a value the server did not send.
    static func orDash(_ text: String?) -> String {
        EmployeeText.filled(text) ?? "-"
    }
}

public extension CompanyClock {
    /// Midnight of the first day of a month in the company's zone.
    func firstDay(month: Int, year: Int) -> Date? {
        calendar.date(from: DateComponents(year: year, month: month, day: 1))
    }

    /// A month written with a date pattern, such as `MMM yyyy` for "Mar 2026".
    func monthText(month: Int, year: Int, pattern: String = "MMM yyyy", languageCode: String) -> String {
        guard let date = firstDay(month: month, year: year) else { return String(year) }
        return text(date, pattern: pattern, languageCode: languageCode)
    }

    /// The month and year of a moment in the company's zone.
    func monthAndYear(of date: Date) -> (month: Int, year: Int) {
        let parts = calendar.dateComponents([.year, .month], from: date)
        return (parts.month ?? 1, parts.year ?? 1970)
    }
}
