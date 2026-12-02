import Foundation
import Observation
import MahamCore

/// What the payslip card shows, with every value already written out.
public struct PayslipSheet: Sendable, Hashable {
    public struct Line: Sendable, Hashable, Identifiable {
        public let id: Int
        public let title: LKey
        public let value: String
    }

    public let month: Int
    public let year: Int
    public let email: String
    public let bankName: String
    public let swiftCode: String
    public let accountNumber: String
    public let payableDays: String
    public let holidays: String
    public let workingDays: String
    public let lossOfPayDays: String
    /// Earnings and deductions, in the Flutter app's order; the bonus note only when there
    /// is one.
    public let earnings: [Line]
    public let payableSalary: String

    /// The currency is written in Latin letters in every language, as in the Flutter app.
    public static let currency = "KWD"

    public init(payslip: Payslip, period: PayslipPeriod) {
        month = payslip.month ?? period.month
        year = payslip.year ?? period.year
        email = Self.textOrDash(payslip.assignee?.email)
        bankName = Self.textOrDash(payslip.bank?.bankName)
        swiftCode = Self.textOrDash(payslip.bank?.swiftCode)
        accountNumber = Self.textOrDash(payslip.bank?.accountNumber)
        payableDays = String(payslip.totalAttendanceDays ?? payslip.totalPresentDays ?? 0)
        holidays = String(payslip.totalHolidays ?? 0)
        workingDays = String(payslip.totalWorkingDays ?? 0)
        lossOfPayDays = String(payslip.unpaidLeaveDays ?? 0)
        var lines: [(LKey, String)] = [
            (.basicWage, Self.amount(payslip.basicWage)),
            (.grossWage, Self.amount(payslip.grossWage)),
            (.netWage, Self.amount(payslip.netWage)),
            (.presentdaysWage, Self.amount(payslip.presentDaysWage)),
            (.overtimeAmount, Self.amount(payslip.overtimeAmount)),
            (.bonus, Self.amount(payslip.bonus)),
        ]
        if let note = payslip.bonusNote?.trimmingCharacters(in: .whitespacesAndNewlines), !note.isEmpty {
            lines.append((.bonusNote, payslip.bonusNote ?? note))
        }
        lines.append((.penaltyDeduction, Self.amount(payslip.penaltyDeductions)))
        lines.append((.leaveDeduction, Self.amount(payslip.leaveDeductions)))
        earnings = lines.enumerated().map { index, line in Line(id: index, title: line.0, value: line.1) }
        payableSalary = Self.amount(payslip.finalSalary)
    }

    /// `KWD 1234.50`; a missing amount reads `KWD 0.0`, as in the Flutter app.
    static func amount(_ value: Double?) -> String {
        guard let value else { return "\(currency) 0.0" }
        return "\(currency) \(String(format: "%.2f", value))"
    }

    static func textOrDash(_ text: String?) -> String {
        guard let trimmed = text?.trimmingCharacters(in: .whitespacesAndNewlines), !trimmed.isEmpty else {
            return "\u{2014}"
        }
        return trimmed
    }
}

/// One month's payslip: the salary record in full, and its PDF to download. A month
/// without a record says that no payslip is available, and offers no download.
@MainActor
@Observable
public final class PayslipDetailsModel {
    public let period: PayslipPeriod
    public private(set) var phase: LoadPhase = .idle
    /// Nil while loading, and when the month has no record.
    public private(set) var sheet: PayslipSheet?
    public private(set) var isDownloading = false
    /// Set when the PDF has been saved; the screen shows it.
    public var downloadedFile: ExportedFile?

    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let payslips: any PayslipRepository
    @ObservationIgnored private let files: any ExportFileStore
    @ObservationIgnored private var generation = 0

    public init(
        period: PayslipPeriod,
        messages: MessageCenter,
        payslips: any PayslipRepository,
        files: any ExportFileStore = TemporaryExportFileStore()
    ) {
        self.period = period
        self.messages = messages
        self.payslips = payslips
        self.files = files
    }

    public var hasPayslip: Bool { sheet != nil }

    /// The download is offered once a record is shown.
    public var canDownload: Bool { phase == .loaded && sheet != nil }

    public func loadIfNeeded() async {
        guard phase == .idle else { return }
        await load()
    }

    /// Loads the record. Also the retry action.
    public func load() async {
        generation += 1
        let startedIn = generation
        phase = .loading
        do {
            let payslip = try await payslips.payslip(month: period.month, year: period.year)
            guard startedIn == generation else { return }
            sheet = payslip.map { PayslipSheet(payslip: $0, period: period) }
            phase = .loaded
        } catch {
            guard startedIn == generation else { return }
            let failure = (error as? APIError) ?? .transport(String(describing: type(of: error)))
            if failure == .cancelled {
                phase = .idle
                return
            }
            sheet = nil
            phase = .failed(failure.summary)
        }
    }

    /// Fetches the PDF, keeps it on the device and hands it to the screen to show. Any
    /// failure is reported as "Download failed.", as in the Flutter app.
    public func download() async {
        guard canDownload, !isDownloading else { return }
        isDownloading = true
        defer { isDownloading = false }
        do {
            let data = try await payslips.downloadPayslip(
                personID: period.personID,
                month: period.month,
                year: period.year
            )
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
        String(format: "payslip-%04d-%02d.pdf", period.year, period.month)
    }
}
