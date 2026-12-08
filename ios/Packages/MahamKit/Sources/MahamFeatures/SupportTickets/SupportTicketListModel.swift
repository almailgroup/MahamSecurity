import Foundation
import Observation
import MahamCore

/// Tells the support screens what changed on a screen above them: a ticket raised, or a
/// ticket's status changed in its conversation or by a notification (Flutter
/// `UpdateTicketStatus`).
@MainActor
@Observable
public final class SupportTicketChangeLog {
    public private(set) var revision = 0
    /// The newest status of each ticket that changed.
    public private(set) var statuses: [String: SupportTicketStatus] = [:]
    /// Raised when a ticket was raised or approved: the lists load again.
    public private(set) var listRevision = 0

    public init() {}

    public func recordStatus(_ status: SupportTicketStatus, ticketID: String) {
        guard !ticketID.isEmpty else { return }
        statuses[ticketID] = status
        revision += 1
    }

    public func recordListChange() {
        listRevision += 1
        revision += 1
    }
}

/// One kind of ticket to open from the support screen (Flutter
/// `_SupportTicketCategoriesView`, `_SiteSupervisorSupportTicketCategoriesView`).
public struct SupportTicketCategory: Sendable, Hashable, Identifiable {
    public let id: String
    public let title: LKey
    public let badge: Int?
    public let arguments: SupportTicketListArguments
}

/// The support screen of the settings menu and of notifications (`/home/ticket-list`):
/// a guard's own tickets, or for the owner, company staff and site supervisors the kinds
/// of ticket to choose from.
@MainActor
@Observable
public final class SupportTicketCategoriesModel {
    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let counts: PendingCounts

    public init(session: SessionStore, navigation: NavigationState, counts: PendingCounts) {
        self.session = session
        self.navigation = navigation
        self.counts = counts
    }

    /// A guard has one list; the others choose a kind first.
    public var showsCategories: Bool {
        [.company, .companyRole, .siteSupervisor].contains(session.accountType)
    }

    /// A kind with tickets waiting opens on them, as its count promises.
    public var categories: [SupportTicketCategory] {
        kinds.map { (category: SupportTicketCategory) -> SupportTicketCategory in
            SupportTicketCategory(
                id: category.id,
                title: category.title,
                badge: category.badge,
                arguments: category.arguments.onPending(when: category.badge)
            )
        }
    }

    private var kinds: [SupportTicketCategory] {
        let summary = counts.summary
        switch session.accountType {
        case .company, .companyRole:
            var rows = [
                SupportTicketCategory(
                    id: "admin",
                    title: .admin,
                    badge: summary?[.pendingAdminSupportTickets],
                    arguments: SupportTicketListArguments(adminTickets: true)
                ),
            ]
            // A Company role manages the guards' and the sites' tickets with
            // `supervisor_support_ticket_list` only.
            if session.access.allows(.supervisorSupportTicketList) {
                rows += [
                    SupportTicketCategory(
                        id: "employee",
                        title: .employee,
                        badge: summary?[.pendingEmployeeSupportTickets],
                        arguments: SupportTicketListArguments(filterUserType: AccountType.guard.serverValue)
                    ),
                    SupportTicketCategory(
                        id: "siteManagement",
                        title: .sitesManagement,
                        badge: summary?.pendingSiteManagementSupportTicketsCount,
                        arguments: SupportTicketListArguments(filterUserType: AccountType.siteManagement.serverValue)
                    ),
                    SupportTicketCategory(
                        id: "siteSupervisor",
                        title: .siteSupervisor,
                        badge: summary?.pendingSiteSupervisorSupportTicketsCount,
                        arguments: SupportTicketListArguments(filterUserType: AccountType.siteSupervisor.serverValue)
                    ),
                ]
            }
            return rows
        case .siteSupervisor:
            return [
                SupportTicketCategory(
                    id: "siteSupervisor",
                    title: .siteSupervisor,
                    badge: nil,
                    arguments: SupportTicketListArguments(listScope: "own")
                ),
                SupportTicketCategory(
                    id: "employee",
                    title: .employee,
                    badge: summary?[.pendingEmployeeSupportTickets],
                    arguments: SupportTicketListArguments(filterUserType: AccountType.guard.serverValue, listScope: "assigned")
                ),
            ]
        default:
            return []
        }
    }

    /// The badges are read again whenever the screen appears.
    public func appeared() async {
        guard showsCategories else { return }
        await counts.refresh()
    }

    public func open(_ category: SupportTicketCategory) {
        navigation.push(.supportTicketList(category.arguments))
    }
}

/// The filters of a ticket list.
public struct SupportTicketFilters: Sendable, Hashable {
    public var status: SupportTicketStatus?
    public var reviewStatus: SupportTicketReviewStatus?

    public init(status: SupportTicketStatus? = nil, reviewStatus: SupportTicketReviewStatus? = nil) {
        self.status = status
        self.reviewStatus = reviewStatus
    }

    public var isApplied: Bool { status != nil || reviewStatus != nil }
}

/// The filter sheet's working copy (Flutter `showSupportTicketFilterDialog`).
public struct SupportTicketFilterDraft: Sendable, Hashable {
    public var status: SupportTicketStatus?
    public var reviewStatus: SupportTicketReviewStatus?
    /// The owner filters a guard's or a site's tickets by the company's review too.
    public let showsReviewStatus: Bool
    /// "Clear" is offered while a filter is applied.
    public let canClear: Bool

    public init(applied: SupportTicketFilters, showsReviewStatus: Bool) {
        self.status = applied.status
        self.reviewStatus = showsReviewStatus ? applied.reviewStatus : nil
        self.showsReviewStatus = showsReviewStatus
        self.canClear = applied.isApplied
    }

    public var selection: SupportTicketFilters {
        SupportTicketFilters(status: status, reviewStatus: showsReviewStatus ? reviewStatus : nil)
    }
}

/// One ticket as its card shows it.
public struct SupportTicketCard: Sendable, Hashable, Identifiable {
    public let id: String
    public let ticket: SupportTicket
    public let subject: String
    public let message: String
    public let date: String
    /// The ticket number, for the company side and site supervisors.
    public let ticketNo: String?
    public let assignedTo: ComposedText?
    public let reviewStatus: SupportTicketReviewStatus?
    /// "Created by Employee", "Created by You".
    public let createdByLabel: ComposedText?
    public let createdByName: String?
    public let status: SupportTicketStatus?
    public let canApprove: Bool
    public let showsHistory: Bool
    public let canOpenChat: Bool
}

/// A list of support tickets (Flutter `TicketListView` and `TicketListCubit`): search,
/// status and review filters, export, raising a ticket, the company's approval and the
/// history of each ticket.
@MainActor
@Observable
public final class SupportTicketListModel {
    public static let pageSize = 10

    public let list: PagedList<SupportTicket>
    public let arguments: SupportTicketListArguments?
    public private(set) var filters = SupportTicketFilters()
    public private(set) var isExporting = false
    public var exportedFile: ExportedFile?

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let tickets: any SupportTicketRepository
    @ObservationIgnored private let counts: PendingCounts
    @ObservationIgnored private let changes: SupportTicketChangeLog
    @ObservationIgnored private let files: any ExportFileStore
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private let criteria: SharedValue<SupportTicketListQuery>
    @ObservationIgnored private let searchField: ListSearch
    @ObservationIgnored private var seenRevision: Int
    @ObservationIgnored private var seenListRevision: Int
    @ObservationIgnored private var hasStarted = false

    public init(
        arguments: SupportTicketListArguments?,
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        tickets: any SupportTicketRepository,
        counts: PendingCounts,
        changes: SupportTicketChangeLog,
        files: any ExportFileStore = TemporaryExportFileStore(),
        timekeeper: Timekeeper = .system
    ) {
        self.arguments = arguments
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.tickets = tickets
        self.counts = counts
        self.changes = changes
        self.files = files
        self.timekeeper = timekeeper
        self.seenRevision = changes.revision
        self.seenListRevision = changes.listRevision
        let criteria = SharedValue(SupportTicketListQuery(
            userType: Self.userTypeQuery(arguments),
            listScope: arguments?.listScope
        ))
        // Opened from a count, the list starts on the tickets that wait for an answer.
        let remembered = arguments?.opensOnPending == true
            ? SupportTicketFilters(status: .pending)
            : session.filterMemory.recall(
                SupportTicketFilters.self,
                in: SupportTicketListModel.self,
                context: Self.memoryContext(arguments)
            ) ?? SupportTicketFilters()
        criteria.current.status = remembered.status
        criteria.current.reviewStatus = remembered.reviewStatus
        self.filters = remembered
        self.criteria = criteria
        self.searchField = ListSearch(sleep: timekeeper.sleep)
        self.list = PagedList<SupportTicket>(pageSize: Self.pageSize) { page, limit in
            let answer = try await tickets.tickets(criteria.current, page: page, limit: limit)
            return Page(items: answer.tickets, total: answer.total)
        }
    }

    /// Each list of tickets (own, assigned, by creator) keeps its own filters.
    private nonisolated static func memoryContext(_ arguments: SupportTicketListArguments?) -> String {
        guard let arguments else { return "" }
        return String(describing: arguments.onPending(when: 0))
    }

    /// The creators asked for: the company's own tickets (`3,4`) for the admin list and a
    /// Company role's, else the list's account type.
    static func userTypeQuery(_ arguments: SupportTicketListArguments?) -> String? {
        if arguments?.adminTickets == true || arguments?.filterUserType == AccountType.companyRole.serverValue {
            return "3,4"
        }
        return arguments?.filterUserType.map(String.init)
    }

    private var accountType: AccountType { session.accountType }

    private var viewer: SupportTicketRules.Viewer {
        SupportTicketRules.Viewer(
            type: accountType,
            id: session.user?.id,
            roleID: session.user?.roleID,
            access: session.access
        )
    }

    public var clock: CompanyClock { session.companyClock(now: timekeeper.now) }

    // MARK: Who sees what

    /// A guard's, a site's or a site supervisor's tickets, as the company manages them.
    public var isManagedCompanyList: Bool {
        guard arguments?.adminTickets != true, let type = arguments?.filterUserType else { return false }
        return [AccountType.guard, .siteManagement, .siteSupervisor].compactMap(\.serverValue).contains(type)
    }

    /// A Company role sees the managed lists with `supervisor_support_ticket_list` only.
    public var canView: Bool {
        !(accountType == .companyRole && isManagedCompanyList && !session.access.allows(.supervisorSupportTicketList))
    }

    /// The owner and company staff raise tickets to the admin; a guard and a site
    /// supervisor on their own list.
    public var canCreate: Bool {
        switch accountType {
        case .company, .companyRole: return arguments?.adminTickets == true
        case .siteSupervisor: return arguments?.isOwnList == true
        case .guard: return true
        default: return false
        }
    }

    /// The server exports for the owner, company staff and site supervisors.
    public var canExport: Bool {
        [.company, .companyRole, .siteSupervisor].contains(accountType) && canView && !list.items.isEmpty
    }

    /// The review filter and the review status on cards, for the owner's managed lists.
    public var showsReviewStatus: Bool {
        accountType == .company && isManagedCompanyList
    }

    public var isFilterApplied: Bool { filters.isApplied }

    /// The list's title (Flutter `supportTicketCategoryTitle`).
    public var title: ComposedText {
        if arguments?.adminTickets == true { return .key(.admin) }
        if arguments?.isOwnList == true {
            return .key(accountType == .siteSupervisor ? .siteSupervisor : .supportTicket)
        }
        switch AccountType(serverValue: arguments?.filterUserType) {
        case .admin: return .key(.admin)
        case .guard: return .joined([.key(.employee), .verbatim(" "), .key(.supportTicket)])
        case .siteManagement: return .joined([.key(.sitesManagement), .verbatim(" "), .key(.supportTicket)])
        case .siteSupervisor: return .joined([.key(.siteSupervisor), .verbatim(" "), .key(.supportTicket)])
        default: return .key(.supportTicket)
        }
    }

    // MARK: Loading

    public func start() async {
        guard canView, !hasStarted else { return }
        hasStarted = true
        await list.loadIfNeeded()
    }

    /// Call when the screen comes back to the front: a raised or approved ticket reloads
    /// the list, a changed status updates its card.
    public func reappeared() async {
        guard canView, changes.revision != seenRevision else { return }
        seenRevision = changes.revision
        if changes.listRevision != seenListRevision {
            seenListRevision = changes.listRevision
            await list.refresh()
            return
        }
        applyStatusChanges()
    }

    private func applyStatusChanges() {
        for ticket in list.items {
            guard let id = ticket.ticketID, let status = changes.statuses[id], ticket.status != status.rawValue else { continue }
            var changed = ticket
            changed.status = status.rawValue
            list.update(changed)
        }
    }

    public func search(_ text: String) async {
        guard canView, let query = await searchField.settle(text) else { return }
        criteria.current.search = query.isEmpty ? nil : query
        await list.reload()
    }

    // MARK: Filters

    public func makeFilterDraft() -> SupportTicketFilterDraft {
        SupportTicketFilterDraft(applied: filters, showsReviewStatus: showsReviewStatus)
    }

    public func apply(_ draft: SupportTicketFilterDraft) async {
        await setFilters(draft.selection)
    }

    public func clearFilters() async {
        await setFilters(SupportTicketFilters())
    }

    /// The status the list is narrowed to, said above the list with its "Clear".
    public var statusFilterTitle: LKey? { filters.status?.title }

    private func setFilters(_ new: SupportTicketFilters) async {
        filters = new
        // A list opened from a count leaves the general list's filters alone.
        if arguments?.opensOnPending != true {
            session.filterMemory.remember(
                new,
                in: SupportTicketListModel.self,
                context: Self.memoryContext(arguments),
                unfiltered: SupportTicketFilters()
            )
        }
        criteria.current.status = new.status
        criteria.current.reviewStatus = new.reviewStatus
        await list.reload()
    }

    // MARK: Cards

    public func card(for ticket: SupportTicket) -> SupportTicketCard {
        let viewer = viewer
        let companySideOrSupervisor = [.company, .companyRole, .siteSupervisor].contains(accountType)
        let creator = ticket.creatorType ?? .unknown
        let createdByCreator = [AccountType.guard, .companyRole, .siteManagement, .siteSupervisor].contains(creator)
        let fieldCreator = [AccountType.guard, .siteManagement, .siteSupervisor].contains(creator)
        let canApprove = ticket.canApprove
            && (accountType == .company || (accountType == .companyRole && session.access.allows(.supervisorSupportTicketViewChat)))
        return SupportTicketCard(
            id: ticket.id,
            ticket: ticket,
            subject: TaskText.capitalized(ticket.subject) ?? "",
            message: TaskText.capitalized(ticket.message) ?? "",
            date: ticket.createdAt.map { clock.text($0, pattern: "d MMM, yyyy") } ?? "",
            ticketNo: companySideOrSupervisor ? (ticket.ticketNo ?? "") : nil,
            assignedTo: companySideOrSupervisor && fieldCreator ? SupportTicketRules.assignedToLabel(ticket) : nil,
            reviewStatus: companySideOrSupervisor && fieldCreator && showsReviewStatus ? ticket.review : nil,
            createdByLabel: companySideOrSupervisor ? Self.createdByLabel(creator: creator, isCreatorShown: createdByCreator) : nil,
            createdByName: companySideOrSupervisor && createdByCreator ? (ticket.userData?.name ?? "") : nil,
            status: ticket.ticketStatus,
            canApprove: canApprove,
            showsHistory: companySideOrSupervisor,
            canOpenChat: SupportTicketRules.canOpenChat(ticket, viewer: viewer)
        )
    }

    private static func createdByLabel(creator: AccountType, isCreatorShown: Bool) -> ComposedText {
        guard isCreatorShown else { return .format(.createdBy, [.key(.you)]) }
        let word: LKey
        switch creator {
        case .guard: word = .employee
        case .siteManagement: word = .sitesManagement
        case .siteSupervisor: word = .siteSupervisor
        default: word = .supervisor
        }
        return .format(.createdBy, [.key(word)])
    }

    /// Opens the ticket's conversation, with what the viewer may do there.
    public func open(_ ticket: SupportTicket) {
        guard card(for: ticket).canOpenChat else { return }
        navigation.push(.supportTicket(ticket))
    }

    public func create() {
        guard canCreate else { return }
        navigation.push(.supportTicketForm)
    }

    /// The approval sheet's answer: the list and the badges load again.
    public func approved() async {
        changes.recordListChange()
        async let badges: Void = counts.refresh()
        await reappeared()
        await badges
    }

    // MARK: Export

    public func export(_ format: AttendanceExportFormat) async {
        guard canExport, !isExporting else { return }
        isExporting = true
        defer { isExporting = false }
        do {
            let data = try await tickets.exportTickets(criteria.current, format: format)
            let url = try files.save(data, named: TaskExport.fileName("support-tickets", format: format, clock: clock))
            exportedFile = ExportedFile(url: url)
            messages.showSuccess(.key(.fileDownloadedSuccessfully))
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}
