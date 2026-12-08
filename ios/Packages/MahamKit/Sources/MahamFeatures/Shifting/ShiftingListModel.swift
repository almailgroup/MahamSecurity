import Foundation
import Observation
import MahamCore

/// What a row of the shift list offers, in the Flutter card's order.
public enum ShiftingAction: String, Sendable, Hashable, CaseIterable, Identifiable {
    case toggleStatus
    case edit
    case delete

    public var id: String { rawValue }
}

/// What one shift's card shows (Flutter `ShiftingItemView`).
public struct ShiftingCard: Sendable, Hashable, Identifiable {
    public let id: String
    public let name: String
    public let isActive: Bool
    /// `08:00 AM - 04:30 PM`.
    public let hours: String
    public let siteName: String?
    public let actions: [ShiftingAction]

    public var statusTitle: LKey { isActive ? .active : .inactive }

    /// The switch offers the other status.
    public var toggleTitle: LKey { isActive ? .inActive : .active }
}

/// The filters of the shift list (Flutter `ShiftingFilterSheet`).
public struct ShiftingFilters: Sendable, Hashable {
    public var status: ActiveStatusFilter
    public var siteID: String?

    public init(status: ActiveStatusFilter = .all, siteID: String? = nil) {
        self.status = status
        self.siteID = siteID
    }
}

/// What the filter sheet edits: a copy of the filters with the sites to choose from.
public struct ShiftingFilterDraft: Sendable, Hashable {
    public var filters: ShiftingFilters
    public let sites: [EmployeeSiteOption]
    public let showsSiteFilter: Bool
    public let canClear: Bool

    public var siteTitle: String? {
        filters.siteID.flatMap { id in sites.first { $0.id == id }?.label }
    }
}

/// "Shifting List" (Flutter `ShiftingListView`): the company's shifts, or one site's,
/// searched and filtered by site and status, with the actions the role allows on each
/// card. The bottom bar's "Shifting" destination of the company's accounts.
@MainActor
@Observable
public final class ShiftingListModel {
    public let list: PagedList<Shifting>
    /// The site the list is fixed to, when opened from a site.
    public let initialSite: SiteOption?
    public private(set) var filters: ShiftingFilters
    /// The shift an action is under way for.
    public private(set) var busyShiftingID: String?
    public private(set) var isPreparingFilter = false

    @ObservationIgnored private var sites: [EmployeeSiteOption] = []
    @ObservationIgnored private var seenRevision: Int
    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let shiftings: any ShiftingRepository
    @ObservationIgnored private let employees: any EmployeeRepository
    @ObservationIgnored private let changes: ShiftingChangeLog
    @ObservationIgnored private let criteria: SharedValue<ShiftingQuery>
    @ObservationIgnored private let searchField: ListSearch

    /// - Parameter employees: where the site filter's sites come from.
    public init(
        initialSite: SiteOption? = nil,
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        shiftings: any ShiftingRepository,
        employees: any EmployeeRepository,
        changes: ShiftingChangeLog,
        timekeeper: Timekeeper = .system
    ) {
        self.initialSite = initialSite
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.shiftings = shiftings
        self.employees = employees
        self.changes = changes
        self.seenRevision = changes.revision
        // A list opened for one site starts on that site; the general list on the filters
        // used last in this session.
        let filters = initialSite == nil
            ? session.filterMemory.recall(ShiftingFilters.self, in: ShiftingListModel.self) ?? ShiftingFilters(siteID: nil)
            : ShiftingFilters(siteID: initialSite?.id)
        self.filters = filters
        let criteria = SharedValue(Self.query(for: filters, search: nil, accountType: session.accountType))
        self.criteria = criteria
        // The Flutter list trims and lower-cases what is typed.
        self.searchField = ListSearch(sleep: timekeeper.sleep) { text in
            text.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        }
        self.list = PagedList<Shifting> { page, limit in
            let answer = try await shiftings.shiftings(criteria.current, page: page, limit: limit)
            return Page(items: answer.shiftings, total: answer.total)
        }
    }

    /// A site supervisor's list is always their sites'; the server takes no site from them.
    static func query(for filters: ShiftingFilters, search: String?, accountType: AccountType) -> ShiftingQuery {
        ShiftingQuery(
            search: search,
            activeStatus: filters.status.activeStatus,
            siteID: accountType == .siteSupervisor ? nil : filters.siteID
        )
    }

    // MARK: Who sees what

    public var canView: Bool { session.access.allows(ShiftingRules.list) }

    public var canAdd: Bool { session.access.allows(ShiftingRules.add) }

    private var isCompanySide: Bool { session.accountType.showsSiteFilterInLists }

    public var isFilterApplied: Bool {
        filters.status != .all || filters.siteID != initialSite?.id
    }

    // MARK: Loading

    public func start() async {
        guard canView else { return }
        await list.loadIfNeeded()
    }

    /// Call when the screen comes back to the front: the list loads again after a shift
    /// was saved above it.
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

    // MARK: Filters

    /// The sites are read once, when the sheet is first opened.
    public func makeFilterDraft() async -> ShiftingFilterDraft {
        let showsSites = initialSite == nil && isCompanySide
        if showsSites, sites.isEmpty {
            isPreparingFilter = true
            sites = (try? await employees.sites()) ?? []
            isPreparingFilter = false
        }
        return ShiftingFilterDraft(
            filters: filters,
            sites: sites,
            showsSiteFilter: showsSites,
            canClear: isFilterApplied
        )
    }

    public func apply(_ draft: ShiftingFilterDraft) async {
        var chosen = draft.filters
        if initialSite != nil || !isCompanySide {
            chosen.siteID = initialSite?.id
        }
        await apply(chosen)
    }

    public func clearFilters() async {
        await apply(ShiftingFilters(siteID: initialSite?.id))
    }

    private func apply(_ chosen: ShiftingFilters) async {
        guard canView else { return }
        filters = chosen
        if initialSite == nil {
            session.filterMemory.remember(chosen, in: ShiftingListModel.self, unfiltered: ShiftingFilters(siteID: nil))
        }
        let search = criteria.current.search
        criteria.current = Self.query(for: chosen, search: search, accountType: session.accountType)
        await list.reload()
    }

    // MARK: Cards

    public func card(for shifting: Shifting) -> ShiftingCard {
        ShiftingCard(
            id: shifting.id,
            name: EmployeeText.filled(shifting.name) ?? "",
            isActive: shifting.isActiveShift,
            hours: ShiftHoursText.range(shifting.startTime, shifting.endTime),
            siteName: EmployeeText.filled(shifting.site?.name),
            actions: actions(for: shifting)
        )
    }

    /// A shift of a deleted site can only be deleted; one of an inactive site cannot be
    /// changed until the site is active again.
    func actions(for shifting: Shifting) -> [ShiftingAction] {
        let access = session.access
        let site = shifting.site
        let siteIsDeleted = site?.isDeletedSite ?? false
        var actions: [ShiftingAction] = []
        if access.allows(ShiftingRules.update), !siteIsDeleted {
            actions.append(.toggleStatus)
            if site?.isActiveSite ?? false {
                actions.append(.edit)
            }
        }
        if access.allows(ShiftingRules.delete) {
            actions.append(.delete)
        }
        return actions
    }

    // MARK: Questions

    public func question(for action: ShiftingAction, on shifting: Shifting) -> EmployeeQuestion? {
        switch action {
        case .toggleStatus:
            let isActive = shifting.isActiveShift
            return EmployeeQuestion(
                title: .key(isActive ? .inactiveShift : .activeShift),
                message: .format(.activeInactiveEmployeeDesc, [.key(isActive ? .inActiveThisShift : .activeThisShift)]),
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
        navigation.push(.shiftingForm(.add))
    }

    public func edit(_ shifting: Shifting) {
        guard actions(for: shifting).contains(.edit) else { return }
        navigation.push(.shiftingForm(.edit(shifting)))
    }

    // MARK: Actions

    /// Runs an action the user confirmed.
    public func perform(_ action: ShiftingAction, on shifting: Shifting) async {
        guard busyShiftingID == nil, actions(for: shifting).contains(action) else { return }
        busyShiftingID = shifting.id
        defer { busyShiftingID = nil }
        do {
            switch action {
            case .toggleStatus:
                try await shiftings.toggleShiftingStatus(id: shifting.id)
                var updated = shifting
                updated.isActive = shifting.isActiveShift ? 2 : 1
                list.update(updated)
            case .delete:
                try await shiftings.deleteShifting(id: shifting.id)
                list.remove(id: shifting.id)
                messages.showSuccess(.key(.shiftDeletedSuccessfully))
            case .edit:
                return
            }
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}
