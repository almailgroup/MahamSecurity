import Foundation
import Observation
import MahamCore

/// A bank detail of the salary summary card: the value, "Not available" for an empty
/// one, or "-" when the person has no bank record.
public enum PayrollBankValue: Sendable, Hashable {
    case value(String)
    case empty
    case missing

    init(_ text: String?) {
        guard let text else {
            self = .missing
            return
        }
        self = text.isEmpty ? .empty : .value(text)
    }
}

/// What one person's card of the monthly salary summary shows (Flutter
/// `SalarySummaryItem`). Amounts come with "KWD".
public struct MonthlySalaryCard: Sendable, Hashable, Identifiable {
    public let id: String
    public let name: String
    public let personNumber: String
    public let email: String
    public let mobile: String
    public let profileImage: String?
    /// "Paid" once the salary was released, else "Pending".
    public let isPaid: Bool
    public let accountNumber: PayrollBankValue
    public let accountHolderName: PayrollBankValue
    public let bankName: PayrollBankValue
    public let swiftCode: PayrollBankValue
    /// The employee type, or "-".
    public let department: String
    /// The catalog line and its amount, in the Flutter order.
    public let salaryLines: [PayrollPayslipLine]
    public let netSalary: String
}

/// "Monthly Salary Summary" (Flutter `ReviewAllEmployeesScreen`): every person's salary of
/// the month with its parts. In the current month the salaries can be worked out again
/// ("Process Payroll"), with the time that last happened.
@MainActor
@Observable
public final class MonthlySalarySummaryModel {
    public let period: PayrollMonth
    public let list: PagedList<MonthlyPayrollSummary>
    public private(set) var isCalculating = false
    /// Set when the salaries were worked out here; it replaces the server's time.
    public private(set) var calculatedAt: Date?

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let payroll: any PayrollRepository
    @ObservationIgnored private let changes: PayrollChangeLog
    @ObservationIgnored private let timekeeper: Timekeeper

    public init(
        period: PayrollMonth,
        session: SessionStore,
        messages: MessageCenter,
        payroll: any PayrollRepository,
        changes: PayrollChangeLog,
        timekeeper: Timekeeper = .system
    ) {
        self.period = period
        self.session = session
        self.messages = messages
        self.payroll = payroll
        self.changes = changes
        self.timekeeper = timekeeper
        let query = MonthlyPayrollQuery(month: period.month, year: period.year, workforce: period.workforce)
        self.list = PagedList<MonthlyPayrollSummary> { page, limit in
            let answer = try await payroll.monthlySummaries(query, page: page, limit: limit)
            return Page(items: answer.summaries, total: answer.total)
        }
    }

    public var canUse: Bool { session.access.allows(PayrollRules.manage) }

    public var clock: CompanyClock { session.companyClock(now: timekeeper.now) }

    // MARK: Loading

    public func start() async {
        guard canUse else { return }
        await list.loadIfNeeded()
    }

    public func refresh() async {
        guard canUse else { return }
        await list.refresh()
    }

    // MARK: Working the salaries out

    /// Only the current month's salaries can be worked out again from here.
    public var canCalculate: Bool {
        guard canUse, list.phase == .loaded, !list.items.isEmpty else { return false }
        let now = clock.monthAndYear(of: clock.now())
        return period.month == now.month && period.year == now.year
    }

    /// When the salaries were last worked out, `MMMM d, y, h:mm a` in the company's zone.
    public func lastProcessedText(languageCode: String) -> String {
        guard let date = calculatedAt ?? list.items.first?.salaryUpdatedAt else { return "" }
        return clock.text(date, pattern: "MMMM d, y, h:mm a", languageCode: languageCode)
    }

    public func calculate() async {
        guard canCalculate, !isCalculating else { return }
        isCalculating = true
        defer { isCalculating = false }
        do {
            _ = try await payroll.calculateSalaries(month: period.month, year: period.year, workforce: period.workforce)
            calculatedAt = clock.now()
            changes.recordChange()
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    // MARK: Cards

    public func card(for summary: MonthlyPayrollSummary) -> MonthlySalaryCard {
        let bank = summary.wages?.bank
        let salary = summary.salary
        let wages = summary.wages
        func kwd(_ value: Double?) -> String { "KWD " + PayrollAmountText.rounded(value) }
        // The Flutter card adds the three wages under "Basic Wage".
        let basic: Double = wages?.basicWage ?? 0
        let gross: Double = wages?.grossWage ?? 0
        let net: Double = wages?.netWage ?? 0
        let wageTotal: Double = basic + gross + net
        let presentDays: String = String(summary.attendance?.totalPresentDays ?? 0)
        let lines: [PayrollPayslipLine] = [
            PayrollPayslipLine(title: .basicWageData, value: kwd(wageTotal)),
            PayrollPayslipLine(title: .perDay, value: kwd(salary?.perDayWage)),
            PayrollPayslipLine(title: .presentDayWage, value: kwd(salary?.presentDaysWage)),
            PayrollPayslipLine(title: .presentDays, value: presentDays),
            PayrollPayslipLine(title: .bonusData, value: kwd(summary.bonus)),
            PayrollPayslipLine(title: .leaveDeductions, value: kwd(salary?.leaveDeductions)),
            PayrollPayslipLine(title: .absentDeductions, value: kwd(salary?.absentDeductions)),
            PayrollPayslipLine(title: .penaltyDeductions, value: kwd(salary?.penaltyDeductions)),
        ]
        let holder: String? = bank?.accountHolderName.map(Self.capitalized)
        let bankName: String? = bank?.bankName.map(Self.capitalized)
        return MonthlySalaryCard(
            id: summary.id,
            name: summary.name ?? "",
            personNumber: summary.personNumber ?? "",
            email: summary.email ?? "",
            mobile: summary.mobile ?? "",
            profileImage: EmployeeText.filled(summary.profileImage),
            isPaid: summary.isSalaryGiven,
            accountNumber: PayrollBankValue(bank?.accountNumber),
            accountHolderName: PayrollBankValue(holder),
            bankName: PayrollBankValue(bankName),
            swiftCode: PayrollBankValue(bank?.swiftCode),
            department: PayrollText.orDash(summary.employeeTypeTitle),
            salaryLines: lines,
            netSalary: kwd(salary?.netSalary)
        )
    }

    /// The first letter in capitals, as Dart's `capitalize` writes it.
    nonisolated static func capitalized(_ text: String) -> String {
        text.prefix(1).uppercased() + text.dropFirst()
    }
}
