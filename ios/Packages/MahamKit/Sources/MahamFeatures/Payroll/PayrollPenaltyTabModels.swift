import Foundation
import Observation
import MahamCore

/// The penalties or the selfie penalties of a payroll month. Reviewers approve and reject
/// a pending penalty and revoke an approved one; a penalty whose new status the tab does
/// not list leaves it.
@MainActor
@Observable
public final class PayrollPenaltyTabModel: PayrollPenaltyListTab {
    public let list: PagedList<Penalty>
    /// The penalty whose decision is under way.
    public private(set) var busyID: String?

    @ObservationIgnored var onChange: (@MainActor () async -> Void)?
    @ObservationIgnored private let services: PayrollPenaltyServices
    @ObservationIgnored private let statuses: [PenaltyStatus]
    @ObservationIgnored private let criteria: SharedValue<PenaltyQuery>
    @ObservationIgnored private var loadedQuery: PenaltyQuery?
    @ObservationIgnored private var seenRevision: Int

    init(query: PenaltyQuery, services: PayrollPenaltyServices) {
        self.services = services
        self.statuses = query.statuses
        let criteria = SharedValue(query)
        self.criteria = criteria
        self.seenRevision = services.penaltyChanges.revision
        let penalties = services.penalties
        self.list = PagedList<Penalty> { page, limit in
            let answer = try await penalties.penalties(criteria.current, page: page, limit: limit)
            return Page(items: answer.penalties, total: answer.total)
        }
    }

    public var canView: Bool { services.session.access.allows(PenaltyRules.list) }

    private var canOpen: Bool { services.session.access.allows(PenaltyRules.view) }

    private var canReview: Bool { services.session.access.allows(PenaltyRules.review) }

    func show() async {
        guard canView else { return }
        guard list.phase == .idle || loadedQuery != criteria.current else { return }
        loadedQuery = criteria.current
        await list.reload()
    }

    func narrow(workforce: Workforce, search: String?) {
        criteria.current.workforce = workforce
        criteria.current.search = search
    }

    /// True when a listed penalty was decided elsewhere; the other tab's own decisions
    /// are in the log too, and change nothing here.
    func reappeared() async -> Bool {
        let changes = services.penaltyChanges
        guard canView, changes.revision != seenRevision else { return false }
        let changed = changes.changes(after: seenRevision)
        seenRevision = changes.revision
        var touched = false
        for penalty in changed where list.items.contains(where: { $0.id == penalty.id }) {
            replace(penalty)
            touched = true
        }
        return touched
    }

    public func card(for penalty: Penalty, languageCode: String) -> PenaltyCard {
        PenaltyCard(penalty: penalty, canReview: canReview, languageCode: languageCode, clock: services.clock)
    }

    public func open(_ penalty: Penalty) {
        guard canOpen else { return }
        services.navigation.push(.penalty(penalty))
    }

    public func approve(_ penalty: Penalty, amount: Double) async {
        guard canReview, penalty.isPending else { return }
        await decide(penalty) { steps in await steps.approve(penalty.id, amount: amount) }
    }

    public func reject(_ penalty: Penalty, reason: String) async {
        guard canReview, penalty.isPending else { return }
        await decide(penalty) { steps in await steps.reject(penalty.id, reason: reason) }
    }

    /// The revoke of an approved penalty, with the attendance choice when the penalty
    /// settles its day.
    public func makeRevokeModel(for penalty: Penalty) -> PenaltyRevokeModel {
        PenaltyRevokeModel(penalty: penalty, penalties: services.penalties, messages: services.messages)
    }

    /// After the revoke sheet: the penalty is read again.
    public func revoked(_ penalty: Penalty) async {
        await decide(penalty) { steps in await steps.reread(penalty.id) }
    }

    private func decide(_ penalty: Penalty, step: (PenaltyReviewSteps) async -> Penalty?) async {
        guard busyID == nil else { return }
        busyID = penalty.id
        let steps = PenaltyReviewSteps(penalties: services.penalties, messages: services.messages, counts: services.counts)
        let updated = await step(steps)
        busyID = nil
        guard let updated else { return }
        // The general penalty list shows the new status when it is opened again.
        services.penaltyChanges.record(updated)
        seenRevision = services.penaltyChanges.revision
        replace(updated)
        await onChange?()
    }

    private func replace(_ penalty: Penalty) {
        if PayrollPenaltyRules.keeps(penalty, in: statuses) {
            list.update(penalty)
        } else {
            list.remove(id: penalty.id)
        }
    }
}

/// The applied task penalties of a payroll month. Reviewers revoke one, which then leaves
/// the tab; a row opens the task's days.
@MainActor
@Observable
public final class PayrollTaskPenaltyTabModel: PayrollPenaltyListTab {
    public let list: PagedList<TaskPenaltyEntry>
    public private(set) var busyID: String?

    @ObservationIgnored var onChange: (@MainActor () async -> Void)?
    @ObservationIgnored private let services: PayrollPenaltyServices
    @ObservationIgnored private let criteria: SharedValue<TaskPenaltyQuery>
    @ObservationIgnored private var loadedQuery: TaskPenaltyQuery?

    init(query: TaskPenaltyQuery, services: PayrollPenaltyServices) {
        self.services = services
        let criteria = SharedValue(query)
        self.criteria = criteria
        let tasks = services.tasks
        self.list = PagedList<TaskPenaltyEntry> { page, limit in
            let answer = try await tasks.taskPenalties(criteria.current, page: page, limit: limit)
            let entries = answer.records.map { TaskPenaltyEntry(id: $0.id, record: $0) }
            return Page(items: entries, total: answer.total)
        }
    }

    public var canView: Bool { services.session.access.allows(AccessRule.managers(.key(.penaltyList))) }

    private var canRevoke: Bool { services.session.access.allows(AccessRule.company(.key(.penaltyReview))) }

    func show() async {
        guard canView else { return }
        guard list.phase == .idle || loadedQuery != criteria.current else { return }
        loadedQuery = criteria.current
        await list.reload()
    }

    func narrow(workforce: Workforce, search: String?) {
        criteria.current.workforce = workforce
        criteria.current.search = search
    }

    /// The task screens do not report their changes; the list is refreshed by pulling.
    func reappeared() async -> Bool { false }

    public func card(for entry: TaskPenaltyEntry) -> TaskPenaltyCard {
        TaskPenaltyCard(record: entry.record, canRevoke: canRevoke, clock: services.clock)
    }

    /// A row opens the days of its task.
    public func open(_ entry: TaskPenaltyEntry) {
        guard let taskID = entry.record.taskID, !taskID.isEmpty else { return }
        services.navigation.push(.taskDetails(id: taskID))
    }

    /// Takes an applied penalty back; it then leaves the tab, which lists applied ones.
    public func revoke(_ entry: TaskPenaltyEntry, reason: String) async {
        guard card(for: entry).canRevoke, busyID == nil else { return }
        busyID = entry.id
        do {
            try await services.tasks.revokeTaskPenalty(dayID: entry.id, reason: reason)
        } catch {
            busyID = nil
            TaskErrors.report(error, to: services.messages)
            return
        }
        busyID = nil
        list.remove(id: entry.id)
        services.messages.showSuccess(.key(.penaltyRevokedSuccessfully))
        await services.counts.refresh()
        await onChange?()
    }
}

/// The late check-in and early check-out requests of a payroll month that the company
/// still answers, or whose rejection settles its day and can be revoked. The answers and
/// revokes happen on the request sheets, which record the change; the tab then loads
/// again.
@MainActor
@Observable
public final class PayrollApprovalTabModel: PayrollPenaltyListTab {
    public let list: PagedList<AttendanceApproval>

    @ObservationIgnored var onChange: (@MainActor () async -> Void)?
    @ObservationIgnored private let services: PayrollPenaltyServices
    @ObservationIgnored private let criteria: SharedValue<AttendanceApprovalQuery>
    @ObservationIgnored private var loadedQuery: AttendanceApprovalQuery?
    @ObservationIgnored private var seenRevision: Int

    init(query: AttendanceApprovalQuery, services: PayrollPenaltyServices) {
        self.services = services
        let criteria = SharedValue(query)
        self.criteria = criteria
        self.seenRevision = services.approvalChanges.revision
        let approvals = services.approvals
        self.list = PagedList<AttendanceApproval>(pageSize: PayrollPenaltyRules.reviewLimit) { page, limit in
            guard page == PagedList<AttendanceApproval>.firstPageNumber else { return Page(items: []) }
            let answer = try await approvals.approvals(criteria.current, page: page, limit: limit)
            let rows = answer.approvals.filter { PayrollPenaltyRules.isReviewRow($0) }
            return Page(items: rows, total: rows.count)
        }
    }

    public var canView: Bool { services.session.access.allows(AttendanceApprovalRules.list) }

    private var mayAnswer: Bool { services.session.access.allows(AttendanceApprovalRules.answer) }

    private var mayRevoke: Bool { services.session.access.allows(AttendanceApprovalRules.revoke) }

    func show() async {
        guard canView else { return }
        guard list.phase == .idle || loadedQuery != criteria.current else { return }
        loadedQuery = criteria.current
        await list.reload()
    }

    func narrow(workforce: Workforce, search: String?) {
        criteria.current.workforce = workforce
        criteria.current.search = search
    }

    /// A tab that was never shown loads when it is.
    func reappeared() async -> Bool {
        guard canView, services.approvalChanges.revision != seenRevision else { return false }
        seenRevision = services.approvalChanges.revision
        guard loadedQuery != nil else { return false }
        await list.refresh()
        return true
    }

    public func card(for approval: AttendanceApproval, languageCode: String) -> AttendanceApprovalCard {
        AttendanceRequestPresenter.card(
            approval,
            isDetails: false,
            canAnswer: mayAnswer && AttendanceApprovalRules.isOpen(approval, for: services.session.accountType),
            canRevoke: mayRevoke && AttendanceApprovalRules.mayRevokeDayFinal(approval),
            clock: services.clock,
            languageCode: languageCode
        )
    }

    public func open(_ approval: AttendanceApproval) {
        services.navigation.push(.attendanceApprovalDetails(approval))
    }

    /// After an answer or a revoke on the tab's sheets.
    public func changed() async {
        seenRevision = services.approvalChanges.revision
        await list.refresh()
        await onChange?()
    }
}

/// The manual entry requests of a payroll month that act on the day: pending ones to
/// answer, and applied ones that settle their day and can be revoked. The answers and
/// revokes happen on the request sheets, which record the change; the tab then loads
/// again.
@MainActor
@Observable
public final class PayrollManualEntryTabModel: PayrollPenaltyListTab {
    public let list: PagedList<ManualEntryRequest>

    @ObservationIgnored var onChange: (@MainActor () async -> Void)?
    @ObservationIgnored private let services: PayrollPenaltyServices
    @ObservationIgnored private let criteria: SharedValue<ManualEntryQuery>
    @ObservationIgnored private var loadedQuery: ManualEntryQuery?
    @ObservationIgnored private var seenRevision: Int

    init(query: ManualEntryQuery, services: PayrollPenaltyServices) {
        self.services = services
        let criteria = SharedValue(query)
        self.criteria = criteria
        self.seenRevision = services.approvalChanges.revision
        let approvals = services.approvals
        self.list = PagedList<ManualEntryRequest>(pageSize: PayrollPenaltyRules.reviewLimit) { page, limit in
            guard page == PagedList<ManualEntryRequest>.firstPageNumber else { return Page(items: []) }
            let answer = try await approvals.manualEntries(criteria.current, page: page, limit: limit)
            let rows = answer.requests.filter { PayrollPenaltyRules.isReviewRow($0) }
            return Page(items: rows, total: rows.count)
        }
    }

    public var canView: Bool { services.session.access.allows(ManualEntryRules.list) }

    private var mayAnswer: Bool { services.session.access.allows(ManualEntryRules.answer) }

    private var mayRevoke: Bool { services.session.access.allows(ManualEntryRules.revoke) }

    func show() async {
        guard canView else { return }
        guard list.phase == .idle || loadedQuery != criteria.current else { return }
        loadedQuery = criteria.current
        await list.reload()
    }

    func narrow(workforce: Workforce, search: String?) {
        criteria.current.workforce = workforce
        criteria.current.search = search
    }

    /// A tab that was never shown loads when it is.
    func reappeared() async -> Bool {
        guard canView, services.approvalChanges.revision != seenRevision else { return false }
        seenRevision = services.approvalChanges.revision
        guard loadedQuery != nil else { return false }
        await list.refresh()
        return true
    }

    /// Only a site supervisor withdraws a request, so the company's card has no cancel.
    public func card(for request: ManualEntryRequest, languageCode: String) -> ManualEntryCard {
        AttendanceRequestPresenter.manualCard(
            request,
            showsSite: ManualEntryRules.showsSite(services.session.accountType),
            isDetails: false,
            canAnswer: ManualEntryRules.isPending(request) && mayAnswer,
            canCancel: false,
            canRevoke: mayRevoke && ManualEntryRules.mayRevokeDayFinal(request),
            clock: services.clock,
            languageCode: languageCode
        )
    }

    public func open(_ request: ManualEntryRequest) {
        services.navigation.push(.manualEntryDetails(request))
    }

    /// After an answer or a revoke on the tab's sheets.
    public func changed() async {
        seenRevision = services.approvalChanges.revision
        await list.refresh()
        await onChange?()
    }
}
