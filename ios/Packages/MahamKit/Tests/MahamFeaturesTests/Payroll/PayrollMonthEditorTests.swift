import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

/// Ali has bank details and a bonus, Bilal has neither, Chandra's payslip is released.
@MainActor
private enum EditorSample {
    static let ali = PayrollSample.person(id: "p-1", name: "Ali", email: "ali@example.com", bonus: 10, bonusNote: "Extra")
    static let bilal = PayrollSample.person(id: "p-2", name: "Bilal", email: "bilal@example.com", bank: nil)
    static let chandra = PayrollSample.person(id: "p-3", name: "Chandra", email: "chandra@example.com", isReleased: true)
    static let people = [ali, bilal, chandra]

    static func harness(_ accountType: AccountType = .company, permissions: [PermissionKey] = [], people: [PayrollPerson] = people) async -> PayrollHarness {
        let harness = await PayrollHarness(accountType, permissions: permissions)
        harness.payroll.peoplePage.set(.success(PayrollPersonPage(people: people, total: people.count)))
        return harness
    }
}

@Suite("Payroll: a month's bank details")
@MainActor
struct PayrollBankDetailsTests {
    private func editor(_ harness: PayrollHarness) -> PayrollBankDetailsModel {
        PayrollBankDetailsModel(
            period: harness.period,
            session: harness.session,
            messages: harness.messages,
            payroll: harness.payroll,
            changes: harness.changes,
            timekeeper: harness.time
        )
    }

    @Test("the month's people are read and searched by name")
    func loads() async {
        let harness = await EditorSample.harness()
        let model = editor(harness)
        await model.start()
        await model.search("  Ali ")
        #expect(harness.payroll.peopleQueries.get() == [nil, "Ali"])
        #expect(model.list.items.count == 3)
        let card = model.card(for: EditorSample.chandra)
        #expect(card.isReleased)
        #expect(card.typeTitle == .employee)
    }

    @Test("the fields keep to the letters, digits and lengths the Flutter form allows")
    func filters() {
        #expect(PayrollBankField.accountHolderName.filter("Ali 7 Hassan!") == "Ali  Hassan")
        #expect(PayrollBankField.swiftCode.filter("NBOK-KW KW") == "NBOKKW KW")
        #expect(PayrollBankField.accountNumber.filter(String(repeating: "1", count: 40)).count == 30)
        #expect(PayrollBankField.bankName.filter("بنك NBK") == " NBK")
        #expect(PayrollBankField.accountNumber.error(for: "123") == .key(.accountNumberMin))
        #expect(PayrollBankField.swiftCode.error(for: " ") == .key(.pleaseEnterSwiftCode))
        #expect(PayrollBankField.bankName.error(for: "NBK") == nil)
    }

    @Test("the account holder is a person's name: letters of any alphabet, spaces and hyphens, never a hyphen first")
    func holderName() {
        #expect(PayrollBankField.accountHolderName.filter("عبدالله Al-Sabah") == "عبدالله Al-Sabah")
        #expect(PayrollBankField.accountHolderName.filter("O'Brien") == "OBrien")
        for name in PersonNameSamples.accepted {
            #expect(PayrollBankField.accountHolderName.error(for: name) == nil, "\(name)")
        }
        for name in PersonNameSamples.refused {
            #expect(PayrollBankField.accountHolderName.error(for: name) == .key(.nameLettersOnly), "\(name)")
        }
    }

    @Test("only people whose payslip is not released are chosen; their fields start from what they have")
    func selection() async {
        let harness = await EditorSample.harness()
        let model = editor(harness)
        await model.start()
        model.setText("Someone", for: .accountHolderName, of: EditorSample.ali)
        #expect(model.text(.accountHolderName, of: EditorSample.ali) == "Ali Hassan")

        model.toggle(EditorSample.chandra)
        #expect(model.selectedIDs.isEmpty)
        model.toggleAll()
        #expect(model.selectedIDs == ["p-1", "p-2"])
        #expect(model.isAllSelected)
        #expect(model.text(.bankName, of: EditorSample.ali) == "NBK")
        #expect(model.text(.bankName, of: EditorSample.bilal) == "")
        model.toggleAll()
        #expect(model.selectedIDs.isEmpty)
        #expect(!model.canSave)
    }

    @Test("a mistake brings the first such row into view and sends nothing")
    func mistakes() async {
        let harness = await EditorSample.harness()
        let model = editor(harness)
        await model.start()
        model.toggleAll()
        await model.save()
        #expect(harness.payroll.bankUpdates.get().isEmpty)
        #expect(model.focusedID == "p-2")
        #expect(model.check.firstInvalidField == "p-2")
        #expect(model.error(for: .accountHolderName, of: EditorSample.bilal) == .key(.pleaseEnterAccountHolderName))
        #expect(model.error(for: .accountNumber, of: EditorSample.ali) == nil)

        model.focusHandled()
        #expect(model.focusedID == nil)
        model.setText("12", for: .accountNumber, of: EditorSample.bilal)
        #expect(model.error(for: .accountNumber, of: EditorSample.bilal) == .key(.accountNumberMin))
    }

    @Test("valid details are sent trimmed, in the list's order, and the list reloads")
    func save() async {
        let harness = await EditorSample.harness()
        let model = editor(harness)
        await model.start()
        model.toggle(EditorSample.bilal)
        model.toggle(EditorSample.ali)
        model.setText(" Bilal Khan ", for: .accountHolderName, of: EditorSample.bilal)
        model.setText("9876543210987654", for: .accountNumber, of: EditorSample.bilal)
        model.setText("Gulf Bank", for: .bankName, of: EditorSample.bilal)
        model.setText("GULBKWKW", for: .swiftCode, of: EditorSample.bilal)
        await model.save()

        #expect(harness.payroll.bankUpdates.get() == [[
            PayrollBankUpdate(personID: "p-1", accountNumber: "1234567890123456", accountHolderName: "Ali Hassan", bankName: "NBK", swiftCode: "NBOKKWKW"),
            PayrollBankUpdate(personID: "p-2", accountNumber: "9876543210987654", accountHolderName: "Bilal Khan", bankName: "Gulf Bank", swiftCode: "GULBKWKW"),
        ]])
        #expect(harness.menu.successText == .key(.bankDetailsUpdatedSuccessfully))
        #expect(model.selectedIDs.isEmpty)
        #expect(harness.changes.revision == 1)
        #expect(harness.payroll.peopleQueries.get().count == 2)
    }

    @Test("fixing the row in view clears its focus; a failed save keeps the choice")
    func fixAndFail() async {
        let harness = await EditorSample.harness()
        harness.payroll.saveOutcome.set(.failure(.noConnection))
        let model = editor(harness)
        await model.start()
        model.toggle(EditorSample.ali)
        model.setText("12", for: .accountNumber, of: EditorSample.ali)
        await model.save()
        #expect(model.focusedID == "p-1")
        model.setText("1234567890123456", for: .accountNumber, of: EditorSample.ali)
        #expect(model.focusedID == nil)

        await model.save()
        #expect(harness.payroll.bankUpdates.get().count == 1)
        #expect(harness.menu.errorText != nil)
        #expect(model.selectedIDs == ["p-1"])
        #expect(harness.changes.revision == 0)
    }

    @Test("staff need both payroll keys")
    func access() async {
        let harness = await EditorSample.harness(.companyRole, permissions: [.payrollRelease])
        let model = editor(harness)
        #expect(!model.canUse)
        await model.start()
        #expect(harness.payroll.peopleQueries.get().isEmpty)
    }
}

@Suite("Payroll: a month's bonuses")
@MainActor
struct PayrollBonusTests {
    private func editor(_ harness: PayrollHarness) -> PayrollBonusModel {
        PayrollBonusModel(
            period: harness.period,
            session: harness.session,
            messages: harness.messages,
            payroll: harness.payroll,
            changes: harness.changes,
            timekeeper: harness.time
        )
    }

    @Test("a bonus takes five digits and two decimals; a note goes with any bonus above zero")
    func rules() {
        #expect(PayrollBonusRules.acceptsBonus(""))
        #expect(PayrollBonusRules.acceptsBonus("12345"))
        #expect(!PayrollBonusRules.acceptsBonus("123456"))
        #expect(PayrollBonusRules.acceptsBonus("12.34"))
        #expect(PayrollBonusRules.acceptsBonus("1."))
        #expect(!PayrollBonusRules.acceptsBonus("12.345"))
        #expect(!PayrollBonusRules.acceptsBonus(".5"))
        #expect(!PayrollBonusRules.acceptsBonus("-1"))
        #expect(!PayrollBonusRules.acceptsBonus("1.2.3"))
        #expect(PayrollBonusRules.hasNote(bonus: 0, note: ""))
        #expect(!PayrollBonusRules.hasNote(bonus: 5, note: " a "))
        #expect(PayrollBonusRules.hasNote(bonus: 5, note: "ok"))
        #expect(PayrollBonusRules.currency(12.5) == "KWD 12.50")
    }

    @Test("the pay adds the bonus to wages and overtime, less every deduction, never below zero")
    func netPay() {
        let salary = PayrollSalaryData(presentDaysWage: 276, overtimeAmount: 12, leaveDeductions: 1, absentDeductions: 2, penaltyDeductions: 3, taxAmount: 4)
        #expect(PayrollBonusRules.netPay(salary: salary, bonus: 10) == 288)
        #expect(PayrollBonusRules.netPay(salary: PayrollSalaryData(penaltyDeductions: 5), bonus: 1) == 0)
        #expect(PayrollBonusRules.netPay(salary: nil, bonus: 7.5) == 7.5)
    }

    @Test("a row shows the saved bonus, the penalties and the pay with the bonus as typed")
    func fields() async {
        let harness = await EditorSample.harness()
        let model = editor(harness)
        await model.start()
        #expect(model.text(.bonus, of: EditorSample.ali) == "10")
        #expect(model.text(.note, of: EditorSample.ali) == "Extra")
        #expect(model.penaltyText(of: EditorSample.ali) == "KWD 3.00")
        #expect(model.netPayText(of: EditorSample.ali) == "KWD 292.00")

        model.setText("20", for: .bonus, of: EditorSample.ali)
        #expect(model.text(.bonus, of: EditorSample.ali) == "10")

        model.toggle(EditorSample.ali)
        model.setText("15.5", for: .bonus, of: EditorSample.ali)
        model.setText("15.555", for: .bonus, of: EditorSample.ali)
        #expect(model.text(.bonus, of: EditorSample.ali) == "15.5")
        #expect(model.netPayText(of: EditorSample.ali) == "KWD 297.50")
        model.setText(String(repeating: "n", count: 250), for: .note, of: EditorSample.ali)
        #expect(model.text(.note, of: EditorSample.ali).count == 200)
    }

    @Test("saving without a change says so and sends nothing")
    func nothingChanged() async {
        let harness = await EditorSample.harness()
        let model = editor(harness)
        await model.start()
        model.toggleAll()
        model.setText(" Extra ", for: .note, of: EditorSample.ali)
        await model.save()
        #expect(harness.payroll.bonusUpdates.get().isEmpty)
        #expect(harness.messages.current?.kind == .info)
        #expect(harness.messages.current?.text == .key(.nothingChanged))
    }

    @Test("a bonus without a note lists the person, marks the row and sends nothing")
    func missingNote() async {
        let harness = await EditorSample.harness()
        let model = editor(harness)
        await model.start()
        model.toggle(EditorSample.bilal)
        model.setText("5", for: .bonus, of: EditorSample.bilal)
        await model.save()

        #expect(harness.payroll.bonusUpdates.get().isEmpty)
        #expect(model.issues == [PayrollBonusIssue(id: "p-2", name: "Bilal", email: "bilal@example.com")])
        #expect(model.noteError(of: EditorSample.bilal) == .key(.bonusNoteRequired))
        #expect(model.highlightedID == "p-2")
        #expect(model.focusedID == "p-2")

        model.focusHandled()
        model.setText("ok", for: .note, of: EditorSample.bilal)
        #expect(model.issues.isEmpty)
        #expect(model.highlightedID == nil)
        #expect(model.noteError(of: EditorSample.bilal) == nil)
    }

    @Test("a person with a mistake who is not on the list is searched for, then brought into view")
    func focusOffList() async {
        let harness = await EditorSample.harness()
        let model = editor(harness)
        await model.start()
        model.toggle(EditorSample.bilal)
        model.setText("5", for: .bonus, of: EditorSample.bilal)

        harness.payroll.peoplePage.set(.success(PayrollPersonPage(people: [EditorSample.ali])))
        await model.refresh()
        await model.save()
        #expect(model.issues.map(\.id) == ["p-2"])
        #expect(model.focusedID == nil)
        #expect(model.searchRequest == "bilal@example.com")

        model.searchRequestHandled()
        #expect(model.searchRequest == nil)
        harness.payroll.peoplePage.set(.success(PayrollPersonPage(people: [EditorSample.bilal])))
        await model.search("bilal@example.com")
        #expect(model.focusedID == "p-2")
        #expect(model.highlightedID == "p-2")

        model.dismissIssues()
        #expect(model.issues.isEmpty)
        #expect(model.highlightedID == nil)
    }

    @Test("a person without an email is searched for by name")
    func searchByName() async {
        let nameless = PayrollSample.person(id: "p-9", name: "Zaid", email: " ")
        let harness = await EditorSample.harness(people: [nameless])
        let model = editor(harness)
        await model.start()
        model.toggle(nameless)
        model.setText("5", for: .bonus, of: nameless)
        harness.payroll.peoplePage.set(.success(PayrollPersonPage()))
        await model.refresh()
        await model.save()
        #expect(model.searchRequest == "Zaid")
    }

    @Test("only changed bonuses are sent, with the penalties as they were")
    func save() async {
        let harness = await EditorSample.harness()
        let model = editor(harness)
        await model.start()
        model.toggleAll()
        model.setText("0", for: .bonus, of: EditorSample.ali)
        model.setText("7.25", for: .bonus, of: EditorSample.bilal)
        model.setText("  Night cover ", for: .note, of: EditorSample.bilal)
        await model.save()

        #expect(harness.payroll.bonusUpdates.get() == [[
            PayrollBonusUpdate(personID: "p-1", bonus: 0, bonusNote: "", penaltyDeductions: 3),
            PayrollBonusUpdate(personID: "p-2", bonus: 7.25, bonusNote: "Night cover", penaltyDeductions: 3),
        ]])
        #expect(harness.menu.successText == .key(.bonusUpdatedSuccessfully))
        #expect(model.selectedIDs.isEmpty)
        #expect(harness.changes.revision == 1)
        #expect(harness.payroll.peopleQueries.get().count == 2)
    }

    @Test("a failed save keeps the choice and reports the error")
    func saveFails() async {
        let harness = await EditorSample.harness()
        harness.payroll.saveOutcome.set(.failure(.timeout))
        let model = editor(harness)
        await model.start()
        model.toggle(EditorSample.ali)
        model.setText("12", for: .bonus, of: EditorSample.ali)
        await model.save()
        #expect(harness.menu.errorText != nil)
        #expect(model.selectedIDs == ["p-1"])
        #expect(model.text(.bonus, of: EditorSample.ali) == "12")
    }

    @Test("choosing everyone again clears the mistakes of those let go")
    func deselectClears() async {
        let harness = await EditorSample.harness()
        let model = editor(harness)
        await model.start()
        model.toggleAll()
        model.setText("5", for: .bonus, of: EditorSample.bilal)
        await model.save()
        #expect(model.highlightedID == "p-2")
        model.toggleAll()
        #expect(model.selectedIDs.isEmpty)
        #expect(model.issues.isEmpty)
        #expect(model.highlightedID == nil)
        #expect(model.text(.bonus, of: EditorSample.bilal) == "")
    }
}

@Suite("Payroll: the monthly salary summary")
@MainActor
struct MonthlySalarySummaryTests {
    private func summary(_ harness: PayrollHarness, month: Int = 2) -> MonthlySalarySummaryModel {
        MonthlySalarySummaryModel(
            period: PayrollMonth(month: month, year: 2026, workforce: .siteSupervisors),
            session: harness.session,
            messages: harness.messages,
            payroll: harness.payroll,
            changes: harness.changes,
            timekeeper: harness.time
        )
    }

    @Test("a card lists the salary's parts in the Flutter order")
    func card() async {
        let harness = await PayrollHarness()
        let card = summary(harness).card(for: PayrollSample.summary())
        #expect(card.salaryLines.map(\.title) == [
            .basicWageData, .perDay, .presentDayWage, .presentDays, .bonusData, .leaveDeductions, .absentDeductions, .penaltyDeductions,
        ])
        // The Flutter card adds the three wages under "Basic Wage".
        #expect(card.salaryLines.map(\.value) == [
            "KWD 750", "KWD 11.5", "KWD 276", "24", "KWD 10", "KWD 0", "KWD 5", "KWD 2",
        ])
        #expect(card.netSalary == "KWD 281.25")
        #expect(!card.isPaid)
        #expect(card.department == "Guard")
        #expect(card.personNumber == "EMP-7")
        #expect(card.accountNumber == .value("1234567890123456"))
    }

    @Test("bank values tell an empty detail from a missing record")
    func bankValues() async {
        let harness = await PayrollHarness()
        let model = summary(harness)
        let partial = PayrollSample.summary(
            isSalaryGiven: true,
            wages: PayrollWages(bank: PayrollBankDetails(accountNumber: "", accountHolderName: "ali hassan"))
        )
        let card = model.card(for: partial)
        #expect(card.isPaid)
        #expect(card.accountNumber == .empty)
        #expect(card.accountHolderName == .value("Ali hassan"))
        #expect(card.bankName == .missing)
        #expect(card.salaryLines[0].value == "KWD 0")

        let none = model.card(for: PayrollSample.summary(wages: nil))
        #expect(none.swiftCode == .missing)
    }

    @Test("only the current month's salaries are worked out again, with the time shown")
    func calculate() async {
        let harness = await PayrollHarness()
        harness.payroll.monthlyPage.set(.success(MonthlyPayrollPage(summaries: [PayrollSample.summary()])))
        let past = summary(harness)
        await past.start()
        #expect(!past.canCalculate)
        await past.calculate()
        #expect(harness.payroll.calculations.get().isEmpty)

        let current = summary(harness, month: 3)
        await current.start()
        #expect(current.canCalculate)
        #expect(current.lastProcessedText(languageCode: "en") == "March 1, 2026, 1:30 PM")
        await current.calculate()
        let calculations = harness.payroll.calculations.get()
        #expect(calculations == [StubPayrollRepository.Batch(month: 3, year: 2026, personIDs: [], workforce: .siteSupervisors)])
        #expect(current.lastProcessedText(languageCode: "en") == "March 15, 2026, 12:00 PM")
        #expect(harness.changes.revision == 1)
        #expect(harness.payroll.monthlyQueries.get().map(\.workforce) == [.siteSupervisors, .siteSupervisors])
    }

    @Test("an empty month offers nothing to work out; a failure is reported")
    func emptyAndFailure() async {
        let harness = await PayrollHarness()
        let empty = summary(harness, month: 3)
        await empty.start()
        #expect(!empty.canCalculate)
        #expect(empty.lastProcessedText(languageCode: "en") == "")

        harness.payroll.monthlyPage.set(.success(MonthlyPayrollPage(summaries: [PayrollSample.summary()])))
        harness.payroll.calculationAnswer.set(.failure(.noConnection))
        let failing = summary(harness, month: 3)
        await failing.start()
        await failing.calculate()
        #expect(harness.menu.errorText != nil)
        #expect(harness.changes.revision == 0)
        #expect(!failing.isCalculating)
    }
}
