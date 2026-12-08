import Foundation
import Observation
import MahamCore

/// What one request's card shows, for the tab it is on.
public struct SelfieRequestCard: Sendable, Hashable {
    /// Nil when the request names nobody; the card then says "Unknown guard".
    public let employeeName: String?
    public let status: Int?
    public let siteName: String?
    public let shift: String?
    public let sentBy: DisplayText
    public let guardReason: String?
    public let siteReviewNotes: String?
    /// The selfie, on the On time tab only.
    public let selfiePath: String?
    public let sentAt: String
    /// The deadline after the grace period when there is one.
    public let deadline: String
    /// The two steps, on the Missed and Resolved tabs.
    public let steps: SelfieRequestSteps?
    public let isEscalatedToCompany: Bool
    public let showsSiteRecommendation: Bool
    /// The outcome, on the Resolved tab.
    public let outcome: SelfieRequestOutcome?
    public let canReview: Bool
    public let canRevoke: Bool
    /// Rows on the Sent tab do not open.
    public let canOpen: Bool
}

/// How a resolved request ended.
public struct SelfieRequestOutcome: Sendable, Hashable {
    public let decision: DisplayText
    /// "-" unless the request was rejected.
    public let action: DisplayText
    public let ownership: DayFinalOwnership?
    /// "-" without a penalty.
    public let penaltyAmount: String
    public let companyReason: String
    public let reviewedAt: String
}

/// The filters of the selfie request list: the site and a range of days.
public struct SelfieRequestFilters: Sendable, Hashable {
    public var siteID: String?
    public var fromDate: String?
    public var toDate: String?

    public init(siteID: String? = nil, fromDate: String? = nil, toDate: String? = nil) {
        self.siteID = siteID
        self.fromDate = fromDate
        self.toDate = toDate
    }

    public var isApplied: Bool { siteID != nil || fromDate != nil || toDate != nil }
}

/// The filter sheet while the user is still choosing.
public struct SelfieRequestFilterDraft: Sendable {
    public var siteID: String?
    public var dates: DateRangeDraft
    public let sites: [SiteOption]
    public let showsSiteFilter: Bool

    /// Days run from the start of the year before last up to today.
    init(applied: SelfieRequestFilters, sites: [SiteOption], showsSiteFilter: Bool, clock: CompanyClock) {
        siteID = applied.siteID
        self.sites = sites
        self.showsSiteFilter = showsSiteFilter
        let now = clock.now()
        let year = clock.calendar.component(.year, from: now) - 2
        let earliest = clock.calendar.date(from: DateComponents(year: year, month: 1, day: 1)) ?? now
        dates = DateRangeDraft(
            fromDay: applied.fromDate,
            toDay: applied.toDate,
            earliestDate: earliest,
            latestDate: now,
            canClear: applied.isApplied,
            clock: clock
        )
    }

    public var selection: SelfieRequestFilters {
        SelfieRequestFilters(siteID: showsSiteFilter ? siteID : nil, fromDate: dates.fromDay, toDate: dates.toDay)
    }
}

/// "Selfie Request" (Flutter `MissedSelfieActionsScreen`): requested selfies in four tabs,
/// opening on Missed, to search, filter and export. On the Missed tab a reviewer approves or
/// rejects; on the Resolved tab the company may revoke the day's final action; a reminder
/// can be sent by hand.
@MainActor
@Observable
public final class SelfieRequestListModel {
    public let list: PagedList<SelfieRequest>
    public private(set) var listType: SelfieRequestListType = .missed
    public private(set) var filters = SelfieRequestFilters()
    public private(set) var sites: [SiteOption] = []
    public private(set) var isExporting = false
    /// Set when an export has been saved; the screen offers it in the share sheet.
    public var exportedFile: ExportedFile?

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let requests: any SelfieRequestRepository
    @ObservationIgnored private let directory: any DirectoryRepository
    @ObservationIgnored private let changes: SelfieRequestChangeLog
    /// Opened from a count: the general list's remembered filters are left alone.
    @ObservationIgnored private let opensOnPending: Bool
    @ObservationIgnored private let files: any ExportFileStore
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private let criteria: SharedValue<SelfieRequestQuery>
    @ObservationIgnored private let searchField: ListSearch
    @ObservationIgnored private var seenRevision: Int

    public init(
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        requests: any SelfieRequestRepository,
        directory: any DirectoryRepository,
        changes: SelfieRequestChangeLog,
        opensOnPending: Bool = false,
        files: any ExportFileStore = TemporaryExportFileStore(),
        timekeeper: Timekeeper = .system
    ) {
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.requests = requests
        self.directory = directory
        self.changes = changes
        self.opensOnPending = opensOnPending
        self.files = files
        self.timekeeper = timekeeper
        self.seenRevision = changes.revision
        let criteria = SharedValue(SelfieRequestQuery())
        // The list always opens on the missed selfies, the ones that wait. Opened from a
        // count it shows all of them, not the site and days used last.
        let remembered = opensOnPending
            ? nil
            : session.filterMemory.recall(SelfieRequestFilters.self, in: SelfieRequestListModel.self)
        if let remembered {
            Self.copy(remembered, into: criteria)
        }
        self.filters = remembered ?? SelfieRequestFilters()
        self.criteria = criteria
        // The Flutter list trims and lower-cases the search before it sends it.
        self.searchField = ListSearch(sleep: timekeeper.sleep) { text in
            text.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        }
        self.list = PagedList<SelfieRequest> { page, limit in
            let answer = try await requests.requests(criteria.current, page: page, limit: limit)
            return Page(items: answer.requests, total: answer.total)
        }
    }

    public var clock: CompanyClock {
        session.companyClock(now: timekeeper.now)
    }

    public var canView: Bool { session.access.allows(SelfieRequestRules.list) }

    public var canSend: Bool { session.access.allows(SelfieRequestRules.send) }

    public var canRevoke: Bool { session.access.allows(SelfieRequestRules.revoke) }

    public var showsSiteFilter: Bool { SelfieRequestRules.showsSiteFilter(session.accountType) }

    public var isFilterApplied: Bool { filters.isApplied }

    /// The export is offered once the tab has rows.
    public var canExport: Bool { canView && !list.items.isEmpty }

    // MARK: Loading

    public func start() async {
        guard canView else { return }
        await list.loadIfNeeded()
    }

    /// A request revoked on its own screen makes the list load again.
    public func reappeared() async {
        guard canView, changes.revision != seenRevision else { return }
        seenRevision = changes.revision
        await list.refresh()
    }

    /// After an approve, a reject or a revoke on the list itself.
    public func changed() async {
        seenRevision = changes.revision
        await list.refresh()
    }

    public func search(_ text: String) async {
        guard canView, let query = await searchField.settle(text) else { return }
        criteria.current.search = query.isEmpty ? nil : query
        await list.reload()
    }

    public func select(_ listType: SelfieRequestListType) async {
        guard listType != self.listType else { return }
        self.listType = listType
        criteria.current.listType = listType
        await list.reload()
    }

    /// A reminder was sent from the sheet: the Sent tab shows it.
    public func reminderSent() async {
        if listType == .sent {
            await list.reload()
        } else {
            await select(.sent)
        }
    }

    // MARK: Filters

    /// The sites are fetched the first time the sheet is opened, for the company side.
    public func makeFilterDraft() async -> SelfieRequestFilterDraft {
        if showsSiteFilter, sites.isEmpty {
            sites = (try? await directory.sites()) ?? []
        }
        return SelfieRequestFilterDraft(applied: filters, sites: sites, showsSiteFilter: showsSiteFilter, clock: clock)
    }

    public func apply(_ draft: SelfieRequestFilterDraft) async {
        filters = draft.selection
        await reloadWithFilters()
    }

    public func clearFilters() async {
        filters = SelfieRequestFilters()
        await reloadWithFilters()
    }

    private func reloadWithFilters() async {
        if !opensOnPending {
            session.filterMemory.remember(filters, in: SelfieRequestListModel.self, unfiltered: SelfieRequestFilters())
        }
        Self.copy(filters, into: criteria)
        await list.reload()
    }

    private static func copy(_ filters: SelfieRequestFilters, into criteria: SharedValue<SelfieRequestQuery>) {
        criteria.current.siteID = filters.siteID
        criteria.current.fromDate = filters.fromDate
        criteria.current.toDate = filters.toDate
    }

    // MARK: Rows

    public func card(for request: SelfieRequest, languageCode: String) -> SelfieRequestCard {
        let clock = clock
        let showsSteps = listType == .missed || listType == .resolved
        let steps = showsSteps ? SelfieRequestRules.steps(of: request) : nil
        let outcome: SelfieRequestOutcome? = listType == .resolved ? SelfieRequestOutcome(
            decision: SelfieRequestText.decision(request.reviewDecision),
            action: request.reviewDecision == SelfieReviewDecision.rejected.rawValue
                ? SelfieRequestText.action(request.reviewAction)
                : .verbatim(SelfieRequestText.dash),
            ownership: SelfieRequestRules.ownership(of: request),
            penaltyAmount: SelfieRequestText.penaltyAmount(request) ?? SelfieRequestText.dash,
            companyReason: SelfieRequestText.filled(request.reviewNotes) ?? SelfieRequestText.dash,
            reviewedAt: SelfieRequestText.moment(request.reviewedAt, clock: clock, languageCode: languageCode)
        ) : nil
        return SelfieRequestCard(
            employeeName: request.employee?.name,
            status: request.status,
            siteName: request.site?.name,
            shift: SelfieRequestText.shift(request.shift),
            sentBy: SelfieRequestText.sentBy(request),
            guardReason: SelfieRequestText.filled(request.guardReason),
            siteReviewNotes: SelfieRequestText.filled(request.siteReviewNotes),
            selfiePath: listType == .responded ? SelfieRequestText.filled(request.selfiePath) : nil,
            sentAt: SelfieRequestText.moment(request.sentAt, clock: clock, languageCode: languageCode),
            deadline: SelfieRequestText.moment(request.graceDeadlineAt ?? request.deadlineAt, clock: clock, languageCode: languageCode),
            steps: steps,
            isEscalatedToCompany: steps.map(SelfieRequestRules.isEscalatedToCompany) ?? false,
            showsSiteRecommendation: steps.map(SelfieRequestRules.showsSiteRecommendation) ?? false,
            outcome: outcome,
            canReview: SelfieRequestRules.mayReview(request, accountType: session.accountType, listType: listType),
            canRevoke: listType == .resolved && canRevoke && SelfieRequestRules.mayRevokeDayFinal(request),
            canOpen: listType != .sent
        )
    }

    public func open(_ request: SelfieRequest) {
        guard listType != .sent else { return }
        navigation.push(.selfieRequestDetails(request))
    }

    // MARK: Export

    public func export(_ format: AttendanceExportFormat) async {
        guard canExport, !isExporting else { return }
        isExporting = true
        defer { isExporting = false }
        do {
            let data = try await requests.exportRequests(criteria.current, format: format)
            let url = try files.save(data, named: TaskExport.fileName("missed-selfie-actions", format: format, clock: clock))
            exportedFile = ExportedFile(url: url)
            messages.showSuccess(.key(.fileDownloadedSuccessfully))
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}
