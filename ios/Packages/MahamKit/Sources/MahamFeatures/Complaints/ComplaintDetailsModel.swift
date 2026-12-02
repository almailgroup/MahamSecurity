import Foundation
import Observation
import MahamCore

/// One complaint in full (Flutter `ComplaintDetailsView` and its cubit): what was raised
/// with its files, the answer with its files, whom it is assigned to, and its history.
/// The guard who raised it changes it while it waits for review; the company side
/// approves or assigns it, and the assignee answers it.
@MainActor
@Observable
public final class ComplaintDetailsModel {
    public let complaintID: String
    public private(set) var complaint: Complaint?
    public private(set) var phase: LoadPhase = .idle

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let complaints: any ComplaintRepository
    @ObservationIgnored private let changes: ComplaintChangeLog
    @ObservationIgnored private let configuration: AppConfiguration?
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private var seenRevision: Int

    /// - Parameter initial: the list's row, shown while the complaint is fetched again.
    public init(
        complaintID: String,
        initial: Complaint? = nil,
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        complaints: any ComplaintRepository,
        changes: ComplaintChangeLog,
        configuration: AppConfiguration?,
        timekeeper: Timekeeper = .system
    ) {
        self.complaintID = complaintID.trimmingCharacters(in: .whitespacesAndNewlines)
        self.complaint = initial
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.complaints = complaints
        self.changes = changes
        self.configuration = configuration
        self.timekeeper = timekeeper
        self.seenRevision = changes.revision
    }

    public var clock: CompanyClock {
        session.companyClock(now: timekeeper.now)
    }

    // MARK: Who sees and does what

    /// A staff member needs `complaint_view_details`.
    public var canView: Bool {
        session.access.allows(.key(.complaintViewDetails))
    }

    /// The top of the details. Only a guard changes a complaint here, while it waits for
    /// review; nothing is deleted from the details.
    public var card: ComplaintCard? {
        guard let complaint else { return nil }
        return ComplaintText.card(
            complaint,
            access: session.access,
            isDetail: true,
            showsEdit: session.accountType == .guard && complaint.isPendingReview,
            showsDelete: false,
            opensDetails: false,
            clock: clock,
            configuration: configuration
        )
    }

    public var description: String { complaint?.description ?? "-" }

    public var attachments: [TaskAttachment] {
        files(complaint?.documents ?? [], prefix: "complaint")
    }

    /// The assignee's answer; nil while there is none.
    public var replyText: String? {
        guard let reply = complaint?.reply, !reply.isEmpty else { return nil }
        return reply
    }

    public var replyAttachments: [TaskAttachment] {
        files(complaint?.replyDocuments ?? [], prefix: "reply")
    }

    public var history: [ComplaintHistoryItem] {
        ComplaintText.history(complaint?.history ?? [], clock: clock)
    }

    /// The history is still on its way.
    public var isLoadingHistory: Bool {
        phase == .loading && (complaint?.history.isEmpty ?? true)
    }

    /// "This complaint is closed" under the history.
    public var isClosed: Bool { complaint?.status == .closed }

    /// The details' approval: a staff member always reassigns, the owner reassigns an
    /// escalated complaint.
    public var approvalIsReassignment: Bool {
        switch session.accountType {
        case .companyRole: return true
        case .company: return complaint?.reviewStatus == .escalated
        default: return false
        }
    }

    private func files(_ documents: [TaskDocument], prefix: String) -> [TaskAttachment] {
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

    // MARK: Loading

    public func load() async {
        guard canView else { return }
        guard !complaintID.isEmpty else {
            phase = complaint == nil ? .failed(Self.loadFailure) : .loaded
            return
        }
        phase = .loading
        do {
            complaint = try await complaints.complaint(id: complaintID)
            phase = .loaded
        } catch {
            if error is CancellationError || (error as? APIError) == .cancelled {
                phase = complaint == nil ? .idle : .loaded
                return
            }
            if complaint == nil {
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

    /// What the screen says when there is no complaint to show.
    static let loadFailure = ErrorSummary(title: .key(.unknownErrorTitle), message: .key(.noComplaintListFound))

    // MARK: Actions

    public func openEdit() {
        guard let complaint, card?.showsEdit == true else { return }
        navigation.push(.complaintForm(complaint))
    }

    public func openReply() {
        guard let complaint, card?.showsReply == true else { return }
        navigation.push(.complaintReply(complaint))
    }

    /// The approval sheet's answer: the complaint is fetched again, and the lists below
    /// load again when they return.
    public func approved() async {
        changes.recordChange()
        seenRevision = changes.revision
        await load()
    }
}
