import Foundation
import Observation
import MahamCore

/// What a row of the supervisor list offers, in the Flutter card's order.
public enum SiteSupervisorAction: String, Sendable, Hashable, CaseIterable, Identifiable {
    case toggleStatus
    case edit
    case changePassword
    case delete

    public var id: String { rawValue }
}

/// What one supervisor's card shows (Flutter `SiteSupervisorListItemView`).
public struct SiteSupervisorCard: Sendable, Hashable, Identifiable {
    public let id: String
    public let name: String
    public let imagePath: String?
    public let isActive: Bool
    public let supervisorNumber: String?
    public let mobile: String?
    public let email: String?
    /// The names of the supervisor's sites, joined.
    public let sites: String?
    public let actions: [SiteSupervisorAction]
    public let opensDetails: Bool

    public var statusTitle: LKey { isActive ? .active : .inactive }

    /// The switch offers the other status.
    public var toggleTitle: LKey { isActive ? .inActive : .active }
}

/// "Site Supervisor List" (Flutter `SiteSupervisorListScreen`): the company's supervisors,
/// searched and filtered by status, with the actions the role allows on each card.
@MainActor
@Observable
public final class SiteSupervisorListModel {
    public let list: PagedList<SiteSupervisor>
    public private(set) var status: ActiveStatusFilter = .all
    /// The supervisor an action is under way for.
    public private(set) var busySupervisorID: String?
    /// The two-factor step before a supervisor's password is set.
    public let passwordGate: AccountPasswordGate

    @ObservationIgnored private var hasStarted = false
    @ObservationIgnored private var seenRevision: Int
    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let supervisors: any SiteSupervisorRepository
    @ObservationIgnored private let changes: EmployeeChangeLog
    @ObservationIgnored private let criteria: SharedValue<SiteSupervisorQuery>
    @ObservationIgnored private let searchField: ListSearch

    /// - Parameter changes: the log every account form and the password screen write to;
    ///   the list loads again when it moved.
    public init(
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        supervisors: any SiteSupervisorRepository,
        users: any UserRepository,
        changes: EmployeeChangeLog,
        timekeeper: Timekeeper = .system
    ) {
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.supervisors = supervisors
        self.changes = changes
        self.seenRevision = changes.revision
        self.passwordGate = AccountPasswordGate(session: session, navigation: navigation, messages: messages, users: users)
        let criteria = SharedValue(SiteSupervisorQuery())
        // The status chosen last in this session.
        let rememberedStatus = session.filterMemory.recall(ActiveStatusFilter.self, in: SiteSupervisorListModel.self) ?? .all
        criteria.current.activeStatus = rememberedStatus.activeStatus
        self.status = rememberedStatus
        self.criteria = criteria
        // The Flutter list trims and lower-cases what is typed.
        self.searchField = ListSearch(sleep: timekeeper.sleep) { text in
            text.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        }
        self.list = PagedList<SiteSupervisor> { page, limit in
            let answer = try await supervisors.supervisors(criteria.current, page: page, limit: limit)
            return Page(items: answer.supervisors, total: answer.total)
        }
    }

    // MARK: Who sees what

    public var canView: Bool { session.access.allows(SiteSupervisorRules.list) }

    public var canAdd: Bool { session.access.allows(SiteSupervisorRules.add) }

    public var canViewDetails: Bool { SiteSupervisorRules.canView(session.access) }

    public var isFilterApplied: Bool { status != .all }

    // MARK: Loading

    /// A Company role's permissions are read again first, as the Flutter list does, so a
    /// change made by the owner shows at once.
    public func start() async {
        if !hasStarted {
            hasStarted = true
            if session.accountType == .companyRole {
                await session.refreshPermissions()
            }
        }
        guard canView else { return }
        await list.loadIfNeeded()
    }

    /// Call when the screen comes back to the front: the list loads again after a
    /// supervisor was saved or given a new password above it.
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
        session.filterMemory.remember(status, in: SiteSupervisorListModel.self, unfiltered: .all)
        criteria.current.activeStatus = status.activeStatus
        await list.reload()
    }

    public func clearFilters() async {
        await apply(.all)
    }

    // MARK: Cards

    public func card(for supervisor: SiteSupervisor) -> SiteSupervisorCard {
        let siteNames = supervisor.sites.compactMap { EmployeeText.filled($0.name) }
        return SiteSupervisorCard(
            id: supervisor.id,
            name: EmployeeText.filled(supervisor.name) ?? "-",
            imagePath: EmployeeText.filled(supervisor.profileImage),
            isActive: supervisor.isActiveStatus,
            supervisorNumber: EmployeeText.filled(supervisor.supervisorNumber),
            mobile: EmployeeText.filled(supervisor.mobile),
            email: EmployeeText.filled(supervisor.email),
            sites: siteNames.isEmpty ? nil : siteNames.joined(separator: ", "),
            actions: actions(for: supervisor),
            opensDetails: canViewDetails
        )
    }

    func actions(for supervisor: SiteSupervisor) -> [SiteSupervisorAction] {
        let access = session.access
        var actions: [SiteSupervisorAction] = []
        if access.allows(SiteSupervisorRules.update) {
            actions.append(.toggleStatus)
            actions.append(.edit)
        }
        if access.allows(SiteSupervisorRules.changePassword) {
            actions.append(.changePassword)
        }
        if access.allows(SiteSupervisorRules.delete) {
            actions.append(.delete)
        }
        return actions
    }

    // MARK: Questions

    public func question(for action: SiteSupervisorAction, on supervisor: SiteSupervisor) -> EmployeeQuestion? {
        switch action {
        case .toggleStatus:
            let isActive = supervisor.isActiveStatus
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

    public func openDetails(_ supervisor: SiteSupervisor) {
        guard canViewDetails else { return }
        navigation.push(.siteSupervisorDetails(id: supervisor.id))
    }

    public func add() {
        guard canAdd else { return }
        navigation.push(.siteSupervisorForm(.add))
    }

    /// The actions that open something; the others ask first and then `perform`.
    public func open(_ action: SiteSupervisorAction, for supervisor: SiteSupervisor) {
        let access = session.access
        switch action {
        case .edit:
            guard access.allows(SiteSupervisorRules.update) else { return }
            navigation.push(.siteSupervisorForm(.edit(supervisorID: supervisor.id)))
        case .changePassword:
            guard access.allows(SiteSupervisorRules.changePassword) else { return }
            passwordGate.begin(AccountPasswordResetArguments(userID: supervisor.id, name: supervisor.name ?? ""))
        case .toggleStatus, .delete:
            return
        }
    }

    // MARK: Actions

    /// Runs an action the user confirmed.
    public func perform(_ action: SiteSupervisorAction, on supervisor: SiteSupervisor) async {
        guard busySupervisorID == nil, actions(for: supervisor).contains(action) else { return }
        busySupervisorID = supervisor.id
        defer { busySupervisorID = nil }
        do {
            switch action {
            case .toggleStatus:
                try await supervisors.toggleSupervisorStatus(id: supervisor.id)
                var updated = supervisor
                updated.isActive = supervisor.isActiveStatus ? 2 : 1
                list.update(updated)
            case .delete:
                try await supervisors.deleteSupervisor(id: supervisor.id)
                list.remove(id: supervisor.id)
                messages.showSuccess(.key(.siteSupervisorDeletedSuccessfully))
            case .edit, .changePassword:
                return
            }
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}
