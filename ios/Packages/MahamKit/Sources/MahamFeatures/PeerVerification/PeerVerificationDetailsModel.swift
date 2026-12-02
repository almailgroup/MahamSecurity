import Foundation
import Observation
import MahamCore

/// Everything a check's own screen shows. Empty values read "—", as in the Flutter screen.
public struct PeerVerificationDetails: Sendable, Hashable {
    /// Shown only to those who may see the photo.
    public let photoPath: String?
    public let employee: String
    public let colleagues: String
    public let assignedBy: String
    public let site: String
    public let deadline: String
    public let photoTime: String
    public let status: PeerVerificationStatus
    public let failure: PeerVerificationFailure?
    public let submitNote: String?
    public let reviewNote: String?
}

/// One check in full (Flutter `PeerVerificationDetailScreen`): the photo for those who may
/// see it, the people, the site, the times and the status. A reviewer may close the check or
/// assign a failed one again.
@MainActor
@Observable
public final class PeerVerificationDetailsModel {
    public let record: PeerVerification
    public private(set) var isClosing = false

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let peers: any PeerVerificationRepository
    @ObservationIgnored private let changes: PeerVerificationChangeLog
    @ObservationIgnored private let timekeeper: Timekeeper
    /// The change count when "Assign again" was opened; a change since then means the check
    /// was assigned again, and this screen goes back too.
    @ObservationIgnored private var revisionAtReassign: Int?

    public init(
        record: PeerVerification,
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        peers: any PeerVerificationRepository,
        changes: PeerVerificationChangeLog,
        timekeeper: Timekeeper = .system
    ) {
        self.record = record
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.peers = peers
        self.changes = changes
        self.timekeeper = timekeeper
    }

    public var canView: Bool { session.access.allows(PeerVerificationRules.list) }

    public var canViewPhoto: Bool { session.access.allows(PeerVerificationRules.viewPhoto) }

    public var canClose: Bool { PeerVerificationRules.canClose(record, access: session.access) }

    public var canReassign: Bool { PeerVerificationRules.canReassign(record, access: session.access) }

    public func details(languageCode: String) -> PeerVerificationDetails {
        let clock = session.companyClock(now: timekeeper.now)
        return PeerVerificationDetails(
            photoPath: canViewPhoto ? PeerVerificationText.filled(record.photoPath) : nil,
            employee: PeerVerificationText.orDash(record.employee?.name),
            colleagues: PeerVerificationText.orDash(record.colleagueNames),
            assignedBy: PeerVerificationText.orDash(record.assignedBy?.name),
            site: PeerVerificationText.orDash(record.site?.name),
            deadline: PeerVerificationText.moment(record.deadlineAt, clock: clock, languageCode: languageCode),
            photoTime: PeerVerificationText.moment(record.capturedAt, clock: clock, languageCode: languageCode),
            status: record.status,
            failure: record.failure,
            submitNote: PeerVerificationText.filled(record.submitNote),
            reviewNote: PeerVerificationText.filled(record.reviewNote)
        )
    }

    // MARK: Close

    /// Closes the check with the optional review note, then goes back to the list.
    public func close(note: String) async {
        guard canClose, !isClosing else { return }
        isClosing = true
        defer { isClosing = false }
        let trimmed = note.trimmingCharacters(in: .whitespacesAndNewlines)
        do {
            try await peers.close(id: record.id, reviewNote: trimmed.isEmpty ? nil : trimmed)
            changes.recordChange()
            messages.showSuccess(.key(.closed))
            navigation.pop()
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    // MARK: Assign again

    public func reassign() {
        guard canReassign else { return }
        revisionAtReassign = changes.revision
        navigation.push(.peerVerificationAssign(.again(record)))
    }

    /// Call when the screen comes back to the front: after the check was assigned again,
    /// the user is taken back to the list, as in the Flutter app.
    public func reappeared() {
        guard let revision = revisionAtReassign else { return }
        revisionAtReassign = nil
        if changes.revision != revision {
            navigation.pop()
        }
    }
}
