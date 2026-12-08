import Foundation
import Observation
import MahamCore

/// The two fields of a person's bonus.
public enum PayrollBonusField: String, Sendable, Hashable, CaseIterable, Identifiable {
    case bonus
    case note

    public var id: String { rawValue }

    public var title: LKey {
        switch self {
        case .bonus: return .bonus
        case .note: return .bonusNote
        }
    }

    public var hint: LKey {
        switch self {
        case .bonus: return .enterBonus
        case .note: return .enterBonusNote
        }
    }

    /// The note takes at most 200 characters; the bonus is held by `PayrollBonusRules`.
    public var maxLength: Int? {
        switch self {
        case .bonus: return nil
        case .note: return PayrollBonusRules.noteMaxLength
        }
    }
}

/// The bonus editor's rules, from the Flutter `BonusAmountInputFormatter` and save checks.
public enum PayrollBonusRules {
    public static let noteMaxLength = 200
    /// A bonus above zero needs a note of at least this many characters.
    public static let noteMinLength = 2

    /// Up to five digits and two decimals. Typing that breaks the pattern is ignored, so
    /// the field keeps what it had.
    public nonisolated static func acceptsBonus(_ text: String) -> Bool {
        guard !text.isEmpty else { return true }
        let parts = text.split(separator: ".", maxSplits: 1, omittingEmptySubsequences: false)
        let whole = parts[0]
        guard (1...5).contains(whole.count), whole.allSatisfy(\.isASCIIDigit) else { return false }
        guard parts.count == 2 else { return true }
        let fraction = parts[1]
        return fraction.count <= 2 && fraction.allSatisfy(\.isASCIIDigit)
    }

    /// Whether a bonus and its note can be saved together.
    public nonisolated static func hasNote(bonus: Double, note: String) -> Bool {
        bonus <= 0 || note.trimmingCharacters(in: .whitespacesAndNewlines).count >= noteMinLength
    }

    /// What the person is paid with this bonus: wages for the days present and overtime,
    /// plus the bonus, less leave, absence, penalties and tax, never below zero.
    public nonisolated static func netPay(salary: PayrollSalaryData?, bonus: Double) -> Double {
        let wage: Double = salary?.presentDaysWage ?? 0
        let overtime: Double = salary?.overtimeAmount ?? 0
        let leave: Double = salary?.leaveDeductions ?? 0
        let absent: Double = salary?.absentDeductions ?? 0
        let penalty: Double = salary?.penaltyDeductions ?? 0
        let tax: Double = salary?.taxAmount ?? 0
        let net: Double = wage + overtime + bonus - leave - absent - penalty - tax
        return max(0, net)
    }

    /// `KWD 12.50`, always with two decimals.
    public nonisolated static func currency(_ value: Double) -> String {
        "KWD " + PayrollAmountText.decimal(value)
    }
}

/// A chosen person whose bonus has no note, as the list of mistakes names them.
public struct PayrollBonusIssue: Sendable, Hashable, Identifiable {
    public let id: String
    public let name: String
    public let email: String

    public init(id: String, name: String, email: String) {
        self.id = id
        self.name = name
        self.email = email
    }
}

/// "Bonus and Penalty Deductions" of a payroll month (Flutter `BankBonusOvertimeScreen`
/// for bonuses): the month's people with their bonus, note, penalties and the pay that
/// follows. People whose payslip is not released yet can be chosen and their bonus changed.
@MainActor
@Observable
public final class PayrollBonusModel {
    public let period: PayrollMonth
    public let list: PagedList<PayrollPerson>
    public private(set) var selectedIDs: Set<String> = []
    public private(set) var isSaving = false
    /// People with a bonus but no note after a save, until each is fixed or dismissed.
    public private(set) var issues: [PayrollBonusIssue] = []
    /// The row drawn with an error border.
    public private(set) var highlightedID: String?
    /// The row the screen should bring into view.
    public private(set) var focusedID: String?
    /// Text the screen should put in its search field to find a person not on the list.
    public private(set) var searchRequest: String?
    private var drafts: [String: Draft] = [:]
    private var noteErrorIDs: Set<String> = []
    private var pendingFocusID: String?

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let payroll: any PayrollRepository
    @ObservationIgnored private let changes: PayrollChangeLog
    @ObservationIgnored private let searchText: SharedValue<String?>
    @ObservationIgnored private let searchField: ListSearch

    private struct Draft {
        var bonus: String
        var note: String
        let originalBonus: String
        let originalNote: String
        /// Sent back unchanged with the bonus.
        let penalty: Double
        let name: String
        let email: String
    }

    public init(
        period: PayrollMonth,
        session: SessionStore,
        messages: MessageCenter,
        payroll: any PayrollRepository,
        changes: PayrollChangeLog,
        timekeeper: Timekeeper = .system
    ) {
        self.period = period
        self.session = session
        self.messages = messages
        self.payroll = payroll
        self.changes = changes
        let searchText = SharedValue<String?>(nil)
        self.searchText = searchText
        self.searchField = ListSearch(sleep: timekeeper.sleep) { text in
            text.trimmingCharacters(in: .whitespacesAndNewlines)
        }
        self.list = makePayrollPeopleList(period: period, payroll: payroll, search: searchText)
    }

    public var canUse: Bool { session.access.allows(PayrollRules.manage) }

    // MARK: Loading

    public func start() async {
        guard canUse else { return }
        await list.loadIfNeeded()
    }

    public func refresh() async {
        guard canUse else { return }
        await list.refresh()
        resolvePendingFocus()
    }

    public func search(_ text: String) async {
        guard canUse, let query = await searchField.settle(text) else { return }
        searchText.current = query.isEmpty ? nil : query
        await list.reload()
        resolvePendingFocus()
    }

    /// The screen copied `searchRequest` into its search field.
    public func searchRequestHandled() {
        searchRequest = nil
    }

    // MARK: Selection

    public func card(for person: PayrollPerson) -> PayrollPersonCard { person.card }

    public func isSelected(_ person: PayrollPerson) -> Bool { selectedIDs.contains(person.id) }

    private var selectableRows: [PayrollPerson] { list.items.filter { !$0.isPayslipReleased } }

    public var canSelectAll: Bool { !selectableRows.isEmpty }

    public var isAllSelected: Bool {
        let rows = selectableRows
        return !rows.isEmpty && rows.allSatisfy { selectedIDs.contains($0.id) }
    }

    public func toggle(_ person: PayrollPerson) {
        guard !person.isPayslipReleased else { return }
        if selectedIDs.contains(person.id) {
            deselect(person.id)
        } else {
            select(person)
        }
    }

    public func toggleAll() {
        let rows = selectableRows
        if isAllSelected {
            rows.forEach { deselect($0.id) }
            highlightedID = nil
        } else {
            rows.forEach(select)
        }
    }

    private func select(_ person: PayrollPerson) {
        selectedIDs.insert(person.id)
        if drafts[person.id] == nil {
            let bonus = PayrollAmountText.editable(person.salary?.bonus)
            let note = person.salary?.bonusNote ?? ""
            drafts[person.id] = Draft(
                bonus: bonus,
                note: note,
                originalBonus: bonus,
                originalNote: note,
                penalty: PayrollAmountText.parse(PayrollAmountText.editable(person.salary?.penaltyDeductions)),
                name: person.name ?? "",
                email: person.email ?? ""
            )
        }
    }

    private func deselect(_ id: String) {
        selectedIDs.remove(id)
        drafts[id] = nil
        clearIssue(id)
    }

    private func clearIssue(_ id: String) {
        noteErrorIDs.remove(id)
        issues.removeAll { $0.id == id }
        if highlightedID == id { highlightedID = nil }
    }

    // MARK: Fields

    /// What a field shows: the draft of a chosen person, else what was saved.
    public func text(_ field: PayrollBonusField, of person: PayrollPerson) -> String {
        if let draft = drafts[person.id] {
            return field == .bonus ? draft.bonus : draft.note
        }
        switch field {
        case .bonus: return PayrollAmountText.editable(person.salary?.bonus)
        case .note: return person.salary?.bonusNote ?? ""
        }
    }

    /// Only a chosen person's fields can be typed in. A note that now goes with its bonus
    /// clears the person's mistake.
    public func setText(_ text: String, for field: PayrollBonusField, of person: PayrollPerson) {
        guard selectedIDs.contains(person.id), var draft = drafts[person.id] else { return }
        switch field {
        case .bonus:
            guard PayrollBonusRules.acceptsBonus(text) else { return }
            draft.bonus = text
        case .note:
            draft.note = String(text.prefix(PayrollBonusRules.noteMaxLength))
        }
        drafts[person.id] = draft
        let bonus = PayrollAmountText.parse(draft.bonus)
        if noteErrorIDs.contains(person.id), PayrollBonusRules.hasNote(bonus: bonus, note: draft.note) {
            clearIssue(person.id)
        }
    }

    public func noteError(of person: PayrollPerson) -> DisplayText? {
        noteErrorIDs.contains(person.id) ? .key(.bonusNoteRequired) : nil
    }

    /// The penalties already deducted, shown under the fields.
    public func penaltyText(of person: PayrollPerson) -> String {
        PayrollBonusRules.currency(person.salary?.penaltyDeductions ?? 0)
    }

    /// The pay with the bonus as typed.
    public func netPayText(of person: PayrollPerson) -> String {
        let bonus = PayrollAmountText.parse(text(.bonus, of: person))
        return PayrollBonusRules.currency(PayrollBonusRules.netPay(salary: person.salary, bonus: bonus))
    }

    // MARK: Mistakes

    /// Brings a person with a mistake into view; one not on the list is searched for by
    /// email, or by name when there is no email.
    public func focus(_ issue: PayrollBonusIssue) {
        highlightedID = issue.id
        if list.items.contains(where: { $0.id == issue.id }) {
            focusedID = issue.id
            return
        }
        pendingFocusID = issue.id
        let email = issue.email.trimmingCharacters(in: .whitespacesAndNewlines)
        searchRequest = email.isEmpty ? issue.name : issue.email
    }

    public func dismissIssues() {
        issues = []
        highlightedID = nil
    }

    /// The screen brought the row into view.
    public func focusHandled() {
        focusedID = nil
    }

    private func resolvePendingFocus() {
        guard let id = pendingFocusID, list.items.contains(where: { $0.id == id }) else { return }
        pendingFocusID = nil
        highlightedID = id
        focusedID = id
    }

    // MARK: Saving

    public var canSave: Bool { canUse && !isSaving && !selectedIDs.isEmpty }

    /// Sends the chosen people whose bonus or note changed. A bonus above zero without a
    /// note lists those people and sends nothing.
    public func save() async {
        guard canSave else { return }
        let ordered = list.items.map(\.id).filter(selectedIDs.contains)
            + selectedIDs.subtracting(list.items.map(\.id)).sorted()
        let changed = ordered.compactMap(change)
        guard !changed.isEmpty else {
            messages.show(.key(.nothingChanged), kind: .info)
            return
        }
        let missing = changed.filter { !PayrollBonusRules.hasNote(bonus: $0.bonus, note: $0.bonusNote) }
        guard missing.isEmpty else {
            noteErrorIDs = Set(missing.map(\.personID))
            issues = missing.map { update in
                let draft = drafts[update.personID]
                return PayrollBonusIssue(
                    id: update.personID,
                    name: draft.map(\.name).flatMap(EmployeeText.filled) ?? update.personID,
                    email: draft?.email ?? ""
                )
            }
            if let first = issues.first { focus(first) }
            return
        }
        isSaving = true
        defer { isSaving = false }
        do {
            try await payroll.updateBonuses(month: period.month, year: period.year, changed)
            selectedIDs = []
            drafts = [:]
            noteErrorIDs = []
            issues = []
            highlightedID = nil
            focusedID = nil
            pendingFocusID = nil
            messages.showSuccess(.key(.bonusUpdatedSuccessfully))
            changes.recordChange()
            await list.refresh()
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    /// The update for a chosen person, or nil when nothing changed. A bonus of zero sends
    /// no note, and the penalties are sent back as they were.
    private func change(_ id: String) -> PayrollBonusUpdate? {
        guard let draft = drafts[id] else { return nil }
        let bonus = PayrollAmountText.parse(draft.bonus)
        let note = bonus > 0 ? draft.note.trimmingCharacters(in: .whitespacesAndNewlines) : ""
        let originalBonus = PayrollAmountText.parse(draft.originalBonus)
        let originalNote = originalBonus > 0
            ? draft.originalNote.trimmingCharacters(in: .whitespacesAndNewlines) : ""
        guard bonus != originalBonus || note != originalNote else { return nil }
        return PayrollBonusUpdate(personID: id, bonus: bonus, bonusNote: note, penaltyDeductions: draft.penalty)
    }
}
