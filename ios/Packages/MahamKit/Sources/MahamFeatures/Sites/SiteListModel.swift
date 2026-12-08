import Foundation
import Observation
import MahamCore

/// What a row of the site list offers, in the Flutter card's order.
public enum SiteAction: String, Sendable, Hashable, CaseIterable, Identifiable {
    case toggleStatus
    case edit
    case changePassword
    case delete

    public var id: String { rawValue }
}

/// What one site's card shows (Flutter `SiteItemView`).
public struct SiteCard: Sendable, Hashable, Identifiable {
    public let id: String
    public let name: String
    public let isActive: Bool
    public let mobile: String?
    public let email: String?
    /// The day the site was added, in the company's time zone.
    public let addedOn: String?
    public let address: String?
    public let actions: [SiteAction]
    public let opensDetails: Bool

    public var statusTitle: LKey { isActive ? .active : .inactive }

    /// The switch offers the other status.
    public var toggleTitle: LKey { isActive ? .inActive : .active }
}

/// "Site List" (Flutter `CreateSiteListView`): the company's sites, searched and filtered
/// by status, with the actions the role allows on each card.
@MainActor
@Observable
public final class SiteListModel {
    public let list: PagedList<Site>
    public private(set) var status: ActiveStatusFilter = .all
    /// The site an action is under way for.
    public private(set) var busySiteID: String?
    /// The two-factor step before a site's password is set.
    public let passwordGate: AccountPasswordGate

    @ObservationIgnored private var seenRevision: Int
    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let sites: any SiteRepository
    @ObservationIgnored private let changes: EmployeeChangeLog
    @ObservationIgnored private let criteria: SharedValue<SiteQuery>
    @ObservationIgnored private let searchField: ListSearch
    @ObservationIgnored private let timekeeper: Timekeeper

    /// - Parameter changes: the log every account form and the password screen write to;
    ///   the list loads again when it moved.
    public init(
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        sites: any SiteRepository,
        users: any UserRepository,
        changes: EmployeeChangeLog,
        timekeeper: Timekeeper = .system
    ) {
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.sites = sites
        self.changes = changes
        self.timekeeper = timekeeper
        self.seenRevision = changes.revision
        self.passwordGate = AccountPasswordGate(session: session, navigation: navigation, messages: messages, users: users)
        let criteria = SharedValue(SiteQuery())
        // The status chosen last in this session.
        let rememberedStatus = session.filterMemory.recall(ActiveStatusFilter.self, in: SiteListModel.self) ?? .all
        criteria.current.activeStatus = rememberedStatus.activeStatus
        self.status = rememberedStatus
        self.criteria = criteria
        // The Flutter list trims and lower-cases what is typed.
        self.searchField = ListSearch(sleep: timekeeper.sleep) { text in
            text.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        }
        self.list = PagedList<Site> { page, limit in
            let answer = try await sites.sites(criteria.current, page: page, limit: limit)
            return Page(items: answer.sites, total: answer.total)
        }
    }

    // MARK: Who sees what

    public var canView: Bool { session.access.allows(SiteRules.list) }

    public var canAdd: Bool { session.access.allows(SiteRules.add) }

    public var canViewDetails: Bool { session.access.allows(SiteRules.view) }

    public var isFilterApplied: Bool { status != .all }

    // MARK: Loading

    public func start() async {
        guard canView else { return }
        await list.loadIfNeeded()
    }

    /// Call when the screen comes back to the front: the list loads again after a site was
    /// saved or given a new password above it.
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
        session.filterMemory.remember(status, in: SiteListModel.self, unfiltered: .all)
        criteria.current.activeStatus = status.activeStatus
        await list.reload()
    }

    public func clearFilters() async {
        await apply(.all)
    }

    // MARK: Cards

    public func card(for site: Site) -> SiteCard {
        let clock = session.companyClock(now: timekeeper.now)
        return SiteCard(
            id: site.id,
            name: EmployeeText.filled(site.name) ?? "",
            isActive: site.isActiveStatus,
            mobile: EmployeeText.filled(site.mobile),
            email: EmployeeText.filled(site.email),
            addedOn: site.createdAt.map(clock.dayText),
            address: EmployeeText.filled(site.address?.fullAddress),
            actions: actions(for: site),
            opensDetails: canViewDetails
        )
    }

    func actions(for site: Site) -> [SiteAction] {
        let access = session.access
        var actions: [SiteAction] = []
        if access.allows(SiteRules.update) {
            actions.append(.toggleStatus)
            actions.append(.edit)
        }
        if access.allows(SiteRules.changePassword) {
            actions.append(.changePassword)
        }
        if access.allows(SiteRules.delete) {
            actions.append(.delete)
        }
        return actions
    }

    // MARK: Questions

    public func question(for action: SiteAction, on site: Site) -> EmployeeQuestion? {
        switch action {
        case .toggleStatus:
            let isActive = site.isActiveStatus
            return EmployeeQuestion(
                title: .key(isActive ? .inactiveSite : .activeSite),
                message: .format(.activeInactiveEmployeeDesc, [.key(isActive ? .inActiveThisSite : .activeThisSite)]),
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

    public func openDetails(_ site: Site) {
        guard canViewDetails else { return }
        navigation.push(.siteDetails(site))
    }

    public func add() {
        guard canAdd else { return }
        navigation.push(.siteForm(.add))
    }

    /// The actions that open something; the others ask first and then `perform`.
    public func open(_ action: SiteAction, for site: Site) {
        let access = session.access
        switch action {
        case .edit:
            guard access.allows(SiteRules.update) else { return }
            navigation.push(.siteForm(.edit(site)))
        case .changePassword:
            guard access.allows(SiteRules.changePassword) else { return }
            passwordGate.begin(AccountPasswordResetArguments(userID: site.id, name: site.name ?? ""))
        case .toggleStatus, .delete:
            return
        }
    }

    // MARK: Actions

    /// Runs an action the user confirmed.
    public func perform(_ action: SiteAction, on site: Site) async {
        guard busySiteID == nil, actions(for: site).contains(action) else { return }
        busySiteID = site.id
        defer { busySiteID = nil }
        do {
            switch action {
            case .toggleStatus:
                try await sites.toggleSiteStatus(id: site.id)
                var updated = site
                updated.isActive = site.isActiveStatus ? 2 : 1
                list.update(updated)
            case .delete:
                try await sites.deleteSite(id: site.id)
                list.remove(id: site.id)
                messages.showSuccess(.key(.siteDeletedSuccessfully))
            case .edit, .changePassword:
                return
            }
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}
