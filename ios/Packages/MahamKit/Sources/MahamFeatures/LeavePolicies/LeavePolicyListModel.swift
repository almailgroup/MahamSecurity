import Foundation
import Observation
import MahamCore

/// A policy as its card in the list shows it.
public struct LeavePolicyCard: Sendable, Hashable, Identifiable {
    public let id: String
    public let number: String
    public let name: String
    public let yearTitle: LKey?
    public let audienceTitle: LKey
    public let totalDays: String
    /// The financial year's first day; nil for other years.
    public let startDate: String?
}

/// "Leave Policy" under the profile menu (Flutter `LeavePolicyView`): the company's leave
/// policies, newest first, searched by name and filtered by leave year. A card opens the
/// policy; "Add" creates one, for those who may change policies.
@MainActor
@Observable
public final class LeavePolicyListModel {
    /// The leave year filter's choices: all, then each year.
    public static let yearFilters: [LeaveYearType?] = [nil] + LeaveYearType.allCases.map { Optional($0) }

    public let list: PagedList<CompanyLeavePolicy>
    public private(set) var yearFilter: LeaveYearType?

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let changes: LeavePolicyChangeLog
    @ObservationIgnored private let criteria: SharedValue<CompanyLeavePolicyQuery>
    @ObservationIgnored private let searchField: ListSearch
    @ObservationIgnored private var seenRevision: Int

    public init(
        session: SessionStore,
        navigation: NavigationState,
        policies: any CompanyLeavePolicyRepository,
        changes: LeavePolicyChangeLog,
        timekeeper: Timekeeper = .system
    ) {
        self.session = session
        self.navigation = navigation
        self.changes = changes
        self.seenRevision = changes.revision
        let criteria = SharedValue(CompanyLeavePolicyQuery())
        // The year type chosen last in this session.
        let rememberedYear: LeaveYearType? = session.filterMemory.recall(LeaveYearType?.self, in: LeavePolicyListModel.self) ?? nil
        criteria.current.yearType = rememberedYear
        self.yearFilter = rememberedYear
        self.criteria = criteria
        self.searchField = ListSearch(sleep: timekeeper.sleep)
        self.list = PagedList<CompanyLeavePolicy> { page, limit in
            let answer = try await policies.policies(criteria.current, page: page, limit: limit)
            return Page(items: answer.policies, total: answer.total)
        }
    }

    public var canView: Bool { session.access.allows(LeavePolicyRules.view) }

    public var canManage: Bool { session.access.allows(LeavePolicyRules.manage) }

    /// Under the empty title, for those who only read: the company added none. Those who
    /// manage policies get "Add Leave Policy" in the empty list itself, not words pointing
    /// to a button elsewhere.
    public var emptyMessage: LKey? {
        canManage ? nil : .companyHasNotAddedLeavePolicyYet
    }

    public func start() async {
        guard canView else { return }
        await list.loadIfNeeded()
    }

    /// Call when the screen comes back to the front: the list loads again after a save.
    public func reappeared() async {
        guard canView, changes.revision != seenRevision else { return }
        seenRevision = changes.revision
        await list.refresh()
    }

    public func refresh() async {
        guard canView else { return }
        await list.refresh()
    }

    /// Searches once the typing settles, as the Flutter list waits half a second.
    public func search(_ text: String) async {
        guard canView, let query = await searchField.settle(text) else { return }
        criteria.current.search = query.isEmpty ? nil : query
        await list.reload()
    }

    public func filter(by yearType: LeaveYearType?) async {
        guard canView, yearType != yearFilter else { return }
        yearFilter = yearType
        session.filterMemory.remember(yearType, in: LeavePolicyListModel.self, unfiltered: nil)
        criteria.current.yearType = yearType
        await list.reload()
    }

    public func card(for policy: CompanyLeavePolicy) -> LeavePolicyCard {
        let index = list.items.firstIndex { $0.id == policy.id } ?? 0
        return Self.card(for: policy, at: index)
    }

    nonisolated static func card(for policy: CompanyLeavePolicy, at index: Int) -> LeavePolicyCard {
        LeavePolicyCard(
            id: policy.id,
            number: "#\(index + 1)",
            name: policy.policyName,
            yearTitle: policy.yearType?.title,
            audienceTitle: policy.audience.title,
            totalDays: String(policy.totalDays),
            startDate: LeavePolicyText.startDate(policy.financialYearStart)
        )
    }

    public func open(_ policy: CompanyLeavePolicy) {
        guard canView else { return }
        navigation.push(.leavePolicyDetails(policy))
    }

    public func add() {
        guard canManage else { return }
        navigation.push(.leavePolicyForm)
    }
}
