import Foundation
import Observation
import MahamCore

/// One "label: value" line of the company's payslip view.
public struct PayrollPayslipLine: Sendable, Hashable, Identifiable {
    public let title: LKey
    public let value: String

    public var id: LKey { title }

    public init(title: LKey, value: String) {
        self.title = title
        self.value = value
    }
}

/// A released month's payslip as the Flutter `ReleaseSalaryContain` lays it out.
public struct PayrollPayslipSheet: Sendable, Hashable {
    /// "Payslip March 2026".
    public let title: ComposedText
    public let companyName: String
    public let personLines: [PayrollPayslipLine]
    public let dayLines: [PayrollPayslipLine]
    public let earningLines: [PayrollPayslipLine]
    /// "KWD 0.00".
    public let payableSalary: String
}

/// Why a month has no payslip to show, with the person when the reason is their join date.
public struct PayrollPayslipNotice: Sendable, Hashable {
    public let title: LKey
    public let message: DisplayText?
    public let personName: String?
    public let personEmail: String?
    /// `dd MMM, yyyy`, after "Employee Joining Date".
    public let joinDate: String?
}

/// What the payslip area shows for the chosen month.
public enum PayrollPayslipContent: Sendable, Hashable {
    case payslip(PayrollPayslipSheet)
    case notice(PayrollPayslipNotice)
}

/// "Pay Slip" for one person (Flutter `ReleaseSalaryScreen`): a month and a year to choose,
/// from the month the person joined up to last month, and that month's payslip once the
/// salary was released, which can be downloaded as a PDF. Months without one say why.
@MainActor
@Observable
public final class PayrollPayslipModel {
    public let arguments: PayrollPayslipArguments
    public private(set) var phase: LoadPhase = .idle
    public private(set) var month: Int
    public private(set) var year: Int
    public private(set) var profile: PayrollProfile?
    public private(set) var summary: MonthlyPayrollSummary?
    public private(set) var isLoadingMonth = false
    public private(set) var isDownloading = false
    /// Set when the PDF has been saved; the screen shows it.
    public var downloadedFile: ExportedFile?

    @ObservationIgnored private var hasStarted = false
    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let payroll: any PayrollRepository
    @ObservationIgnored private let payslips: any PayslipRepository
    @ObservationIgnored private let files: any ExportFileStore
    @ObservationIgnored private let timekeeper: Timekeeper

    public init(
        arguments: PayrollPayslipArguments,
        session: SessionStore,
        messages: MessageCenter,
        payroll: any PayrollRepository,
        payslips: any PayslipRepository,
        files: any ExportFileStore = TemporaryExportFileStore(),
        timekeeper: Timekeeper = .system
    ) {
        self.arguments = arguments
        self.session = session
        self.messages = messages
        self.payroll = payroll
        self.payslips = payslips
        self.files = files
        self.timekeeper = timekeeper
        let clock = session.companyClock(now: timekeeper.now)
        let previous = Self.previousMonth(of: clock)
        month = previous.month
        year = previous.year
    }

    public var clock: CompanyClock { session.companyClock(now: timekeeper.now) }

    public var canView: Bool { session.access.allows(PayrollRules.payslips) }

    /// The month before the current one; in January, December of the year before.
    nonisolated static func previousMonth(of clock: CompanyClock) -> (month: Int, year: Int) {
        let current = clock.monthAndYear(of: clock.now())
        return current.month == 1 ? (12, current.year - 1) : (current.month - 1, current.year)
    }

    // MARK: Loading

    public func start() async {
        guard canView, !hasStarted else { return }
        hasStarted = true
        await load()
    }

    /// Reads the person and the chosen month together.
    public func load() async {
        guard canView else { return }
        phase = .loading
        do {
            async let person = payroll.profile(personID: arguments.personID, workforce: arguments.workforce)
            async let record = payroll.monthlySummary(personID: arguments.personID, month: month, year: year)
            profile = try await person
            summary = try await record
            phase = .loaded
        } catch {
            if error is CancellationError || (error as? APIError) == .cancelled {
                phase = .idle
                hasStarted = false
                return
            }
            phase = .failed(((error as? APIError) ?? .transport(String(describing: type(of: error)))).summary)
        }
    }

    private func loadMonth() async {
        isLoadingMonth = true
        defer { isLoadingMonth = false }
        do {
            summary = try await payroll.monthlySummary(personID: arguments.personID, month: month, year: year)
        } catch {
            summary = nil
            TaskErrors.report(error, to: messages)
        }
    }

    // MARK: Join date

    /// The record's join date, else the one of the month's summary.
    private var joinDate: Date? { profile?.joinDate ?? summary?.joinDate }

    private var today: Date { clock.calendar.startOfDay(for: clock.now()) }

    private var previousMonthStart: Date? {
        let previous = Self.previousMonth(of: clock)
        return clock.firstDay(month: previous.month, year: previous.year)
    }

    private var joinDay: Date? { joinDate.map { clock.calendar.startOfDay(for: $0) } }

    private var hasNotJoinedYet: Bool { joinDay.map { $0 > today } ?? false }

    /// Joined after the first day of last month: no month has ended for them yet.
    private var joinedRecently: Bool {
        guard let joinDay, let previousMonthStart else { return false }
        return joinDay > previousMonthStart
    }

    // MARK: Month and year

    /// The pickers are hidden until a month of the person's has ended.
    public var showsPeriodPickers: Bool {
        phase == .loaded && !hasNotJoinedYet && !joinedRecently
    }

    /// The last day that counts: the day the person was deleted, else today.
    private var lastDay: Date {
        let summary = summary
        if summary?.isDeleted == 1 || summary?.deletedAt != nil, let deletedAt = summary?.deletedAt {
            return deletedAt
        }
        return clock.now()
    }

    /// From the year the person joined to the current one.
    public var years: [Int] {
        let current = clock.monthAndYear(of: clock.now()).year
        guard let joinDate else { return [current] }
        let first = clock.monthAndYear(of: joinDate).year
        guard first <= current else { return [] }
        return Array(first...current)
    }

    /// The years the year picker offers: those with a month to show. The Flutter picker
    /// also offers the current year in January, and a deleted person's later years, which
    /// have none.
    public var pickableYears: [Int] {
        years.filter { (year: Int) in !months(in: year).isEmpty }
    }

    /// The months of the chosen year: from the join month in the year of joining, up to
    /// the month before the last day that counts.
    public var months: [Int] {
        months(in: year)
    }

    func months(in year: Int) -> [Int] {
        let join = clock.monthAndYear(of: joinDate ?? clock.now())
        let end = clock.monthAndYear(of: lastDay)
        guard year >= join.year, year <= end.year else { return [] }
        let first = year == join.year ? join.month : 1
        let last = year == end.year ? end.month - 1 : 12
        guard first <= last else { return [] }
        return Array(first...last)
    }

    public func selectMonth(_ month: Int) async {
        guard month != self.month, (1...12).contains(month) else { return }
        self.month = month
        await loadMonth()
    }

    /// A year whose months do not include the chosen one moves to its last month.
    public func selectYear(_ year: Int) async {
        guard year != self.year else { return }
        self.year = year
        let available = months(in: year)
        if !available.isEmpty, !available.contains(month), let last = available.last {
            month = last
        }
        await loadMonth()
    }

    // MARK: Content

    public var content: PayrollPayslipContent {
        guard let summary else {
            return .notice(PayrollPayslipNotice(
                title: .noPaySlipFound, message: nil, personName: nil, personEmail: nil, joinDate: nil
            ))
        }
        if summary.isSalaryGiven { return .payslip(sheet(for: summary)) }
        return .notice(notice(for: summary))
    }

    private func notice(for summary: MonthlyPayrollSummary) -> PayrollPayslipNotice {
        let clock = clock
        let joinText = joinDate.map { clock.text($0, pattern: "MMM dd, yyyy") } ?? ""
        let joinLine = joinDate.map { clock.text($0, pattern: "dd MMM, yyyy") }
        let name = profile?.name ?? ""
        let email = profile?.email ?? ""
        if hasNotJoinedYet {
            if profile?.isDeleted == 1, let deletedAt = profile?.deletedAt {
                let deletedText = clock.text(deletedAt, pattern: "MMM dd, yyyy")
                return PayrollPayslipNotice(
                    title: .noSalaryData,
                    message: .key(.employeeJoiningDateIsAfterTodayDateDesc, [deletedText, joinText]),
                    personName: name, personEmail: email, joinDate: joinLine
                )
            }
            return PayrollPayslipNotice(
                title: .noSalaryData,
                message: .key(.thisEmployeeHasNotJoinedYetSoNoSalaryData, [joinText]),
                personName: name, personEmail: email, joinDate: joinLine
            )
        }
        if joinedRecently {
            return PayrollPayslipNotice(
                title: .salarySlipNotFound,
                message: .key(.thisEmployeeJoinedRecentlySoNoSalaryDataIsAvailable),
                personName: nil, personEmail: nil, joinDate: nil
            )
        }
        if summary.isEligibleForSalary != true, let days = summary.salarySettingDays, let deletedDay = summary.deletedDayOfMonth {
            return PayrollPayslipNotice(
                title: .noPaySlipFound,
                message: .key(.theEmployeeWasDeletedAfterCompletingJustStatedDataDeletedDayOfMonthOf, [String(deletedDay), String(days)]),
                personName: nil, personEmail: nil, joinDate: nil
            )
        }
        return PayrollPayslipNotice(
            title: .noPaySlipFound,
            message: .key(.payslipWillBeAvailableOnceTheSalaryIsReleased),
            personName: nil, personEmail: nil, joinDate: nil
        )
    }

    private func sheet(for summary: MonthlyPayrollSummary) -> PayrollPayslipSheet {
        let bank = summary.wages?.bank
        let days = summary.attendance
        let salary = summary.salary
        let wages = summary.wages
        func kwd(_ value: Double?) -> String { "KWD " + PayrollAmountText.decimal(value) }
        func count(_ value: Int?) -> String { value.map(String.init) ?? "" }
        var earnings: [PayrollPayslipLine] = [
            PayrollPayslipLine(title: .basicWage, value: kwd(wages?.basicWage)),
            PayrollPayslipLine(title: .grossWage, value: kwd(wages?.grossWage)),
            PayrollPayslipLine(title: .netWage, value: kwd(wages?.netWage)),
            PayrollPayslipLine(title: .presentdaysWage, value: kwd(salary?.presentDaysWage)),
            PayrollPayslipLine(title: .overtimeAmount, value: kwd(salary?.overtimeAmount)),
            PayrollPayslipLine(title: .bonus, value: kwd(summary.bonus)),
        ]
        if let note = EmployeeText.filled(summary.bonusNote) {
            earnings.append(PayrollPayslipLine(title: .bonusNote, value: note))
        }
        earnings.append(PayrollPayslipLine(title: .penaltyDeduction, value: kwd(salary?.penaltyDeductions)))
        earnings.append(PayrollPayslipLine(title: .unpaidLeaveCut, value: kwd(salary?.unpaidLeaveCut)))
        var titleParts: [DisplayText] = [.key(.payslip)]
        if let monthName = CalendarMonth.title(month) {
            titleParts.append(.verbatim(" "))
            titleParts.append(.key(monthName))
        }
        titleParts.append(.verbatim(" \(year)"))
        return PayrollPayslipSheet(
            title: .joined(titleParts),
            companyName: summary.companyName ?? "",
            personLines: [
                PayrollPayslipLine(title: .empNumber, value: summary.personNumber ?? ""),
                PayrollPayslipLine(title: .dateJoined, value: summary.joinDate.map { clock.text($0, pattern: "yyyy-MM-dd") } ?? ""),
                PayrollPayslipLine(title: .jobTitle, value: summary.employeeTypeTitle ?? ""),
                PayrollPayslipLine(title: .email, value: summary.email ?? ""),
                PayrollPayslipLine(title: .mobile, value: summary.mobile ?? ""),
                PayrollPayslipLine(title: .accountHolder, value: bank?.accountHolderName ?? ""),
                PayrollPayslipLine(title: .bankName, value: bank?.bankName ?? ""),
                PayrollPayslipLine(title: .bankSwiftCode, value: bank?.swiftCode ?? ""),
                PayrollPayslipLine(title: .accountNo, value: bank?.accountNumber ?? ""),
            ],
            dayLines: [
                PayrollPayslipLine(title: .totalWorkingDays, value: count(days?.totalWorkingDays)),
                PayrollPayslipLine(title: .holidays, value: count(days?.totalHolidays)),
                PayrollPayslipLine(title: .totalPresentDays, value: count(days?.totalPresentDays)),
                PayrollPayslipLine(title: .lossOfPayDays, value: count(days?.unpaidLeaves)),
            ],
            earningLines: earnings,
            payableSalary: kwd(salary?.netSalary)
        )
    }

    // MARK: Download

    /// Only a released salary has a PDF, and only once a month of the person's has ended.
    public var canDownload: Bool {
        guard phase == .loaded, !isLoadingMonth, let summary, summary.isSalaryGiven else { return false }
        return !hasNotJoinedYet && !joinedRecently
    }

    /// Fetches the PDF, keeps it on the device and hands it to the screen to show. Any
    /// failure is reported as "Download failed.", as in the Flutter app.
    public func download() async {
        guard canDownload, !isDownloading, let personID = summary?.id else { return }
        isDownloading = true
        defer { isDownloading = false }
        do {
            let data = try await payslips.downloadPayslip(personID: personID, month: month, year: year)
            let url = try files.save(data, named: fileName)
            downloadedFile = ExportedFile(url: url)
            messages.showSuccess(.key(.transactionInvoiceDownloaded))
        } catch {
            if error is CancellationError || (error as? APIError) == .cancelled { return }
            if let failure = error as? APIError, failure.isSilent { return }
            messages.show(.key(.downloadFailed), kind: .error)
        }
    }

    /// `payslip-2026-03.pdf`.
    var fileName: String {
        String(format: "payslip-%04d-%02d.pdf", year, month)
    }
}
