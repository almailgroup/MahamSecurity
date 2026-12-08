import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

@Suite("Payroll: processing a month")
@MainActor
struct ProcessPayrollTests {
    private struct Screen {
        let harness: PayrollHarness
        let employees: StubEmployeeRepository
        let model: ProcessPayrollModel
    }

    /// Not released, released but not emailed, released and emailed, and without wages.
    private static let people: [MonthlyPayrollSummary] = {
        var noBank = PayrollSample.summary(id: "a", name: "Ali")
        noBank.wages?.bank = PayrollBankDetails(accountNumber: "123")
        return [
            noBank,
            PayrollSample.summary(id: "b", name: "Bilal", isSalaryGiven: true),
            PayrollSample.summary(id: "c", name: "Chandra", isSalaryGiven: true, isEmailSent: true),
            PayrollSample.summary(id: "d", name: "Dana", wages: nil),
        ]
    }()

    private func screen(
        _ accountType: AccountType = .company,
        permissions: [PermissionKey] = [],
        people: [MonthlyPayrollSummary] = ProcessPayrollTests.people
    ) async -> Screen {
        let harness = await PayrollHarness(accountType, permissions: permissions)
        harness.payroll.monthlyPage.set(.success(MonthlyPayrollPage(summaries: people, total: people.count)))
        let employees = StubEmployeeRepository()
        let model = ProcessPayrollModel(
            period: harness.period,
            session: harness.session,
            messages: harness.messages,
            payroll: harness.payroll,
            employees: employees,
            changes: harness.changes,
            timekeeper: harness.time
        )
        return Screen(harness: harness, employees: employees, model: model)
    }

    private func person(_ id: String) -> MonthlyPayrollSummary {
        Self.people.first { $0.id == id }!
    }

    private let task = IncompleteTaskPenalty(
        id: "task-1",
        startDate: PayrollSample.date("2026-02-10T22:00:00Z"),
        personID: "a",
        personName: "Ali",
        taskTitle: "Night round"
    )

    @Test("the title names the workforce and the month")
    func title() async {
        let screen = await screen()
        #expect(screen.model.title == .joined([.key(.employees), .verbatim(" - "), .key(.february), .verbatim(", 2026")]))
    }

    @Test("the month's people are read for the tab, searched and filtered by type")
    func query() async {
        let screen = await screen()
        let model = screen.model
        await model.start()
        await model.search("  Ali ")
        let draft = await model.makeFilterDraft()
        #expect(draft.types == EmployeeSample.types)
        #expect(!draft.canClear)
        await model.applyFilter(employeeTypeID: "t-1")
        #expect(model.isFilterApplied)
        _ = await model.makeFilterDraft()
        #expect(screen.employees.typeFilters.get() == [nil])

        let queries = screen.harness.payroll.monthlyQueries.get()
        #expect(queries == [
            MonthlyPayrollQuery(month: 2, year: 2026, workforce: .employees),
            MonthlyPayrollQuery(month: 2, year: 2026, workforce: .employees, search: "Ali"),
            MonthlyPayrollQuery(month: 2, year: 2026, workforce: .employees, search: "Ali", employeeTypeID: "t-1"),
        ])
    }

    @Test("a card shows the salary, the payslip's state and a missing bank account")
    func cards() async {
        let screen = await screen()
        let ali = screen.model.card(for: person("a"))
        #expect(ali.netSalary == "281.25")
        #expect(ali.employeeType == "Guard")
        #expect(ali.lacksBankDetails)
        #expect(ali.isSelectable)
        let chandra = screen.model.card(for: person("c"))
        #expect(!chandra.lacksBankDetails)
        #expect(chandra.isReleased && chandra.isEmailSent)
        #expect(!chandra.isSelectable)
        #expect(!screen.model.card(for: person("d")).isSelectable)
    }

    @Test("only people with wages whose payslip is not released and emailed can be chosen")
    func selection() async {
        let screen = await screen()
        let model = screen.model
        await model.start()
        model.toggle(person("c"))
        model.toggle(person("d"))
        #expect(model.selectedIDs.isEmpty)
        #expect(model.canSelectAll)

        model.toggleAll()
        #expect(model.selectedIDs == ["a", "b"])
        #expect(model.isAllSelected)
        #expect(model.releasableIDs == ["a"])
        #expect(model.emailableIDs == ["b"])
        #expect(model.canRelease && model.canEmail)

        model.toggle(person("b"))
        #expect(!model.isAllSelected)
        #expect(!model.canEmail)
        model.toggleAll()
        model.toggleAll()
        #expect(model.selectedIDs.isEmpty)
    }

    @Test("without incomplete tasks the release is confirmed, then sent and the list reloads")
    func release() async {
        let screen = await screen()
        let model = screen.model
        await model.start()
        model.toggleAll()
        await model.startRelease()
        #expect(screen.harness.payroll.taskReads.get() == [["a"]])
        #expect(model.prompt == .confirmRelease)

        await model.confirmRelease()
        let releases = screen.harness.payroll.releases.get()
        #expect(releases == [StubPayrollRepository.Batch(month: 2, year: 2026, personIDs: ["a"], workforce: .employees)])
        #expect(model.prompt == nil)
        #expect(model.selectedIDs.isEmpty)
        #expect(screen.harness.changes.revision == 1)
        #expect(screen.harness.payroll.monthlyQueries.get().count == 2)
    }

    @Test("turning the confirmation down releases nothing")
    func declined() async {
        let screen = await screen()
        let model = screen.model
        await model.start()
        model.toggle(person("a"))
        await model.startRelease()
        model.dismissPrompt()
        await model.confirmRelease()
        #expect(screen.harness.payroll.releases.get().isEmpty)
        #expect(model.selectedIDs == ["a"])
    }

    @Test("incomplete tasks are decided first; the confirmation follows once their sheet is gone")
    func incompleteTasks() async {
        let screen = await screen()
        screen.harness.payroll.tasks.set(.success([task]))
        let model = screen.model
        await model.start()
        model.toggle(person("a"))
        await model.startRelease()
        #expect(model.prompt == .incompleteTasks([task]))

        let decisions = model.makeDecisionsModel(for: [task])
        decisions.choose(.skipPenalty, for: task)
        #expect(await decisions.submit())
        #expect(screen.harness.payroll.decisions.get() == [[IncompleteTaskDecision(scheduledTaskID: "task-1", appliesPenalty: false)]])
        #expect(model.prompt == nil)

        model.decisionsClosed()
        #expect(model.prompt == .confirmRelease)
        await model.confirmRelease()
        #expect(screen.harness.payroll.releases.get().map(\.personIDs) == [["a"]])
    }

    @Test("closing the task sheet without deciding releases nothing")
    func tasksDismissed() async {
        let screen = await screen()
        screen.harness.payroll.tasks.set(.success([task]))
        let model = screen.model
        await model.start()
        model.toggle(person("a"))
        await model.startRelease()
        model.decisionsClosed()
        #expect(model.prompt == nil)
        await model.confirmRelease()
        #expect(screen.harness.payroll.releases.get().isEmpty)
    }

    @Test("rejected decisions keep the sheet open with the error")
    func decisionsFail() async {
        let screen = await screen()
        screen.harness.payroll.tasks.set(.success([task]))
        screen.harness.payroll.decisionOutcome.set(.failure(.noConnection))
        let model = screen.model
        await model.start()
        model.toggle(person("a"))
        await model.startRelease()
        let decisions = model.makeDecisionsModel(for: [task])
        decisions.choose(.skipPenalty, for: task)
        #expect(await decisions.submit() == false)
        #expect(model.prompt == .incompleteTasks([task]))
        #expect(screen.harness.menu.errorText != nil)
    }

    @Test("a month whose salaries changed is worked out again, then released")
    func recalculation() async {
        let screen = await screen()
        screen.harness.payroll.releaseOutcomes.set([.success(.recalculationRequired), .success(.released)])
        let model = screen.model
        await model.start()
        model.toggle(person("a"))
        await model.startRelease()
        await model.confirmRelease()
        #expect(model.prompt == .recalculationRequired)

        await model.calculateAndRetry()
        #expect(screen.harness.payroll.calculations.get().map(\.month) == [2])
        #expect(model.prompt == .confirmRelease)
        await model.confirmRelease()
        #expect(screen.harness.payroll.releases.get().map(\.personIDs) == [["a"], ["a"]])
        #expect(model.prompt == nil)
    }

    @Test("people without a net wage stop the release")
    func missingNetWage() async {
        let screen = await screen()
        screen.harness.payroll.releaseOutcomes.set([.success(.recalculationRequired)])
        screen.harness.payroll.calculationAnswer.set(.success(["Ali", "Bilal"]))
        let model = screen.model
        await model.start()
        model.toggle(person("a"))
        await model.startRelease()
        await model.confirmRelease()
        await model.calculateAndRetry()
        #expect(model.prompt == .missingNetWage(["Ali", "Bilal"]))
        model.dismissPrompt()
        await model.confirmRelease()
        #expect(screen.harness.payroll.releases.get().count == 1)

        #expect(ProcessPayrollModel.missingNetWageMessage(["Ali"]) == .key(.netWageMissingOne, ["Ali"]))
        #expect(ProcessPayrollModel.missingNetWageMessage(["Ali", "Bilal"]) == .key(.netWageMissingMany, ["2"]))
    }

    @Test("turning the recalculation down forgets the people")
    func recalculationDeclined() async {
        let screen = await screen()
        screen.harness.payroll.releaseOutcomes.set([.success(.recalculationRequired), .success(.released)])
        let model = screen.model
        await model.start()
        model.toggle(person("a"))
        await model.startRelease()
        await model.confirmRelease()
        model.dismissPrompt()
        await model.confirmRelease()
        #expect(screen.harness.payroll.releases.get().count == 1)
    }

    @Test("a partial release lists who was not paid and why")
    func partial() async {
        let failure = PayrollReleaseFailure(name: "Ali", reason: "No bank details")
        let screen = await screen()
        screen.harness.payroll.releaseOutcomes.set([.success(.partiallyReleased([failure]))])
        let model = screen.model
        await model.start()
        model.toggle(person("a"))
        await model.startRelease()
        await model.confirmRelease()
        #expect(model.prompt == .partiallyReleased([failure]))
        #expect(screen.harness.changes.revision == 1)
        model.dismissPrompt()
        #expect(model.prompt == nil)
    }

    @Test("a failed release check is reported and asks nothing")
    func releaseCheckFails() async {
        let screen = await screen()
        screen.harness.payroll.tasks.set(.failure(.timeout))
        let model = screen.model
        await model.start()
        model.toggle(person("a"))
        await model.startRelease()
        #expect(model.prompt == nil)
        #expect(screen.harness.menu.errorText != nil)
        #expect(!model.isBusy)
    }

    @Test("released payslips not yet emailed are emailed")
    func email() async {
        let screen = await screen()
        let model = screen.model
        await model.start()
        model.toggleAll()
        await model.emailPayslips()
        #expect(screen.harness.payroll.emails.get() == [StubPayrollRepository.Batch(month: 2, year: 2026, personIDs: ["b"], workforce: .employees)])
        #expect(model.selectedIDs.isEmpty)
        #expect(screen.harness.payroll.monthlyQueries.get().count == 2)
    }

    @Test("staff need both payroll keys")
    func access() async {
        let screen = await screen(.companyRole, permissions: [.payrollSettingList])
        #expect(!screen.model.canUse)
        await screen.model.start()
        #expect(screen.harness.payroll.monthlyQueries.get().isEmpty)
    }
}

@Suite("Payroll: incomplete task penalties")
@MainActor
struct IncompleteTaskDecisionTests {
    private let clock = CompanyClock(timeZoneName: "Asia/Kuwait", now: { PayrollSample.date("2026-03-15T09:00:00Z") })
    private let first = IncompleteTaskPenalty(id: "task-1", startDate: PayrollSample.date("2026-02-10T22:00:00Z"))
    private let second = IncompleteTaskPenalty(id: "task-2")

    @Test("an amount is above zero and at most 99999.99; a comment has five characters")
    func rules() {
        #expect(IncompleteTaskPenaltyRules.amountError(" ") == .key(.penaltyPleaseEnterAmount))
        #expect(IncompleteTaskPenaltyRules.amountError(".") == .key(.penaltyEnterValidAmount))
        #expect(IncompleteTaskPenaltyRules.amountError("0") == .key(.penaltyAmountRangeError))
        #expect(IncompleteTaskPenaltyRules.amountError("100000") == .key(.penaltyAmountRangeError))
        #expect(IncompleteTaskPenaltyRules.amountError("99999.99") == nil)
        #expect(IncompleteTaskPenaltyRules.commentError("") == .key(.penaltyPleaseEnterComments))
        #expect(IncompleteTaskPenaltyRules.commentError(" Late ") == .key(.penaltyCommentsMinLength))
        #expect(IncompleteTaskPenaltyRules.commentError("Late work") == nil)
        #expect(IncompleteTaskPenaltyRules.filterAmount("1a2.345") == "12.34")
    }

    @Test("every task needs a choice; a penalty needs its amount and comment")
    func submit() async {
        let sent = Locked<[[IncompleteTaskDecision]]>([])
        let model = IncompleteTaskDecisionsModel(tasks: [first, second], clock: clock) { decisions in
            sent.update { $0.append(decisions) }
            return true
        }
        #expect(model.countText == .key(.incompleteTasksPendingCount, ["2", "2"]))
        #expect(model.startText(of: first, languageCode: "en") == "11 Feb 2026")
        #expect(model.choiceError(for: first) == nil)

        #expect(await model.submit() == false)
        #expect(model.choiceError(for: first) == .key(.penaltyPleaseChooseApplyOrSkip))
        #expect(model.check.firstInvalidField == "task-1")

        model.choose(.applyPenalty, for: first)
        model.choose(.skipPenalty, for: second)
        #expect(model.countText == .key(.incompleteTasksPendingCount, ["2", "0"]))
        #expect(await model.submit() == false)
        #expect(model.amountError(for: first) == .key(.penaltyPleaseEnterAmount))
        #expect(model.commentError(for: first) == .key(.penaltyPleaseEnterComments))
        #expect(model.amountError(for: second) == nil)
        #expect(model.check.firstInvalidField == "task-1")
        #expect(model.check.incompleteTap?.number == 2)

        model.setAmount("12.505", for: first)
        model.setComment("  Late work  ", for: first)
        #expect(model.amount(for: first) == "12.50")
        #expect(await model.submit())
        #expect(sent.get() == [[
            IncompleteTaskDecision(scheduledTaskID: "task-1", appliesPenalty: true, penaltyAmount: 12.5, comments: "Late work"),
            IncompleteTaskDecision(scheduledTaskID: "task-2", appliesPenalty: false),
        ]])
        #expect(!model.isSubmitting)
    }
}
