import Foundation
import Observation
import MahamCore

/// The colours of an action and of a side's status (Flutter `actionColor`).
public enum IncidentColors {
    /// Material green, the Flutter `AppColors.green`.
    public static let green: ColorHex = 0x4CAF50
    /// Material orange, the Flutter `AppColors.orange`.
    public static let orange: ColorHex = 0xFF9800
}

/// How an action or a side's status reads, as the server spells it.
public enum IncidentStatusText {
    /// The name of a status (Flutter `actionLabel`): an empty one is pending, and a word
    /// the app does not know is shown with a capital letter.
    public static func title(_ action: String?) -> DisplayText {
        switch IncidentAction.normalized(action) {
        case "", "pending": return .key(.incidentReportStatusPending)
        case "underinvestigation": return .key(.incidentReportStatusUnderInvestigation)
        case "close", "closed": return .key(.incidentReportStatusClose)
        case "rejected": return .key(.incidentReportStatusRejected)
        case "resolved": return .key(.incidentReportStatusResolved)
        default:
            guard let action else { return .key(.incidentReportStatusPending) }
            return .verbatim(action.prefix(1).uppercased() + action.dropFirst())
        }
    }

    /// "Action" out of the translated "Action/Status", as the Flutter answer form and
    /// history label the action alone.
    public static func actionTitle(fromActionStatus text: String) -> String {
        let first = text.split(separator: "/", maxSplits: 1, omittingEmptySubsequences: false).first.map(String.init) ?? text
        return first.trimmingCharacters(in: .whitespacesAndNewlines)
    }

    public static func tint(_ action: String?) -> TaskTint {
        switch IncidentAction.normalized(action) {
        case "close", "closed", "resolved": return .hex(IncidentColors.green)
        case "underinvestigation": return .brand
        case "rejected": return .danger
        default: return .hex(IncidentColors.orange)
        }
    }
}

public extension IncidentAction {
    var title: LKey {
        switch self {
        case .pending: return .incidentReportStatusPending
        case .underInvestigation: return .incidentReportStatusUnderInvestigation
        case .close: return .incidentReportStatusClose
        }
    }
}

/// The three kinds of report the company side reads in tabs, named for their writers.
public enum IncidentReportTab: Int, Sendable, Hashable, CaseIterable, Identifiable {
    case siteManagement = 6
    case siteSupervisor = 8
    case employee = 5

    public var id: Int { rawValue }

    /// The writers' account type, the server's `reportType`.
    public var reportType: Int { rawValue }

    public var title: LKey {
        switch self {
        case .siteManagement: return .sitesManagement
        case .siteSupervisor: return .siteSupervisor
        case .employee: return .employee
        }
    }
}

/// The rules of an incident report (Flutter `IncidentReportResponseData`).
extension IncidentReport {
    private static let siteManagementType = 6

    /// The answers with something in them, newest first.
    var visibleSiteResponses: [IncidentResponseEntry] { Self.visible(siteResponses) }

    var visibleCompanyResponses: [IncidentResponseEntry] { Self.visible(companyResponses) }

    var isAssignedToSiteManagement: Bool { assignType == Self.siteManagementType }

    /// Site Management writes its own reports, so they have no site status.
    var showsSiteStatus: Bool { createdByType != Self.siteManagementType }

    var isAlreadyAssigned: Bool {
        !assignedUserIDs.isEmpty || !(assignedRoleID?.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ?? true)
    }

    func isAssigned(toUser userID: String?, role roleID: String?) -> Bool {
        let user = userID?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        if !user.isEmpty && assignedUserIDs.contains(user) { return true }
        let role = roleID?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        let assignedRole = assignedRoleID?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        return assignedUserIDs.isEmpty && !role.isEmpty && !assignedRole.isEmpty && role == assignedRole
    }

    var isCompanyResponseClosed: Bool {
        Self.key(companyResponses.last?.action) == IncidentAction.close.rawValue || Self.key(status) == IncidentAction.close.rawValue
    }

    var isSiteResponseClosed: Bool {
        Self.key(siteResponses.last?.action) == IncidentAction.close.rawValue || Self.key(siteStatus) == IncidentAction.close.rawValue
    }

    /// The site side may not answer once the company closed the report or left an answer
    /// that is not "under investigation".
    var hasCompanyTakenAction: Bool {
        let underInvestigation = IncidentAction.underInvestigation.rawValue.lowercased()
        if let last = companyResponses.last {
            let action = Self.key(last.action)
            if action == IncidentAction.close.rawValue { return true }
            if action == underInvestigation { return false }
            let isBlocking = !action.isEmpty && action != IncidentAction.pending.rawValue && action != "open"
            let hasContent = !(last.response?.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ?? true)
                || !last.documents.isEmpty
            if isBlocking || hasContent { return true }
        }
        let reportStatus = Self.key(status)
        if reportStatus == IncidentAction.close.rawValue { return true }
        if reportStatus == underInvestigation { return false }
        return !reportStatus.isEmpty && reportStatus != IncidentAction.pending.rawValue && reportStatus != "open"
    }

    var hasLatestCompanyResponse: Bool { Self.hasContent(Self.latest(companyResponses)) }

    var hasLatestSiteResponse: Bool { Self.hasContent(Self.latest(siteResponses)) }

    /// The latest site answer, else the stored site status, else pending.
    var resolvedSiteStatus: String {
        Self.latestAction(siteResponses) ?? Self.nonEmpty(siteStatus) ?? IncidentAction.pending.rawValue
    }

    /// The latest company answer. Assigned to Site Management, its answer shows until the
    /// company answers. Else the stored status, else pending.
    var resolvedCompanyStatus: String {
        if let action = Self.latestAction(companyResponses) { return action }
        if isAssignedToSiteManagement,
           let siteAction = Self.latestAction(siteResponses) ?? Self.nonEmpty(siteStatus),
           siteAction.lowercased() != IncidentAction.pending.rawValue {
            return siteAction
        }
        return Self.nonEmpty(status) ?? IncidentAction.pending.rawValue
    }

    /// Whom the report is assigned to (Flutter `assignedToLabel`); nil for nobody.
    var assigneeText: ComposedText? {
        let names = assignedUserNames.joined(separator: ", ")
        if isAssignedToSiteManagement {
            return names.isEmpty ? .key(.sitesManagement) : .joined([.key(.sitesManagement), .verbatim(" - " + names)])
        }
        let role = assignedRoleName?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        if !role.isEmpty && !names.isEmpty { return .verbatim(role + " - " + names) }
        if !role.isEmpty { return .verbatim(role) }
        if !names.isEmpty { return .verbatim(names) }
        return nil
    }

    /// The company side's last answer is a step past pending: its form changes that step.
    var isCompanyResponseEdit: Bool { Self.isPastPending(companyResponses.last?.action, among: companyResponses) }

    var isSiteResponseEdit: Bool { Self.isPastPending(siteResponses.last?.action, among: siteResponses) }

    private static func isPastPending(_ action: String?, among entries: [IncidentResponseEntry]) -> Bool {
        guard !entries.isEmpty else { return false }
        let normalized = IncidentAction.normalized(action)
        return !normalized.isEmpty && normalized != IncidentAction.pending.rawValue
    }

    /// The stored position as decimal text, as the Flutter form resends it.
    var latitudeText: String? { location.map { String($0.latitude) } ?? latitude }

    var longitudeText: String? { location.map { String($0.longitude) } ?? longitude }

    private static func key(_ text: String?) -> String {
        (text ?? "").trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
    }

    private static func nonEmpty(_ text: String?) -> String? {
        let trimmed = text?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        return trimmed.isEmpty ? nil : trimmed
    }

    private static func time(_ entry: IncidentResponseEntry) -> Date {
        entry.createdAt ?? Date(timeIntervalSince1970: 0)
    }

    private static func latest(_ entries: [IncidentResponseEntry]) -> IncidentResponseEntry? {
        entries.enumerated().max { first, second in
            let firstTime = time(first.element)
            let secondTime = time(second.element)
            return firstTime == secondTime ? first.offset < second.offset : firstTime < secondTime
        }?.element
    }

    private static func latestAction(_ entries: [IncidentResponseEntry]) -> String? {
        nonEmpty(latest(entries)?.action)
    }

    private static func hasContent(_ entry: IncidentResponseEntry?) -> Bool {
        guard let entry else { return false }
        let action = key(entry.action)
        let hasAction = !action.isEmpty && action != IncidentAction.pending.rawValue
        return hasAction || !(entry.response?.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ?? true)
            || !entry.documents.isEmpty
    }

    private static func visible(_ entries: [IncidentResponseEntry]) -> [IncidentResponseEntry] {
        entries.enumerated()
            .filter { _, entry in
                !(entry.action?.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ?? true)
                    || !(entry.response?.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ?? true)
                    || !entry.documents.isEmpty
            }
            .sorted { first, second in
                let firstTime = time(first.element)
                let secondTime = time(second.element)
                return firstTime == secondTime ? first.offset < second.offset : firstTime > secondTime
            }
            .map(\.element)
    }
}

/// What a card or the details write for a report.
enum IncidentText {
    /// `02 Dec 2026, 09:30 AM`. A missing moment is written as now, as the Flutter
    /// screens do.
    static func moment(_ date: Date?, clock: CompanyClock) -> String {
        clock.text(date ?? clock.now(), pattern: "dd MMM yyyy, hh:mm a")
    }

    /// When the incident happened. Reports written before the server kept that moment
    /// show when they were written.
    static func incidentMoment(of report: IncidentReport, clock: CompanyClock) -> String? {
        (report.incidentDate ?? report.createdAt).map { (date: Date) in moment(date, clock: clock) }
    }

    /// The type's name in a language, or a dash for a report without one.
    static func typeName(_ type: IncidentType?, languageCode: String) -> String {
        guard let type, !type.titles.isEmpty else { return "-" }
        let name = type.name(for: languageCode).trimmingCharacters(in: .whitespacesAndNewlines)
        return name.isEmpty ? "-" : name
    }

    static func filled(_ text: String?) -> String? {
        guard let text = text?.trimmingCharacters(in: .whitespacesAndNewlines), !text.isEmpty else { return nil }
        return text
    }

    static func attachments(_ documents: [TaskDocument], prefix: String, configuration: AppConfiguration?) -> [TaskAttachment] {
        documents.enumerated().compactMap { index, document in
            TaskAttachment.make(document, index: index, configuration: configuration).map { attachment in
                TaskAttachment(
                    id: prefix + "-" + attachment.id,
                    name: attachment.name,
                    url: attachment.url,
                    kind: attachment.kind,
                    previewURL: attachment.previewURL
                )
            }
        }
    }
}

/// A side's status on a card or on the details: its title and the server's word.
public struct IncidentStatusTile: Sendable, Hashable, Identifiable {
    public let id: String
    public let title: LKey
    public let status: String

    public var statusText: DisplayText { IncidentStatusText.title(status) }

    public var tint: TaskTint { IncidentStatusText.tint(status) }
}

/// An action under a report's card.
public enum IncidentCardAction: Sendable, Hashable, Identifiable {
    case viewDetails
    case edit
    case delete
    /// Adding the side's answer, or changing it once it is past pending.
    case respond(isUpdate: Bool)
    case assign
    case history

    public var id: String {
        switch self {
        case .viewDetails: return "details"
        case .edit: return "edit"
        case .delete: return "delete"
        case .respond: return "respond"
        case .assign: return "assign"
        case .history: return "history"
        }
    }

    public var title: LKey {
        switch self {
        case .viewDetails: return .viewDetails
        case .edit: return .editReport
        case .delete: return .delete
        case .respond(let isUpdate): return isUpdate ? .updateIncidentReportResponse : .addIncidentReportResponse
        case .assign: return .assign
        case .history: return .viewHistory
        }
    }
}

/// A report as a card of the list (Flutter `IncidentReportListItemView`).
public struct IncidentReportCard: Sendable, Hashable, Identifiable {
    public let id: String
    public let subject: String
    /// The company status in a chip beside the subject: the owner's site management tab.
    public let companyChip: IncidentStatusTile?
    /// The site and company statuses under the subject on the other lists.
    public let statusTiles: [IncidentStatusTile]
    public let typeName: String
    /// The report's site, for a site supervisor.
    public let siteName: String?
    public let assignedTo: ComposedText?
    public let summary: String
    public let incidentDateText: String?
    public let createdText: String
    public let attachmentCount: Int
    /// The actions in rows, as the Flutter card lays them out.
    public let actionRows: [[IncidentCardAction]]
}

/// Tells the incident report screens that a report changed on a screen above them.
@MainActor
@Observable
public final class IncidentReportChangeLog {
    public private(set) var revision = 0

    public init() {}

    public func recordChange() {
        revision += 1
    }
}

/// The rules of an incident report's files: PDFs and pictures, 30 MB each, five at most.
enum IncidentFiles {
    static let maxFiles = 5
    static let rules = FilePickRules(extensions: FilePickRules.imagesAndPDF, maxCount: maxFiles, maxMegabytes: 30)

    /// A stored file the form keeps, as the server takes it back.
    static func kept(_ document: TaskDocument) -> IncidentFile? {
        guard let path = IncidentText.filled(document.fileURL) else { return nil }
        let name = IncidentText.filled(document.name) ?? path.split(separator: "/").last.map(String.init) ?? path
        return IncidentFile(path: path, name: name, size: document.fileSize ?? 0, type: document.fileType, thumbnail: document.thumbnail)
    }

    static func uploaded(_ upload: TaskFileUpload) -> IncidentFile {
        IncidentFile(path: upload.path, name: upload.name, size: upload.size, type: upload.type, thumbnail: upload.thumbnail)
    }
}
