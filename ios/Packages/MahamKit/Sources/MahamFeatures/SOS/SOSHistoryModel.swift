import Foundation
import Observation
import MahamCore

/// The days an SOS history is filtered by, `yyyy-MM-dd`.
struct SOSHistoryRange: Sendable, Equatable {
    var fromDate: String?
    var toDate: String?
}

/// "SOS history" (Flutter `AlertHistoryView`): the alerts the user may see, newest first and
/// grouped by day, filtered by a range of days and exported as a file. A row opens the
/// alert; the list is fetched again, without a loading state, when the user comes back.
@MainActor
@Observable
public final class SOSHistoryModel {
    public let list: PagedList<SOSAlert>
    public private(set) var fromDay: String?
    public private(set) var toDay: String?
    public private(set) var isExporting = false
    /// Set when an export has been saved; the screen offers it in the share sheet.
    public var exportedFile: ExportedFile?

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let sos: any SOSRepository
    @ObservationIgnored private let files: any ExportFileStore
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private let range: SharedValue<SOSHistoryRange>
    @ObservationIgnored private var hasOpenedAlert = false

    public init(
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        sos: any SOSRepository,
        files: any ExportFileStore = TemporaryExportFileStore(),
        timekeeper: Timekeeper = .system
    ) {
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.sos = sos
        self.files = files
        self.timekeeper = timekeeper
        let remembered = session.filterMemory.recall(RememberedDays.self, in: SOSHistoryModel.self) ?? RememberedDays()
        self.fromDay = remembered.fromDay
        self.toDay = remembered.toDay
        let range = SharedValue(SOSHistoryRange(fromDate: remembered.fromDay, toDate: remembered.toDay))
        self.range = range
        self.list = PagedList<SOSAlert> { page, limit in
            let current = range.current
            let answer = try await sos.history(fromDate: current.fromDate, toDate: current.toDate, page: page, limit: limit)
            return Page(items: answer.alerts, total: answer.total)
        }
    }

    public var clock: CompanyClock {
        session.companyClock(now: timekeeper.now)
    }

    /// A staff member needs `sos_list`.
    public var canView: Bool { session.access.allows(AccessRule.sosHistory) }

    public var isFilterApplied: Bool { fromDay != nil || toDay != nil }

    /// The export is offered once the list has rows.
    public var canExport: Bool { canView && !list.items.isEmpty }

    // MARK: Loading

    public func start() async {
        guard canView else { return }
        await list.loadIfNeeded()
    }

    /// Call when the screen comes back to the front: after an alert was opened, the list is
    /// fetched again with its rows kept on screen, as the Flutter list does.
    public func reappeared() async {
        guard canView, hasOpenedAlert else { return }
        hasOpenedAlert = false
        await list.refresh()
    }

    // MARK: Filter

    /// The sheet starts from the applied days; it offers days from the start of the year
    /// before last up to today, as the Flutter sheet does.
    public func makeFilterDraft() -> DateRangeDraft {
        let clock = clock
        let now = clock.now()
        let year = clock.calendar.component(.year, from: now) - 2
        let earliest = clock.calendar.date(from: DateComponents(year: year, month: 1, day: 1)) ?? now
        return DateRangeDraft(
            fromDay: fromDay,
            toDay: toDay,
            earliestDate: earliest,
            latestDate: now,
            canClear: isFilterApplied,
            clock: clock
        )
    }

    public func apply(_ draft: DateRangeDraft) async {
        fromDay = draft.fromDay
        toDay = draft.toDay
        await reload()
    }

    public func clearFilters() async {
        fromDay = nil
        toDay = nil
        await reload()
    }

    private func reload() async {
        session.filterMemory.remember(
            RememberedDays(fromDay: fromDay, toDay: toDay),
            in: SOSHistoryModel.self,
            unfiltered: RememberedDays()
        )
        range.current = SOSHistoryRange(fromDate: fromDay, toDate: toDay)
        await list.reload()
    }

    // MARK: Rows

    public func sections(languageCode: String) -> [SOSHistorySection] {
        SOSAlertText.sections(list.items, viewerID: session.user?.id, clock: clock, languageCode: languageCode)
    }

    /// Each alert's row by its id, with the day's heading on the first alert of each day,
    /// for a list that draws one alert at a time.
    public func entries(languageCode: String) -> [String: SOSHistoryEntry] {
        var entries: [String: SOSHistoryEntry] = [:]
        for section in sections(languageCode: languageCode) {
            for (index, row) in section.rows.enumerated() {
                entries[row.id] = SOSHistoryEntry(heading: index == 0 ? section.title : nil, row: row)
            }
        }
        return entries
    }

    public func open(_ row: SOSHistoryRow) {
        hasOpenedAlert = true
        navigation.push(.sosAlertDetails(id: row.id))
    }

    // MARK: Export

    /// Downloads the history between the applied days and hands it to the share sheet.
    public func export(_ format: AttendanceExportFormat) async {
        guard canExport, !isExporting else { return }
        isExporting = true
        defer { isExporting = false }
        do {
            let data = try await sos.exportHistory(fromDate: fromDay, toDate: toDay, format: format)
            let url = try files.save(data, named: TaskExport.fileName("sos-history", format: format, clock: clock))
            exportedFile = ExportedFile(url: url)
            messages.showSuccess(.key(.fileDownloadedSuccessfully))
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}

/// One SOS alert in full (Flutter `AlertDetailsView`): the message, when and where, the map,
/// who raised it and the answers. The company owner can answer.
@MainActor
@Observable
public final class SOSAlertDetailsModel {
    public let alertID: String
    public private(set) var phase: LoadPhase = .idle
    public private(set) var alert: SOSAlert?
    public private(set) var isReplying = false

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let sos: any SOSRepository
    @ObservationIgnored private let timekeeper: Timekeeper

    public init(
        alertID: String,
        session: SessionStore,
        messages: MessageCenter,
        sos: any SOSRepository,
        timekeeper: Timekeeper = .system
    ) {
        self.alertID = alertID.trimmingCharacters(in: .whitespacesAndNewlines)
        self.session = session
        self.messages = messages
        self.sos = sos
        self.timekeeper = timekeeper
    }

    public var clock: CompanyClock {
        session.companyClock(now: timekeeper.now)
    }

    /// A staff member needs `sos_list`.
    public var canView: Bool { session.access.allows(AccessRule.sosHistory) }

    /// Only the company owner is offered "Reply", as in the Flutter app.
    public var canReply: Bool {
        session.accountType == .company && alert != nil
    }

    public func details(languageCode: String) -> SOSAlertDetails? {
        alert.map { SOSAlertDetails(alert: $0, clock: clock, languageCode: languageCode) }
    }

    // MARK: Loading

    public func load() async {
        guard canView else { return }
        guard !alertID.isEmpty else {
            phase = .failed(Self.loadFailure)
            return
        }
        phase = .loading
        do {
            alert = try await sos.alert(id: alertID)
            phase = .loaded
        } catch {
            if error is CancellationError || (error as? APIError) == .cancelled {
                phase = alert == nil ? .idle : .loaded
                return
            }
            TaskErrors.report(error, to: messages)
            phase = alert == nil ? .failed(Self.loadFailure) : .loaded
        }
    }

    public func loadIfNeeded() async {
        guard phase == .idle else { return }
        await load()
    }

    /// What the screen says when the alert cannot be shown.
    static let loadFailure = ErrorSummary(
        title: .key(.sosAlertDetailsLoadErrorTitle),
        message: .key(.sosAlertDetailsLoadErrorDescription)
    )

    // MARK: Reply

    /// The answer is sent when it has text; the server checks its length. On success it is
    /// added under the alert in the user's name, as the Flutter screen does.
    @discardableResult
    public func reply(_ text: String) async -> Bool {
        let message = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard canReply, !isReplying, !message.isEmpty, let current = alert else { return false }
        isReplying = true
        defer { isReplying = false }
        do {
            try await sos.reply(toAlert: current.id, message: message)
            let user = session.user
            let author = PersonSummary(
                id: user?.id,
                name: user?.name,
                profileImage: user?.profileImage,
                accountType: session.accountType
            )
            var updated = current
            updated.replies.append(SOSReply(userID: user?.id, message: message, createdAt: timekeeper.now(), user: author))
            alert = updated
            messages.showSuccess(.key(.sosAlertDetailsReplySubmitted))
            return true
        } catch {
            TaskErrors.report(error, to: messages)
            return false
        }
    }
}
