import Foundation
import Observation
import MahamCore

/// The leave type filter's status choice.
public enum LeaveTypeStatusFilter: Sendable, Hashable, CaseIterable, Identifiable {
    case all
    case active
    case inactive

    public var id: Self { self }

    public var title: LKey {
        switch self {
        case .all: return .all
        case .active: return .active
        case .inactive: return .inactive
        }
    }

    func matches(_ leaveType: CompanyLeaveType) -> Bool {
        switch self {
        case .all: return true
        case .active: return leaveType.isActive
        case .inactive: return !leaveType.isActive
        }
    }
}

/// The leave type filter's pay choice.
public enum LeaveTypePayFilter: Sendable, Hashable, CaseIterable, Identifiable {
    case all
    case paid
    case unpaid

    public var id: Self { self }

    public var title: LKey {
        switch self {
        case .all: return .all
        case .paid: return .paidLabel
        case .unpaid: return .unpaidLabel
        }
    }

    func matches(_ leaveType: CompanyLeaveType) -> Bool {
        switch self {
        case .all: return true
        case .paid: return leaveType.isPaid
        case .unpaid: return !leaveType.isPaid
        }
    }
}

/// One line of the policy's details card.
public struct LeavePolicyInfoRow: Sendable, Hashable, Identifiable {
    public let id: String
    public let title: LKey
    public let value: ComposedText
}

/// One figure of a leave type's card.
public struct LeaveTypeMetric: Sendable, Hashable, Identifiable {
    public let id: String
    public let title: LKey
    public let value: ComposedText
}

/// One notice rule as the card and the rules table show it.
public struct LeaveNoticeRuleRow: Sendable, Hashable, Identifiable {
    public let id: Int
    public let leaveDays: String
    public let applyBeforeDays: String

    /// "3d leave → 2d notice".
    public var label: DisplayText { .key(.leaveNoticeRuleValue, [leaveDays, applyBeforeDays]) }
}

/// A leave type as its card shows it.
public struct LeaveTypeCard: Sendable, Hashable, Identifiable {
    public let id: String
    public let name: String
    /// Nil when the type has no code.
    public let code: String?
    public let isPaid: Bool
    public let isActive: Bool
    public let metrics: [LeaveTypeMetric]
    public let noticeRules: [LeaveNoticeRuleRow]

    public var payTitle: LKey { isPaid ? .paidLabel : .unpaidLabel }
}

/// "Leave Policy Details" (Flutter `LeavePolicyDetailsView`): the policy's details and its
/// leave types, searched and filtered on the phone. Those who may change policies add
/// types, change them and turn them on or off; a policy's own details never change.
@MainActor
@Observable
public final class LeavePolicyDetailsModel {
    public let policy: CompanyLeavePolicy
    public private(set) var leaveTypes: [CompanyLeaveType] = []
    public private(set) var phase: LoadPhase = .idle
    public var searchText = ""
    public private(set) var statusFilter: LeaveTypeStatusFilter = .all
    public private(set) var payFilter: LeaveTypePayFilter = .all
    /// Types whose status is being changed.
    public private(set) var switchingIDs: Set<String> = []
    public private(set) var isSaving = false

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let policies: any CompanyLeavePolicyRepository
    @ObservationIgnored private let changes: LeavePolicyChangeLog
    @ObservationIgnored private var hasStarted = false

    public init(
        policy: CompanyLeavePolicy,
        session: SessionStore,
        messages: MessageCenter,
        policies: any CompanyLeavePolicyRepository,
        changes: LeavePolicyChangeLog
    ) {
        self.policy = policy
        self.session = session
        self.messages = messages
        self.policies = policies
        self.changes = changes
    }

    public var canView: Bool { session.access.allows(LeavePolicyRules.view) }

    public var canManage: Bool { session.access.allows(LeavePolicyRules.manage) }

    // MARK: Policy

    public var infoRows: [LeavePolicyInfoRow] {
        var rows = [
            LeavePolicyInfoRow(id: "name", title: .policyName, value: .verbatim(policy.policyName)),
            LeavePolicyInfoRow(id: "audience", title: .appliesTo, value: .key(policy.audience.title)),
            LeavePolicyInfoRow(id: "year", title: .leaveYearType, value: policy.yearType.map { .key($0.title) } ?? .verbatim("-")),
        ]
        if let start = LeavePolicyText.startDate(policy.financialYearStart) {
            rows.append(LeavePolicyInfoRow(id: "start", title: .startDate, value: .verbatim(start)))
        }
        rows.append(LeavePolicyInfoRow(
            id: "types",
            title: .totalLeaveTypes,
            value: .verbatim(phase.isLoading ? "..." : String(leaveTypes.count))
        ))
        rows.append(LeavePolicyInfoRow(id: "days", title: .totalLeave, value: .verbatim(String(policy.totalDays))))
        return rows
    }

    /// "Leave types in this policy (4)", counting every type whatever the filters.
    public var leaveTypesTitle: ComposedText {
        .joined([.key(.leaveTypesInThisPolicy), .verbatim(" (\(leaveTypes.count))")])
    }

    // MARK: Search and filters

    /// The types whose name or code holds the search and that pass both filters.
    public var visibleTypes: [CompanyLeaveType] {
        let query = searchText.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        return leaveTypes.filter { type in
            let matchesSearch = query.isEmpty || type.name.lowercased().contains(query) || type.code.lowercased().contains(query)
            return matchesSearch && statusFilter.matches(type) && payFilter.matches(type)
        }
    }

    public var hasFilters: Bool { statusFilter != .all || payFilter != .all }

    public func applyFilters(status: LeaveTypeStatusFilter, pay: LeaveTypePayFilter) {
        statusFilter = status
        payFilter = pay
    }

    public func clearFilters() {
        applyFilters(status: .all, pay: .all)
    }

    public func card(for leaveType: CompanyLeaveType) -> LeaveTypeCard {
        Self.card(for: leaveType)
    }

    nonisolated static func card(for leaveType: CompanyLeaveType) -> LeaveTypeCard {
        let code = leaveType.code.trimmingCharacters(in: .whitespacesAndNewlines)
        return LeaveTypeCard(
            id: leaveType.id,
            name: leaveType.name,
            code: code.isEmpty ? nil : leaveType.code,
            isPaid: leaveType.isPaid,
            isActive: leaveType.isActive,
            metrics: [
                LeaveTypeMetric(id: "perYear", title: .daysPerYear, value: .verbatim(String(leaveType.daysPerYear))),
                LeaveTypeMetric(id: "eligible", title: .eligibleAfter, value: days(leaveType.eligibleAfterDays)),
                LeaveTypeMetric(id: "carry", title: .carryForward, value: days(leaveType.carryForwardDays)),
                LeaveTypeMetric(id: "medical", title: .medicalDoc, value: .key(leaveType.medicalDocumentRequired ? .yesLabel : .noLabel)),
                LeaveTypeMetric(id: "notice", title: .advanceNotice, value: .key(leaveType.advanceNoticeRequired ? .yesLabel : .noLabel)),
            ],
            noticeRules: leaveType.noticeRules.enumerated().map { index, rule in
                LeaveNoticeRuleRow(
                    id: index,
                    leaveDays: MyLeavePolicyModel.number(rule.leaveDays),
                    applyBeforeDays: String(rule.applyBeforeDays)
                )
            }
        )
    }

    /// "90 days".
    private nonisolated static func days(_ count: Int) -> ComposedText {
        .joined([.verbatim("\(count) "), .key(.days)])
    }

    // MARK: Loading

    public func start() async {
        guard canView, !hasStarted else { return }
        hasStarted = true
        await load()
    }

    public func load() async {
        guard canView else { return }
        phase = .loading
        do {
            leaveTypes = try await policies.leaveTypes(policyID: policy.id)
            phase = .loaded
        } catch {
            if error is CancellationError || (error as? APIError) == .cancelled {
                phase = leaveTypes.isEmpty ? .idle : .loaded
                hasStarted = !leaveTypes.isEmpty
                return
            }
            phase = .failed(((error as? APIError) ?? .transport(String(describing: type(of: error)))).summary)
        }
    }

    public func refresh() async {
        await load()
    }

    // MARK: Changing types

    /// Turns a type on or off. The card changes once the server agrees.
    public func toggleStatus(of id: String) async {
        guard canManage, !switchingIDs.contains(id), leaveTypes.contains(where: { $0.id == id }) else { return }
        switchingIDs.insert(id)
        defer { switchingIDs.remove(id) }
        do {
            try await policies.toggleLeaveTypeStatus(id: id)
            if let index = leaveTypes.firstIndex(where: { $0.id == id }) {
                leaveTypes[index].isActive.toggle()
            }
            changes.recordChange()
            messages.showSuccess(.key(.leaveTypeStatusUpdated))
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    /// The form for a new type.
    public func makeAddForm() -> LeaveTypeFormModel {
        LeaveTypeFormModel()
    }

    /// The form for a stored type.
    public func makeEditForm(for leaveType: CompanyLeaveType) -> LeaveTypeFormModel {
        LeaveTypeFormModel(leaveType: leaveType)
    }

    /// Saves a type the add form finished, then reads the types again.
    public func add(_ leaveType: CompanyLeaveType) async {
        guard canManage, !isSaving else { return }
        isSaving = true
        defer { isSaving = false }
        do {
            try await policies.addLeaveType(leaveType.draft(), policyID: policy.id)
            changes.recordChange()
            await load()
            messages.showSuccess(.key(.leaveTypeStatusUpdated))
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    /// Saves a type the edit form finished, then reads the types again. Nothing is sent
    /// when nothing changed, though the screen still says the type was saved, as the
    /// Flutter screen does.
    public func update(_ leaveType: CompanyLeaveType) async {
        guard canManage, !isSaving, let original = leaveTypes.first(where: { $0.id == leaveType.id }) else { return }
        guard !original.hasSameDetails(as: leaveType) else {
            messages.showSuccess(.key(.leaveTypeStatusUpdated))
            return
        }
        isSaving = true
        defer { isSaving = false }
        do {
            try await policies.updateLeaveType(leaveType.draft(storedID: original.id), id: original.id)
            changes.recordChange()
            await load()
            messages.showSuccess(.key(.leaveTypeStatusUpdated))
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}
