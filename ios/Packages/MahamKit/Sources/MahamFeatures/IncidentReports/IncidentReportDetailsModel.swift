import Foundation
import Observation
import MahamCore

/// One answer of a side as the details show it.
public struct IncidentResponseItem: Sendable, Hashable, Identifiable {
    public let id: Int
    public let status: IncidentStatusTile
    /// A dash when the answer has no text.
    public let response: String
    public let dateText: String
    public let files: [TaskAttachment]
}

/// One incident report in full (Flutter `IncidentReportDetailsView` and its cubit): the
/// statuses, who wrote it and where, whom it is assigned to, what happened with its
/// files, and the answers of both sides, newest first.
@MainActor
@Observable
public final class IncidentReportDetailsModel {
    public let reportID: String
    public private(set) var report: IncidentReport?
    public private(set) var phase: LoadPhase = .idle

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let reports: any IncidentReportRepository
    @ObservationIgnored private let changes: IncidentReportChangeLog
    @ObservationIgnored private let configuration: AppConfiguration?
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private var seenRevision: Int

    /// - Parameter initial: the list's row, shown while the report is fetched again.
    public init(
        reportID: String,
        initial: IncidentReport? = nil,
        session: SessionStore,
        messages: MessageCenter,
        reports: any IncidentReportRepository,
        changes: IncidentReportChangeLog,
        configuration: AppConfiguration?,
        timekeeper: Timekeeper = .system
    ) {
        self.reportID = reportID.trimmingCharacters(in: .whitespacesAndNewlines)
        self.report = initial
        self.session = session
        self.messages = messages
        self.reports = reports
        self.changes = changes
        self.configuration = configuration
        self.timekeeper = timekeeper
        self.seenRevision = changes.revision
    }

    public var clock: CompanyClock {
        session.companyClock(now: timekeeper.now)
    }

    /// A staff member needs `incident_report_list`, as the server does.
    public var canView: Bool {
        session.access.allows(.key(.incidentReportList))
    }

    // MARK: What is shown

    /// The company status, and the site status where the report has one.
    public var statusTiles: [IncidentStatusTile] {
        guard let report else { return [] }
        var tiles = [IncidentStatusTile(id: "company", title: .status, status: report.resolvedCompanyStatus)]
        let hasSiteAnswer = IncidentText.filled(report.siteStatus) != nil || !report.siteResponses.isEmpty
        if report.showsSiteStatus && hasSiteAnswer {
            tiles.append(IncidentStatusTile(id: "site", title: .siteStatus, status: report.resolvedSiteStatus))
        }
        return tiles
    }

    /// Who wrote the report and where, for the owner and company staff.
    public var showsReporter: Bool {
        session.accountType == .company || session.accountType == .companyRole
    }

    public var employeeName: String? { IncidentText.filled(report?.employee?.name) }

    public var siteName: String? { IncidentText.filled(report?.site?.name) }

    public var supervisorNames: String? {
        let names = (report?.siteSupervisors ?? []).compactMap { IncidentText.filled($0.name) }
        return names.isEmpty ? nil : names.joined(separator: ", ")
    }

    /// The report's site under its own title, for a site supervisor.
    public var showsSiteForSupervisor: Bool {
        session.accountType == .siteSupervisor && siteName != nil
    }

    public var assignedTo: ComposedText { report?.assigneeText ?? .verbatim("-") }

    public func typeName(languageCode: String) -> String {
        IncidentText.typeName(report?.incidentType, languageCode: languageCode)
    }

    public var incidentDateText: String? {
        report.flatMap { IncidentText.incidentMoment(of: $0, clock: clock) }
    }

    public var description: String { report?.description ?? "-" }

    public var createdText: String { IncidentText.moment(report?.createdAt, clock: clock) }

    public var updatedText: String? {
        report?.updatedAt.map { IncidentText.moment($0, clock: clock) }
    }

    public var address: String? { IncidentText.filled(report?.address?.fullAddress) }

    public var attachments: [TaskAttachment] {
        IncidentText.attachments(report?.documents ?? [], prefix: "report", configuration: configuration)
    }

    public var companyResponses: [IncidentResponseItem] {
        items(report?.visibleCompanyResponses ?? [], prefix: "company")
    }

    public var siteResponses: [IncidentResponseItem] {
        items(report?.visibleSiteResponses ?? [], prefix: "site")
    }

    private func items(_ entries: [IncidentResponseEntry], prefix: String) -> [IncidentResponseItem] {
        entries.enumerated().map { index, entry in
            let text = entry.response?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
            return IncidentResponseItem(
                id: index,
                status: IncidentStatusTile(id: "\(prefix)-\(index)", title: .actionStatus, status: entry.action ?? ""),
                response: text.isEmpty ? "-" : text,
                dateText: IncidentText.moment(entry.updatedAt, clock: clock),
                files: IncidentText.attachments(entry.documents, prefix: "\(prefix)-\(index)", configuration: configuration)
            )
        }
    }

    // MARK: Loading

    public func load() async {
        guard canView else { return }
        guard !reportID.isEmpty else {
            phase = report == nil ? .failed(Self.loadFailure) : .loaded
            return
        }
        phase = .loading
        do {
            report = try await reports.report(id: reportID)
            phase = .loaded
        } catch {
            if error is CancellationError || (error as? APIError) == .cancelled {
                phase = report == nil ? .idle : .loaded
                return
            }
            if report == nil {
                phase = .failed((error as? APIError)?.summary ?? Self.loadFailure)
            } else {
                TaskErrors.report(error, to: messages)
                phase = .loaded
            }
        }
    }

    public func loadIfNeeded() async {
        guard phase == .idle else { return }
        await load()
    }

    /// Call when the screen comes back to the front: a change made above it is fetched.
    public func reappeared() async {
        guard canView, changes.revision != seenRevision else { return }
        seenRevision = changes.revision
        await load()
    }

    /// What the screen says when there is no report to show.
    static let loadFailure = ErrorSummary(title: .key(.incidentReportLoadError), message: .key(.pleaseTryAgainLater))
}
