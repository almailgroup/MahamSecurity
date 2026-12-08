import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

@MainActor
@Suite("Complaints: the lists")
struct ComplaintListTests {
    @Test("a guard's own list sends no kind, raises complaints and changes or deletes those waiting for review")
    func guardList() async {
        let harness = await ComplaintHarness(.guard)
        let waiting = ComplaintSample.complaint("c-1")
        let approved = ComplaintSample.complaint("c-2", review: .approved)
        harness.complaints.pages.set([1: .success(ComplaintPage(complaints: [waiting, approved], total: 2))])
        let model = harness.list()

        await model.start()

        let query = harness.complaints.listRequests.get().first?.query
        #expect(query == ComplaintListQuery())
        #expect(model.canView && model.canAdd && model.canOpenDetails)
        #expect(!model.canExport && !model.showsKindTabs && !model.showsSiteFilter)
        #expect(harness.directory.siteCalls.get() == 0)
        let card = model.card(for: waiting)
        #expect(card.showsEdit && card.showsDelete)
        #expect(card.reporter == nil)
        #expect(card.summary == "The gate is broken")
        #expect(card.assignedTo == nil)
        #expect(!card.showsApprove && !card.showsReply)
        #expect(card.priority == .high && card.status == .pending && card.reviewStatus == .pendingReview)
        #expect(card.createdText == "14 Nov, 2023")
        let other = model.card(for: approved)
        #expect(!other.showsEdit && !other.showsDelete)

        model.add()
        model.edit(waiting)
        model.edit(approved)
        model.open(waiting)
        #expect(harness.pushed == [.complaintForm(nil), .complaintForm(waiting), .complaint(waiting)])
    }

    @Test("the owner's employee complaints: the kind only, no site, approval while waiting for review")
    func ownerEmployeeList() async {
        let harness = await ComplaintHarness(.company)
        let waiting = ComplaintSample.complaint("c-1", canApprove: true)
        harness.complaints.pages.set([1: .success(ComplaintPage(complaints: [waiting], total: 1))])
        let model = harness.list(ComplaintListArguments(subject: .employee))

        await model.start()

        #expect(harness.complaints.listRequests.get().first?.query == ComplaintListQuery(kind: .employee))
        #expect(!model.canAdd && model.canExport && !model.showsSiteFilter && !model.showsKindTabs)
        #expect(harness.directory.siteCalls.get() == 1)
        let card = model.card(for: waiting)
        #expect(card.reporter?.name == "Sara" && card.reporter?.mobile == "+965 5551")
        #expect(card.summary == nil)
        #expect(card.assignedTo == .verbatim("Supervisors"))
        #expect(card.showsApprove && !card.showsReply && !card.showsEdit && !card.showsDelete)
        #expect(!model.approvalIsReassignment(waiting))
        #expect(model.approvalIsReassignment(ComplaintSample.complaint(review: .escalated)))
    }

    @Test("opened from a count, the list starts on the pending complaints and says so until cleared")
    func opensOnPending() async {
        let harness = await ComplaintHarness(.company)
        let model = harness.list(ComplaintListArguments(subject: .employee, opensOnPending: true))

        await model.start()

        #expect(harness.complaints.listRequests.get().first?.query == ComplaintListQuery(status: .pending, kind: .employee))
        #expect(model.statusFilterTitle == ComplaintStatus.pending.title)

        await model.clearFilters()

        #expect(model.statusFilterTitle == nil)
        #expect(harness.complaints.listRequests.get().last?.query == ComplaintListQuery(kind: .employee))
    }

    @Test("the owner's site management complaints name the creators' type and filter by site")
    func ownerSiteManagementList() async throws {
        let harness = await ComplaintHarness(.company)
        let model = harness.list(ComplaintListArguments(subject: .siteManagement, creator: .siteManagement))
        await model.start()

        #expect(model.showsSiteFilter)
        #expect(model.sites == RecordSample.sites)
        var draft = model.makeFilterDraft()
        draft.status = .resolved
        draft.selectSite(RecordSample.sites[1])
        let day = try #require(model.clock.calendar.date(byAdding: .day, value: -3, to: model.clock.now()))
        draft.dates.setFromDate(day)
        await model.apply(draft)

        #expect(model.isFilterApplied)
        let query = harness.complaints.listRequests.get().last?.query
        #expect(query == ComplaintListQuery(
            status: .resolved,
            siteID: "site-2",
            kind: .siteManagement,
            creatorUserType: 6,
            fromDate: model.clock.dayText(day)
        ))

        await model.clearFilters()
        #expect(!model.isFilterApplied)
        #expect(harness.complaints.listRequests.get().last?.query == ComplaintListQuery(kind: .siteManagement, creatorUserType: 6))
    }

    @Test("the filter's days run from the first of January five years back to today")
    func filterDays() async {
        let harness = await ComplaintHarness(.company)
        let model = harness.list(ComplaintListArguments(subject: .employee))
        let draft = model.makeFilterDraft()

        #expect(model.clock.dayText(draft.dates.earliestDate) == "2018-01-01")
        #expect(model.clock.dayText(draft.dates.latestDate) == "2023-11-15")
        #expect(!draft.showsSiteFilter)
        #expect(draft.statusChoices == [.pending, .inProgress, .resolved, .closed])
    }

    @Test("a site supervisor's own complaints are raised and managed there; the assigned ones are answered")
    func supervisorLists() async {
        let harness = await ComplaintHarness(.siteSupervisor)
        let own = harness.list(ComplaintListArguments(subject: .siteSupervisor, scope: .own))
        await own.start()
        #expect(harness.complaints.listRequests.get().last?.query == ComplaintListQuery(kind: .siteSupervisor, listScope: "own"))
        #expect(own.canAdd && own.canExport == false)
        #expect(own.card(for: ComplaintSample.complaint()).showsDelete)
        #expect(harness.directory.siteCalls.get() == 0)

        let assigned = harness.list(ComplaintListArguments(subject: .employee, scope: .assigned))
        await assigned.start()
        #expect(harness.complaints.listRequests.get().last?.query == ComplaintListQuery(kind: .employee, listScope: "assigned"))
        #expect(!assigned.canAdd)
        var mine = ComplaintSample.complaint(review: .approved)
        mine.assignToSiteSupervisorID = "user-siteSupervisor"
        let card = assigned.card(for: mine)
        #expect(card.showsReply && !card.showsEdit && !card.showsApprove)
        mine.status = .resolved
        #expect(!assigned.card(for: mine).showsReply)
        assigned.reply(to: ComplaintSample.complaint(review: .approved))
        #expect(harness.pushed.isEmpty)
    }

    @Test("staff need complaint_list to read, view details to open and reply to answer what was approved")
    func staffPermissions() async {
        let hidden = await ComplaintHarness(.companyRole)
        let none = hidden.list(ComplaintListArguments(subject: .employee))
        await none.start()
        #expect(!none.canView)
        #expect(hidden.complaints.listRequests.get().isEmpty)

        let reader = await ComplaintHarness(.companyRole, permissions: [.complaintList])
        let list = reader.list(ComplaintListArguments(subject: .employee))
        #expect(list.canView && !list.canOpenDetails)
        let approved = ComplaintSample.complaint(review: .approved)
        #expect(!list.card(for: approved).showsReply)
        list.open(approved)
        #expect(reader.pushed.isEmpty)

        let replier = await ComplaintHarness(.companyRole, permissions: [.complaintList, .complaintViewDetails, .complaintReply])
        let full = replier.list(ComplaintListArguments(subject: .employee))
        #expect(full.canOpenDetails)
        #expect(full.card(for: approved).showsReply)
        #expect(!full.card(for: ComplaintSample.complaint()).showsReply)
        #expect(full.card(for: ComplaintSample.complaint(canApprove: true)).showsApprove)
        #expect(!full.card(for: ComplaintSample.complaint()).showsApprove)
    }

    @Test("the owner answers only an escalated complaint that has no assignee")
    func ownerReply() async {
        let harness = await ComplaintHarness(.company)
        let model = harness.list(ComplaintListArguments(subject: .employee))
        var escalated = ComplaintSample.complaint(review: .escalated, role: nil, roleID: nil)
        #expect(model.card(for: escalated).showsReply)
        escalated.assignToSiteManagementID = "s-1"
        #expect(!model.card(for: escalated).showsReply)
        #expect(!model.card(for: ComplaintSample.complaint(review: .approved)).showsReply)
        #expect(!model.card(for: ComplaintSample.complaint(status: .closed, review: .escalated, role: nil, roleID: nil)).showsReply)
    }

    @Test("a site's own screen opens the owner's site management complaints of that site")
    func siteList() async {
        let harness = await ComplaintHarness(.company)
        let model = harness.list(initialSite: RecordSample.sites[0])
        await model.start()

        #expect(model.arguments == ComplaintListArguments(subject: .siteManagement, creator: .siteManagement))
        #expect(!model.showsSiteFilter && !model.isFilterApplied)
        #expect(harness.complaints.listRequests.get().last?.query == ComplaintListQuery(siteID: "site-1", kind: .siteManagement, creatorUserType: 6))
    }

    @Test("a list opened without a kind shows the three tabs, each with its own filters")
    func tabs() async {
        let harness = await ComplaintHarness(.siteSupervisor)
        harness.menu.dashboard.outcome.set(.success(DashboardSummary([
            .pendingSiteManagementComplaints: 2, .pendingSiteSupervisorComplaints: 1, .pendingEmployeeComplaints: 4,
        ])))
        let model = harness.list(initialSite: RecordSample.sites[0])
        await model.start()

        #expect(model.showsKindTabs)
        #expect(model.kindTabs == [.siteManagement, .siteSupervisor, .employee])
        #expect(model.selectedKind == .siteSupervisor)
        #expect(model.badge(for: .siteManagement) == 2 && model.badge(for: .employee) == 4)
        #expect(model.canAdd)
        #expect(harness.complaints.listRequests.get().last?.query == ComplaintListQuery(kind: .siteSupervisor, creatorUserType: 8))

        var draft = model.makeFilterDraft()
        draft.status = .pending
        await model.apply(draft)
        await model.selectKind(.employee)
        #expect(!model.canAdd && model.filters.status == nil)
        #expect(harness.complaints.listRequests.get().last?.query == ComplaintListQuery(kind: .employee))
        await model.selectKind(.siteManagement)
        #expect(harness.complaints.listRequests.get().last?.query == ComplaintListQuery(siteID: "site-1", kind: .siteManagement, creatorUserType: 6))
        await model.selectKind(.siteSupervisor)
        #expect(model.filters.status == .pending)
    }

    @Test("the search is trimmed and lower-cased")
    func search() async {
        let harness = await ComplaintHarness(.guard)
        let model = harness.list()
        await model.start()

        await model.search("  Gate ")

        #expect(harness.complaints.listRequests.get().last?.query.search == "gate")
        #expect(model.isFilterApplied)
        await model.clearFilters()
        #expect(harness.complaints.listRequests.get().last?.query.search == nil)
    }

    @Test("a deletion removes the row, says so and reads the badges again")
    func delete() async {
        let harness = await ComplaintHarness(.guard)
        let waiting = ComplaintSample.complaint()
        harness.complaints.pages.set([1: .success(ComplaintPage(complaints: [waiting], total: 1))])
        let model = harness.list()
        await model.start()

        await model.delete(waiting)

        #expect(harness.complaints.deleted.get() == ["c-1"])
        #expect(model.list.items.isEmpty)
        #expect(harness.menu.successText == .key(.complainDeletedSuccessfully))
        await model.delete(ComplaintSample.complaint("c-2", review: .approved))
        #expect(harness.complaints.deleted.get() == ["c-1"])
    }

    @Test("a refused deletion keeps the row and shows the server's message")
    func refusedDeletion() async {
        let harness = await ComplaintHarness(.guard)
        harness.complaints.pages.set([1: .success(ComplaintPage(complaints: [ComplaintSample.complaint()], total: 1))])
        harness.complaints.deleteOutcome.set(.failure(.http(HTTPFailure(status: 400, message: "Cannot delete"))))
        let model = harness.list()
        await model.start()

        await model.delete(ComplaintSample.complaint())

        #expect(model.list.items.count == 1)
        #expect(harness.menu.errorText == .verbatim("Cannot delete"))
    }

    @Test("the export saves the filtered list under the Flutter name")
    func export() async {
        let harness = await ComplaintHarness(.company)
        harness.complaints.pages.set([1: .success(ComplaintPage(complaints: [ComplaintSample.complaint()], total: 1))])
        let model = harness.list(ComplaintListArguments(subject: .employee))
        await model.start()

        await model.export(.excel)

        #expect(harness.complaints.exports.get() == [ComplaintListQuery(kind: .employee)])
        #expect(harness.files.saved.get().first?.name.hasPrefix("complaints-") == true)
        #expect(harness.files.saved.get().first?.name.hasSuffix(".xlsx") == true)
        #expect(model.exportedFile != nil)
    }

    @Test("a change above the list loads it and the badges again")
    func reappeared() async {
        let harness = await ComplaintHarness(.guard)
        let model = harness.list()
        await model.start()
        let before = harness.complaints.listRequests.get().count

        await model.reappeared()
        #expect(harness.complaints.listRequests.get().count == before)
        harness.changes.recordChange()
        await model.reappeared()
        #expect(harness.complaints.listRequests.get().count == before + 1)
    }

    @Test("the assignee line follows the review and the kind of assignee")
    func assigneeLine() {
        var complaint = ComplaintSample.complaint(review: .pendingReview, role: nil, roleID: nil)
        #expect(ComplaintRules.assignedToLabel(complaint) == .key(.pending))
        complaint.assignedTo = "Server line"
        #expect(ComplaintRules.assignedToLabel(complaint) == .verbatim("Server line"))

        var approved = ComplaintSample.complaint(review: .approved)
        approved.assignToUsers = [ComplaintAssignee(name: "Ali"), ComplaintAssignee(name: ""), ComplaintAssignee(name: "Omar")]
        #expect(ComplaintRules.assignedToLabel(approved) == .joined([.verbatim("Supervisors ("), .key(.role), .verbatim(")"), .verbatim(" - Ali, Omar")]))

        var supervisor = ComplaintSample.complaint(review: .approved, role: nil, roleID: nil)
        supervisor.assignToSiteSupervisor = ComplaintAssignee(name: "Omar")
        #expect(ComplaintRules.assignedToLabel(supervisor) == .joined([.key(.siteSupervisor), .verbatim(": Omar")]))

        var site = ComplaintSample.complaint(review: .approved, role: nil, roleID: nil)
        site.assignToSite = ComplaintAssignee(name: "Tower A")
        #expect(ComplaintRules.assignedToLabel(site) == .joined([.key(.sitesManagement), .verbatim(": Tower A")]))

        let escalated = ComplaintSample.complaint(review: .escalated, role: nil, roleID: nil)
        #expect(ComplaintRules.assignedToLabel(escalated) == .key(.companyManagement))
        #expect(ComplaintRules.assignedToLabel(ComplaintSample.complaint(review: .approved, role: nil, roleID: nil)) == .verbatim("-"))
    }

    @Test("composed text resolves its parts in order")
    func composedText() {
        let resolve: (DisplayText) -> String = { (text: DisplayText) in
            switch text {
            case .key(let key, let arguments): return ([key.rawValue] + arguments).joined(separator: "|")
            case .verbatim(let value): return value
            }
        }
        #expect(ComposedText.joined([.verbatim("A ("), .key(.role), .verbatim(")")]).resolved(resolve) == "A (role)")
        #expect(ComposedText.format(.statusChangedFromFromStatusToToStatus, [.key(.pending), .verbatim("-")]).resolved(resolve)
            == "statusChangedFromFromStatusToToStatus|pending|-")
        #expect(ComposedText.capitalized(.verbatim("approved")).resolved(resolve) == "Approved")
    }
}

@MainActor
@Suite("Complaints: the kinds to choose from")
struct ComplaintCategoriesTests {
    @Test("the owner chooses employees, site management or site supervisors, with their badges")
    func owner() async {
        let harness = await ComplaintHarness(.company)
        harness.menu.dashboard.outcome.set(.success(DashboardSummary([
            .pendingEmployeeComplaints: 3, .pendingSiteManagementComplaints: 2, .pendingSiteSupervisorComplaints: 1,
        ])))
        let model = harness.categories()

        await model.appeared()

        #expect(model.showsCategories && model.canView)
        #expect(model.categories.map(\.title) == [.employee, .sitesManagement, .siteSupervisor])
        #expect(model.categories.map(\.badge) == [3, 2, 1])
        model.open(model.categories[2])
        // A kind with complaints waiting opens on them, as its count promises.
        #expect(harness.pushed == [
            .complaintList(ComplaintListArguments(subject: .siteSupervisor, creator: .siteSupervisor, opensOnPending: true)),
        ])
    }

    @Test("a site supervisor chooses their own complaints or the employees' assigned to them")
    func supervisor() async {
        let harness = await ComplaintHarness(.siteSupervisor)
        let model = harness.categories()

        #expect(model.categories.map(\.arguments) == [
            ComplaintListArguments(subject: .siteSupervisor, scope: .own),
            ComplaintListArguments(subject: .employee, scope: .assigned),
        ])
        #expect(model.categories[0].badge == nil)
    }

    @Test("a guard goes straight to the list; staff need complaint_list")
    func others() async {
        #expect(await !ComplaintHarness(.guard).categories().showsCategories)
        #expect(await !ComplaintHarness(.companyRole).categories().canView)
        #expect(await ComplaintHarness(.companyRole, permissions: [.complaintList]).categories().canView)
    }

    @Test("the routes are titled as the Flutter screens")
    func titles() {
        let complaint = ComplaintSample.complaint()
        #expect(Route.complaints.title == .complaintList)
        #expect(Route.complaint(complaint).title == .complaintDetails)
        #expect(Route.complaintDetails(id: "c-1").title == .complaintDetails)
        #expect(Route.complaintForm(nil).title == .complaints)
        #expect(Route.complaintForm(complaint).title == .updateComplaint)
        #expect(Route.complaintReply(complaint).title == .replyComplaint)
    }
}
