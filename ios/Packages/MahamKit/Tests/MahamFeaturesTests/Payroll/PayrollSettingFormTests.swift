import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

@Suite("Payroll: the wage form")
@MainActor
struct PayrollSettingFormTests {
    private func form(_ harness: PayrollHarness, setting: PayrollSetting = PayrollSample.setting()) -> PayrollSettingFormModel {
        PayrollSettingFormModel(
            setting: setting,
            session: harness.session,
            navigation: harness.navigation,
            messages: harness.messages,
            payroll: harness.payroll,
            changes: harness.changes,
            timekeeper: harness.time
        )
    }

    /// The list and the form, so that saving has somewhere to go back to.
    private func open(_ harness: PayrollHarness, _ setting: PayrollSetting = PayrollSample.setting()) {
        harness.navigation.push(.companyPayroll)
        harness.navigation.push(.payrollSettingForm(setting))
    }

    @Test("the form opens with the person's wages and bank details")
    func opens() async {
        let harness = await PayrollHarness()
        let model = form(harness)
        #expect(model.canUse)
        #expect(model.personName == "Ali Hassan")
        #expect(model.personTitle == .employee)
        #expect(model.text(.basicWage) == "200")
        #expect(model.text(.grossWage) == "250.50")
        #expect(model.text(.accountNumber) == "1234567890123456")
        #expect(model.text(.swiftCode) == "NBOKKWKW")
        #expect(model.effectiveMonth == "2026-03")
        #expect(model.effectiveMonthParts?.month == 3)
        #expect(!model.hasChanges)
        #expect(model.canSave)
        for field in PayrollSettingField.allCases {
            #expect(model.error(for: field) == nil)
        }
    }

    @Test("a site supervisor's wages are titled as theirs; staff need the update key")
    func titleAndAccess() async {
        let harness = await PayrollHarness(.companyRole, permissions: [.payrollSettingList])
        let model = form(harness, setting: PayrollSample.setting(employeeUserType: 8))
        #expect(model.personTitle == .siteSupervisor)
        #expect(model.workforce == .siteSupervisors)
        #expect(!model.canUse)
        #expect(!model.canSave)
    }

    @Test("wages take digits with one point and two decimals, eight characters at most")
    func wageFilter() {
        #expect(PayrollSettingFormModel.filter("12a.3.456", for: .basicWage) == "12.34")
        #expect(PayrollSettingFormModel.filter("1,5", for: .netWage) == "1.5")
        #expect(PayrollSettingFormModel.filter("123456789", for: .grossWage) == "12345678")
        #expect(PayrollSettingFormModel.filter("12-34 ab", for: .accountNumber) == "1234")
        #expect(PayrollSettingFormModel.filter("Ali 7", for: .accountHolderName) == "Ali 7")
    }

    @Test("the account holder's name follows the server's person-name rule, also when it is the stored one")
    func holderName() async {
        let harness = await PayrollHarness()
        let model = form(harness)
        for name in PersonNameSamples.accepted {
            model.setText(name, for: .accountHolderName)
            #expect(model.error(for: .accountHolderName) == nil, "\(name)")
            #expect(model.canSave)
        }
        for name in PersonNameSamples.refused {
            model.setText(name, for: .accountHolderName)
            #expect(model.error(for: .accountHolderName) == .key(.nameLettersOnly), "\(name)")
            #expect(!model.canSave)
        }

        var bank = PayrollSample.bank
        bank.accountHolderName = "O'Brien"
        let stored = form(harness, setting: PayrollSample.setting(bank: bank))
        #expect(stored.error(for: .accountHolderName) == nil)
        stored.setText("201", for: .basicWage)
        await stored.save()
        #expect(harness.payroll.settingUpdates.get().isEmpty)
        #expect(stored.error(for: .accountHolderName) == .key(.nameLettersOnly))
        #expect(stored.check.firstInvalidField == .field(.accountHolderName))
    }

    @Test("a field typed in is checked with the Flutter limits")
    func errors() async {
        let harness = await PayrollHarness()
        let model = form(harness)
        model.setText("", for: .basicWage)
        model.setText("123", for: .accountNumber)
        model.setText("NBOK", for: .swiftCode)
        model.setText("A", for: .bankName)
        #expect(model.error(for: .basicWage) == .key(.errorExtraInputRequired))
        #expect(model.error(for: .accountNumber) == .key(.minimumMinlengthCharactersRequired, ["16"]))
        #expect(model.error(for: .swiftCode) == .key(.minimumMinlengthCharactersRequired, ["8"]))
        #expect(model.error(for: .bankName) == .key(.minimumMinlengthCharactersRequired, ["2"]))
        #expect(model.error(for: .grossWage) == nil)
        #expect(!model.canSave)

        model.setText("210", for: .basicWage)
        model.setText("1234567890123456", for: .accountNumber)
        model.setText("NBOKKWKW", for: .swiftCode)
        model.setText("NBK", for: .bankName)
        #expect(model.canSave)
    }

    @Test("the effective month starts at the current month in the company's zone")
    func effectiveMonths() async {
        let harness = await PayrollHarness()
        let model = form(harness)
        #expect(model.firstMonth.month == 3)
        #expect(model.firstMonth.year == 2026)
        #expect(model.years.first == 2026)
        #expect(model.years.last == 2100)
        #expect(model.months(in: 2025).isEmpty)
        #expect(model.months(in: 2026) == Array(3...12))
        #expect(model.months(in: 2027) == Array(1...12))

        model.selectEffectiveMonth(month: 2, year: 2026)
        #expect(model.effectiveMonth == "2026-03")
        model.selectEffectiveMonth(month: 4, year: 2027)
        #expect(model.effectiveMonth == "2027-04")
        #expect(model.pickerStart.month == 4)
        #expect(model.pickerStart.year == 2027)
        #expect(model.hasChanges)
    }

    @Test("a month already past opens the picker on the current one")
    func pastMonth() async {
        let harness = await PayrollHarness()
        var setting = PayrollSample.setting()
        setting.effectiveMonth = "2025-11"
        let model = form(harness, setting: setting)
        #expect(model.pickerStart.month == 3)
        #expect(model.pickerStart.year == 2026)
        #expect(PayrollSettingFormModel.parseMonth("2026-13") == nil)
        #expect(PayrollSettingFormModel.parseMonth("bad") == nil)
    }

    @Test("saving without a change goes back as a success and sends nothing")
    func saveUnchanged() async {
        let harness = await PayrollHarness()
        open(harness)
        let model = form(harness)
        await model.save()
        #expect(harness.payroll.settingUpdates.get().isEmpty)
        #expect(harness.menu.successText == .key(.payrollUpdatedSuccessfully))
        #expect(harness.pushed == [.companyPayroll])
        #expect(harness.changes.revision == 0)
    }

    @Test("a change sends every field trimmed, then goes back and the list reloads")
    func saveChanged() async {
        let harness = await PayrollHarness()
        open(harness)
        let model = form(harness)
        model.setText("210.5", for: .basicWage)
        model.setText("  Ali Hassan  ", for: .accountHolderName)
        model.selectEffectiveMonth(month: 5, year: 2026)
        await model.save()

        #expect(harness.payroll.settingUpdates.get() == [PayrollSettingUpdate(
            settingID: "ps-1",
            personID: "g-1",
            basicWage: 210.5,
            grossWage: 250.5,
            netWage: 300,
            effectiveMonth: "2026-05",
            accountNumber: "1234567890123456",
            accountHolderName: "Ali Hassan",
            bankName: "NBK",
            swiftCode: "NBOKKWKW"
        )])
        #expect(harness.menu.successText == .key(.payrollUpdatedSuccessfully))
        #expect(harness.pushed == [.companyPayroll])
        #expect(harness.changes.revision == 1)
    }

    @Test("a failed save stays on the form with the error")
    func saveFails() async {
        let harness = await PayrollHarness()
        open(harness)
        harness.payroll.saveOutcome.set(.failure(.noConnection))
        let model = form(harness)
        model.setText("201", for: .basicWage)
        await model.save()
        #expect(harness.menu.errorText != nil)
        #expect(harness.pushed.count == 2)
        #expect(!model.isSaving)
        #expect(harness.changes.revision == 0)
    }

    @Test("Update with an emptied field shows the message of every field still wrong")
    func updateShowsWhatIsMissing() async {
        let harness = await PayrollHarness()
        let model = form(harness)
        model.setText("NBK", for: .bankName)
        model.setText("", for: .bankName)
        model.setText("", for: .basicWage)
        #expect(model.isSaveAvailable)

        await model.save()

        #expect(model.error(for: .basicWage) == .key(.errorExtraInputRequired))
        #expect(model.check.firstInvalidField == .field(.basicWage))
        #expect(harness.payroll.settingUpdates.get().isEmpty)
    }

    @Test("a setting without its person cannot be saved")
    func noPerson() async {
        let harness = await PayrollHarness()
        let model = form(harness, setting: PayrollSample.setting(personID: nil))
        #expect(!model.canSave)
        #expect(!model.isSaveAvailable)
        await model.save()
        #expect(harness.payroll.settingUpdates.get().isEmpty)
    }
}
