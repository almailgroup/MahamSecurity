import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

final class StubPayslipRepository: PayslipRepository, @unchecked Sendable {
    struct Download: Sendable, Equatable {
        let personID: String
        let month: Int
        let year: Int
    }

    let requests = Locked<[[Int]]>([])
    let outcome = Locked<Result<Payslip?, APIError>>(.success(nil))
    let downloads = Locked<[Download]>([])
    let downloadOutcome = Locked<Result<Data, APIError>>(.success(Data("%PDF".utf8)))

    func payslip(month: Int, year: Int) async throws -> Payslip? {
        requests.update { $0.append([month, year]) }
        return try outcome.get().get()
    }

    func downloadPayslip(personID: String, month: Int, year: Int) async throws -> Data {
        downloads.update { $0.append(Download(personID: personID, month: month, year: year)) }
        return try downloadOutcome.get().get()
    }
}

/// A signed-in employee with the payslip screens' models and what they talk to.
@MainActor
private struct PayslipHarness {
    let menu: MenuHarness
    let payslips = StubPayslipRepository()
    let files = StubExportFileStore()
    let time = TestTime()

    init(_ accountType: AccountType, joinDate: Date? = nil, createdAt: Date? = nil, recordUser: String? = nil) async {
        var user = HomeSample.user(accountType)
        user.createdAt = createdAt
        if joinDate != nil || recordUser != nil {
            user.guardDetails = GuardDetails(userID: recordUser, joinDate: joinDate)
        }
        menu = await MenuHarness(user: user)
    }

    func list() -> PayslipsModel {
        PayslipsModel(session: menu.session, navigation: menu.navigation, timekeeper: time.frozen)
    }

    func details(_ period: PayslipPeriod = PayslipPeriod(personID: "u-1", month: 10, year: 2023)) -> PayslipDetailsModel {
        PayslipDetailsModel(period: period, messages: menu.messages, payslips: payslips, files: files)
    }
}

private let fullPayslip = Payslip(
    id: "s-1",
    assignee: ContactPerson(id: "u-1", name: "Sara", email: "sara@example.com"),
    month: 10,
    year: 2023,
    basicWage: 250,
    grossWage: 300.5,
    netWage: 280.25,
    totalWorkingDays: 26,
    totalAttendanceDays: nil,
    totalPresentDays: 24,
    totalHolidays: 2,
    presentDaysWage: 259.6,
    overtimeAmount: nil,
    leaveDeductions: 10,
    penaltyDeductions: 5.5,
    unpaidLeaveDays: 3,
    bank: PayslipBankDetails(accountNumber: "123456789012", bankName: "NBK", swiftCode: " "),
    bonus: 15,
    bonusNote: "Good work",
    finalSalary: 274.1
)

@Suite("Payslips: months and years")
@MainActor
struct PayslipsListTests {
    @Test("years run from joining to now; this year's months stop at the current one, newest first")
    func yearsAndMonths() async {
        // The tests' "now" is 15 November 2023 in Kuwait.
        let harness = await PayslipHarness(.guard, joinDate: HomeSample.date("2022-03-15T00:00:00Z"))
        let model = harness.list()

        #expect(model.years == [2023, 2022])
        #expect(model.selectedYear == 2023)
        #expect(model.months == Array((1...11).reversed()))

        model.select(year: 2022)
        #expect(model.months == Array((3...12).reversed()))

        model.select(year: 2019)
        #expect(model.selectedYear == 2022)
    }

    @Test("without an employee record the account's creation date is the start")
    func createdAt() async {
        let harness = await PayslipHarness(.siteSupervisor, createdAt: HomeSample.date("2023-08-31T22:00:00Z"))
        let model = harness.list()

        // 1 September in Kuwait.
        #expect(model.years == [2023])
        #expect(model.months == [11, 10, 9])
        #expect(model.personID == "user-siteSupervisor")
    }

    @Test("nothing to choose without any date")
    func noDate() async {
        let model = await PayslipHarness(.siteSupervisor).list()
        #expect(model.years.isEmpty)
        #expect(model.months.isEmpty)
    }

    @Test("a month opens the person's own payslip")
    func open() async {
        let harness = await PayslipHarness(.guard, joinDate: HomeSample.date("2022-03-15T00:00:00Z"), recordUser: "u-77")
        let model = harness.list()
        model.select(year: 2022)

        model.open(month: 4)

        #expect(harness.menu.pushed == [.payslipDetails(PayslipPeriod(personID: "u-77", month: 4, year: 2022))])
        #expect(Route.payslipDetails(PayslipPeriod(personID: "u-77", month: 4, year: 2022)).title == .payslip)
        #expect(CalendarMonth.title(4) == .april)
        #expect(CalendarMonth.title(13) == nil)
    }
}

@Suite("Payslips: one month")
@MainActor
struct PayslipDetailsTests {
    @Test("a record is written out as the Flutter payslip shows it")
    func sheet() async throws {
        let harness = await PayslipHarness(.guard)
        harness.payslips.outcome.update { $0 = .success(fullPayslip) }
        let model = harness.details()

        await model.loadIfNeeded()

        #expect(harness.payslips.requests.get() == [[10, 2023]])
        #expect(model.phase == .loaded)
        #expect(model.canDownload)
        let sheet = try #require(model.sheet)
        #expect(sheet.month == 10)
        #expect(sheet.email == "sara@example.com")
        #expect(sheet.bankName == "NBK")
        #expect(sheet.swiftCode == "\u{2014}")
        #expect(sheet.accountNumber == "123456789012")
        #expect(sheet.payableDays == "24")
        #expect(sheet.holidays == "2")
        #expect(sheet.workingDays == "26")
        #expect(sheet.lossOfPayDays == "3")
        #expect(sheet.earnings.map(\.title) == [
            .basicWage, .grossWage, .netWage, .presentdaysWage, .overtimeAmount, .bonus, .bonusNote,
            .penaltyDeduction, .leaveDeduction,
        ])
        #expect(sheet.earnings.map(\.value) == [
            "KWD 250.00", "KWD 300.50", "KWD 280.25", "KWD 259.60", "KWD 0.0", "KWD 15.00", "Good work",
            "KWD 5.50", "KWD 10.00",
        ])
        #expect(sheet.payableSalary == "KWD 274.10")
    }

    @Test("a month without a record offers no download")
    func noRecord() async {
        let harness = await PayslipHarness(.guard)
        let model = harness.details()

        await model.load()
        #expect(model.phase == .loaded)
        #expect(model.sheet == nil)
        #expect(!model.canDownload)

        await model.download()
        #expect(harness.payslips.downloads.get().isEmpty)
    }

    @Test("a failed load replaces the content with the error")
    func failure() async {
        let harness = await PayslipHarness(.guard)
        harness.payslips.outcome.update { $0 = .failure(.noConnection) }
        let model = harness.details()

        await model.load()

        #expect(model.phase == .failed(APIError.noConnection.summary))
        #expect(!model.canDownload)
    }

    @Test("the download is kept on the device and shown")
    func download() async {
        let harness = await PayslipHarness(.guard)
        harness.payslips.outcome.update { $0 = .success(fullPayslip) }
        let model = harness.details(PayslipPeriod(personID: "u-1", month: 3, year: 2023))
        await model.load()

        await model.download()

        #expect(harness.payslips.downloads.get() == [StubPayslipRepository.Download(personID: "u-1", month: 3, year: 2023)])
        #expect(harness.files.saved.get().map(\.name) == ["payslip-2023-03.pdf"])
        #expect(harness.files.saved.get().first?.data == Data("%PDF".utf8))
        #expect(model.downloadedFile?.url.lastPathComponent == "payslip-2023-03.pdf")
        #expect(harness.menu.successText == .key(.transactionInvoiceDownloaded))
        #expect(!model.isDownloading)
    }

    @Test("any failed download says so in the Flutter app's words")
    func downloadFailure() async {
        let harness = await PayslipHarness(.siteSupervisor)
        harness.payslips.outcome.update { $0 = .success(fullPayslip) }
        harness.payslips.downloadOutcome.update { $0 = .failure(MenuSample.refusal(406, "Not allowed")) }
        let model = harness.details()
        await model.load()

        await model.download()
        #expect(harness.menu.errorText == .key(.downloadFailed))
        #expect(model.downloadedFile == nil)

        harness.payslips.downloadOutcome.update { $0 = .success(Data()) }
        harness.files.fails.update { $0 = true }
        await model.download()
        #expect(harness.menu.errorText == .key(.downloadFailed))
    }
}
