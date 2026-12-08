import Foundation
import Observation
import MahamCore

/// The filters of the company's policy list.
public struct PolicyFilters: Sendable, Hashable {
    /// Nil for every audience.
    public var audience: PolicyAudience?
    /// `Policy.activeStatus` or `Policy.inactiveStatus`; nil for both.
    public var status: Int?

    public init(audience: PolicyAudience? = nil, status: Int? = nil) {
        self.audience = audience
        self.status = status
    }

    public var isApplied: Bool { audience != nil || status != nil }

    /// The status choices of the filter sheet, after "All".
    public static let statuses: [Int] = [Policy.activeStatus, Policy.inactiveStatus]

    public static func title(ofStatus status: Int) -> LKey {
        status == Policy.activeStatus ? .active : .inActive
    }
}

/// The company's own policies ("Create Policy" under Settings > Policy, and the "policy
/// posted" notification of the owner and its staff): a paged list to search and filter,
/// where policies are added, edited, switched on or off and deleted, each as the role's
/// permissions allow.
@MainActor
@Observable
public final class CompanyPolicyModel {
    public let list: PagedList<PolicyEntry>
    public private(set) var filters = PolicyFilters()
    /// The policy whose status change or deletion is under way.
    public private(set) var busyPolicyID: String?

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let policies: any PolicyRepository
    @ObservationIgnored private let changes: PolicyChangeLog
    @ObservationIgnored private let configuration: AppConfiguration?
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private let criteria: SharedValue<PolicyListQuery>
    @ObservationIgnored private let searchField: ListSearch
    @ObservationIgnored private var seenRevision: Int

    public init(
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        policies: any PolicyRepository,
        changes: PolicyChangeLog,
        configuration: AppConfiguration? = nil,
        timekeeper: Timekeeper = .system
    ) {
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.policies = policies
        self.changes = changes
        self.configuration = configuration
        self.timekeeper = timekeeper
        self.seenRevision = changes.revision
        let criteria = SharedValue(PolicyListQuery(scope: .created))
        let remembered = session.filterMemory.recall(PolicyFilters.self, in: CompanyPolicyModel.self) ?? PolicyFilters()
        criteria.current.audience = remembered.audience
        criteria.current.status = remembered.status
        self.filters = remembered
        self.criteria = criteria
        self.searchField = ListSearch(sleep: timekeeper.sleep) { text in
            PolicySearch.normalize(text, lowercased: true)
        }
        self.list = PagedList<PolicyEntry> { page, limit in
            let answer = try await policies.policies(criteria.current, page: page, limit: limit)
            let entries = answer.policies.enumerated().map { index, policy in
                PolicyEntry(id: policy.id ?? "page-\(page)-\(index)", policy: policy)
            }
            return Page(items: entries, total: answer.total)
        }
    }

    public var clock: CompanyClock {
        session.companyClock(now: timekeeper.now)
    }

    // MARK: Who sees what

    public var canView: Bool { PolicyAccess.canManage(session.access) }
    public var canAdd: Bool { PolicyAccess.canAdd(session.access) }
    public var canEdit: Bool { PolicyAccess.canEdit(session.access) }
    public var canDelete: Bool { PolicyAccess.canDelete(session.access) }
    public var canChangeStatus: Bool { PolicyAccess.canChangeStatus(session.access) }

    public var isFilterApplied: Bool { filters.isApplied }

    // MARK: Loading

    /// The first load. Without the permission nothing is asked for.
    public func start() async {
        guard canView else { return }
        await list.loadIfNeeded()
    }

    /// Call when the screen comes back to the front: a policy saved on the form makes the
    /// list load again.
    public func reappeared() async {
        guard canView, changes.revision != seenRevision else { return }
        seenRevision = changes.revision
        await list.refresh()
    }

    /// Call with every change of the search text; the list loads again once typing stops.
    public func search(_ text: String) async {
        guard canView, let query = await searchField.settle(text) else { return }
        criteria.current.search = query
        await list.reload()
    }

    public func apply(_ filters: PolicyFilters) async {
        self.filters = filters
        session.filterMemory.remember(filters, in: CompanyPolicyModel.self, unfiltered: PolicyFilters())
        criteria.current.audience = filters.audience
        criteria.current.status = filters.status
        await list.reload()
    }

    public func clearFilters() async {
        await apply(PolicyFilters())
    }

    // MARK: Rows

    public func card(for entry: PolicyEntry, language: AppLanguage) -> PolicyCard {
        PolicyCard(policy: entry.policy, language: language, clock: clock)
    }

    public func details(for entry: PolicyEntry, language: AppLanguage) -> PolicyDetails {
        PolicyDetails(policy: entry.policy, appLanguage: language, clock: clock, configuration: configuration)
    }

    // MARK: Actions

    public func add() {
        guard canAdd else { return }
        navigation.push(.policyForm(nil))
    }

    public func edit(_ entry: PolicyEntry) {
        guard canEdit else { return }
        navigation.push(.policyForm(entry.policy))
    }

    /// Switches an active policy off, or an inactive one on, after the user confirmed.
    public func toggleStatus(of entry: PolicyEntry) async {
        guard canChangeStatus, busyPolicyID == nil, let id = entry.policy.id else { return }
        busyPolicyID = id
        defer { busyPolicyID = nil }
        do {
            try await policies.togglePolicyStatus(id: id)
            var changed = entry
            changed.policy.status = entry.policy.isActive ? Policy.inactiveStatus : Policy.activeStatus
            list.update(changed)
            messages.showSuccess(.key(.statusChanged))
        } catch {
            report(error)
        }
    }

    /// Deletes a policy after the user confirmed.
    public func delete(_ entry: PolicyEntry) async {
        guard canDelete, busyPolicyID == nil, let id = entry.policy.id else { return }
        busyPolicyID = id
        defer { busyPolicyID = nil }
        do {
            try await policies.deletePolicy(id: id)
            list.remove(id: entry.id)
            messages.showSuccess(.key(.deletedSuccessfully))
        } catch {
            report(error)
        }
    }

    private func report(_ error: any Error) {
        if error is CancellationError { return }
        messages.showError((error as? APIError) ?? .transport(String(describing: type(of: error))))
    }
}
