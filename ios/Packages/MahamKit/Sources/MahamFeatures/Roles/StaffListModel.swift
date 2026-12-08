import Foundation
import Observation
import MahamCore

/// What a staff card offers, in the Flutter card's order.
public enum StaffAction: String, Sendable, Hashable, CaseIterable, Identifiable {
    case toggleStatus
    case edit
    case changePassword
    case delete

    public var id: String { rawValue }
}

/// What one staff card shows (Flutter `SupervisorListItemView`).
public struct StaffCard: Sendable, Hashable, Identifiable {
    public let id: String
    public let name: String
    public let imagePath: String?
    public let isActive: Bool
    public let mobile: String?
    public let email: String?
    public let roleName: String?
    public let actions: [StaffAction]

    public var statusTitle: LKey { isActive ? .active : .inactive }

    /// The switch offers the other status.
    public var toggleTitle: LKey { isActive ? .inActive : .active }
}

/// "Member List" (Flutter `SupervisorListScreen`): the company's staff accounts, searched
/// and filtered by status, with the actions the role allows on each card.
@MainActor
@Observable
public final class StaffListModel {
    public let list: PagedList<StaffMember>
    public private(set) var status: ActiveStatusFilter = .all
    /// The account an action is under way for.
    public private(set) var busyMemberID: String?
    /// The two-factor step before an account's password is set.
    public let passwordGate: AccountPasswordGate

    @ObservationIgnored private var seenRevision: Int
    @ObservationIgnored private var seenPasswordRevision: Int
    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let roles: any RoleRepository
    @ObservationIgnored private let changes: RoleChangeLog
    @ObservationIgnored private let passwordChanges: EmployeeChangeLog
    @ObservationIgnored private let criteria: SharedValue<StaffQuery>
    @ObservationIgnored private let searchField: ListSearch

    /// - Parameter passwordChanges: the log the password screen writes to.
    public init(
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        roles: any RoleRepository,
        users: any UserRepository,
        changes: RoleChangeLog,
        passwordChanges: EmployeeChangeLog,
        timekeeper: Timekeeper = .system
    ) {
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.roles = roles
        self.changes = changes
        self.passwordChanges = passwordChanges
        self.seenRevision = changes.revision
        self.seenPasswordRevision = passwordChanges.revision
        self.passwordGate = AccountPasswordGate(session: session, navigation: navigation, messages: messages, users: users)
        let criteria = SharedValue(StaffQuery())
        // The status chosen last in this session.
        let rememberedStatus = session.filterMemory.recall(ActiveStatusFilter.self, in: StaffListModel.self) ?? .all
        criteria.current.activeStatus = rememberedStatus.activeStatus
        self.status = rememberedStatus
        self.criteria = criteria
        // The Flutter list trims and lower-cases what is typed.
        self.searchField = ListSearch(sleep: timekeeper.sleep) { text in
            text.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        }
        self.list = PagedList<StaffMember> { page, limit in
            let answer = try await roles.staff(criteria.current, page: page, limit: limit)
            return Page(items: answer.members, total: answer.total)
        }
    }

    // MARK: Who sees what

    public var canView: Bool { session.access.allows(RoleRules.staffList) }

    public var canAdd: Bool { session.access.allows(RoleRules.staffAdd) }

    public var isFilterApplied: Bool { status != .all }

    func actions(for member: StaffMember) -> [StaffAction] {
        let access = session.access
        var actions: [StaffAction] = []
        if access.allows(RoleRules.staffUpdate) {
            actions.append(.toggleStatus)
            actions.append(.edit)
        }
        // Staff do not set their own password from here.
        let isSelf = session.accountType == .companyRole && session.user?.id == member.id
        if access.allows(RoleRules.staffChangePassword), !isSelf {
            actions.append(.changePassword)
        }
        if access.allows(RoleRules.staffDelete) {
            actions.append(.delete)
        }
        return actions
    }

    // MARK: Loading

    public func start() async {
        guard canView else { return }
        await list.loadIfNeeded()
    }

    /// Call when the screen comes back to the front: the list loads again after an account
    /// was saved or given a new password above it.
    public func reappeared() async {
        guard canView else { return }
        let moved = changes.revision != seenRevision || passwordChanges.revision != seenPasswordRevision
        guard moved else { return }
        seenRevision = changes.revision
        seenPasswordRevision = passwordChanges.revision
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
        session.filterMemory.remember(status, in: StaffListModel.self, unfiltered: .all)
        criteria.current.activeStatus = status.activeStatus
        await list.reload()
    }

    public func clearFilters() async {
        await apply(.all)
    }

    // MARK: Cards

    public func card(for member: StaffMember) -> StaffCard {
        StaffCard(
            id: member.id,
            name: EmployeeText.filled(member.name) ?? "-",
            imagePath: EmployeeText.filled(member.profileImage),
            isActive: member.isActiveStatus,
            mobile: EmployeeText.filled(member.mobile),
            email: EmployeeText.filled(member.email),
            roleName: EmployeeText.filled(member.roleName),
            actions: actions(for: member)
        )
    }

    // MARK: Questions

    public func question(for action: StaffAction, on member: StaffMember) -> EmployeeQuestion? {
        switch action {
        case .toggleStatus:
            let isActive = member.isActiveStatus
            return EmployeeQuestion(
                title: .key(isActive ? .inactiveSupervisor : .activeSupervisor),
                message: .format(.activeInactiveEmployeeDesc, [.key(isActive ? .inActiveThisSupervisor : .activeThisSupervisor)]),
                confirmTitle: isActive ? .inActive : .active,
                isDestructive: isActive
            )
        case .delete:
            return EmployeeQuestion(title: .key(.delete), message: .key(.deleteDesc), confirmTitle: .delete, isDestructive: true)
        case .edit, .changePassword:
            return nil
        }
    }

    // MARK: Opening

    public func add() {
        guard canAdd else { return }
        navigation.push(.staffForm(.add))
    }

    /// The actions that open something; the others ask first and then `perform`.
    public func open(_ action: StaffAction, for member: StaffMember) {
        guard actions(for: member).contains(action) else { return }
        switch action {
        case .edit:
            navigation.push(.staffForm(.edit(member)))
        case .changePassword:
            passwordGate.begin(AccountPasswordResetArguments(userID: member.id, name: member.name ?? ""))
        case .toggleStatus, .delete:
            return
        }
    }

    // MARK: Actions

    /// Runs an action the user confirmed.
    public func perform(_ action: StaffAction, on member: StaffMember) async {
        guard busyMemberID == nil, actions(for: member).contains(action) else { return }
        busyMemberID = member.id
        defer { busyMemberID = nil }
        do {
            switch action {
            case .toggleStatus:
                try await roles.toggleStaffStatus(id: member.id)
                var updated = member
                updated.isActive = member.isActiveStatus ? 2 : 1
                list.update(updated)
            case .delete:
                try await roles.deleteStaff(id: member.id)
                list.remove(id: member.id)
                messages.showSuccess(.key(.supervisorDeletedSuccessfully))
            case .edit, .changePassword:
                return
            }
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}
