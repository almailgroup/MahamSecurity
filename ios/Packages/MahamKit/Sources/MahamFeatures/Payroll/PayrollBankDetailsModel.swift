import Foundation
import Observation
import MahamCore

/// The fields of one person's bank details, in the Flutter card's order.
public enum PayrollBankField: String, Sendable, Hashable, CaseIterable, Identifiable {
    case accountHolderName
    case accountNumber
    case bankName
    case swiftCode

    public var id: String { rawValue }

    public var title: LKey {
        switch self {
        case .accountHolderName: return .accountHolderName
        case .accountNumber: return .accountNumber
        case .bankName: return .bankName
        case .swiftCode: return .swiftCode
        }
    }

    public var hint: LKey {
        switch self {
        case .accountHolderName: return .enterAccountHolderName
        case .accountNumber: return .enterAccountNumber
        case .bankName: return .enterBankName
        case .swiftCode: return .enterSwiftCode
        }
    }

    /// The most characters the field takes.
    public var maxLength: Int {
        switch self {
        case .accountHolderName, .bankName: return 55
        case .accountNumber: return 30
        case .swiftCode: return 16
        }
    }

    /// The fewest characters the trimmed text must have.
    var minLength: Int {
        switch self {
        case .accountHolderName, .bankName: return 2
        case .accountNumber: return 16
        case .swiftCode: return 8
        }
    }

    var requiredMessage: LKey {
        switch self {
        case .accountHolderName: return .pleaseEnterAccountHolderName
        case .accountNumber: return .pleaseEnterBankAccountNumber
        case .bankName: return .pleaseEnterBankName
        case .swiftCode: return .pleaseEnterSwiftCode
        }
    }

    var minMessage: LKey {
        switch self {
        case .accountHolderName: return .accountHolderNameMin
        case .accountNumber: return .accountNumberMin
        case .bankName: return .bankNameMin
        case .swiftCode: return .swiftCodeMin
        }
    }

    var maxMessage: LKey {
        switch self {
        case .accountHolderName: return .accountHolderNameMax
        case .accountNumber: return .accountNumberMax
        case .bankName: return .bankNameMax
        case .swiftCode: return .swiftCodeMax
        }
    }

    /// The holder's name takes what a person's name may hold (`InputFilter.personName`);
    /// the others Latin letters, digits and spaces.
    func filter(_ text: String) -> String {
        if self == .accountHolderName {
            return String(String.UnicodeScalarView(InputFilter.personName(text).unicodeScalars.prefix(maxLength)))
        }
        var kept = String.UnicodeScalarView()
        for scalar in text.unicodeScalars where kept.count < maxLength {
            let value = scalar.value
            let isLetter = (65...90).contains(value) || (97...122).contains(value)
            let isDigit = (48...57).contains(value)
            if isLetter || isDigit || scalar == " " {
                kept.append(scalar)
            }
        }
        return String(kept)
    }

    /// Required, then the shortest, then the longest length, on the trimmed text; then the
    /// holder's name as a person's name.
    func error(for text: String) -> DisplayText? {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed.isEmpty { return .key(requiredMessage) }
        if trimmed.count < minLength { return .key(minMessage) }
        if trimmed.count > maxLength { return .key(maxMessage) }
        return self == .accountHolderName ? PayrollRules.accountHolderNameError(trimmed) : nil
    }
}

/// What one person's card of the month's people shows.
public struct PayrollPersonCard: Sendable, Hashable, Identifiable {
    public let id: String
    public let name: String
    public let email: String
    public let profileImage: String?
    /// "Employee" or "Site Supervisor"; nil for another user type.
    public let typeTitle: LKey?
    /// A released payslip's row is shown muted and cannot be chosen.
    public let isReleased: Bool
}

extension PayrollPerson {
    var card: PayrollPersonCard {
        let typeTitle: LKey?
        switch userType {
        case Workforce.siteSupervisors.rawValue: typeTitle = .siteSupervisor
        case Workforce.employees.rawValue: typeTitle = .employee
        default: typeTitle = nil
        }
        return PayrollPersonCard(
            id: id,
            name: name ?? "",
            email: email ?? "",
            profileImage: EmployeeText.filled(profileImage),
            typeTitle: typeTitle,
            isReleased: isPayslipReleased
        )
    }
}

/// The people of a payroll month (`GET /payroll/guard-list`), searched by name, as the
/// bank details and bonus editors list them.
@MainActor
func makePayrollPeopleList(
    period: PayrollMonth,
    payroll: any PayrollRepository,
    search: SharedValue<String?>
) -> PagedList<PayrollPerson> {
    PagedList<PayrollPerson> { page, limit in
        let answer = try await payroll.people(
            month: period.month,
            year: period.year,
            search: search.current,
            workforce: period.workforce,
            page: page,
            limit: limit
        )
        return Page(items: answer.people, total: answer.total)
    }
}

/// "Bank Details" of a payroll month (Flutter `BankBonusOvertimeScreen` for bank details):
/// the month's people with their bank account. People whose payslip is not released yet
/// can be chosen, their details changed and saved together.
@MainActor
@Observable
public final class PayrollBankDetailsModel {
    public let period: PayrollMonth
    public let list: PagedList<PayrollPerson>
    public private(set) var selectedIDs: Set<String> = []
    public private(set) var isSaving = false
    /// The row the screen should bring into view, such as the first one with a mistake.
    public private(set) var focusedID: String?
    /// Counts the taps on "Save" that found a mistake, by row, so that each one is felt.
    public private(set) var check = FormCheck<String>()
    private var drafts: [String: [PayrollBankField: String]] = [:]
    private var checkedIDs: Set<String> = []

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let payroll: any PayrollRepository
    @ObservationIgnored private let changes: PayrollChangeLog
    @ObservationIgnored private let searchText: SharedValue<String?>
    @ObservationIgnored private let searchField: ListSearch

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
    }

    public func search(_ text: String) async {
        guard canUse, let query = await searchField.settle(text) else { return }
        searchText.current = query.isEmpty ? nil : query
        await list.reload()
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

    /// Choosing a person starts their draft from the details they have.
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
            focusedID = nil
        } else {
            rows.forEach(select)
        }
    }

    private func select(_ person: PayrollPerson) {
        selectedIDs.insert(person.id)
        if drafts[person.id] == nil {
            let bank = person.bank
            func trimmed(_ text: String?) -> String { (text ?? "").trimmingCharacters(in: .whitespacesAndNewlines) }
            drafts[person.id] = [
                .accountHolderName: trimmed(bank?.accountHolderName),
                .accountNumber: trimmed(bank?.accountNumber),
                .bankName: trimmed(bank?.bankName),
                .swiftCode: trimmed(bank?.swiftCode),
            ]
        }
    }

    private func deselect(_ id: String) {
        selectedIDs.remove(id)
        drafts[id] = nil
        checkedIDs.remove(id)
        if focusedID == id { focusedID = nil }
    }

    // MARK: Fields

    /// What a field shows: the draft of a chosen person, else the details they have.
    public func text(_ field: PayrollBankField, of person: PayrollPerson) -> String {
        if let draft = drafts[person.id] { return draft[field] ?? "" }
        let bank = person.bank
        switch field {
        case .accountHolderName: return bank?.accountHolderName ?? ""
        case .accountNumber: return bank?.accountNumber ?? ""
        case .bankName: return bank?.bankName ?? ""
        case .swiftCode: return bank?.swiftCode ?? ""
        }
    }

    /// Only a chosen person's fields can be typed in.
    public func setText(_ text: String, for field: PayrollBankField, of person: PayrollPerson) {
        guard selectedIDs.contains(person.id) else { return }
        drafts[person.id, default: [:]][field] = field.filter(text)
        if checkedIDs.contains(person.id), !hasError(person.id), focusedID == person.id {
            focusedID = nil
        }
    }

    /// Shown once a save found a mistake in the row, and kept up to date while typing.
    public func error(for field: PayrollBankField, of person: PayrollPerson) -> DisplayText? {
        guard checkedIDs.contains(person.id), let draft = drafts[person.id] else { return nil }
        return field.error(for: draft[field] ?? "")
    }

    private func hasError(_ id: String) -> Bool {
        guard let draft = drafts[id] else { return false }
        return PayrollBankField.allCases.contains { $0.error(for: draft[$0] ?? "") != nil }
    }

    // MARK: Saving

    public var canSave: Bool { canUse && !isSaving && !selectedIDs.isEmpty }

    /// Checks every chosen person; a mistake brings the first such row into view and
    /// nothing is sent.
    public func save() async {
        guard canSave else { return }
        let ordered = list.items.map(\.id).filter(selectedIDs.contains)
            + selectedIDs.subtracting(list.items.map(\.id)).sorted()
        let invalid = ordered.filter(hasError)
        guard check.attempt(invalid) else {
            checkedIDs = Set(invalid)
            focusedID = invalid.first
            return
        }
        let updates = ordered.compactMap { (id: String) -> PayrollBankUpdate? in
            guard let draft = drafts[id] else { return nil }
            func trimmed(_ field: PayrollBankField) -> String {
                (draft[field] ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
            }
            return PayrollBankUpdate(
                personID: id,
                accountNumber: trimmed(.accountNumber),
                accountHolderName: trimmed(.accountHolderName),
                bankName: trimmed(.bankName),
                swiftCode: trimmed(.swiftCode)
            )
        }
        isSaving = true
        defer { isSaving = false }
        do {
            try await payroll.updateBankDetails(month: period.month, year: period.year, updates)
            selectedIDs = []
            drafts = [:]
            checkedIDs = []
            focusedID = nil
            messages.showSuccess(.key(.bankDetailsUpdatedSuccessfully))
            changes.recordChange()
            await list.refresh()
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    /// The screen brought the row into view.
    public func focusHandled() {
        focusedID = nil
    }
}
