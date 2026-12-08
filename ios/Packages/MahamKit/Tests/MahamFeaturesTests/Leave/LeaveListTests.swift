import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

@MainActor
@Suite("Leave: the company's list and a site supervisor's employee list")
struct LeaveListTests {
    @Test("the company's list loads employees' leaves; a staff member without the leave list sees nothing")
    func loading() async {
        let harness = await LeaveHarness(.company)
        harness.leaves.pages.update { $0[1] = LeaveSample.page([LeaveSample.record()]) }
        let model = harness.list()

        await model.start()

        #expect(model.canView)
        #expect(model.showsWorkforceTabs)
        #expect(model.list.items.map(\.id) == ["l-1"])
        #expect(harness.leaves.listQueries.get() == [LeaveListQuery(workforce: .employees)])
        #expect(harness.leaves.siteQueries.get().isEmpty)

        let staff = await LeaveHarness(.companyRole, permissions: [.leavePolicyList])
        let denied = staff.list()
        await denied.start()
        #expect(!denied.canView)
        #expect(staff.leaves.listQueries.get().isEmpty)
    }

    @Test("the site supervisors' tab asks for their leaves and shows the company step only")
    func workforce() async {
        let harness = await LeaveHarness(.company)
        harness.leaves.pages.update { $0[1] = LeaveSample.page([LeaveSample.record(site: .approved)]) }
        let model = harness.list()
        await model.start()

        await model.selectWorkforce(.siteSupervisors)

        #expect(harness.leaves.listQueries.get().last?.workforce == .siteSupervisors)
        let entry = model.list.items[0]
        #expect(model.card(for: entry).steps == .companyOnly(.pending))
        model.add()
        #expect(harness.pushed == [.leaveForm(.applyOnBehalf(.siteSupervisors))])
    }

    @Test("the search is trimmed and lower-cased; filters and their clearing reload the list")
    func searchAndFilters() async {
        let harness = await LeaveHarness(.company)
        let model = harness.list(initialSite: SiteOption(id: "site-1", name: "Tower A"))
        await model.start()

        await model.search("  ALI ")
        #expect(harness.leaves.listQueries.get().last == LeaveListQuery(search: "ali", siteID: "site-1", workforce: .employees))

        var draft = model.makeFilterDraft()
        draft.status = .approved
        draft.category = .compOff
        draft.dates.setFromDate(LeaveSample.day("2023-11-01"))
        await model.apply(draft)
        #expect(model.isFilterApplied)
        #expect(harness.leaves.listQueries.get().last == LeaveListQuery(
            search: "ali",
            status: .approved,
            category: .compOff,
            fromDate: "2023-11-01",
            siteID: "site-1",
            workforce: .employees
        ))

        await model.clearFilters()
        #expect(!model.isFilterApplied)
        #expect(harness.leaves.listQueries.get().last == LeaveListQuery(search: "ali", siteID: "site-1", workforce: .employees))
    }

    @Test("a site supervisor's list is the employees at their sites, without a site filter")
    func siteSupervisor() async {
        let harness = await LeaveHarness(.siteSupervisor)
        harness.leaves.pages.update { $0[1] = LeaveSample.page([LeaveSample.record()]) }
        let model = harness.list(initialSite: SiteOption(id: "site-1"))

        await model.start()

        #expect(!model.showsWorkforceTabs)
        #expect(model.canAdd)
        #expect(harness.leaves.siteQueries.get() == [LeaveListQuery(workforce: .employees)])
        let card = model.card(for: model.list.items[0])
        #expect(card.showsDecision)
        #expect(card.showsEdit)
        #expect(card.canOpen)
        model.add()
        #expect(harness.pushed == [.leaveForm(.applyOnBehalf(.employees))])
    }

    @Test("applying on behalf needs leave add and leave list; opening a leave needs leave view")
    func staffPermissions() async {
        let harness = await LeaveHarness(.companyRole, permissions: [.leaveList])
        harness.leaves.pages.update { $0[1] = LeaveSample.page([LeaveSample.record()]) }
        let model = harness.list()
        await model.start()

        #expect(!model.canAdd)
        model.add()
        model.open(model.list.items[0])
        #expect(harness.pushed.isEmpty)

        let allowed = await LeaveHarness(.companyRole, permissions: [.leaveList, .leaveAdd, .leaveView])
        allowed.leaves.pages.update { $0[1] = LeaveSample.page([LeaveSample.record()]) }
        let other = allowed.list()
        await other.start()
        #expect(other.canAdd)
        other.open(other.list.items[0])
        #expect(allowed.pushed == [.leaveDetails(id: "l-1")])
    }

    @Test("approving updates the row, says so and refreshes the counts")
    func approve() async {
        let harness = await LeaveHarness(.company)
        harness.leaves.pages.update { $0[1] = LeaveSample.page([LeaveSample.record(site: .approved)]) }
        let model = harness.list()
        await model.start()

        await model.approve(model.list.items[0])

        #expect(harness.leaves.calls.get() == [.approve("l-1")])
        #expect(model.list.items[0].record.status == .approved)
        #expect(model.list.items[0].record.companyStatus == .approved)
        #expect(harness.menu.successText == .key(.leaveApprovedSuccessfully))
        #expect(harness.menu.dashboard.calls.get() == 1)
        #expect(model.busyLeaveID == nil)
    }

    @Test("a site supervisor's rejection changes the site step and sends the reason")
    func siteReject() async {
        let harness = await LeaveHarness(.siteSupervisor)
        harness.leaves.pages.update { $0[1] = LeaveSample.page([LeaveSample.record()]) }
        let model = harness.list()
        await model.start()

        await model.reject(model.list.items[0], reason: "No cover")

        #expect(harness.leaves.calls.get() == [.reject("l-1", reason: "No cover")])
        let record = model.list.items[0].record
        #expect(record.siteStatus == .rejected)
        #expect(record.status == .pending)
        #expect(harness.menu.successText == .key(.leaveRejectedSuccessfully))
    }

    @Test("a sent rejection's reason is offered by the list and the details next time")
    func recentReasons() async {
        let harness = await LeaveHarness(.siteSupervisor)
        harness.leaves.pages.update { $0[1] = LeaveSample.page([LeaveSample.record()]) }
        let model = harness.list()
        await model.start()
        #expect(model.recentReasons.isEmpty)

        await model.reject(model.list.items[0], reason: "No cover")

        #expect(model.recentReasons == ["No cover"])
        #expect(harness.details().recentReasons == ["No cover"])
    }

    @Test("cancelling an approved leave marks it cancelled; a leave that cannot be decided is left alone")
    func cancel() async {
        let harness = await LeaveHarness(.company)
        harness.leaves.pages.update {
            $0[1] = LeaveSample.page([
                LeaveSample.record("l-1", status: .approved, site: .approved, company: .approved),
                LeaveSample.record("l-2", status: .approved, site: .approved, company: .approved),
            ])
        }
        let model = harness.list()
        await model.start()

        await model.cancel(model.list.items[0])
        await model.approve(model.list.items[1])

        #expect(harness.leaves.calls.get() == [.cancel("l-1")])
        #expect(model.list.items[0].record.isCancelledLeave)
        #expect(model.card(for: model.list.items[0]).steps == .cancelled)
    }

    @Test("a refused decision keeps the row and shows the server's message")
    func refused() async {
        let harness = await LeaveHarness(.company)
        harness.leaves.pages.update { $0[1] = LeaveSample.page([LeaveSample.record(site: .approved)]) }
        harness.leaves.callOutcome.update { $0 = .failure(MenuSample.refusal(409, "Leave already approved")) }
        let model = harness.list()
        await model.start()

        await model.approve(model.list.items[0])

        #expect(model.list.items[0].record.status == .pending)
        #expect(harness.menu.errorText == .verbatim("Leave already approved"))
    }

    @Test("editing pushes the form with the tab's workforce")
    func edit() async {
        let harness = await LeaveHarness(.company)
        let record = LeaveSample.record(site: .approved)
        harness.leaves.pages.update { $0[1] = LeaveSample.page([record]) }
        let model = harness.list()
        await model.start()
        await model.selectWorkforce(.siteSupervisors)

        model.edit(model.list.items[0])

        #expect(harness.pushed == [.leaveForm(.edit(record, workforce: .siteSupervisors))])
    }

    @Test("the export sends the list's query and keeps the file for the share sheet")
    func export() async {
        let harness = await LeaveHarness(.company)
        harness.leaves.pages.update { $0[1] = LeaveSample.page([LeaveSample.record()]) }
        let model = harness.list()
        await model.start()

        await model.export(.excel)

        #expect(harness.leaves.exports.get() == [LeaveListQuery(workforce: .employees)])
        #expect(harness.files.saved.get().first?.name.hasPrefix("leave-list-") == true)
        #expect(harness.files.saved.get().first?.name.hasSuffix(".xlsx") == true)
        #expect(model.exportedFile != nil)
        #expect(harness.menu.successText == .key(.fileDownloadedSuccessfully))
    }

    @Test("a change made above reloads the list when it comes back")
    func reappearing() async {
        let harness = await LeaveHarness(.company)
        let model = harness.list()
        await model.start()
        await model.reappeared()
        #expect(harness.leaves.listQueries.get().count == 1)

        harness.changes.recordChange()
        await model.reappeared()

        #expect(harness.leaves.listQueries.get().count == 2)
    }
}

@MainActor
@Suite("Leave: one's own leaves and balances")
struct OwnLeaveTests {
    @Test("the pending list asks for pending leaves, the history for all")
    func queries() async {
        let harness = await LeaveHarness(.guard)
        await harness.own(.pending).start()
        await harness.own(.history).start()

        #expect(harness.leaves.listQueries.get() == [LeaveListQuery(status: .pending), LeaveListQuery()])
    }

    @Test("Apply leave and Leave balances lead to their screens; the company has no own leave")
    func navigation() async {
        let harness = await LeaveHarness(.siteSupervisor)
        let model = harness.own()
        model.apply()
        model.openBalances()
        model.open(LeaveEntry(id: "l-1", record: LeaveSample.record()))
        #expect(harness.pushed == [.leaveForm(.applyOwn), .leaveBalances, .leaveDetails(id: "l-1")])

        let company = await LeaveHarness(.company)
        let denied = company.own()
        #expect(!denied.canView)
        await denied.start()
        #expect(company.leaves.listQueries.get().isEmpty)
    }

    @Test("cancelling drops the leave from the pending list and marks it in the history")
    func cancel() async {
        let harness = await LeaveHarness(.guard)
        harness.leaves.pages.update { $0[1] = LeaveSample.page([LeaveSample.record()]) }
        let pending = harness.own(.pending)
        let history = harness.own(.history)
        await pending.start()
        await history.start()

        await pending.cancel(pending.list.items[0])
        await history.cancel(history.list.items[0])

        #expect(harness.leaves.calls.get() == [.cancel("l-1"), .cancel("l-1")])
        #expect(pending.list.items.isEmpty)
        #expect(history.list.items[0].record.status == .cancelled)
        #expect(harness.changes.revision == 2)
        #expect(harness.menu.successText == .key(.leaveCancelledSuccessfully))
    }

    @Test("the pending list shows the days left of each leave type; the history does not")
    func balanceLines() async {
        let harness = await LeaveHarness(.guard)
        harness.leaves.balanceOutcome.set(.success(LeaveSample.balances(remaining: 2.5)))
        let pending = harness.own(.pending)
        let history = harness.own(.history)

        await pending.start()
        await history.start()
        await pending.start()

        #expect(harness.leaves.balanceRequests.get() == ["user-guard"])
        #expect(pending.balanceLines.map(\.title) == ["Casual Leave", "Sick Leave"])
        #expect(pending.balanceLines.map(\.days) == ["2.5", "0"])
        #expect(history.balanceLines.isEmpty)
    }

    @Test("a change on a screen above reads the balances again; a failed read keeps the lines")
    func balanceLinesReload() async {
        let harness = await LeaveHarness(.siteSupervisor)
        let model = harness.own()
        await model.start()
        #expect(model.balanceLines.map(\.days) == ["5", "0"])

        harness.leaves.balanceOutcome.set(.success(LeaveSample.balances(remaining: 4)))
        harness.changes.recordChange()
        await model.reappeared()
        #expect(model.balanceLines.map(\.days) == ["4", "0"])

        harness.leaves.balanceOutcome.set(.failure(.noConnection))
        harness.changes.recordChange()
        await model.reappeared()
        #expect(harness.leaves.balanceRequests.get().count == 3)
        #expect(model.balanceLines.map(\.days) == ["4", "0"])
        #expect(harness.menu.messages.current == nil)
    }

    @Test("a leave that has started cannot be cancelled")
    func started() async {
        let harness = await LeaveHarness(.guard)
        harness.leaves.pages.update { $0[1] = LeaveSample.page([LeaveSample.record(days: ["2023-11-15"])]) }
        let model = harness.own()
        await model.start()

        await model.cancel(model.list.items[0])

        #expect(harness.leaves.calls.get().isEmpty)
    }

    @Test("the balances show one decimal and what is left of the quota")
    func balances() async {
        let harness = await LeaveHarness(.guard)
        let model = harness.balances()

        await model.start()

        #expect(harness.leaves.balanceRequests.get() == ["user-guard"])
        #expect(model.phase == .loaded)
        #expect(model.rows.map(\.title) == ["Casual Leave", "Sick Leave"])
        #expect(model.rows[0].available == "5.0")
        #expect(model.rows[0].consumed == "7.0")
        #expect(model.rows[0].annualQuota == "12.0")
        #expect(abs(model.rows[0].availableShare - 5.0 / 12.0) < 0.0001)
        #expect(model.rows[1].availableShare == 0)
        model.apply()
        #expect(harness.pushed == [.leaveForm(.applyOwn)])
    }

    @Test("a failed read of the balances shows the error state")
    func balancesFailure() async {
        let harness = await LeaveHarness(.siteSupervisor)
        harness.leaves.balanceOutcome.update { $0 = .failure(.noConnection) }
        let model = harness.balances()

        await model.start()

        #expect(model.phase.failure != nil)
        #expect(model.rows.isEmpty)
    }
}

@MainActor
@Suite("Leave: the details")
struct LeaveDetailsModelTests {
    @Test("a staff member needs leave view; nothing is asked for without it")
    func permission() async {
        let harness = await LeaveHarness(.companyRole, permissions: [.leaveList])
        let model = harness.details()

        await model.start()

        #expect(!model.canView)
        #expect(harness.leaves.detailReads.get() == 0)
    }

    @Test("a guard edits and cancels their own pending leave before it starts, and never decides")
    func guardActions() async {
        let harness = await LeaveHarness(.guard)
        harness.leaves.detailOutcome.update { $0 = .success(LeaveSample.record(person: LeavePerson(id: "user-guard"))) }
        let model = harness.details()

        await model.start()

        #expect(model.phase == .loaded)
        #expect(model.showsEdit)
        #expect(model.showsOwnerCancel)
        #expect(!model.showsDecision)
        #expect(!model.showsCompanyCancel)
        #expect(model.hasBottomActions)

        model.edit()
        #expect(harness.pushed.count == 1)
        await model.cancel()
        #expect(harness.leaves.calls.get() == [.cancel("l-1")])
        #expect(model.record?.isCancelledLeave == true)
        #expect(harness.changes.revision == 1)
    }

    @Test("the company decides a leave whose site step is done; the approval updates the leave")
    func companyApproval() async {
        let harness = await LeaveHarness(.company)
        harness.leaves.detailOutcome.update { $0 = .success(LeaveSample.record(site: .approved)) }
        let model = harness.details()
        await model.start()

        #expect(model.showsDecision)
        #expect(model.showsEdit)
        #expect(!model.showsOwnerCancel)

        await model.approve()

        #expect(harness.leaves.calls.get() == [.approve("l-1")])
        #expect(model.record?.status == .approved)
        #expect(model.details?.timeline.first?.title == .approved)
        #expect(!model.showsDecision)
        #expect(harness.menu.successText == .key(.leaveApprovedSuccessfully))
        #expect(harness.menu.dashboard.calls.get() == 1)
        #expect(harness.changes.revision == 1)
    }

    @Test("a rejection keeps its reason; a staff member needs the status update permission")
    func rejection() async {
        let harness = await LeaveHarness(.company)
        harness.leaves.detailOutcome.update { $0 = .success(LeaveSample.record(site: .escalated)) }
        let model = harness.details()
        await model.start()

        await model.reject(reason: "No cover")

        #expect(harness.leaves.calls.get() == [.reject("l-1", reason: "No cover")])
        #expect(model.record?.rejectionReason == "No cover")
        #expect(model.record?.status == .rejected)
        #expect(model.recentReasons == ["No cover"])

        let staff = await LeaveHarness(.companyRole, permissions: [.leaveView])
        staff.leaves.detailOutcome.update { $0 = .success(LeaveSample.record(site: .approved)) }
        let other = staff.details()
        await other.start()
        #expect(!other.showsDecision)
    }

    @Test("a site supervisor never decides their own leave, and edits it while the company has not")
    func supervisorOwn() async {
        let harness = await LeaveHarness(.siteSupervisor)
        let own = LeaveSample.record(site: .approved, person: LeavePerson(id: "user-siteSupervisor", userType: 8))
        harness.leaves.detailOutcome.update { $0 = .success(own) }
        let model = harness.details()
        await model.start()

        #expect(!model.showsDecision)
        #expect(model.showsEdit)
        #expect(model.showsOwnerCancel)

        model.edit()
        #expect(harness.pushed == [.leaveForm(.edit(own, workforce: .siteSupervisors))])
    }

    @Test("a change made on the form loads the leave again")
    func reappearing() async {
        let harness = await LeaveHarness(.company)
        harness.leaves.detailOutcome.update { $0 = .success(LeaveSample.record()) }
        let model = harness.details()
        await model.start()
        await model.reappeared()
        #expect(harness.leaves.detailReads.get() == 1)

        harness.changes.recordChange()
        await model.reappeared()

        #expect(harness.leaves.detailReads.get() == 2)
    }

    @Test("a failed first load shows the error state")
    func failure() async {
        let harness = await LeaveHarness(.company)
        let model = harness.details()

        await model.start()

        #expect(model.phase.failure != nil)
        #expect(model.details == nil)
    }
}
