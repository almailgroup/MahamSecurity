import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

/// The payroll harness with the lists the month's penalty list reads.
@MainActor
private struct PenaltyListHarness {
    let base: PayrollHarness
    let penalties = StubPenaltyRepository()
    let tasks = StubTaskRepository()
    let approvals = StubAttendanceApprovalRepository()
    let selfieRequests = StubSelfieRequestRepository()
    let penaltyChanges = PenaltyChangeLog()
    let approvalChanges = ApprovalChangeLog()

    init(_ accountType: AccountType = .company, permissions: [PermissionKey] = []) async {
        base = await PayrollHarness(accountType, permissions: permissions)
    }

    func model(_ workforce: Workforce = .employees) -> PayrollPenaltyListModel {
        PayrollPenaltyListModel(
            period: PayrollMonth(month: 2, year: 2026, workforce: workforce),
            services: PayrollPenaltyServices(
                session: base.session,
                navigation: base.navigation,
                messages: base.messages,
                penalties: penalties,
                tasks: tasks,
                approvals: approvals,
                selfieRequests: selfieRequests,
                counts: base.menu.counts,
                penaltyChanges: penaltyChanges,
                approvalChanges: approvalChanges,
                payrollChanges: base.changes,
                timekeeper: base.time
            )
        )
    }

    /// The list calls only, without the one-row count calls.
    var penaltyListQueries: [PenaltyQuery] {
        penalties.queries.get().filter { $0.statuses != [.pending] }
    }

    var approvalListQueries: [AttendanceApprovalQuery] {
        approvals.approvalQueries.get().filter { !$0.companyStatuses.isEmpty }
    }

    var manualListQueries: [ManualEntryQuery] {
        approvals.manualQueries.get().filter { !$0.statuses.isEmpty }
    }
}

private func taskRecord(_ id: String) -> TaskPenaltyRecord {
    TaskPenaltyRecord(
        id: id,
        startDate: HomeSample.date("2026-02-10T05:00:00Z"),
        amount: 5,
        decision: TaskPenaltyDecision.applied.rawValue,
        personName: "Ali",
        taskID: "t-1",
        taskTitle: "Lock the gate"
    )
}

@MainActor
@Suite("Payroll: the month's penalty list")
struct PayrollPenaltyListTests {
    private static let staffKeys: [PermissionKey] = [.payrollRelease, .payrollSettingList]
    private static let month = (from: "2026-02-01", to: "2026-02-28")

    @Test("the penalties tab lists the month's pending and approved penalties of the workforce")
    func penaltiesQuery() async {
        let harness = await PenaltyListHarness()
        let model = harness.model(.siteSupervisors)

        await model.start()

        #expect(model.workforce == .siteSupervisors)
        #expect(model.tab == .penalties)
        #expect(harness.penaltyListQueries == [
            PenaltyQuery(statuses: [.pending, .approved], fromDate: Self.month.from, toDate: Self.month.to, workforce: .siteSupervisors),
        ])
        #expect(harness.tasks.penaltyQueries.get().isEmpty)
        #expect(harness.approvalListQueries.isEmpty)
        #expect(model.monthTitle(languageCode: "en") == "February 2026")
    }

    @Test("both workforces' counts are read for the month; a failed one counts 0")
    func counts() async {
        let harness = await PenaltyListHarness()
        harness.penalties.answer.set { query, limit in
            guard limit == 1 else { return PenaltyPage() }
            return PenaltyPage(total: query.workforce == .employees ? 3 : 1)
        }
        harness.selfieRequests.pages.set([1: .success(SelfieRequestPage(total: 2))])
        harness.approvals.approvalAnswer.set { query, _ in
            guard query.workforce == .employees else { throw APIError.noConnection }
            return AttendanceApprovalPage(total: 4)
        }
        harness.approvals.manualAnswer.set { query, _ in
            ManualEntryPage(total: query.workforce == .employees ? 6 : 7)
        }
        let model = harness.model()

        await model.start()

        #expect(model.counts[.employees] == PayrollPenaltyCounts(penalties: 3, selfie: 2, approvals: 4, manualEntries: 6))
        #expect(model.counts[.siteSupervisors] == PayrollPenaltyCounts(penalties: 1, selfie: 0, approvals: 0, manualEntries: 7))
        #expect(model.count(for: Workforce.employees) == 15)
        #expect(model.count(for: Workforce.siteSupervisors) == 8)
        #expect(model.count(for: PayrollPenaltyTab.selfie) == 2)
        #expect(model.count(for: PayrollPenaltyTab.tasks) == nil)

        let countQueries = harness.penalties.queries.get().filter { $0.statuses == [.pending] }
        #expect(Set(countQueries) == [
            PenaltyQuery(statuses: [.pending], source: .standard, fromDate: Self.month.from, toDate: Self.month.to, workforce: .employees),
            PenaltyQuery(statuses: [.pending], source: .standard, fromDate: Self.month.from, toDate: Self.month.to, workforce: .siteSupervisors),
        ])
        #expect(harness.selfieRequests.queries.get() == [
            SelfieRequestQuery(listType: .missed, fromDate: Self.month.from, toDate: Self.month.to, workforce: .employees),
        ])
        #expect(Set(harness.approvals.approvalQueries.get()) == [
            AttendanceApprovalQuery(workforce: .employees, companyStatus: .pending, fromDate: Self.month.from, toDate: Self.month.to),
            AttendanceApprovalQuery(workforce: .siteSupervisors, companyStatus: .pending, fromDate: Self.month.from, toDate: Self.month.to),
        ])
        #expect(Set(harness.approvals.manualQueries.get()) == [
            ManualEntryQuery(workforce: .employees, status: .pending, fromDate: Self.month.from, toDate: Self.month.to, hasPenalty: true),
            ManualEntryQuery(workforce: .siteSupervisors, status: .pending, fromDate: Self.month.from, toDate: Self.month.to, hasPenalty: true),
        ])
    }

    @Test("each tab loads its locked list when first shown, for the workforce on screen")
    func tabs() async {
        let harness = await PenaltyListHarness()
        let limits = Locked<[Int]>([])
        harness.approvals.approvalAnswer.set { _, limit in
            limits.update { $0.append(limit) }
            return AttendanceApprovalPage()
        }
        let model = harness.model()
        await model.start()
        #expect(model.tabs == PayrollPenaltyTab.allCases)

        await model.select(PayrollPenaltyTab.selfie)
        #expect(harness.penaltyListQueries.last == PenaltyQuery(
            statuses: [.approved], source: .selfie, fromDate: Self.month.from, toDate: Self.month.to, workforce: .employees
        ))

        await model.select(Workforce.siteSupervisors)
        #expect(model.tab == .penalties)
        #expect(model.tabs == [.penalties, .tasks, .approvals, .manualEntries])
        #expect(harness.penaltyListQueries.last?.workforce == .siteSupervisors)

        await model.select(PayrollPenaltyTab.selfie)
        #expect(model.tab == .penalties)

        await model.select(PayrollPenaltyTab.tasks)
        #expect(harness.tasks.penaltyQueries.get() == [
            TaskPenaltyQuery(workforce: .siteSupervisors, decision: .applied, fromDate: Self.month.from, toDate: Self.month.to),
        ])

        await model.select(PayrollPenaltyTab.approvals)
        #expect(harness.approvalListQueries == [
            AttendanceApprovalQuery(
                workforce: .siteSupervisors,
                companyStatuses: [.pending, .rejected],
                fromDate: Self.month.from,
                toDate: Self.month.to
            ),
        ])
        #expect(limits.get().contains(PayrollPenaltyRules.reviewLimit))

        await model.select(PayrollPenaltyTab.manualEntries)
        #expect(harness.manualListQueries == [
            ManualEntryQuery(
                workforce: .siteSupervisors,
                statuses: [.pending, .applied],
                fromDate: Self.month.from,
                toDate: Self.month.to,
                hasPenalty: true
            ),
        ])

        let loads = harness.penaltyListQueries.count
        await model.select(PayrollPenaltyTab.penalties)
        #expect(harness.penaltyListQueries.count == loads)
    }

    @Test("one search narrows every tab; a tab loads it when it is shown")
    func search() async {
        let harness = await PenaltyListHarness()
        let model = harness.model()
        await model.start()

        await model.search("  Ali ")
        #expect(harness.penaltyListQueries.last?.search == "Ali")
        #expect(harness.tasks.penaltyQueries.get().isEmpty)

        await model.select(PayrollPenaltyTab.tasks)
        #expect(harness.tasks.penaltyQueries.get().last?.search == "Ali")

        await model.search("")
        #expect(harness.tasks.penaltyQueries.get().last?.search == nil)
    }

    @Test("the attendance tabs keep open requests and decisions that still settle their day")
    func reviewRows() async {
        let harness = await PenaltyListHarness()
        harness.approvals.approvalAnswer.set { _, limit in
            guard limit == PayrollPenaltyRules.reviewLimit else { return AttendanceApprovalPage() }
            return AttendanceApprovalPage(approvals: [
                ApprovalSample.approval("ap-1", siteStatus: .approved),
                ApprovalSample.approval("ap-2", companyStatus: .rejected, rejection: .penalty, isDayFinal: true),
                ApprovalSample.approval("ap-3", companyStatus: .rejected, rejection: .penalty, isDayFinal: false),
                ApprovalSample.approval("ap-4", companyStatus: .rejected, rejection: .halfDayLeave, isDayFinal: true, revoked: true),
            ], total: 4)
        }
        harness.approvals.manualAnswer.set { _, limit in
            guard limit == PayrollPenaltyRules.reviewLimit else { return ManualEntryPage() }
            return ManualEntryPage(requests: [
                ApprovalSample.manual("me-1"),
                ApprovalSample.manual("me-2", status: .applied, applied: .absent, isDayFinal: true),
                ApprovalSample.manual("me-3", status: .applied, applied: .absent, isDayFinal: false),
                ApprovalSample.manual("me-4", action: .editAttendance, status: .applied, isDayFinal: true),
            ], total: 4)
        }
        let model = harness.model()
        await model.start()

        await model.select(PayrollPenaltyTab.approvals)
        #expect(model.approvals.list.items.map(\.id) == ["ap-1", "ap-2"])
        #expect(model.approvals.list.total == 2)
        #expect(!model.approvals.list.hasMore)
        let open = model.approvals.card(for: model.approvals.list.items[0], languageCode: "en")
        let settled = model.approvals.card(for: model.approvals.list.items[1], languageCode: "en")
        #expect(open.canAnswer && !open.canRevoke)
        #expect(!settled.canAnswer && settled.canRevoke)

        await model.select(PayrollPenaltyTab.manualEntries)
        #expect(model.manualEntries.list.items.map(\.id) == ["me-1", "me-2"])
        let pending = model.manualEntries.card(for: model.manualEntries.list.items[0], languageCode: "en")
        let applied = model.manualEntries.card(for: model.manualEntries.list.items[1], languageCode: "en")
        #expect(pending.canAnswer && !pending.canCancel)
        #expect(applied.canRevoke)
    }

    @Test("an approved penalty stays in the tab, a rejected one leaves, and the counts and salaries follow")
    func decide() async {
        let harness = await PenaltyListHarness()
        harness.penalties.pages.set([1: .success(PenaltyPage(
            penalties: [PenaltySample.penalty("p-1"), PenaltySample.penalty("p-2")],
            total: 2
        ))])
        let model = harness.model()
        await model.start()
        let countCalls = harness.penalties.queries.get().count - 1

        harness.penalties.detailOutcome.set(.success(PenaltySample.penalty("p-1", status: .approved, companyAmount: 10)))
        await model.penalties.approve(model.penalties.list.items[0], amount: 10)

        #expect(harness.penalties.calls.get() == [.approve(id: "p-1", amount: 10)])
        #expect(model.penalties.list.items.map(\.id) == ["p-1", "p-2"])
        #expect(model.penalties.list.items[0].isApproved)
        #expect(harness.base.menu.successText == .key(.penaltyApprovedSuccessfully))
        #expect(harness.base.changes.revision == 1)
        #expect(harness.penaltyChanges.revision == 1)
        #expect(harness.penalties.queries.get().count == 1 + countCalls * 2)

        harness.penalties.detailOutcome.set(.success(PenaltySample.penalty("p-2", status: .rejected)))
        await model.penalties.reject(model.penalties.list.items[1], reason: "Wrong person")

        #expect(model.penalties.list.items.map(\.id) == ["p-1"])
        #expect(harness.base.changes.revision == 2)
        #expect(model.penalties.busyID == nil)

        let reappearedLoads = harness.penalties.queries.get().count
        await model.reappeared()
        #expect(harness.penalties.queries.get().count == reappearedLoads)
    }

    @Test("a failed decision leaves the row and the salaries alone")
    func refused() async {
        let harness = await PenaltyListHarness()
        harness.penalties.pages.set([1: .success(PenaltyPage(penalties: [PenaltySample.penalty("p-1")], total: 1))])
        harness.penalties.callOutcome.set(.failure(.noConnection))
        let model = harness.model()
        await model.start()

        await model.penalties.approve(model.penalties.list.items[0], amount: 10)

        #expect(model.penalties.list.items.map(\.id) == ["p-1"])
        #expect(harness.base.menu.errorText == .key(.internetErrorDescription))
        #expect(harness.base.changes.revision == 0)
    }

    @Test("a revoked selfie penalty leaves the tab")
    func selfieRevoke() async {
        let harness = await PenaltyListHarness()
        harness.penalties.pages.set([1: .success(PenaltyPage(penalties: [PenaltySample.penalty("p-9", status: .approved)], total: 1))])
        let model = harness.model()
        await model.start()
        await model.select(PayrollPenaltyTab.selfie)
        let penalty = model.selfie.list.items[0]
        #expect(model.selfie.card(for: penalty, languageCode: "en").showsRevoke)

        harness.penalties.detailOutcome.set(.success(PenaltySample.penalty("p-9", status: .revoked)))
        await model.selfie.revoked(penalty)

        #expect(model.selfie.list.items.isEmpty)
        #expect(harness.base.changes.revision == 1)
    }

    @Test("a penalty decided on its own screen changes its row when the list is shown again")
    func decidedElsewhere() async {
        let harness = await PenaltyListHarness()
        harness.penalties.pages.set([1: .success(PenaltyPage(penalties: [PenaltySample.penalty("p-1")], total: 1))])
        let model = harness.model()
        await model.start()

        harness.penaltyChanges.record(PenaltySample.penalty("p-1", status: .rejected))
        await model.reappeared()

        #expect(model.penalties.list.items.isEmpty)
        #expect(harness.base.changes.revision == 1)
    }

    @Test("a revoked task penalty leaves the tab")
    func taskRevoke() async {
        let harness = await PenaltyListHarness()
        harness.tasks.penaltyPages.set([1: .success(TaskPenaltyPage(records: [taskRecord("d-1"), taskRecord("d-2")], total: 2))])
        let model = harness.model()
        await model.start()
        await model.select(PayrollPenaltyTab.tasks)
        let entry = model.tasks.list.items[0]
        #expect(model.tasks.card(for: entry).canRevoke)

        await model.tasks.revoke(entry, reason: "Done after all")

        #expect(harness.tasks.revokes.get() == ["d-1: Done after all"])
        #expect(model.tasks.list.items.map(\.id) == ["d-2"])
        #expect(harness.base.menu.successText == .key(.penaltyRevokedSuccessfully))
        #expect(harness.base.changes.revision == 1)

        model.tasks.open(model.tasks.list.items[0])
        #expect(harness.base.pushed.last == .taskDetails(id: "t-1"))
    }

    @Test("an answer on a request sheet loads the attendance tab again")
    func requestAnswered() async {
        let harness = await PenaltyListHarness()
        let model = harness.model()
        await model.start()
        await model.select(PayrollPenaltyTab.approvals)
        let loads = harness.approvalListQueries.count

        await model.approvals.changed()
        #expect(harness.approvalListQueries.count == loads + 1)
        #expect(harness.base.changes.revision == 1)

        harness.approvalChanges.recordChange()
        await model.reappeared()
        #expect(harness.approvalListQueries.count == loads + 2)
        #expect(harness.base.changes.revision == 2)

        await model.reappeared()
        #expect(harness.approvalListQueries.count == loads + 2)
    }

    @Test("staff need the payroll keys for the screen and each list's key for its tab")
    func access() async {
        let outsider = await PenaltyListHarness(.companyRole, permissions: [.penaltyList])
        let denied = outsider.model()
        await denied.start()
        #expect(!denied.canUse)
        #expect(outsider.penalties.queries.get().isEmpty)

        let staff = await PenaltyListHarness(.companyRole, permissions: Self.staffKeys + [.manualEntryList])
        let model = staff.model()
        await model.start()
        #expect(model.canUse)
        #expect(!model.penalties.canView && !model.approvals.canView && model.manualEntries.canView)
        #expect(staff.penalties.queries.get().isEmpty)
        #expect(staff.selfieRequests.queries.get().isEmpty)
        #expect(staff.approvals.approvalQueries.get().isEmpty)
        #expect(staff.approvals.manualQueries.get().count == 2)
        #expect(model.counts[.employees] == PayrollPenaltyCounts())

        await model.select(PayrollPenaltyTab.manualEntries)
        #expect(staff.manualListQueries.count == 1)
        let card = model.manualEntries.card(for: ApprovalSample.manual(), languageCode: "en")
        #expect(!card.canAnswer && !card.canRevoke)
    }

    @Test("the selfie tab belongs to employees; another workforce keeps the tab it can")
    func rules() {
        #expect(PayrollPenaltyRules.tabs(for: .employees) == PayrollPenaltyTab.allCases)
        #expect(!PayrollPenaltyRules.tabs(for: .siteSupervisors).contains(.selfie))
        #expect(PayrollPenaltyRules.tab(.selfie, for: .siteSupervisors) == .penalties)
        #expect(PayrollPenaltyRules.tab(.manualEntries, for: .siteSupervisors) == .manualEntries)
        #expect(PayrollPenaltyRules.keeps(PenaltySample.penalty(status: nil), in: [.pending]))
        #expect(!PayrollPenaltyRules.keeps(PenaltySample.penalty(status: .revoked), in: [.pending, .approved]))
        #expect(PayrollPenaltyCounts(penalties: 1, selfie: 2, approvals: 3, manualEntries: 4).total == 10)
    }
}
