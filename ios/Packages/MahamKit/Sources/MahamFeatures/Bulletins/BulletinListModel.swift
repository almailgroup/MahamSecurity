import Foundation
import Observation
import MahamCore

/// A list of news or of announcements.
///
/// The company's own list ("Create News" and "Create Announcement" under the profile menu,
/// and the "announcement created" notification of the owner and its staff) can be
/// searched and filtered, and items are added, edited, switched on or off and deleted
/// there, each as the role's permissions allow. The user's own list ("My News", "My
/// Announcements") is for every account type and only reads.
@MainActor
@Observable
public final class BulletinListModel {
    public let kind: BulletinKind
    public let scope: BulletinListQuery.Scope
    public let list: PagedList<BulletinEntry>
    public private(set) var filters = BulletinFilters()
    /// The item whose status change or deletion is under way.
    public private(set) var busyID: String?

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let bulletins: any BulletinRepository
    @ObservationIgnored private let changes: BulletinChangeLog
    @ObservationIgnored private let configuration: AppConfiguration?
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private let criteria: SharedValue<BulletinListQuery>
    @ObservationIgnored private let searchField: ListSearch
    @ObservationIgnored private var seenRevision: Int

    public init(
        kind: BulletinKind,
        scope: BulletinListQuery.Scope,
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        bulletins: any BulletinRepository,
        changes: BulletinChangeLog,
        configuration: AppConfiguration? = nil,
        timekeeper: Timekeeper = .system
    ) {
        self.kind = kind
        self.scope = scope
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.bulletins = bulletins
        self.changes = changes
        self.configuration = configuration
        self.timekeeper = timekeeper
        self.seenRevision = changes.revision
        let criteria = SharedValue(BulletinListQuery(scope: scope))
        let remembered = session.filterMemory.recall(
            BulletinFilters.self,
            in: BulletinListModel.self,
            context: Self.memoryContext(kind: kind, scope: scope)
        ) ?? BulletinFilters()
        criteria.current.audience = remembered.audience
        criteria.current.status = remembered.status
        self.filters = remembered
        self.criteria = criteria
        // Both Flutter lists trim and lower-case what is typed.
        self.searchField = ListSearch(sleep: timekeeper.sleep) { text in
            text.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        }
        self.list = PagedList<BulletinEntry> { page, limit in
            let answer = try await bulletins.bulletins(kind, query: criteria.current, page: page, limit: limit)
            let entries = answer.bulletins.enumerated().map { index, bulletin in
                BulletinEntry(id: bulletin.id ?? "page-\(page)-\(index)", bulletin: bulletin)
            }
            return Page(items: entries, total: answer.total)
        }
    }

    public var clock: CompanyClock {
        session.companyClock(now: timekeeper.now)
    }

    public var title: LKey { scope == .created ? kind.manageTitle : kind.ownTitle }

    // MARK: Who sees what

    private var managesOwnList: Bool { scope == .created }

    /// The user's own list is open to everyone; the company's needs its list permission.
    public var canView: Bool { !managesOwnList || BulletinAccess.canManage(kind, session.access) }
    public var canAdd: Bool { managesOwnList && BulletinAccess.canAdd(kind, session.access) }
    public var canEdit: Bool { managesOwnList && BulletinAccess.canEdit(kind, session.access) }
    public var canDelete: Bool { managesOwnList && BulletinAccess.canDelete(kind, session.access) }
    public var canChangeStatus: Bool { managesOwnList && BulletinAccess.canChangeStatus(kind, session.access) }

    /// A card without actions names its author instead, as the Flutter card does.
    public var showsActions: Bool { canChangeStatus || canEdit || canDelete }

    /// Only the company's list has the filter.
    public var hasFilter: Bool { managesOwnList }

    public var isFilterApplied: Bool { filters.isApplied }

    /// The empty list of the company's list invites the user to add one.
    public var emptyMessage: LKey? { managesOwnList ? kind.emptyMessage : nil }

    // MARK: Loading

    /// The first load. Without the permission nothing is asked for.
    public func start() async {
        guard canView else { return }
        await list.loadIfNeeded()
    }

    /// Call when the screen comes back to the front: an item saved on the form makes the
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

    public func apply(_ filters: BulletinFilters) async {
        guard hasFilter else { return }
        self.filters = filters
        session.filterMemory.remember(
            filters,
            in: BulletinListModel.self,
            context: Self.memoryContext(kind: kind, scope: scope),
            unfiltered: BulletinFilters()
        )
        criteria.current.audience = filters.audience
        criteria.current.status = filters.status
        await list.reload()
    }

    /// News and announcements, and each of their lists, keep their own filters.
    private nonisolated static func memoryContext(kind: BulletinKind, scope: BulletinListQuery.Scope) -> String {
        "\(kind)-\(scope)"
    }

    public func clearFilters() async {
        await apply(BulletinFilters())
    }

    // MARK: Rows

    public func card(for entry: BulletinEntry, language: AppLanguage) -> BulletinCard {
        BulletinCard(bulletin: entry.bulletin, language: language, clock: clock)
    }

    public func details(for entry: BulletinEntry) -> BulletinDetails {
        BulletinDetails(kind: kind, bulletin: entry.bulletin, clock: clock, configuration: configuration)
    }

    // MARK: Actions

    public func add() {
        guard canAdd else { return }
        navigation.push(.bulletinForm(BulletinFormArguments(kind: kind)))
    }

    public func edit(_ entry: BulletinEntry) {
        guard canEdit else { return }
        navigation.push(.bulletinForm(BulletinFormArguments(kind: kind, bulletin: entry.bulletin)))
    }

    /// Switches an active item off, or an inactive one on, after the user confirmed.
    public func toggleStatus(of entry: BulletinEntry) async {
        guard canChangeStatus, busyID == nil, let id = entry.bulletin.id else { return }
        busyID = id
        defer { busyID = nil }
        do {
            try await bulletins.toggleBulletinStatus(kind, id: id)
            var changed = entry
            changed.bulletin.status = entry.bulletin.isActive ? Bulletin.inactiveStatus : Bulletin.activeStatus
            list.update(changed)
            messages.showSuccess(.key(.statusChanged))
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    /// Deletes an item after the user confirmed.
    public func delete(_ entry: BulletinEntry) async {
        guard canDelete, busyID == nil, let id = entry.bulletin.id else { return }
        busyID = id
        defer { busyID = nil }
        do {
            try await bulletins.deleteBulletin(kind, id: id)
            list.remove(id: entry.id)
            messages.showSuccess(.key(kind.deletedMessage))
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}
