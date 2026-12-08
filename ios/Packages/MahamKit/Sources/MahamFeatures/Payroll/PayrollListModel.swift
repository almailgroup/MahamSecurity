import Foundation
import Observation
import MahamCore

/// What a row of the payroll list offers, in the Flutter card's order.
public enum PayrollRowAction: String, Sendable, Hashable, CaseIterable, Identifiable {
    case bankDetails
    case history
    case edit
    case payslips

    public var id: String { rawValue }
}

/// One line of the bank details dialog.
public struct PayrollBankLine: Sendable, Hashable, Identifiable {
    public let title: LKey
    /// "-" when the server sent nothing.
    public let value: String

    public var id: LKey { title }
}

/// What one person's card of the payroll list shows (Flutter `PayrollListItemView`).
public struct PayrollSettingCard: Sendable, Hashable, Identifiable {
    public let id: String
    public let name: String
    public let email: String?
    public let profileImage: String?
    /// `toAmountString` of the basic, gross and net wage; nil for a wage never set.
    public let basicWage: String?
    public let grossWage: String?
    public let netWage: String?
    public let actions: [PayrollRowAction]
    public let bankLines: [PayrollBankLine]
}

/// "Payroll List" (Flutter `PayrollListScreen`): the wage and bank settings of the
/// company's employees or site supervisors, searched by name. A card opens the person's
/// bank details, wage history, the wage form and their payslips; the toolbar opens the
/// month dashboard.
@MainActor
@Observable
public final class PayrollListModel {
    public let list: PagedList<PayrollSetting>
    public private(set) var workforce: Workforce = .employees

    @ObservationIgnored private var seenRevision: Int
    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let changes: PayrollChangeLog
    @ObservationIgnored private let criteria: SharedValue<Criteria>
    @ObservationIgnored private let searchField: ListSearch

    struct Criteria: Sendable {
        var search: String?
        var workforce: Workforce
    }

    public init(
        session: SessionStore,
        navigation: NavigationState,
        payroll: any PayrollRepository,
        changes: PayrollChangeLog,
        timekeeper: Timekeeper = .system
    ) {
        self.session = session
        self.navigation = navigation
        self.changes = changes
        self.seenRevision = changes.revision
        let criteria = SharedValue(Criteria(search: nil, workforce: .employees))
        self.criteria = criteria
        // The Flutter list trims and lower-cases what is typed.
        self.searchField = ListSearch(sleep: timekeeper.sleep) { text in
            text.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        }
        self.list = PagedList<PayrollSetting> { page, limit in
            let current = criteria.current
            let answer = try await payroll.settings(search: current.search, workforce: current.workforce, page: page, limit: limit)
            return Page(items: answer.settings, total: answer.total)
        }
    }

    // MARK: Who sees what

    public var canView: Bool { session.access.allows(PayrollRules.list) }

    /// The month dashboard ("Manage payslips").
    public var canManagePayslips: Bool { session.access.allows(PayrollRules.manage) }

    // MARK: Loading

    public func start() async {
        guard canView else { return }
        await list.loadIfNeeded()
    }

    /// Call when the screen comes back to the front: the list loads again after wages were
    /// saved above it.
    public func reappeared() async {
        guard canView, changes.revision != seenRevision else { return }
        seenRevision = changes.revision
        await list.refresh()
    }

    public func refresh() async {
        guard canView else { return }
        await list.refresh()
    }

    public func search(_ text: String) async {
        guard canView, let query = await searchField.settle(text) else { return }
        criteria.current.search = query.isEmpty ? nil : query
        await list.reload()
    }

    public func select(_ workforce: Workforce) async {
        guard canView, workforce != self.workforce else { return }
        self.workforce = workforce
        criteria.current.workforce = workforce
        await list.reload()
    }

    // MARK: Cards

    public func card(for setting: PayrollSetting) -> PayrollSettingCard {
        let bank = setting.bank
        return PayrollSettingCard(
            id: setting.id,
            name: EmployeeText.filled(setting.person?.name) ?? "",
            email: EmployeeText.filled(setting.person?.email),
            profileImage: EmployeeText.filled(setting.person?.profileImage),
            basicWage: setting.basicWage.map(PayrollAmountText.amount),
            grossWage: setting.grossWage.map(PayrollAmountText.amount),
            netWage: setting.netWage.map(PayrollAmountText.amount),
            actions: actions(for: setting),
            bankLines: [
                PayrollBankLine(title: .bankName, value: PayrollText.orDash(bank?.bankName)),
                PayrollBankLine(title: .accountNumber, value: PayrollText.orDash(bank?.accountNumber)),
                PayrollBankLine(title: .accountHolderName, value: PayrollText.orDash(bank?.accountHolderName)),
                PayrollBankLine(title: .swiftCode, value: PayrollText.orDash(bank?.swiftCode)),
            ]
        )
    }

    /// Bank details open only when the person has some. A deleted person's wages can still
    /// change until every month of theirs was paid; a person who left before joining has
    /// none to change.
    func actions(for setting: PayrollSetting) -> [PayrollRowAction] {
        let access = session.access
        var actions: [PayrollRowAction] = setting.bank == nil ? [] : [.bankDetails]
        if access.allows(PayrollRules.history), setting.personID != nil {
            actions.append(.history)
        }
        if access.allows(PayrollRules.update), Self.isEditable(setting) {
            actions.append(.edit)
        }
        if access.allows(PayrollRules.payslips), setting.personID != nil {
            actions.append(.payslips)
        }
        return actions
    }

    nonisolated static func isEditable(_ setting: PayrollSetting) -> Bool {
        let isDeleted = setting.person?.isDeleted == 1
        let isFullyPaid = setting.isReleasedAllMonthSalary ?? false
        let hasValidPeriod = setting.hasValidWorkPeriod ?? false
        return (!isDeleted || !isFullyPaid) && hasValidPeriod
    }

    // MARK: Opening

    public func perform(_ action: PayrollRowAction, on setting: PayrollSetting) {
        guard actions(for: setting).contains(action) else { return }
        switch action {
        case .bankDetails:
            return
        case .history:
            guard let personID = setting.personID else { return }
            navigation.push(.employeePayrollHistory(employeeID: personID))
        case .edit:
            var edited = setting
            // An old record without its own type belongs to the tab it is listed under.
            if edited.employeeUserType == nil {
                edited.employeeUserType = workforce.rawValue
            }
            navigation.push(.payrollSettingForm(edited))
        case .payslips:
            guard let personID = setting.personID else { return }
            navigation.push(.payrollPayslips(PayrollPayslipArguments(personID: personID, workforce: workforce)))
        }
    }

    public func openManagePayslips() {
        guard canManagePayslips else { return }
        navigation.push(.managePayslips(workforce))
    }
}
