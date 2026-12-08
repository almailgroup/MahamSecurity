import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

@Suite("Payroll: the month dashboard")
@MainActor
struct ManagePayslipsTests {
    private func dashboard(_ harness: PayrollHarness, workforce: Workforce = .employees) -> ManagePayslipsModel {
        ManagePayslipsModel(
            workforce: workforce,
            session: harness.session,
            navigation: harness.navigation,
            messages: harness.messages,
            payroll: harness.payroll,
            changes: harness.changes,
            timekeeper: harness.time
        )
    }

    private let year: [PayrollMonthStatus] = [
        PayrollMonthStatus(month: 1, year: 2026, state: .completed),
        PayrollMonthStatus(month: 2, year: 2026, state: .partial),
        PayrollMonthStatus(month: 3, year: 2026, state: .pending),
        PayrollMonthStatus(month: 4, year: 2026),
    ]

    @Test("it opens on the current month and reads the year's months and that month's totals")
    func opens() async {
        let harness = await PayrollHarness()
        harness.payroll.statuses.set(.success(year))
        harness.payroll.dashboard.set(.success(PayrollDashboardSummary(totalPeople: 10, peopleToBePaid: 4, totalBankTransfer: 1250.5)))
        let model = dashboard(harness, workforce: .siteSupervisors)
        await model.start()
        await model.start()

        #expect(model.phase == .loaded)
        #expect(model.selectedMonth == 3)
        #expect(model.selectedYear == 2026)
        #expect(harness.payroll.statusReads.get().map(\.year) == [2026])
        #expect(harness.payroll.statusReads.get().map(\.workforce) == [.siteSupervisors])
        let totals = harness.payroll.summaryReads.get()
        #expect(totals.map(\.month) == [3])
        #expect(totals.map(\.workforce) == [.siteSupervisors])
        #expect(model.totals.map(\.value) == ["10", "4", "KWD 1250.5"])
        #expect(model.reviewTitle == .reviewAllSiteSupervisors)
    }

    @Test("past months show the server's state, this month Current and later ones Upcoming")
    func badges() async {
        let harness = await PayrollHarness()
        harness.payroll.statuses.set(.success(year + [PayrollMonthStatus(month: 5)]))
        let model = dashboard(harness)
        await model.start()
        let cards = model.monthCards
        #expect(cards.map(\.badge) == [.completed, .partial, .current, .upcoming, .upcoming])
        #expect(cards.map(\.isSelectable) == [true, true, true, false, false])
        #expect(cards.map(\.isSelected) == [false, false, true, false, false])
        #expect(cards[4].year == 2026)
        #expect(PayrollMonthBadge(nil) == .unknown)
        #expect(PayrollMonthBadge.unknown.title == nil)
        #expect(model.rangeText(of: cards[1], languageCode: "en") == "Feb 01 - Feb 28")
    }

    @Test("months before the company's account was created are left out")
    func startsAtCreation() async {
        let harness = await PayrollHarness(createdAt: "2026-02-05T00:00:00Z")
        harness.payroll.statuses.set(.success(year))
        let model = dashboard(harness)
        await model.start()
        #expect(model.monthCards.map(\.month) == [2, 3, 4])
        #expect(model.years == [2026])

        let older = await PayrollHarness(createdAt: "2024-05-01T00:00:00Z")
        #expect(dashboard(older).years == [2026, 2025, 2024])

        let unknown = await PayrollHarness()
        #expect(dashboard(unknown).years == [2026])
    }

    @Test("another year opens on January; the current one on this month")
    func selectYear() async {
        let harness = await PayrollHarness(createdAt: "2024-05-01T00:00:00Z")
        let model = dashboard(harness)
        await model.start()
        await model.selectYear(2025)
        #expect(model.selectedYear == 2025)
        #expect(model.selectedMonth == 1)
        await model.selectYear(2030)
        #expect(model.selectedYear == 2025)
        await model.selectYear(2026)
        #expect(model.selectedMonth == 3)
        #expect(harness.payroll.statusReads.get().map(\.year) == [2026, 2025, 2026])
        #expect(harness.payroll.summaryReads.get().map(\.month) == [3, 1, 3])
    }

    @Test("a past month can be chosen and processed; a later one cannot be chosen")
    func chooseMonth() async {
        let harness = await PayrollHarness()
        harness.payroll.statuses.set(.success(year))
        let model = dashboard(harness)
        await model.start()
        #expect(!model.canProcessPayroll)
        model.processPayroll()
        #expect(harness.pushed.isEmpty)

        let cards = model.monthCards
        await model.select(cards[3])
        #expect(model.selectedMonth == 3)
        await model.select(cards[1])
        #expect(model.selectedMonth == 2)
        #expect(harness.payroll.summaryReads.get().map(\.month) == [3, 2])
        #expect(model.canProcessPayroll)

        let february = PayrollMonth(month: 2, year: 2026, workforce: .employees)
        model.processPayroll()
        model.reviewAll()
        #expect(harness.pushed == [.processPayroll(february), .monthlySalarySummary(february)])
        #expect(model.reviewTitle == .reviewAllEmployees)
    }

    @Test("bonuses wait for the month to end unless the server knows it; the tiles open their lists")
    func tiles() async {
        let harness = await PayrollHarness()
        let model = dashboard(harness)
        await model.start()
        #expect(!model.isEnabled(.bonuses))
        #expect(model.isEnabled(.bankDetails))
        model.open(.bonuses)
        #expect(harness.pushed.isEmpty)

        harness.payroll.statuses.set(.success(year))
        await model.refresh()
        #expect(model.isEnabled(.bonuses))

        let march = PayrollMonth(month: 3, year: 2026, workforce: .employees)
        for tile in PayrollDashboardTile.allCases {
            model.open(tile)
        }
        #expect(harness.pushed == [
            .payrollLeaveSummary(march), .payrollBankDetails(march), .payrollBonuses(march), .payrollPenalties(march),
        ])
    }

    @Test("staff need both the release and the list key")
    func access() async {
        let releaser = await PayrollHarness(.companyRole, permissions: [.payrollRelease])
        let model = dashboard(releaser)
        #expect(!model.canUse)
        await model.start()
        model.reviewAll()
        #expect(releaser.payroll.statusReads.get().isEmpty)
        #expect(releaser.pushed.isEmpty)

        let both = await PayrollHarness(.companyRole, permissions: [.payrollRelease, .payrollSettingList])
        #expect(dashboard(both).canUse)
    }

    @Test("coming back reads the month again only after something was saved")
    func reappeared() async {
        let harness = await PayrollHarness()
        let model = dashboard(harness)
        await model.reappeared()
        #expect(harness.payroll.statusReads.get().isEmpty)
        await model.start()
        await model.reappeared()
        #expect(harness.payroll.statusReads.get().count == 1)
        harness.changes.recordChange()
        await model.reappeared()
        #expect(harness.payroll.statusReads.get().count == 2)
        #expect(harness.payroll.summaryReads.get().count == 2)
    }

    @Test("a failed year is shown in place; failed totals as a message")
    func failures() async {
        let harness = await PayrollHarness()
        harness.payroll.statuses.set(.failure(.noConnection))
        harness.payroll.dashboard.set(.failure(.timeout))
        let model = dashboard(harness)
        await model.start()
        if case .failed = model.phase {} else {
            Issue.record("Expected a failure, got \(model.phase)")
        }
        #expect(harness.menu.errorText != nil)
        #expect(model.totals.map(\.value) == ["", "", "KWD 0"])
    }
}
