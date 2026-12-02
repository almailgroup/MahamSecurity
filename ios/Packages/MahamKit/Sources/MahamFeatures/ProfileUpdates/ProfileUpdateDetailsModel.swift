import Foundation
import Observation
import MahamCore

/// What the top of a request's details shows.
public struct ProfileUpdateSummary: Sendable, Hashable {
    public let name: String
    public let imageURL: URL?
    public let siteName: String
    /// `yyyy-MM-dd` in the company's zone.
    public let requestedText: String
    public let siteStatus: ProfileUpdateStepStatus
    public let companyStatus: ProfileUpdateStepStatus
}

/// One profile update request in full: who asked, the site, each change with its current
/// and new value, the rejection reason, and approve and reject while the viewer's step is
/// open. It opens on the list's row, or on the id a notification names, and is fetched
/// again behind it.
@MainActor
@Observable
public final class ProfileUpdateDetailsModel {
    /// A reason for rejecting needs at least this many characters.
    public nonisolated static let reasonMinimumLength = 10

    public let requestID: String
    public private(set) var request: ProfileUpdateRequest?
    public private(set) var phase: LoadPhase = .idle
    public private(set) var isSubmitting = false

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let requests: any ProfileUpdateRepository
    @ObservationIgnored private let counts: PendingCounts
    @ObservationIgnored private let changes: ProfileUpdateChangeLog
    @ObservationIgnored private let configuration: AppConfiguration?
    @ObservationIgnored private let timekeeper: Timekeeper

    public init(
        requestID: String,
        initial: ProfileUpdateRequest?,
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        requests: any ProfileUpdateRepository,
        counts: PendingCounts,
        changes: ProfileUpdateChangeLog,
        configuration: AppConfiguration? = nil,
        timekeeper: Timekeeper = .system
    ) {
        self.requestID = requestID.isEmpty ? (initial?.id ?? "") : requestID
        self.request = initial
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.requests = requests
        self.counts = counts
        self.changes = changes
        self.configuration = configuration
        self.timekeeper = timekeeper
    }

    public var canView: Bool { ProfileUpdateAccess.canView(session.access) }

    // MARK: Loading

    public func load() async {
        guard canView else { return }
        guard !requestID.isEmpty else {
            phase = request == nil ? .failed(Self.loadFailure) : .loaded
            return
        }
        phase = .loading
        do {
            request = try await requests.request(id: requestID)
            phase = .loaded
        } catch {
            if error is CancellationError || (error as? APIError) == .cancelled {
                phase = request == nil ? .idle : .loaded
                return
            }
            if request == nil {
                phase = .failed((error as? APIError)?.summary ?? Self.loadFailure)
            } else {
                phase = .loaded
            }
        }
    }

    public func loadIfNeeded() async {
        guard phase == .idle else { return }
        await load()
    }

    static let loadFailure = ErrorSummary(title: .key(.unknownErrorTitle), message: .key(.noRequestsFoundDescription))

    // MARK: Content

    public var summary: ProfileUpdateSummary? {
        guard let request else { return nil }
        let card = ProfileUpdateCard(request: request)
        let clock = session.companyClock(now: timekeeper.now)
        return ProfileUpdateSummary(
            name: card.name,
            imageURL: ProfileUpdateText.pictureURL(card.imagePath, configuration: configuration),
            siteName: card.siteName,
            requestedText: clock.dayText(request.createdAt ?? clock.now()),
            siteStatus: card.siteStatus,
            companyStatus: card.companyStatus
        )
    }

    public var rows: [ProfileUpdateChangeRow] {
        guard let request else { return [] }
        let clock = session.companyClock(now: timekeeper.now)
        return request.changes.enumerated().map { index, change in
            ProfileUpdateChangeRow(change: change, index: index, clock: clock, configuration: configuration)
        }
    }

    public var rejectionReason: String? {
        ProfileUpdateText.filled(request?.rejectionReason)
    }

    /// The viewer's step is still open and the role may answer: the company while its
    /// step waits, a site supervisor while theirs does.
    public var canDecide: Bool {
        guard let request, ProfileUpdateAccess.canManage(session.access) else { return false }
        switch session.accountType {
        case .company, .companyRole:
            return request.companyStatus == nil || request.companyStatus == ProfileUpdateRequest.pendingStatus
        case .siteSupervisor:
            // The Flutter screen also counts a request without a company step as open.
            return request.siteStatus == ProfileUpdateRequest.pendingStatus || request.companyStatus == nil
        case .admin, .subAdmin, .guard, .siteManagement, .unknown:
            return false
        }
    }

    // MARK: Answers

    /// What is wrong with a reason for rejecting, or nil.
    public nonisolated static func rejectionError(for reason: String) -> DisplayText? {
        let trimmed = reason.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed.isEmpty { return .key(.rejectionReasonEmptyError) }
        if trimmed.count < reasonMinimumLength { return .key(.rejectionReasonMinLengthError) }
        return nil
    }

    /// Approves the request after the user confirmed, and goes back to the list.
    public func approve() async {
        await decide(.approve, success: .requestApprovedSuccess)
    }

    /// Rejects the request with the reason given in the sheet, and goes back to the list.
    public func reject(reason: String) async {
        let trimmed = reason.trimmingCharacters(in: .whitespacesAndNewlines)
        guard Self.rejectionError(for: trimmed) == nil else { return }
        await decide(.reject(reason: trimmed), success: .requestRejectedSuccess)
    }

    private func decide(_ decision: ProfileUpdateDecision, success: LKey) async {
        guard canDecide, !isSubmitting, !requestID.isEmpty else { return }
        isSubmitting = true
        do {
            try await requests.decide(requestID: requestID, decision)
        } catch {
            isSubmitting = false
            TaskErrors.report(error, to: messages)
            return
        }
        isSubmitting = false
        messages.showSuccess(.key(success))
        changes.recordChange()
        navigation.pop()
        await counts.refresh()
    }
}
