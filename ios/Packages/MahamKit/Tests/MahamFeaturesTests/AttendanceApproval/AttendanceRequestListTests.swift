import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

@MainActor
@Suite("Attendance approval: the list")
struct AttendanceApprovalListTests {
    @Test("the company's list opens on employees; a staff member needs attendance_approval_list")
    func start() async {
        let harness = await ApprovalHarness(.company)
        harness.approvals.approvalPage.set(.success(AttendanceApprovalPage(approvals: [ApprovalSample.approval()], total: 1)))
        let model = harness.approvalList()

        await model.start()

        #expect(model.showsWorkforceTabs)
        #expect(harness.approvals.approvalQueries.get() == [AttendanceApprovalQuery(workforce: .employees)])
        #expect(model.list.items.map(\.id) == ["ap-1"])
        #expect(harness.menu.dashboard.calls.get() == 1)

        let staff = await ApprovalHarness(.companyRole)
        let refused = staff.approvalList()
        await refused.start()
        #expect(!refused.canView)
        #expect(staff.approvals.approvalQueries.get().isEmpty)
    }

    @Test("a site supervisor's list reads the steps from the site's side")
    func siteSide() async {
        let harness = await ApprovalHarness(.siteSupervisor)
        let model = harness.approvalList()

        await model.start()
        var draft = model.makeFilterDraft()
        draft.siteStatus = .pending
        draft.companyStatus = .rejected
        await model.apply(draft)

        #expect(draft.siteStatusChoices == AttendanceApprovalStatus.allCases)
        #expect(harness.approvals.approvalQueries.get().last == AttendanceApprovalQuery(
            workforce: .employees, siteStatus: .pending, companyStatus: .rejected, isSiteSide: true
        ))
        #expect(model.isFilterApplied)
    }

    @Test("the company cannot filter by a site step it never sees")
    func companyFilters() async {
        let harness = await ApprovalHarness(.company)
        let model = harness.approvalList()
        await model.start()

        var draft = model.makeFilterDraft()
        draft.type = .earlyCheckOut
        draft.siteStatus = .pending
        draft.companyStatus = .pending
        await model.apply(draft)

        #expect(model.filters == AttendanceApprovalFilters(type: .earlyCheckOut, companyStatus: .pending))
        await model.clearFilters()
        #expect(!model.isFilterApplied)
        #expect(harness.approvals.approvalQueries.get().last == AttendanceApprovalQuery(workforce: .employees))
    }

    @Test("a search and another tab load the list again")
    func searchAndTabs() async {
        let harness = await ApprovalHarness(.company)
        let model = harness.approvalList()
        await model.start()

        await model.search("  ali ")
        await model.select(.siteSupervisors)
        await model.select(.siteSupervisors)

        let queries = harness.approvals.approvalQueries.get()
        #expect(queries.count == 3)
        #expect(queries[1].search == "ali")
        #expect(queries[2].workforce == .siteSupervisors)
        #expect(model.workforce == .siteSupervisors)
    }

    @Test("each tab shows its waiting count")
    func counts() async {
        let harness = await ApprovalHarness(.company)
        harness.menu.dashboard.outcome.set(.success(DashboardSummary([.pendingApprovals: 3, .pendingApprovalsSiteSupervisors: 1])))
        let model = harness.approvalList()

        await model.start()

        #expect(model.pendingCount(.employees) == 3)
        #expect(model.pendingCount(.siteSupervisors) == 1)
    }

    @Test("a card offers the answer to whoever's turn it is, and the revoke to the company")
    func cards() async {
        let company = await ApprovalHarness(.company)
        let model = company.approvalList()
        let waiting = model.card(for: ApprovalSample.approval(), languageCode: "en")
        #expect(!waiting.canAnswer)
        let open = model.card(for: ApprovalSample.siteAnswered, languageCode: "en")
        #expect(open.canAnswer)
        #expect(!open.canRevoke)
        #expect(open.type == .attendanceApprovalLateCheckIn)
        #expect(open.scheduledTime == "08:00 AM")
        #expect(open.actualTime == "08:25 AM")
        #expect(open.scheduledDay == "Nov 14, 2023")
        #expect(open.deviation == .key(.attendanceApprovalArrivedLate, ["25m"]))

        let rejected = ApprovalSample.approval(siteStatus: .approved, companyStatus: .rejected, rejection: .penalty, isDayFinal: true)
        let decided = model.card(for: rejected, languageCode: "en")
        #expect(!decided.canAnswer)
        #expect(decided.canRevoke)
        #expect(decided.outcome == ApprovalOutcome(action: .attendanceApprovalPenaltyDeduction, penaltyAmount: "2.5", reason: "Late again"))

        let supervisor = await ApprovalHarness(.siteSupervisor)
        let siteCard = supervisor.approvalList().card(for: rejected, languageCode: "en")
        #expect(!siteCard.canAnswer)
        #expect(!siteCard.canRevoke)
    }

    @Test("a row opens its details, and the list loads again after a change above it")
    func openAndReturn() async {
        let harness = await ApprovalHarness(.company)
        let model = harness.approvalList()
        await model.start()

        model.open(ApprovalSample.approval())
        await model.reappeared()
        #expect(harness.approvals.approvalQueries.get().count == 1)

        harness.approvalChanges.recordChange()
        await model.reappeared()
        await model.reappeared()

        #expect(harness.pushed == [.attendanceApprovalDetails(ApprovalSample.approval())])
        #expect(harness.approvals.approvalQueries.get().count == 2)
    }
}

@MainActor
@Suite("Manual entry: the list")
struct ManualEntryListTests {
    @Test("the day's link opens on the person's tab, pending requests and name, without loading twice")
    func arguments() async {
        let harness = await ApprovalHarness(.company)
        let model = harness.manualList(ManualEntryListArguments(search: " Ali ", status: .pending, workforce: .siteSupervisors))

        await model.start()
        await model.search("Ali")

        #expect(model.workforce == .siteSupervisors)
        #expect(model.initialSearch == "Ali")
        #expect(model.filters.status == .pending)
        #expect(harness.approvals.manualQueries.get() == [
            ManualEntryQuery(workforce: .siteSupervisors, search: "Ali", status: .pending),
        ])

        await model.search("")
        #expect(harness.approvals.manualQueries.get().last == ManualEntryQuery(workforce: .siteSupervisors, status: .pending))
    }

    @Test("the filter sends the status and the days")
    func filters() async {
        let harness = await ApprovalHarness(.company)
        let model = harness.manualList()
        await model.start()

        var draft = model.makeFilterDraft()
        #expect(draft.statusChoices == [.pending, .applied, .rejected, .cancelled, .revoked])
        draft.status = .rejected
        await model.apply(draft)

        #expect(harness.approvals.manualQueries.get().last == ManualEntryQuery(workforce: .employees, status: .rejected))
        await model.clearFilters()
        #expect(!model.isFilterApplied)
    }

    @Test("the company answers and revokes; a site supervisor withdraws and sees no site")
    func cards() async {
        let company = await ApprovalHarness(.company)
        let companyCard = company.manualList().card(for: ApprovalSample.manual(), languageCode: "en")
        #expect(companyCard.canAnswer)
        #expect(!companyCard.canCancel)
        #expect(companyCard.siteName == "Tower A")
        let applied = company.manualList().card(for: ApprovalSample.manual(status: .applied, isDayFinal: true), languageCode: "en")
        #expect(applied.canRevoke)
        #expect(!applied.canAnswer)

        let supervisor = await ApprovalHarness(.siteSupervisor)
        let siteCard = supervisor.manualList().card(for: ApprovalSample.manual(), languageCode: "en")
        #expect(!siteCard.canAnswer)
        #expect(siteCard.canCancel)
        #expect(siteCard.siteName == nil)

        let staff = await ApprovalHarness(.companyRole, permissions: [.manualEntryList])
        let staffCard = staff.manualList().card(for: ApprovalSample.manual(), languageCode: "en")
        #expect(!staffCard.canAnswer)
        #expect(!staffCard.canCancel)
    }

    @Test("a withdrawn request reloads the list, the day and the counts")
    func cancel() async {
        let harness = await ApprovalHarness(.siteSupervisor)
        let model = harness.manualList()
        await model.start()

        await model.cancel(ApprovalSample.manual())

        #expect(harness.approvals.calls.get() == ["cancel me-1"])
        #expect(harness.menu.successText == .key(.manualEntryCancelledSuccess))
        #expect(harness.approvalChanges.revision == 1)
        #expect(harness.attendanceChanges.revision == 1)
        // Once on opening and once after the change.
        #expect(harness.menu.dashboard.calls.get() == 2)
        #expect(harness.approvals.manualQueries.get().count == 2)
        // The list's own change does not load it once more on the way back.
        await model.reappeared()
        #expect(harness.approvals.manualQueries.get().count == 2)
    }

    @Test("a refused withdrawal shows the server's message and changes nothing")
    func cancelRefused() async {
        let harness = await ApprovalHarness(.siteSupervisor)
        harness.approvals.outcome.set(.failure(.noConnection))
        let model = harness.manualList()

        await model.cancel(ApprovalSample.manual())
        await model.cancel(ApprovalSample.manual(status: .applied))

        #expect(harness.approvals.calls.get() == ["cancel me-1"])
        #expect(harness.menu.errorText == APIError.noConnection.displayText)
        #expect(harness.approvalChanges.revision == 0)
    }

    @Test("a row opens its details")
    func open() async {
        let harness = await ApprovalHarness(.company)
        harness.manualList().open(ApprovalSample.manual())
        #expect(harness.pushed == [.manualEntryDetails(ApprovalSample.manual())])
    }
}
