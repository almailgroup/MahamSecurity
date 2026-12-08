import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

@Suite("Payroll: amounts and workforces")
struct PayrollAmountTextTests {
    @Test("whole amounts lose their decimals, others keep two")
    func amounts() {
        #expect(PayrollAmountText.amount(200) == "200")
        #expect(PayrollAmountText.amount(250.5) == "250.50")
        #expect(PayrollAmountText.amount(nil) == "0")
        #expect(PayrollAmountText.rounded(12) == "12")
        #expect(PayrollAmountText.rounded(12.25) == "12.25")
        #expect(PayrollAmountText.decimal(3) == "3.00")
    }

    @Test("a bonus field is empty for none and reads back rounded to two decimals")
    func editableAndParse() {
        #expect(PayrollAmountText.editable(nil) == "")
        #expect(PayrollAmountText.editable(0) == "")
        #expect(PayrollAmountText.editable(15) == "15")
        #expect(PayrollAmountText.editable(15.5) == "15.50")
        #expect(PayrollAmountText.parse(" 12.345 ") == 12.35)
        #expect(PayrollAmountText.parse("abc") == 0)
        #expect(PayrollAmountText.parse("") == 0)
    }

    @Test("user type 8 is a site supervisor, anything else an employee")
    func workforce() {
        #expect(Workforce.payroll(userType: 8) == .siteSupervisors)
        #expect(Workforce.payroll(userType: 5) == .employees)
        #expect(Workforce.payroll(userType: nil) == .employees)
    }
}

@Suite("Payroll list")
@MainActor
struct PayrollListTests {
    private func model(_ harness: PayrollHarness) -> PayrollListModel {
        PayrollListModel(
            session: harness.session,
            navigation: harness.navigation,
            payroll: harness.payroll,
            changes: harness.changes,
            timekeeper: harness.time
        )
    }

    @Test("the list needs its key; the dashboard needs both payroll keys")
    func access() async {
        let owner = await PayrollHarness()
        #expect(model(owner).canView)
        #expect(model(owner).canManagePayslips)

        let staff = await PayrollHarness(.companyRole, permissions: [.payrollSettingList])
        #expect(model(staff).canView)
        #expect(!model(staff).canManagePayslips)

        let releaser = await PayrollHarness(.companyRole, permissions: [.payrollSettingList, .payrollRelease])
        #expect(model(releaser).canManagePayslips)

        let none = await PayrollHarness(.companyRole)
        let blocked = model(none)
        #expect(!blocked.canView)
        await blocked.start()
        #expect(none.payroll.settingQueries.get().isEmpty)

        let guardUser = await PayrollHarness(.guard, permissions: [.payrollSettingList])
        #expect(!model(guardUser).canView)
    }

    @Test("it loads the employees first, then the chosen workforce")
    func workforceTabs() async {
        let harness = await PayrollHarness()
        harness.payroll.settingPages.set(.success(PayrollSettingPage(settings: [PayrollSample.setting()], total: 1)))
        let list = model(harness)
        await list.start()
        #expect(list.list.items.map(\.id) == ["ps-1"])

        await list.select(.siteSupervisors)
        await list.select(.siteSupervisors)
        let queries = harness.payroll.settingQueries.get()
        #expect(queries.map(\.workforce) == [.employees, .siteSupervisors])
        #expect(list.workforce == .siteSupervisors)
    }

    @Test("a search is trimmed and lower-cased; clearing it lists everyone again")
    func search() async {
        let harness = await PayrollHarness()
        let list = model(harness)
        await list.start()
        await list.search("  ALI ")
        await list.search("")
        #expect(harness.payroll.settingQueries.get().map(\.search) == [nil, "ali", nil])
    }

    @Test("a card shows the wages it has and the bank lines with dashes")
    func card() async {
        let harness = await PayrollHarness()
        let list = model(harness)
        var setting = PayrollSample.setting(bank: PayrollBankDetails(id: "b-1", accountNumber: "1234", bankName: " "))
        setting.grossWage = nil
        let card = list.card(for: setting)
        #expect(card.name == "Ali Hassan")
        #expect(card.email == "ali@example.com")
        #expect(card.basicWage == "200")
        #expect(card.grossWage == nil)
        #expect(card.netWage == "300")
        #expect(card.bankLines.map(\.value) == ["-", "1234", "-", "-"])
        #expect(card.actions == [.bankDetails, .history, .edit, .payslips])
    }

    @Test("each action needs its own key; bank details need a bank record")
    func actionsFollowPermissions() async {
        let harness = await PayrollHarness(.companyRole, permissions: [.payrollSettingList, .payrollSettingHistoryList])
        let list = model(harness)
        #expect(list.card(for: PayrollSample.setting()).actions == [.bankDetails, .history])
        #expect(list.card(for: PayrollSample.setting(bank: nil)).actions == [.history])

        let payslips = await PayrollHarness(.companyRole, permissions: [.payrollSettingList, .payrollSummary, .payrollSettingUpdate])
        #expect(model(payslips).card(for: PayrollSample.setting(bank: nil)).actions == [.edit, .payslips])
    }

    @Test("wages stay editable for a deleted person until every month was paid")
    func editable() {
        #expect(PayrollListModel.isEditable(PayrollSample.setting()))
        #expect(PayrollListModel.isEditable(PayrollSample.setting(isDeleted: 1, isFullyPaid: false)))
        #expect(!PayrollListModel.isEditable(PayrollSample.setting(isDeleted: 1, isFullyPaid: true)))
        #expect(PayrollListModel.isEditable(PayrollSample.setting(isDeleted: 0, isFullyPaid: true)))
        #expect(!PayrollListModel.isEditable(PayrollSample.setting(hasValidWorkPeriod: false)))
        #expect(!PayrollListModel.isEditable(PayrollSample.setting(hasValidWorkPeriod: nil)))
    }

    @Test("actions open the history, the form with the tab's type, and the payslips")
    func perform() async {
        let harness = await PayrollHarness()
        let list = model(harness)
        await list.select(.siteSupervisors)
        let setting = PayrollSample.setting(employeeUserType: nil)

        list.perform(.bankDetails, on: setting)
        #expect(harness.pushed.isEmpty)

        list.perform(.history, on: setting)
        list.perform(.edit, on: setting)
        list.perform(.payslips, on: setting)
        var edited = setting
        edited.employeeUserType = 8
        #expect(harness.pushed == [
            .employeePayrollHistory(employeeID: "g-1"),
            .payrollSettingForm(edited),
            .payrollPayslips(PayrollPayslipArguments(personID: "g-1", workforce: .siteSupervisors)),
        ])

        list.openManagePayslips()
        #expect(harness.pushed.last == .managePayslips(.siteSupervisors))
    }

    @Test("an action the person may not take opens nothing")
    func blockedActions() async {
        let harness = await PayrollHarness(.companyRole, permissions: [.payrollSettingList])
        let list = model(harness)
        list.perform(.history, on: PayrollSample.setting())
        list.perform(.edit, on: PayrollSample.setting())
        list.openManagePayslips()
        #expect(harness.pushed.isEmpty)
    }

    @Test("coming back loads again only after something was saved")
    func reappeared() async {
        let harness = await PayrollHarness()
        let list = model(harness)
        await list.start()
        await list.reappeared()
        #expect(harness.payroll.settingQueries.get().count == 1)

        harness.changes.recordChange()
        await list.reappeared()
        await list.reappeared()
        #expect(harness.payroll.settingQueries.get().count == 2)
    }
}

@Suite("Payroll history")
@MainActor
struct PayrollHistoryTests {
    @Test("it shows the person and each revision, the newest current when unsaid")
    func cards() async {
        let harness = await PayrollHarness()
        harness.payroll.historyAnswer.set(.success(PayrollHistory(
            person: ContactPerson(id: "g-1", name: "Ali Hassan", email: nil, mobile: "+96550000000"),
            revisions: [
                PayrollRevision(id: "r-2", basicWage: 220, grossWage: 250.5, netWage: 300, effectiveDate: PayrollSample.date("2026-02-28T21:00:00Z")),
                PayrollRevision(id: "r-1", basicWage: 200, grossWage: 230, netWage: 280),
            ]
        )))
        let model = PayrollHistoryModel(personID: "g-1", session: harness.session, payroll: harness.payroll, timekeeper: harness.time)
        await model.start()
        await model.start()

        #expect(harness.payroll.historyReads.get() == ["g-1"])
        #expect(model.phase == .loaded)
        #expect(model.name == "Ali Hassan")
        #expect(model.email == "-")
        #expect(model.mobile == "+96550000000")
        let cards = model.cards
        #expect(cards.map(\.isCurrent) == [true, false])
        #expect(cards[0].grossWage == "250.50")
        #expect(cards[1].basicWage == "200")
        // Midnight of 1 March in Kuwait is still 28 February in UTC.
        #expect(model.effectiveText(of: cards[0], languageCode: "en") == "Mar 2026")
        #expect(model.effectiveText(of: cards[1], languageCode: "en") == nil)
    }

    @Test("a revision marked as current is kept as the server says")
    func markedCurrent() async {
        let harness = await PayrollHarness()
        harness.payroll.historyAnswer.set(.success(PayrollHistory(revisions: [
            PayrollRevision(id: "r-2", isCurrent: false),
            PayrollRevision(id: "r-1", isCurrent: true),
        ])))
        let model = PayrollHistoryModel(personID: "g-1", session: harness.session, payroll: harness.payroll, timekeeper: harness.time)
        await model.load()
        #expect(model.cards.map(\.isCurrent) == [false, true])
        #expect(!model.isEmpty)
    }

    @Test("no revisions is empty; a failure is shown in place")
    func emptyAndFailed() async {
        let harness = await PayrollHarness()
        let model = PayrollHistoryModel(personID: "g-1", session: harness.session, payroll: harness.payroll, timekeeper: harness.time)
        await model.load()
        #expect(model.isEmpty)

        harness.payroll.historyAnswer.set(.failure(.noConnection))
        let failing = PayrollHistoryModel(personID: "g-1", session: harness.session, payroll: harness.payroll, timekeeper: harness.time)
        await failing.load()
        if case .failed = failing.phase {} else {
            Issue.record("Expected a failure, got \(failing.phase)")
        }
    }
}
