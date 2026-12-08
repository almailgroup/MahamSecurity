import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

@Suite("Payroll: one person's payslips")
@MainActor
struct PayrollPayslipTests {
    private struct Viewer {
        let harness: PayrollHarness
        let payslips: StubPayslipRepository
        let files: StubExportFileStore
        let model: PayrollPayslipModel
    }

    private func viewer(
        now: String = "2026-03-15T09:00:00Z",
        accountType: AccountType = .company,
        permissions: [PermissionKey] = [],
        profile: PayrollProfile = PayrollProfile(name: "Ali Hassan", email: "ali@example.com", joinDate: PayrollSample.date("2025-01-10T00:00:00Z")),
        months: [Int: MonthlyPayrollSummary] = [:]
    ) async -> Viewer {
        let harness = await PayrollHarness(accountType, permissions: permissions, now: now)
        harness.payroll.profileAnswer.set(.success(profile))
        harness.payroll.personMonths.set(months)
        let payslips = StubPayslipRepository()
        let files = StubExportFileStore()
        let model = PayrollPayslipModel(
            arguments: PayrollPayslipArguments(personID: "g-1", workforce: .employees),
            session: harness.session,
            messages: harness.messages,
            payroll: harness.payroll,
            payslips: payslips,
            files: files,
            timekeeper: harness.time
        )
        return Viewer(harness: harness, payslips: payslips, files: files, model: model)
    }

    private func released() -> MonthlyPayrollSummary {
        PayrollSample.summary(isSalaryGiven: true)
    }

    @Test("it opens on last month and reads the person and that month together")
    func opensOnLastMonth() async {
        let viewer = await viewer(months: [2: released()])
        let model = viewer.model
        #expect(model.canView)
        await model.start()
        await model.start()
        #expect(model.month == 2)
        #expect(model.year == 2026)
        #expect(model.phase == .loaded)
        #expect(viewer.harness.payroll.profileReads.get().map(\.personID) == ["g-1"])
        #expect(viewer.harness.payroll.personMonthReads.get().map(\.month) == [2])
        #expect(model.showsPeriodPickers)
        #expect(model.years == [2025, 2026])
        #expect(model.months == [1, 2])
    }

    @Test("in January it opens on December of the year before")
    func january() async {
        let viewer = await viewer(now: "2026-01-10T09:00:00Z")
        let model = viewer.model
        #expect(model.month == 12)
        #expect(model.year == 2025)
        await model.start()
        let reads = viewer.harness.payroll.personMonthReads.get()
        #expect(reads.map(\.month) == [12])
        #expect(reads.map(\.year) == [2025])
    }

    @Test("a released month is laid out as the Flutter payslip")
    func sheet() async {
        let viewer = await viewer(months: [2: released()])
        await viewer.model.start()
        guard case .payslip(let sheet) = viewer.model.content else {
            Issue.record("Expected a payslip")
            return
        }
        #expect(sheet.title == .joined([.key(.payslip), .verbatim(" "), .key(.february), .verbatim(" 2026")]))
        #expect(sheet.companyName == "Maham")
        #expect(sheet.personLines.map(\.value) == [
            "EMP-7", "2025-01-10", "Guard", "g-1@example.com", "+96550000000",
            "Ali Hassan", "NBK", "NBOKKWKW", "1234567890123456",
        ])
        #expect(sheet.dayLines.map(\.value) == ["26", "4", "24", "1"])
        #expect(sheet.earningLines.map(\.title) == [
            .basicWage, .grossWage, .netWage, .presentdaysWage, .overtimeAmount, .bonus, .bonusNote,
            .penaltyDeduction, .unpaidLeaveCut,
        ])
        #expect(sheet.earningLines.map(\.value) == [
            "KWD 200.00", "KWD 250.00", "KWD 300.00", "KWD 276.00", "KWD 12.25", "KWD 10.00", "Extra shifts",
            "KWD 2.00", "KWD 11.50",
        ])
        #expect(sheet.payableSalary == "KWD 281.25")
        #expect(viewer.model.canDownload)
    }

    @Test("a month not released, or without a record, says why there is no payslip")
    func notices() async {
        let viewer = await viewer(months: [2: PayrollSample.summary()])
        await viewer.model.start()
        #expect(viewer.model.content == .notice(PayrollPayslipNotice(
            title: .noPaySlipFound,
            message: .key(.payslipWillBeAvailableOnceTheSalaryIsReleased),
            personName: nil, personEmail: nil, joinDate: nil
        )))
        #expect(!viewer.model.canDownload)

        await viewer.model.selectMonth(1)
        #expect(viewer.model.content == .notice(PayrollPayslipNotice(
            title: .noPaySlipFound, message: nil, personName: nil, personEmail: nil, joinDate: nil
        )))
    }

    @Test("a person deleted before their salary days were complete is told so")
    func ineligible() async {
        var summary = PayrollSample.summary()
        summary.isEligibleForSalary = false
        summary.salarySettingDays = 30
        summary.deletedDayOfMonth = 12
        let viewer = await viewer(months: [2: summary])
        await viewer.model.start()
        #expect(viewer.model.content == .notice(PayrollPayslipNotice(
            title: .noPaySlipFound,
            message: .key(.theEmployeeWasDeletedAfterCompletingJustStatedDataDeletedDayOfMonthOf, ["12", "30"]),
            personName: nil, personEmail: nil, joinDate: nil
        )))
    }

    @Test("someone who joined after the first of last month has no pickers and no download")
    func joinedRecently() async {
        let profile = PayrollProfile(name: "Ali", joinDate: PayrollSample.date("2026-02-20T00:00:00Z"))
        let viewer = await viewer(profile: profile, months: [2: PayrollSample.summary()])
        await viewer.model.start()
        #expect(!viewer.model.showsPeriodPickers)
        #expect(viewer.model.content == .notice(PayrollPayslipNotice(
            title: .salarySlipNotFound,
            message: .key(.thisEmployeeJoinedRecentlySoNoSalaryDataIsAvailable),
            personName: nil, personEmail: nil, joinDate: nil
        )))

        // A released salary is still shown, as in the Flutter app, but cannot be downloaded.
        let releasedViewer = await self.viewer(profile: profile, months: [2: released()])
        await releasedViewer.model.start()
        if case .payslip = releasedViewer.model.content {} else {
            Issue.record("Expected the released payslip")
        }
        #expect(!releasedViewer.model.canDownload)
        await releasedViewer.model.download()
        #expect(releasedViewer.payslips.downloads.get().isEmpty)
    }

    @Test("someone who has not joined yet is shown with their join date")
    func notJoinedYet() async {
        let profile = PayrollProfile(name: "Ali", email: "ali@example.com", joinDate: PayrollSample.date("2026-04-01T00:00:00Z"))
        let viewer = await viewer(profile: profile, months: [2: PayrollSample.summary()])
        await viewer.model.start()
        #expect(!viewer.model.showsPeriodPickers)
        #expect(viewer.model.months.isEmpty)
        #expect(viewer.model.content == .notice(PayrollPayslipNotice(
            title: .noSalaryData,
            message: .key(.thisEmployeeHasNotJoinedYetSoNoSalaryData, ["Apr 01, 2026"]),
            personName: "Ali", personEmail: "ali@example.com", joinDate: "01 Apr, 2026"
        )))
    }

    @Test("someone deleted before the day they were to join is told both dates")
    func deletedBeforeJoining() async {
        let profile = PayrollProfile(
            name: "Ali",
            email: "ali@example.com",
            joinDate: PayrollSample.date("2026-04-01T00:00:00Z"),
            isDeleted: 1,
            deletedAt: PayrollSample.date("2026-03-10T00:00:00Z")
        )
        let viewer = await viewer(profile: profile, months: [2: PayrollSample.summary()])
        await viewer.model.start()
        #expect(viewer.model.content == .notice(PayrollPayslipNotice(
            title: .noSalaryData,
            message: .key(.employeeJoiningDateIsAfterTodayDateDesc, ["Mar 10, 2026", "Apr 01, 2026"]),
            personName: "Ali", personEmail: "ali@example.com", joinDate: "01 Apr, 2026"
        )))
    }

    @Test("a deleted person's months stop before the month they left")
    func deletedMonths() async {
        var summary = PayrollSample.summary()
        summary.isDeleted = 1
        summary.deletedAt = PayrollSample.date("2025-11-20T00:00:00Z")
        let viewer = await viewer(months: [2: summary])
        await viewer.model.start()
        #expect(viewer.model.months(in: 2025) == Array(1...10))
        #expect(viewer.model.months(in: 2026).isEmpty)
    }

    @Test("the year picker offers only years with a month to show", arguments: [
        // In January the current year has no ended month yet.
        ("2027-01-10T09:00:00Z", [2025, 2026, 2027], [2025, 2026]),
        ("2027-03-01T09:00:00Z", [2025, 2026, 2027], [2025, 2026, 2027]),
        ("2026-07-15T09:00:00Z", [2025, 2026], [2025, 2026]),
    ])
    func pickableYears(now: String, years: [Int], pickable: [Int]) async {
        let profile = PayrollProfile(name: "Ali", joinDate: PayrollSample.date("2025-06-10T00:00:00Z"))
        let viewer = await viewer(now: now, profile: profile)
        await viewer.model.start()
        #expect(viewer.model.years == years)
        #expect(viewer.model.pickableYears == pickable)
    }

    @Test("a deleted person's year picker stops at the year of their last month")
    func pickableYearsDeleted() async {
        var summary = PayrollSample.summary()
        summary.isDeleted = 1
        summary.deletedAt = PayrollSample.date("2026-01-20T00:00:00Z")
        let profile = PayrollProfile(name: "Ali", joinDate: PayrollSample.date("2025-06-10T00:00:00Z"))
        let viewer = await viewer(now: "2027-01-10T09:00:00Z", profile: profile, months: [12: summary])
        await viewer.model.start()
        #expect(viewer.model.years == [2025, 2026, 2027])
        #expect(viewer.model.pickableYears == [2025])
    }

    @Test("someone who joined this month has no year to pick")
    func pickableYearsNone() async {
        let profile = PayrollProfile(name: "Ali", joinDate: PayrollSample.date("2026-03-02T00:00:00Z"))
        let viewer = await viewer(profile: profile)
        await viewer.model.start()
        #expect(viewer.model.years == [2026])
        #expect(viewer.model.pickableYears.isEmpty)
    }

    @Test("a year without the chosen month moves to its last one")
    func yearClamps() async {
        let profile = PayrollProfile(name: "Ali", joinDate: PayrollSample.date("2025-06-10T00:00:00Z"))
        let viewer = await viewer(profile: profile)
        let model = viewer.model
        await model.start()
        await model.selectYear(2025)
        #expect(model.year == 2025)
        #expect(model.month == 12)
        #expect(model.months == Array(6...12))

        await model.selectMonth(13)
        await model.selectMonth(12)
        await model.selectMonth(7)
        let reads = viewer.harness.payroll.personMonthReads.get()
        #expect(reads.map(\.month) == [2, 12, 7])
        #expect(reads.map(\.year) == [2026, 2025, 2025])
    }

    @Test("the download is kept on the device and shown")
    func download() async {
        let viewer = await viewer(months: [2: released()])
        await viewer.model.start()
        await viewer.model.download()
        #expect(viewer.payslips.downloads.get() == [StubPayslipRepository.Download(personID: "g-1", month: 2, year: 2026)])
        #expect(viewer.files.saved.get().map(\.name) == ["payslip-2026-02.pdf"])
        #expect(viewer.model.downloadedFile?.url == URL(fileURLWithPath: "/exports/payslip-2026-02.pdf"))
        #expect(viewer.harness.menu.successText == .key(.transactionInvoiceDownloaded))
        #expect(!viewer.model.isDownloading)
    }

    @Test("any failed download says so, as the Flutter app does")
    func downloadFails() async {
        let viewer = await viewer(months: [2: released()])
        await viewer.model.start()
        viewer.files.fails.set(true)
        await viewer.model.download()
        #expect(viewer.harness.menu.errorText == .key(.downloadFailed))
        #expect(viewer.model.downloadedFile == nil)

        viewer.files.fails.set(false)
        viewer.payslips.downloadOutcome.set(.failure(.timeout))
        await viewer.model.download()
        #expect(viewer.harness.menu.errorText == .key(.downloadFailed))
        #expect(viewer.files.saved.get().isEmpty)
    }

    @Test("staff need the payslip key; a failed load is shown in place")
    func accessAndFailure() async {
        let blocked = await viewer(accountType: .companyRole, permissions: [.payrollSettingList])
        #expect(!blocked.model.canView)
        await blocked.model.start()
        #expect(blocked.harness.payroll.profileReads.get().isEmpty)

        let failing = await viewer()
        failing.harness.payroll.profileAnswer.set(.failure(.noConnection))
        await failing.model.start()
        if case .failed = failing.model.phase {} else {
            Issue.record("Expected a failure, got \(failing.model.phase)")
        }
    }
}
