import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

/// The payroll harness with the leave calls the month's leave summary makes.
@MainActor
private struct LeaveSummaryHarness {
    let base: PayrollHarness
    let leaves = StubLeaveRepository()
    let leaveChanges = LeaveChangeLog()

    init(_ accountType: AccountType = .company, permissions: [PermissionKey] = []) async {
        base = await PayrollHarness(accountType, permissions: permissions)
    }

    func model(_ period: PayrollMonth? = nil) -> PayrollLeaveSummaryModel {
        PayrollLeaveSummaryModel(
            period: period ?? base.period,
            session: base.session,
            messages: base.messages,
            leaves: leaves,
            counts: base.menu.counts,
            leaveChanges: leaveChanges,
            payrollChanges: base.changes,
            timekeeper: base.time
        )
    }

    /// A model whose first page holds these leaves.
    func loaded(_ records: [LeaveRecord]) async -> PayrollLeaveSummaryModel {
        leaves.pages.set([1: LeaveSample.page(records)])
        let model = model()
        await model.start()
        return model
    }
}

@MainActor
@Suite("Payroll: the month's leave summary")
struct PayrollLeaveSummaryTests {
    private static let staffKeys: [PermissionKey] = [.payrollRelease, .payrollSettingList]

    private func entry(_ model: PayrollLeaveSummaryModel, _ id: String) -> LeaveEntry {
        model.list.items.first { $0.id == id } ?? LeaveEntry(id: id, record: LeaveSample.record(id))
    }

    @Test("the month's leaves of the dashboard's workforce are asked for, then the search and the status")
    func query() async {
        let harness = await LeaveSummaryHarness()
        let model = harness.model(PayrollMonth(month: 2, year: 2024, workforce: .siteSupervisors))

        await model.start()
        await model.search("  Ali ")
        await model.selectStatus(.pending)
        await model.selectStatus(nil)

        let queries = harness.leaves.listQueries.get()
        #expect(queries.count == 4)
        #expect(queries[0] == LeaveListQuery(fromDate: "2024-02-01", toDate: "2024-02-29", workforce: .siteSupervisors))
        #expect(queries[1].search == "Ali")
        #expect(queries[2].status == .pending && queries[2].search == "Ali")
        #expect(queries[3].status == nil)
        #expect(model.monthTitle(languageCode: "en") == "February 2024")
    }

    @Test("a row shows who, the status in its colour, the type, days, approval date and dates")
    func rows() async {
        let harness = await LeaveSummaryHarness()
        var approved = LeaveSample.record("l-2", status: .approved, company: .approved, person: LeavePerson(name: "sara ali", email: "sara@x.com", profileImage: "p/s.jpg"))
        approved.approvedAt = LeaveSample.day("2023-11-12")
        var rejected = LeaveSample.record("l-3", status: .rejected, company: .rejected)
        rejected.rejectionReason = "Site said no"
        rejected.companyRejectionReason = "  Company said no "
        let cancelled = LeaveSample.record("l-4", status: .cancelled, durations: [.firstHalf, .secondHalf])
        let model = await harness.loaded([approved, rejected, cancelled])

        let first = model.row(for: entry(model, "l-2"), languageCode: "en")
        #expect(first.name == "Sara ali" && first.email == "sara@x.com" && first.profileImage == "p/s.jpg")
        #expect(first.status == .approved && first.statusTint == .hex(LeaveColors.approved))
        #expect(first.category == .paidLeave)
        #expect(first.totalDays == "2")
        #expect(first.approvedDate == "November 12, 2023")
        #expect(first.days.map(\.date) == ["November 20, 2023", "November 21, 2023"])
        #expect(first.days.map(\.duration) == [.fullDay, .fullDay])
        #expect(!first.canDecide)

        let second = model.row(for: entry(model, "l-3"), languageCode: "en")
        #expect(second.rejectionReason == "Company said no")
        #expect(second.statusTint == .danger)

        let third = model.row(for: entry(model, "l-4"), languageCode: "en")
        #expect(third.statusTint == .hex(LeaveColors.grey))
        #expect(third.days.map(\.duration) == [.firstHalf, .secondHalf])
        #expect(third.totalDays == "1")
    }

    @Test("staff without leave_status_update see the leaves but cannot decide them")
    func access() async {
        let reader = await LeaveSummaryHarness(.companyRole, permissions: Self.staffKeys)
        let readOnly = await reader.loaded([LeaveSample.record("l-1")])
        #expect(readOnly.canUse && !readOnly.canDecide)
        #expect(!readOnly.row(for: entry(readOnly, "l-1"), languageCode: "en").canDecide)
        #expect(!readOnly.canSelectAll)
        readOnly.toggle(entry(readOnly, "l-1"))
        #expect(readOnly.selectedIDs.isEmpty)

        let decider = await LeaveSummaryHarness(.companyRole, permissions: Self.staffKeys + [.leaveStatusUpdate])
        let model = await decider.loaded([LeaveSample.record("l-1")])
        #expect(model.row(for: entry(model, "l-1"), languageCode: "en").canDecide)

        let outsider = await LeaveSummaryHarness(.companyRole, permissions: [.leaveStatusUpdate])
        let denied = outsider.model()
        await denied.start()
        #expect(!denied.canUse)
        #expect(outsider.leaves.listQueries.get().isEmpty)
    }

    @Test("payroll staff read the month's leaves without leave_list, as the server takes payroll_release for them")
    func payrollReleaseReadsLeaves() async {
        let payroll = await LeaveSummaryHarness(.companyRole, permissions: Self.staffKeys)
        let model = payroll.model()
        await model.start()
        #expect(model.canUse)
        #expect(payroll.leaves.listQueries.get().count == 1)

        let leaveOnly = await LeaveSummaryHarness(.companyRole, permissions: [.leaveList])
        let other = leaveOnly.model()
        await other.start()
        #expect(!other.canUse)
        #expect(leaveOnly.leaves.listQueries.get().isEmpty)
    }

    @Test("approving one leave marks it approved and tells the leave and payroll screens")
    func approveOne() async {
        let harness = await LeaveSummaryHarness()
        let model = await harness.loaded([LeaveSample.record("l-1")])

        await model.approve(entry(model, "l-1"))

        #expect(harness.leaves.calls.get() == [.approve("l-1")])
        let record = entry(model, "l-1").record
        #expect(record.status == .approved && record.companyStatus == .approved)
        #expect(harness.base.menu.successText == .key(.leaveApprovedSuccessfully))
        #expect(harness.leaveChanges.revision == 1)
        #expect(harness.base.changes.revision == 1)
        #expect(!model.row(for: entry(model, "l-1"), languageCode: "en").canDecide)
    }

    @Test("rejecting one leave needs a reason, which becomes the company's")
    func rejectOne() async {
        let harness = await LeaveSummaryHarness()
        let model = await harness.loaded([LeaveSample.record("l-1")])
        let row = entry(model, "l-1")

        model.setReason("   ", of: row)
        #expect(!model.prepareReject(row))
        #expect(model.reasonError(of: row) == .key(.rejectionReasonEmptyError))
        model.setReason(" Busy month ", of: row)
        #expect(model.reasonError(of: row) == nil)
        #expect(model.prepareReject(row))

        await model.reject(row)

        #expect(harness.leaves.calls.get() == [.reject("l-1", reason: "Busy month")])
        let record = entry(model, "l-1").record
        #expect(record.status == .rejected && record.companyRejectionReason == "Busy month")
        #expect(model.row(for: entry(model, "l-1"), languageCode: "en").rejectionReason == "Busy month")
        #expect(model.reason(of: row) == "")
        #expect(harness.base.menu.successText == .key(.leaveRejectedSuccessfully))
    }

    @Test("Select All ticks the pending leaves; a ticked row's own buttons are off")
    func selection() async {
        let harness = await LeaveSummaryHarness()
        let model = await harness.loaded([
            LeaveSample.record("l-1"),
            LeaveSample.record("l-2", status: .approved, company: .approved),
            LeaveSample.record("l-3"),
        ])
        #expect(model.canSelectAll && !model.isAllSelected && !model.showsBulkActions)

        model.toggleAll()
        #expect(model.selectedIDs == ["l-1", "l-3"])
        #expect(model.isAllSelected && model.showsBulkActions)
        #expect(!model.canDecideAlone(entry(model, "l-1")))
        #expect(!model.prepareReject(entry(model, "l-1")))
        await model.approve(entry(model, "l-1"))
        #expect(harness.leaves.calls.get().isEmpty)

        model.toggle(entry(model, "l-2"))
        #expect(model.selectedIDs == ["l-1", "l-3"])
        model.toggleAll()
        #expect(model.selectedIDs.isEmpty)
    }

    @Test("the ticked leaves are approved together and their rows updated")
    func bulkApprove() async {
        let harness = await LeaveSummaryHarness()
        let model = await harness.loaded([LeaveSample.record("l-1"), LeaveSample.record("l-2"), LeaveSample.record("l-3")])
        model.toggle(entry(model, "l-1"))
        model.toggle(entry(model, "l-3"))

        #expect(model.prepareBulk(approve: true))
        await model.decideSelected(approve: true)

        #expect(harness.leaves.calls.get() == [.bulk([
            LeaveBulkDecision(leaveID: "l-1", approve: true),
            LeaveBulkDecision(leaveID: "l-3", approve: true),
        ])])
        #expect(model.list.items.map(\.record.status) == [.approved, .pending, .approved])
        #expect(model.selectedIDs.isEmpty && !model.showsBulkActions)
        #expect(harness.base.menu.successText == .key(.leaveApprovedSuccessfully))
    }

    @Test("rejecting together needs a reason of two characters on every ticked leave")
    func bulkReject() async {
        let harness = await LeaveSummaryHarness()
        let model = await harness.loaded([LeaveSample.record("l-1"), LeaveSample.record("l-2")])
        model.toggleAll()
        model.setReason(" ok ", of: entry(model, "l-1"))
        model.setReason(" x ", of: entry(model, "l-2"))

        #expect(!model.prepareBulk(approve: false))
        #expect(model.reasonErrorIDs == ["l-2"])
        #expect(harness.base.menu.errorText == .key(.rejectionReasonEmptyError))
        await model.decideSelected(approve: false)
        #expect(harness.leaves.calls.get().isEmpty)

        model.setReason("No cover", of: entry(model, "l-2"))
        #expect(model.reasonErrorIDs.isEmpty)
        #expect(model.prepareBulk(approve: false))
        await model.decideSelected(approve: false)

        #expect(harness.leaves.calls.get() == [.bulk([
            LeaveBulkDecision(leaveID: "l-1", approve: false, rejectionReason: "ok"),
            LeaveBulkDecision(leaveID: "l-2", approve: false, rejectionReason: "No cover"),
        ])])
        #expect(model.list.items.map(\.record.companyRejectionReason) == ["ok", "No cover"])
        #expect(model.selectedIDs.isEmpty)
    }

    @Test("unticking a row takes its mark away; a refused decision keeps rows and ticks")
    func refused() async {
        let harness = await LeaveSummaryHarness()
        let model = await harness.loaded([LeaveSample.record("l-1"), LeaveSample.record("l-2")])
        model.toggleAll()
        #expect(!model.prepareBulk(approve: false))
        model.toggle(entry(model, "l-2"))
        #expect(model.reasonErrorIDs == ["l-1"])
        model.toggle(entry(model, "l-1"))
        #expect(model.reasonErrorIDs.isEmpty)

        model.toggleAll()
        harness.leaves.callOutcome.set(.failure(.http(HTTPFailure(status: 400, message: "Leave not found"))))
        await model.decideSelected(approve: true)

        #expect(model.list.items.map(\.record.status) == [.pending, .pending])
        #expect(model.selectedIDs == ["l-1", "l-2"])
        #expect(harness.base.menu.errorText == .verbatim("Leave not found"))
        #expect(harness.leaveChanges.revision == 0)
        #expect(!model.isWorking)
    }

    @Test("the filter's words, and the colours of the chip")
    func rules() {
        #expect(PayrollLeaveRules.statusChoices.map(PayrollLeaveRules.filterTitle) == [.all, .pending, .approved, .rejected, .cancelled])
        #expect(PayrollLeaveRules.tint(of: .pending) == .hex(LeaveColors.pending))
        #expect(PayrollLeaveRules.tint(of: .cancelled) == .hex(LeaveColors.grey))
        #expect(PayrollLeaveRules.bulkReason(" a ") == nil)
        #expect(PayrollLeaveRules.bulkReason(" ab ") == "ab")
    }
}
