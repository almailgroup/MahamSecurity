import Foundation
import Observation
import MahamCore

/// One request in the list.
public struct AccountDeletionEntry: Sendable, Hashable, Identifiable {
    public let id: String
    public var request: AccountDeletionRequest

    public init(id: String, request: AccountDeletionRequest) {
        self.id = id
        self.request = request
    }
}

/// How a reviewer's step of a request stands. Anything the app does not know reads as
/// pending, as in the Flutter app.
public enum AccountDeletionStepStatus: Sendable, Hashable {
    case pending
    case approved
    case rejected

    public init(_ value: Int?) {
        switch value {
        case AccountDeletionRequest.approvedStatus: self = .approved
        case AccountDeletionRequest.rejectedStatus: self = .rejected
        default: self = .pending
        }
    }

    public var title: LKey {
        switch self {
        case .pending: return .pending
        case .approved: return .approved
        case .rejected: return .rejected
        }
    }
}

/// What a request's card and its details dialog show.
public struct AccountDeletionCard: Sendable, Hashable {
    public struct Reason: Sendable, Hashable, Identifiable {
        public let label: LKey
        public let text: String

        public var id: String { label.rawValue }
    }

    /// A dash when the server names nobody.
    public let name: String
    /// Nil when the site is not shown: a site supervisor's request belongs to no site.
    public let siteName: String?
    /// `dd/MM/yyyy HH:mm` in the company's zone, or a dash.
    public let requestedText: String
    /// Nil when only the company reviews the request.
    public let siteStatus: AccountDeletionStepStatus?
    public let companyStatus: AccountDeletionStepStatus
    public let reasons: [Reason]
    /// Whether the viewer may approve or reject it now.
    public let canDecide: Bool
}

/// "Account Delete Request": the requests to delete an account that the signed-in user
/// reviews. The company's menu opens it for one kind of requester; a site supervisor's,
/// and a notification, open it for all.
@MainActor
@Observable
public final class AccountDeletionListModel {
    public let requester: AccountType?
    public let list: PagedList<AccountDeletionEntry>
    /// The request whose answer is being sent.
    public private(set) var busyRequestID: String?

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let deletions: any AccountDeletionRepository
    @ObservationIgnored private let counts: PendingCounts
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private let criteria: SharedValue<AccountDeletionQuery>
    @ObservationIgnored private let searchField: ListSearch

    public init(
        requester: AccountType?,
        session: SessionStore,
        messages: MessageCenter,
        deletions: any AccountDeletionRepository,
        counts: PendingCounts,
        timekeeper: Timekeeper = .system
    ) {
        self.requester = requester
        self.session = session
        self.messages = messages
        self.deletions = deletions
        self.counts = counts
        self.timekeeper = timekeeper
        let criteria = SharedValue(AccountDeletionQuery(requesterType: requester))
        self.criteria = criteria
        self.searchField = ListSearch(sleep: timekeeper.sleep)
        self.list = PagedList<AccountDeletionEntry> { page, limit in
            let answer = try await deletions.requests(criteria.current, page: page, limit: limit)
            let entries = answer.requests.enumerated().map { index, request in
                AccountDeletionEntry(id: request.id ?? "page-\(page)-\(index)", request: request)
            }
            return Page(items: entries, total: answer.total)
        }
    }

    /// "Employee — Account Delete Request" for one kind of requester, else the plain title.
    public var title: ComposedText {
        guard let requester, let role = Self.title(of: requester) else { return .key(.accountDeleteRequest) }
        return .joined([.key(role), .verbatim(" — "), .key(.accountDeleteRequest)])
    }

    static func title(of requester: AccountType) -> LKey? {
        switch requester {
        case .guard: return .employee
        case .siteManagement: return .sitesManagement
        case .siteSupervisor: return .siteSupervisor
        case .companyRole: return .companyRole
        case .admin, .subAdmin, .company, .unknown: return nil
        }
    }

    // MARK: Who sees what

    /// A Company role needs `account_delete_req_list`.
    public var canView: Bool { session.access.allows(.accountDeleteRequestList) }

    /// A Company role needs `account_delete_req_approve_reject` to answer any request.
    private var mayDecide: Bool { session.access.allows(.accountDeleteRequestApproveReject) }

    /// The viewer's own step of one request is still open (Flutter `canCompanyAct`).
    func canDecide(_ request: AccountDeletionRequest) -> Bool {
        guard mayDecide else { return false }
        let requesterType = AccountType(serverValue: request.requesterType ?? AccountType.guard.serverValue)
        let companyMayAct = request.companyStatus == AccountDeletionRequest.pendingStatus
        switch session.accountType {
        case .company:
            return companyMayAct
        case .companyRole:
            return companyMayAct && [.guard, .siteManagement, .siteSupervisor].contains(requesterType)
        case .siteSupervisor:
            return request.siteStatus == AccountDeletionRequest.pendingStatus && requesterType == .guard
        case .admin, .subAdmin, .guard, .siteManagement, .unknown:
            return false
        }
    }

    // MARK: Loading

    public func start() async {
        guard canView else { return }
        await list.loadIfNeeded()
    }

    public func search(_ text: String) async {
        guard canView, let query = await searchField.settle(text) else { return }
        criteria.current.search = query
        await list.reload()
    }

    // MARK: Rows

    public func card(for entry: AccountDeletionEntry) -> AccountDeletionCard {
        let request = entry.request
        let requesterType = requester
            ?? AccountType(serverValue: request.requesterType ?? AccountType.guard.serverValue)
        let clock = session.companyClock(now: timekeeper.now)
        var reasons: [AccountDeletionCard.Reason] = []
        if let text = Self.filled(request.reason) {
            reasons.append(AccountDeletionCard.Reason(label: .accountDeleteReason, text: text))
        }
        if let text = Self.filled(request.siteRejectReason) {
            reasons.append(AccountDeletionCard.Reason(label: .siteRejectReason, text: text))
        }
        if let text = Self.filled(request.companyRejectReason) {
            reasons.append(AccountDeletionCard.Reason(label: .companyRejectReason, text: text))
        }
        return AccountDeletionCard(
            name: Self.filled(request.name) ?? "—",
            siteName: requesterType == .siteSupervisor ? nil : (Self.filled(request.siteName) ?? "—"),
            requestedText: request.createdAt.map { clock.text($0, pattern: "dd/MM/yyyy HH:mm") } ?? "—",
            siteStatus: requesterType == .guard ? AccountDeletionStepStatus(request.siteStatus) : nil,
            companyStatus: AccountDeletionStepStatus(request.companyStatus),
            reasons: reasons,
            canDecide: canDecide(request)
        )
    }

    static func filled(_ text: String?) -> String? {
        guard let trimmed = text?.trimmingCharacters(in: .whitespacesAndNewlines), !trimmed.isEmpty else { return nil }
        return trimmed
    }

    // MARK: Answers

    /// What is wrong with a reason for rejecting, or nil.
    public nonisolated static func rejectionError(for reason: String) -> DisplayText? {
        InputValidator.dartTrimmed(reason).isEmpty ? .key(.rejectReasonCannotBeEmpty) : nil
    }

    /// Approves a request after the user confirmed.
    public func approve(_ entry: AccountDeletionEntry) async {
        await decide(entry, .approve, success: .accountDeleteRequestApprovedSuccess)
    }

    /// Rejects a request with the reason given in the sheet.
    public func reject(_ entry: AccountDeletionEntry, reason: String) async {
        let trimmed = InputValidator.dartTrimmed(reason)
        guard Self.rejectionError(for: trimmed) == nil else { return }
        await decide(entry, .reject(reason: trimmed), success: .accountDeleteRequestRejectedSuccess)
    }

    private func decide(_ entry: AccountDeletionEntry, _ decision: AccountDeletionDecision, success: LKey) async {
        guard busyRequestID == nil, canDecide(entry.request), let id = entry.request.id else { return }
        busyRequestID = id
        do {
            try await deletions.decide(requestID: id, decision)
        } catch {
            busyRequestID = nil
            TaskErrors.report(error, to: messages)
            return
        }
        busyRequestID = nil
        messages.showSuccess(.key(success))
        async let badges: Void = counts.refresh()
        await list.refresh()
        await badges
    }
}
