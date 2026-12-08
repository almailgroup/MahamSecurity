import Foundation
import Observation
import MahamCore

/// What one person's card of the process list shows (Flutter `ProcessPayrollItem`).
public struct ProcessPayrollCard: Sendable, Hashable, Identifiable {
    public let id: String
    public let name: String
    public let email: String
    public let profileImage: String?
    /// The person's employee type, or "-".
    public let employeeType: String
    /// The month's net salary, or "-".
    public let netSalary: String
    public let isReleased: Bool
    public let isEmailSent: Bool
    /// Shown as "NO BANK DETAILS!" in the error colour.
    public let lacksBankDetails: Bool
    public let isSelectable: Bool
}

/// A question or a notice of the release flow, in the Flutter order: the incomplete tasks
/// first, then the confirmation; a month whose salaries changed is worked out again first.
public enum ProcessPayrollPrompt: Sendable, Hashable, Identifiable {
    /// "Release Payslips": "Do you want to release payslips for the selected employees?"
    case confirmRelease
    /// "Warning": the month's salaries must be worked out again before they are released.
    case recalculationRequired
    /// Some people have no net wage; their salary package must be updated first.
    case missingNetWage([String])
    /// Some salaries were not released: "name: reason" each.
    case partiallyReleased([PayrollReleaseFailure])
    /// Incomplete tasks need a decision before the release.
    case incompleteTasks([IncompleteTaskPenalty])

    public var id: String {
        switch self {
        case .confirmRelease: return "confirmRelease"
        case .recalculationRequired: return "recalculationRequired"
        case .missingNetWage: return "missingNetWage"
        case .partiallyReleased: return "partiallyReleased"
        case .incompleteTasks: return "incompleteTasks"
        }
    }
}

/// The employee type filter of the process list.
public struct ProcessPayrollFilterDraft: Sendable, Hashable {
    public var employeeTypeID: String?
    public let types: [EmployeeType]
    public let canClear: Bool
}

/// "Process Payroll" (Flutter `ProcessPayrollScreen`): a past month's people with their
/// net salary and whether their payslip was released and emailed. People are chosen to
/// release their payslips, or to email the released ones. Searched by name and filtered by
/// employee type.
@MainActor
@Observable
public final class ProcessPayrollModel {
    public let period: PayrollMonth
    public let list: PagedList<MonthlyPayrollSummary>
    public private(set) var selectedIDs: Set<String> = []
    public private(set) var employeeTypeID: String?
    public private(set) var isBusy = false
    public private(set) var isCalculating = false
    public private(set) var isPreparingFilter = false
    public var prompt: ProcessPayrollPrompt?

    /// The people the release flow is under way for.
    @ObservationIgnored private var pendingReleaseIDs: [String] = []
    /// The incomplete tasks were decided; the confirmation follows once their sheet is gone.
    @ObservationIgnored private var hasDecidedTasks = false
    @ObservationIgnored private var employeeTypes: [EmployeeType] = []
    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let payroll: any PayrollRepository
    @ObservationIgnored private let employees: any EmployeeRepository
    @ObservationIgnored private let changes: PayrollChangeLog
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private let criteria: SharedValue<MonthlyPayrollQuery>
    @ObservationIgnored private let searchField: ListSearch

    /// - Parameter employees: where the employee types of the filter come from.
    public init(
        period: PayrollMonth,
        session: SessionStore,
        messages: MessageCenter,
        payroll: any PayrollRepository,
        employees: any EmployeeRepository,
        changes: PayrollChangeLog,
        timekeeper: Timekeeper = .system
    ) {
        self.period = period
        self.session = session
        self.messages = messages
        self.payroll = payroll
        self.employees = employees
        self.changes = changes
        self.timekeeper = timekeeper
        let criteria = SharedValue(MonthlyPayrollQuery(month: period.month, year: period.year, workforce: period.workforce))
        // The employee type chosen last in this session, for any month.
        let rememberedType = session.filterMemory.recall(
            String.self,
            in: ProcessPayrollModel.self,
            context: String(describing: period.workforce)
        )
        criteria.current.employeeTypeID = rememberedType
        self.employeeTypeID = rememberedType
        self.criteria = criteria
        self.searchField = ListSearch(sleep: timekeeper.sleep) { text in
            text.trimmingCharacters(in: .whitespacesAndNewlines)
        }
        self.list = PagedList<MonthlyPayrollSummary> { page, limit in
            let answer = try await payroll.monthlySummaries(criteria.current, page: page, limit: limit)
            return Page(items: answer.summaries, total: answer.total)
        }
    }

    public var canUse: Bool { session.access.allows(PayrollRules.manage) }

    /// "Employees - March, 2026".
    public var title: ComposedText {
        var parts: [DisplayText] = [.key(period.workforce.tabTitle), .verbatim(" - ")]
        if let month = CalendarMonth.title(period.month) {
            parts.append(.key(month))
        }
        parts.append(.verbatim(", \(period.year)"))
        return .joined(parts)
    }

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

    public func search(_ text: String) async {
        guard canUse, let query = await searchField.settle(text) else { return }
        criteria.current.search = query.isEmpty ? nil : query
        await list.reload()
    }

    // MARK: Filter

    public var isFilterApplied: Bool { employeeTypeID != nil }

    /// The employee types are read once, when the sheet is first opened.
    public func makeFilterDraft() async -> ProcessPayrollFilterDraft {
        if employeeTypes.isEmpty {
            isPreparingFilter = true
            employeeTypes = (try? await employees.allEmployeeTypes(activeStatus: nil)) ?? []
            isPreparingFilter = false
        }
        return ProcessPayrollFilterDraft(employeeTypeID: employeeTypeID, types: employeeTypes, canClear: isFilterApplied)
    }

    public func applyFilter(employeeTypeID: String?) async {
        guard canUse, employeeTypeID != self.employeeTypeID else { return }
        self.employeeTypeID = employeeTypeID
        session.filterMemory.remember(
            employeeTypeID ?? "",
            in: ProcessPayrollModel.self,
            context: String(describing: period.workforce),
            unfiltered: ""
        )
        criteria.current.employeeTypeID = employeeTypeID
        await list.reload()
    }

    // MARK: Cards and selection

    /// A person can be chosen while they have wages and their payslip is not both released
    /// and emailed.
    nonisolated static func isSelectable(_ summary: MonthlyPayrollSummary) -> Bool {
        summary.wages != nil && (!summary.isSalaryGiven || !summary.isEmailSent)
    }

    public func card(for summary: MonthlyPayrollSummary) -> ProcessPayrollCard {
        ProcessPayrollCard(
            id: summary.id,
            name: summary.name ?? "",
            email: summary.email ?? "",
            profileImage: EmployeeText.filled(summary.profileImage),
            employeeType: PayrollText.orDash(summary.employeeTypeTitle),
            netSalary: summary.salary?.netSalary.map { PayrollAmountText.rounded($0) } ?? "-",
            isReleased: summary.isSalaryGiven,
            isEmailSent: summary.isEmailSent,
            lacksBankDetails: !(summary.wages?.bank?.isRecorded ?? false),
            isSelectable: Self.isSelectable(summary)
        )
    }

    private var selectableIDs: [String] {
        list.items.filter(Self.isSelectable).map(\.id)
    }

    public var canSelectAll: Bool { !selectableIDs.isEmpty }

    public var isAllSelected: Bool {
        let ids = selectableIDs
        return !ids.isEmpty && ids.allSatisfy(selectedIDs.contains)
    }

    public func toggle(_ summary: MonthlyPayrollSummary) {
        guard Self.isSelectable(summary) else { return }
        if selectedIDs.contains(summary.id) {
            selectedIDs.remove(summary.id)
        } else {
            selectedIDs.insert(summary.id)
        }
    }

    public func toggleAll() {
        let ids = selectableIDs
        if isAllSelected {
            selectedIDs.subtract(ids)
        } else {
            selectedIDs.formUnion(ids)
        }
    }

    private var selectedRows: [MonthlyPayrollSummary] {
        list.items.filter { selectedIDs.contains($0.id) }
    }

    /// The chosen people whose payslip is not released yet.
    var releasableIDs: [String] {
        selectedRows.filter { !$0.isSalaryGiven }.map(\.id)
    }

    /// The chosen people whose payslip is released but not emailed yet.
    var emailableIDs: [String] {
        selectedRows.filter { $0.isSalaryGiven && !$0.isEmailSent }.map(\.id)
    }

    public var canRelease: Bool { canUse && !isBusy && !releasableIDs.isEmpty }

    public var canEmail: Bool { canUse && !isBusy && !emailableIDs.isEmpty }

    // MARK: Release

    /// Asks about incomplete tasks first, then for the confirmation.
    public func startRelease() async {
        guard canRelease else { return }
        let ids = releasableIDs
        isBusy = true
        defer { isBusy = false }
        do {
            let tasks = try await payroll.incompleteTaskPenalties(month: period.month, year: period.year, personIDs: ids)
            pendingReleaseIDs = ids
            prompt = tasks.isEmpty ? .confirmRelease : .incompleteTasks(tasks)
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    public func makeDecisionsModel(for tasks: [IncompleteTaskPenalty]) -> IncompleteTaskDecisionsModel {
        IncompleteTaskDecisionsModel(tasks: tasks, clock: clock) { [weak self] (decisions: [IncompleteTaskDecision]) in
            await self?.decide(decisions) ?? false
        }
    }

    /// Sends the decisions and closes their sheet; the confirmation follows in
    /// `decisionsClosed()`, once the sheet is gone, as a dialog cannot open while it leaves.
    func decide(_ decisions: [IncompleteTaskDecision]) async -> Bool {
        do {
            try await payroll.decideIncompleteTaskPenalties(month: period.month, year: period.year, decisions: decisions)
            hasDecidedTasks = true
            prompt = nil
            return true
        } catch {
            TaskErrors.report(error, to: messages)
            return false
        }
    }

    /// The decisions sheet is gone: after accepted decisions the release is confirmed next;
    /// a sheet closed without them releases nothing.
    public func decisionsClosed() {
        let decided = hasDecidedTasks
        hasDecidedTasks = false
        if decided, !pendingReleaseIDs.isEmpty {
            prompt = .confirmRelease
        } else {
            cancelRelease()
        }
    }

    /// Nothing is released for the people the flow was started for.
    public func cancelRelease() {
        pendingReleaseIDs = []
        prompt = nil
    }

    /// Releases the people the flow was started for.
    public func confirmRelease() async {
        let ids = pendingReleaseIDs
        prompt = nil
        guard canUse, !ids.isEmpty, !isBusy else { return }
        isBusy = true
        defer { isBusy = false }
        do {
            let outcome = try await payroll.release(month: period.month, year: period.year, personIDs: ids, workforce: period.workforce)
            switch outcome {
            case .released:
                pendingReleaseIDs = []
                selectedIDs = []
                changes.recordChange()
                await list.refresh()
            case .recalculationRequired:
                prompt = .recalculationRequired
            case .partiallyReleased(let failures):
                pendingReleaseIDs = []
                changes.recordChange()
                await list.refresh()
                prompt = .partiallyReleased(failures)
            }
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    /// Works the month's salaries out again, then asks to release once more; people
    /// without a net wage stop the release.
    public func calculateAndRetry() async {
        prompt = nil
        guard canUse, !isCalculating else { return }
        isCalculating = true
        defer { isCalculating = false }
        do {
            let missing = try await payroll.calculateSalaries(month: period.month, year: period.year, workforce: period.workforce)
            changes.recordChange()
            await list.refresh()
            if missing.isEmpty, !pendingReleaseIDs.isEmpty {
                prompt = .confirmRelease
            } else {
                pendingReleaseIDs = []
                if !missing.isEmpty { prompt = .missingNetWage(missing) }
            }
        } catch {
            pendingReleaseIDs = []
            TaskErrors.report(error, to: messages)
        }
    }

    /// Clears a notice or a question the user turned down.
    public func dismissPrompt() {
        if case .confirmRelease = prompt { pendingReleaseIDs = [] }
        if case .recalculationRequired = prompt { pendingReleaseIDs = [] }
        prompt = nil
    }

    /// The missing net wage notice: the one name, or how many people.
    nonisolated public static func missingNetWageMessage(_ names: [String]) -> DisplayText {
        names.count == 1 ? .key(.netWageMissingOne, [names[0]]) : .key(.netWageMissingMany, [String(names.count)])
    }

    // MARK: Email

    public func emailPayslips() async {
        guard canEmail else { return }
        let ids = emailableIDs
        isBusy = true
        defer { isBusy = false }
        do {
            try await payroll.emailPayslips(month: period.month, year: period.year, personIDs: ids, workforce: period.workforce)
            selectedIDs = []
            await list.refresh()
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}
