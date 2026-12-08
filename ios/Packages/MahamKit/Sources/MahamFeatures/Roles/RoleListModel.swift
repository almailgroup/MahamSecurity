import Foundation
import Observation
import MahamCore

/// What a role row offers, in the Flutter row's order.
public enum RoleAction: String, Sendable, Hashable, CaseIterable, Identifiable {
    case toggleStatus
    case edit
    case delete

    public var id: String { rawValue }
}

/// "Role List" (Flutter `RoleListView`): the company's roles, searched and filtered by
/// status. The role the signed-in staff member holds offers no action.
@MainActor
@Observable
public final class RoleListModel {
    public let list: PagedList<CompanyRole>
    public private(set) var status: ActiveStatusFilter = .all
    /// The role an action is under way for.
    public private(set) var busyRoleID: String?

    @ObservationIgnored private var seenRevision: Int
    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let roles: any RoleRepository
    @ObservationIgnored private let changes: RoleChangeLog
    @ObservationIgnored private let criteria: SharedValue<CompanyRoleQuery>
    @ObservationIgnored private let searchField: ListSearch

    public init(
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        roles: any RoleRepository,
        changes: RoleChangeLog,
        timekeeper: Timekeeper = .system
    ) {
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.roles = roles
        self.changes = changes
        self.seenRevision = changes.revision
        let criteria = SharedValue(CompanyRoleQuery())
        // The status chosen last in this session.
        let rememberedStatus = session.filterMemory.recall(ActiveStatusFilter.self, in: RoleListModel.self) ?? .all
        criteria.current.status = rememberedStatus.activeStatus
        self.status = rememberedStatus
        self.criteria = criteria
        // The Flutter list trims and lower-cases what is typed.
        self.searchField = ListSearch(sleep: timekeeper.sleep) { text in
            text.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        }
        self.list = PagedList<CompanyRole> { page, limit in
            let answer = try await roles.roles(criteria.current, page: page, limit: limit)
            return Page(items: answer.roles, total: answer.total)
        }
    }

    // MARK: Who sees what

    public var canView: Bool { session.access.allows(RoleRules.roleList) }

    public var canAdd: Bool { session.access.allows(RoleRules.roleAdd) }

    public var isFilterApplied: Bool { status != .all }

    /// The role the signed-in staff member holds; the owner holds none.
    private func isOwnRole(_ role: CompanyRole) -> Bool {
        guard let own = session.user?.roleID, !own.isEmpty else { return false }
        return own == role.id
    }

    public func actions(for role: CompanyRole) -> [RoleAction] {
        guard !isOwnRole(role) else { return [] }
        let access = session.access
        var actions: [RoleAction] = []
        if access.allows(RoleRules.roleUpdate) {
            actions.append(.toggleStatus)
            actions.append(.edit)
        }
        if access.allows(RoleRules.roleDelete) {
            actions.append(.delete)
        }
        return actions
    }

    // MARK: Loading

    public func start() async {
        guard canView else { return }
        await list.loadIfNeeded()
    }

    /// Call when the screen comes back to the front: the list loads again after a role was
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

    public func apply(_ status: ActiveStatusFilter) async {
        guard canView else { return }
        self.status = status
        session.filterMemory.remember(status, in: RoleListModel.self, unfiltered: .all)
        criteria.current.status = status.activeStatus
        await list.reload()
    }

    public func clearFilters() async {
        await apply(.all)
    }

    // MARK: Questions

    public func question(for action: RoleAction, on role: CompanyRole) -> EmployeeQuestion? {
        switch action {
        case .toggleStatus:
            let isActive = role.isActiveStatus
            return EmployeeQuestion(
                title: .key(isActive ? .inactiveRole : .activeRole),
                message: .key(isActive ? .inactiveRoleDesc : .activeRoleDesc),
                confirmTitle: isActive ? .inActive : .active,
                isDestructive: isActive
            )
        case .delete:
            return EmployeeQuestion(title: .key(.delete), message: .key(.deleteDesc), confirmTitle: .delete, isDestructive: true)
        case .edit:
            return nil
        }
    }

    // MARK: Opening

    public func add() {
        guard canAdd else { return }
        navigation.push(.roleForm(.add))
    }

    public func edit(_ role: CompanyRole) {
        guard actions(for: role).contains(.edit) else { return }
        navigation.push(.roleForm(.edit(role)))
    }

    // MARK: Actions

    /// Runs an action the user confirmed.
    public func perform(_ action: RoleAction, on role: CompanyRole) async {
        guard busyRoleID == nil, actions(for: role).contains(action) else { return }
        busyRoleID = role.id
        defer { busyRoleID = nil }
        do {
            switch action {
            case .toggleStatus:
                try await roles.toggleRoleStatus(id: role.id)
                var updated = role
                updated.status = role.isActiveStatus ? 2 : 1
                list.update(updated)
            case .delete:
                try await roles.deleteRole(id: role.id)
                list.remove(id: role.id)
                messages.showSuccess(.key(.roleDeletedSuccessfully))
            case .edit:
                return
            }
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}
