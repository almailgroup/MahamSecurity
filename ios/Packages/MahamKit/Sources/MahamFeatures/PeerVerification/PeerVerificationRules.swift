import Foundation
import Observation
import MahamCore

/// Who may do what with peer verifications (Flutter `peer_verification_helpers.dart`). The
/// owner and site supervisors may do everything; a staff member needs the matching
/// permission; a guard only answers the checks assigned to them.
public enum PeerVerificationRules {
    public static let list = AccessRule.managers(.key(.peerVerificationList))
    public static let assign = AccessRule.managers(.key(.peerVerificationAdd))
    public static let reassign = AccessRule.managers(.key(.peerVerificationUpdate))
    public static let close = AccessRule.managers(.key(.peerVerificationClose))
    public static let viewPhoto = AccessRule.managers(.key(.peerVerificationView))

    /// Deadline in minutes: 30 unless changed, between 5 and 240 as on the server.
    public static let defaultDeadline = 30
    public static let deadlineRange = 5...240
    /// The most colleagues one check may ask.
    public static let maximumColleagues = 20
    /// The longest note of a close or an answer.
    public static let noteLimit = 500

    /// A check assigned by the company side is closed by the company side; one assigned by
    /// a site supervisor, by a site supervisor (server `canActorClosePeerVerification`).
    public static func isSameSide(actor: AccountType, creator: AccountType?) -> Bool {
        guard let creator else { return false }
        let companySide: Set<AccountType> = [.company, .companyRole]
        if companySide.contains(creator) { return companySide.contains(actor) }
        if creator == .siteSupervisor { return actor == .siteSupervisor }
        if creator == .siteManagement { return actor == .siteManagement }
        return false
    }

    /// A pending or failed check, by a reviewer with the close permission on its side.
    public static func canClose(_ record: PeerVerification, access: AccessControl) -> Bool {
        guard access.allows(close) else { return false }
        guard record.status == .pending || record.status == .failed else { return false }
        return isSameSide(actor: access.accountType, creator: record.assignedBy?.accountType)
    }

    /// Only a failed check is assigned again, as in the Flutter app; the server would also
    /// take a pending one.
    public static func canReassign(_ record: PeerVerification, access: AccessControl) -> Bool {
        access.allows(reassign) && record.status == .failed
    }

    /// The owner and staff filter the list by site; a site supervisor's list is already
    /// limited to their sites.
    public static func showsSiteFilter(_ accountType: AccountType) -> Bool {
        accountType == .company || accountType == .companyRole
    }
}

public extension PeerVerificationStatus {
    var title: LKey {
        switch self {
        case .pending: return .pending
        case .verified: return .peerVerificationVerified
        case .failed: return .peerVerificationFailed
        case .closed: return .closed
        }
    }

    var tint: TaskTint {
        switch self {
        case .pending: return .hex(TaskColors.yellow)
        case .verified: return .hex(TaskColors.green)
        case .failed: return .danger
        case .closed: return .muted
        }
    }

    /// The choices of the status filter, after "All statuses".
    static let filterChoices: [PeerVerificationStatus] = [.pending, .verified, .failed, .closed]
}

public extension PeerVerificationFailure {
    var title: LKey {
        switch self {
        case .deadline: return .peerVerificationReasonDeadline
        case .outsideSite: return .peerVerificationReasonOutside
        case .checkedOut: return .peerVerificationReasonCheckedOut
        }
    }
}

/// Lets the peer verification lists know that a check changed on a screen above them.
@MainActor
@Observable
public final class PeerVerificationChangeLog {
    public private(set) var revision = 0

    public init() {}

    public func recordChange() {
        revision += 1
    }
}

/// What a check's card shows. A guard's card leaves out the status, the colleagues and who
/// assigned it.
public struct PeerVerificationCard: Sendable, Hashable {
    /// "—" when the record names nobody.
    public let employeeName: String
    public let status: PeerVerificationStatus
    public let failure: PeerVerificationFailure?
    public let siteName: String?
    public let colleagues: String?
    public let assignedBy: String?
    /// `05 Dec 2026, 14:30` in the company's time, or "—".
    public let deadline: String
    public let isAssignedToViewer: Bool

    init(record: PeerVerification, isAssignedToViewer: Bool, clock: CompanyClock, languageCode: String) {
        employeeName = PeerVerificationText.orDash(record.employee?.name)
        status = record.status
        failure = record.failure
        siteName = PeerVerificationText.filled(record.site?.name)
        colleagues = isAssignedToViewer ? nil : PeerVerificationText.filled(record.colleagueNames)
        assignedBy = isAssignedToViewer ? nil : PeerVerificationText.filled(record.assignedBy?.name)
        deadline = PeerVerificationText.moment(record.deadlineAt, clock: clock, languageCode: languageCode)
        self.isAssignedToViewer = isAssignedToViewer
    }
}

enum PeerVerificationText {
    static let dash = "\u{2014}"

    static func filled(_ text: String?) -> String? {
        guard let trimmed = text?.trimmingCharacters(in: .whitespacesAndNewlines), !trimmed.isEmpty else { return nil }
        return trimmed
    }

    static func orDash(_ text: String?) -> String {
        filled(text) ?? dash
    }

    static func moment(_ date: Date?, clock: CompanyClock, languageCode: String) -> String {
        guard let date else { return dash }
        return clock.text(date, pattern: "dd MMM yyyy, HH:mm", languageCode: languageCode)
    }
}
