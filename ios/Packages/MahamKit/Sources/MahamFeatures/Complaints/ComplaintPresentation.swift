import Foundation
import Observation
import MahamCore

/// The Flutter app's colours of complaint states (`ComplaintStatus`, `ComplainReviewStatus`
/// and `ComplaintHistoryStatus`).
public enum ComplaintColors {
    public static let yellow: ColorHex = 0xF5AF19
    /// Material blue, the Flutter `AppColors.blue`.
    public static let blue: ColorHex = 0x2196F3
    public static let green: ColorHex = 0x00AA73
    public static let grey: ColorHex = 0x9E9E9E
    public static let red: ColorHex = 0xF1023B
}

public extension ComplaintStatus {
    var title: LKey {
        switch self {
        case .pending: return .pending
        case .inProgress: return .inprogress
        case .resolved: return .resolved
        case .closed: return .closed
        }
    }

    var tint: TaskTint {
        switch self {
        case .pending: return .hex(ComplaintColors.yellow)
        case .inProgress: return .hex(ComplaintColors.blue)
        case .resolved: return .hex(ComplaintColors.green)
        case .closed: return .hex(ComplaintColors.grey)
        }
    }

    /// What the assignee may set: every status but closed, which only the server sets.
    static let replyChoices: [ComplaintStatus] = [.pending, .inProgress, .resolved]
}

public extension ComplaintReviewStatus {
    var title: LKey {
        switch self {
        case .pendingReview: return .pendingReview
        case .approved: return .approved
        case .escalated: return .escalated
        }
    }

    var tint: TaskTint {
        switch self {
        case .pendingReview: return .hex(ComplaintColors.yellow)
        case .approved: return .hex(ComplaintColors.blue)
        case .escalated: return .hex(ComplaintColors.green)
        }
    }
}

public extension ComplaintAssignType {
    /// The choice in the approval sheet: "Member" for a role.
    var title: LKey {
        switch self {
        case .role: return .member
        case .siteSupervisor: return .siteSupervisor
        case .siteManagement: return .sitesManagement
        }
    }
}

public extension Complaint {
    /// A missing status reads as pending, as the Flutter screens show it.
    var shownStatus: ComplaintStatus { status ?? .pending }

    var shownReviewStatus: ComplaintReviewStatus { reviewStatus ?? .pendingReview }

    /// The priority as the task priorities name and colour it; anything unknown is
    /// medium, as the Flutter `ComplaintPriority.fromValue` reads it.
    var priorityLevel: TaskPriority { TaskPriority(rawValue: priority ?? 0) ?? .medium }

    var isPendingReview: Bool { shownReviewStatus == .pendingReview }

    /// Approved or escalated: the company has acted.
    var isPostApproval: Bool { shownReviewStatus == .approved || shownReviewStatus == .escalated }
}

/// Who may do what with a complaint (Flutter `complaint_flow.dart` and the list card).
enum ComplaintRules {
    /// The owner only reads a complaint that waits for review, that is approved, or that
    /// is escalated and already assigned (Flutter `companyComplainIsViewOnly`).
    static func isViewOnlyForCompany(_ complaint: Complaint) -> Bool {
        switch complaint.shownReviewStatus {
        case .pendingReview, .approved:
            return true
        case .escalated:
            return hasAssignment(complaint)
        }
    }

    static func hasAssignment(_ complaint: Complaint) -> Bool {
        [complaint.assignToRoleID, complaint.assignToSiteManagementID, complaint.assignToSiteSupervisorID, complaint.assignToSiteID]
            .contains { ($0 ?? "").isEmpty == false }
    }

    /// The reply button (Flutter `canShowComplainReply`).
    static func canReply(_ complaint: Complaint, access: AccessControl) -> Bool {
        if complaint.shownStatus == .resolved || complaint.shownStatus == .closed { return false }
        if complaint.isPendingReview { return false }
        switch access.accountType {
        case .company:
            return !isViewOnlyForCompany(complaint)
        case .companyRole:
            return access.permissions.contains(.complaintReply) && complaint.isPostApproval
        case .siteSupervisor:
            return (complaint.assignToSiteSupervisorID ?? "").isEmpty == false && complaint.isPostApproval
        default:
            return false
        }
    }

    /// The approve button: the owner while the complaint waits for review or is
    /// escalated, a staff member whenever the server allows it.
    static func canApprove(_ complaint: Complaint, accountType: AccountType) -> Bool {
        switch accountType {
        case .company:
            return complaint.canApprove && (complaint.reviewStatus == .pendingReview || complaint.reviewStatus == .escalated)
        case .companyRole:
            return complaint.canApprove
        default:
            return false
        }
    }

    /// The line after "Assign To" (Flutter `complainAssignedToLabel`).
    static func assignedToLabel(_ complaint: Complaint) -> ComposedText {
        if let assignedTo = filled(complaint.assignedTo) {
            return .verbatim(assignedTo)
        }
        let roleName = filled(complaint.assignToRole?.roleName)
        if complaint.isPendingReview {
            return roleName.map { ComposedText.verbatim($0) } ?? .key(.pending)
        }
        guard complaint.isPostApproval else { return .verbatim("-") }
        if let roleName {
            let names = complaint.assignToUsers.compactMap { filled($0.name) }.joined(separator: ", ")
            var parts: [DisplayText] = [.verbatim(roleName + " ("), .key(.role), .verbatim(")")]
            if !names.isEmpty {
                parts.append(.verbatim(" - " + names))
            }
            return .joined(parts)
        }
        if let supervisor = filled(complaint.assignToSiteSupervisor?.name) {
            return .joined([.key(.siteSupervisor), .verbatim(": " + supervisor)])
        }
        if let site = filled(complaint.assignToSiteManagement?.name) ?? filled(complaint.assignToSite?.name) {
            return .joined([.key(.sitesManagement), .verbatim(": " + site)])
        }
        if complaint.shownReviewStatus == .escalated {
            return .key(.companyManagement)
        }
        return .verbatim("-")
    }

    static func filled(_ text: String?) -> String? {
        guard let text = text?.trimmingCharacters(in: .whitespacesAndNewlines), !text.isEmpty else { return nil }
        return text
    }
}

/// The person who raised a complaint, as a card shows them to the company side.
public struct ComplaintReporter: Sendable, Hashable {
    public let name: String
    public let email: String
    public let mobile: String
    public let imageURL: URL?
}

/// A complaint as a card of the list or the top of its detail.
public struct ComplaintCard: Sendable, Hashable, Identifiable {
    public let id: String
    public let subject: String
    public let status: ComplaintStatus
    public let priority: TaskPriority
    public let reviewStatus: ComplaintReviewStatus
    /// Nil for a guard, who reads their own complaints.
    public let reporter: ComplaintReporter?
    /// The description under the title, on a guard's list only.
    public let summary: String?
    /// "Assign To", for the owner and company staff.
    public let assignedTo: ComposedText?
    /// `2 Dec, 2026`.
    public let createdText: String
    public let showsApprove: Bool
    public let showsReply: Bool
    public let showsEdit: Bool
    public let showsDelete: Bool
    /// A tap opens the details.
    public let opensDetails: Bool

    public var hasFooterActions: Bool { showsEdit || showsDelete }

    public var hasActions: Bool { showsApprove || showsReply || showsEdit || showsDelete }
}

/// One step of a complaint's history as the timeline shows it.
public struct ComplaintHistoryItem: Sendable, Hashable, Identifiable {
    public let id: Int
    public let title: DisplayText
    public let tint: TaskTint
    public let sentence: ComposedText
    /// `Name  | 02 Dec 2026, 02:30 PM`.
    public let byline: String
}

enum ComplaintText {
    /// `2 Dec, 2026`, as the cards show a complaint's day.
    static func day(_ date: Date?, clock: CompanyClock) -> String {
        date.map { clock.text($0, pattern: "d MMM, yyyy") } ?? ""
    }

    static func card(
        _ complaint: Complaint,
        access: AccessControl,
        isDetail: Bool,
        showsEdit: Bool,
        showsDelete: Bool,
        opensDetails: Bool,
        clock: CompanyClock,
        configuration: AppConfiguration?
    ) -> ComplaintCard {
        let isGuard = access.accountType == .guard
        let reporter: ComplaintReporter? = isGuard ? nil : ComplaintReporter(
            name: ComplaintRules.filled(complaint.user?.name) ?? "-",
            email: ComplaintRules.filled(complaint.user?.email) ?? "-",
            mobile: ComplaintRules.filled(complaint.user?.mobile) ?? "-",
            imageURL: VisitorText.pictureURL(complaint.user?.profileImage, configuration: configuration)
        )
        let showsAssignee = access.accountType == .company || access.accountType == .companyRole
        return ComplaintCard(
            id: complaint.id,
            subject: complaint.subject ?? "",
            status: complaint.shownStatus,
            priority: complaint.priorityLevel,
            reviewStatus: complaint.shownReviewStatus,
            reporter: reporter,
            summary: isGuard && !isDetail ? (complaint.description ?? "-") : nil,
            assignedTo: showsAssignee ? ComplaintRules.assignedToLabel(complaint) : nil,
            createdText: day(complaint.createdAt, clock: clock),
            showsApprove: ComplaintRules.canApprove(complaint, accountType: access.accountType),
            showsReply: ComplaintRules.canReply(complaint, access: access),
            showsEdit: showsEdit,
            showsDelete: showsDelete,
            opensDetails: opensDetails
        )
    }

    // MARK: History

    private static let knownActions: [String: (LKey, ColorHex)] = [
        "COMPLAINT_CREATED": (.complaintCreated, ComplaintColors.green),
        "COMPLAINT_UPDATED": (.complaintUpdated, ComplaintColors.blue),
        "COMPLAINT_DELETED": (.complaintDeleted, ComplaintColors.red),
        "STATUS_CHANGED": (.statusChanged, ComplaintColors.yellow),
        "REPLY_ADDED": (.replyAdded, ComplaintColors.blue),
        "REPLY_AND_STATUS_CHANGED": (.replyAndStatusChanged, ComplaintColors.yellow),
        "AUTO_ESCALATED_TO_COMPANY": (.autoEscalatedToCompany, ComplaintColors.red),
    ]

    /// The history in the server's order, each step with its title, colour and sentence.
    static func history(_ entries: [ComplaintHistoryEntry], clock: CompanyClock) -> [ComplaintHistoryItem] {
        entries.enumerated().map { index, entry in
            let action = entry.action?.trimmingCharacters(in: .whitespacesAndNewlines).uppercased() ?? ""
            let known = knownActions[action]
            let title: DisplayText
            if action.isEmpty {
                title = .verbatim("-")
            } else if let known {
                title = .key(known.0)
            } else {
                // The Flutter timeline shows the server's own word for the steps it does
                // not name.
                title = .verbatim(entry.action ?? action)
            }
            let date = entry.createdAt.map { clock.text($0, pattern: "dd MMM yyyy, hh:mm a") } ?? "-"
            return ComplaintHistoryItem(
                id: index,
                title: title,
                tint: .hex(known?.1 ?? ComplaintColors.blue),
                sentence: sentence(entry, action: action),
                byline: (entry.actorName ?? "-") + "  | " + date
            )
        }
    }

    static func sentence(_ entry: ComplaintHistoryEntry, action: String) -> ComposedText {
        let name = filledName(entry.assigneeName)
        switch action {
        case "COMPLAINT_CREATED":
            if let name {
                return .format(.complaintWasSubmittedAndAssignedToActionAssignNameForReview, [.verbatim(name)])
            }
            return .key(.complaintWasSubmittedAndIsWaitingForReview)
        case "COMPLAINT_UPDATED": return .key(.complaintDetailsWereUpdated)
        case "COMPLAINT_DELETED": return .key(.complaintWasDeleted)
        case "STATUS_CHANGED":
            return .format(.statusChangedFromFromStatusToToStatus, [statusText(entry.fromStatus), statusText(entry.toStatus)])
        case "REASSIGNED": return .format(.complaintWasReassignedToActionAssignName, [.verbatim(name ?? "-")])
        case "REPLY_ADDED": return .key(.aNewReplyWasAdded)
        case "REPLY_AND_STATUS_CHANGED":
            return .format(
                .aReplyWasAddedAndStatusChangedFromFromStatusToToStatus,
                [statusText(entry.fromStatus), statusText(entry.toStatus)]
            )
        case "AUTO_ESCALATED_TO_COMPANY": return .key(.complaintWasAutomaticallyEscalatedToTheCompany)
        case "APPROVED": return .format(.complaintWasApprovedAndAssignedToActionAssignName, [.verbatim(name ?? "-")])
        case "ASSIGNED": return .format(.complaintWasAssignedToActionAssignName, [.verbatim(name ?? "-")])
        case "ESCALATED": return .key(.complaintWasAutomaticallyEscalatedToTheCeo)
        case "CLOSED": return .key(.complaintWasClosed)
        default: return .verbatim("-")
        }
    }

    private static func filledName(_ name: String?) -> String? {
        guard let name, !name.isEmpty else { return nil }
        return name
    }

    private static func statusText(_ value: Int?) -> DisplayText {
        guard let status = value.flatMap(ComplaintStatus.init(rawValue:)) else { return .verbatim("-") }
        return .key(status.title)
    }
}

/// The rules of a complaint's files (Flutter `_validateComplaintPickerFiles` and
/// `onPickDocuments`): PDFs and pictures, 30 MB each, six at most.
enum ComplaintFiles {
    static let maxFiles = 6
    static let rules = FilePickRules(extensions: FilePickRules.imagesAndPDF, maxCount: maxFiles, maxMegabytes: 30)
}

/// Sends picked files to storage the way the complaint and incident report forms do: in
/// the `document` folder, each described as a `document`.
enum DocumentUploads {
    static let type = "document"

    static func upload(_ files: [PickedFile], with uploads: any UploadRepository) async throws -> [TaskFileUpload] {
        try await TaskUploads.upload(files, with: uploads).map { stored in
            TaskFileUpload(path: stored.path, name: stored.name, size: stored.size, type: type, thumbnail: stored.thumbnail)
        }
    }
}

/// Tells the complaint screens that a complaint changed on a screen above them: raised,
/// changed, approved, answered or deleted.
@MainActor
@Observable
public final class ComplaintChangeLog {
    public private(set) var revision = 0

    public init() {}

    public func recordChange() {
        revision += 1
    }
}
