import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

@MainActor
@Suite("Incident reports: the list")
struct IncidentReportListTests {
    @Test("a guard's own reports: no kind, no search, view, change and delete")
    func guardList() async {
        let harness = await IncidentHarness(.guard)
        harness.reports.pages.set([1: .success(IncidentReportPage(reports: [IncidentSample.report()], total: 1))])
        let model = harness.list()

        await model.start()

        #expect(harness.reports.listRequests.get().first?.query == IncidentReportQuery())
        #expect(model.canView && model.canAdd && !model.showsTabs && !model.showsSearchAndFilter && !model.canExport)
        #expect(model.emptyMessage == .noIncidentReportsFoundDesc)
        #expect(harness.directory.siteCalls.get() == 0 && harness.directory.employeeCalls.get() == 0)
        let card = model.card(for: IncidentSample.report(), languageCode: "ar")
        #expect(card.actionRows == [[.viewDetails, .edit, .delete]])
        #expect(card.typeName == "حريق")
        #expect(card.siteName == nil)
        #expect(card.statusTiles.map(\.title) == [.siteStatus, .companyStatus])
        #expect(card.companyChip == nil)
        #expect(card.incidentDateText == "14 Nov 2023, 04:00 AM")
        #expect(card.createdText == "14 Nov 2023, 09:30 AM")
        #expect(card.attachmentCount == 0)
        var older = IncidentSample.report("ir-2")
        older.incidentDate = nil
        #expect(model.card(for: older, languageCode: "en").incidentDateText == "14 Nov 2023, 09:30 AM")
        await model.search("fire")
        #expect(harness.reports.listRequests.get().count == 1)

        model.add()
        model.edit(IncidentSample.report())
        model.open(IncidentSample.report())
        #expect(harness.pushed == [.incidentReportForm(nil), .incidentReportForm(IncidentSample.report()), .incidentReport(IncidentSample.report())])
    }

    @Test("the owner reads three kinds in tabs, answers, assigns and reads the history")
    func ownerList() async {
        let harness = await IncidentHarness(.company)
        harness.menu.dashboard.outcome.set(.success(DashboardSummary([
            .pendingSiteManagementIncidentReports: 1, .pendingSiteSupervisorIncidentReports: 2, .pendingGuardIncidentReports: 3,
        ])))
        let model = harness.list()

        await model.start()

        #expect(model.showsTabs && model.tabs == [.siteManagement, .siteSupervisor, .employee])
        #expect(model.selectedTab == .siteManagement)
        #expect(model.badge(for: .employee) == 3)
        #expect(harness.reports.listRequests.get().first?.query == IncidentReportQuery(reportType: 6))
        #expect(model.showsSiteFilter && !model.showsEmployeeFilter && !model.canAdd)
        #expect(model.emptyMessage == .incidentReportsWillBeDisplayedOnceTheyAreGeneratedBy)
        let onSiteTab = model.card(for: IncidentSample.report(createdByType: 6), languageCode: "en")
        #expect(onSiteTab.companyChip?.status == "pending" && onSiteTab.statusTiles.isEmpty)
        #expect(onSiteTab.actionRows == [[.viewDetails, .respond(isUpdate: false)], [.assign, .history]])

        await model.selectTab(.employee)
        #expect(model.showsEmployeeFilter && !model.showsSiteFilter)
        let card = model.card(for: IncidentSample.report(), languageCode: "en")
        #expect(card.statusTiles.map(\.title) == [.siteStatus, .companyStatus])
        // Assigned to someone else, the owner reads the history only, as the server allows.
        let assigned = IncidentSample.report(assignedUserIDs: ["u-9"], assignedRoleID: "r-1")
        #expect(model.card(for: assigned, languageCode: "en").actionRows == [[.viewDetails, .history]])
    }

    @Test("staff answer, assign and read the history only with the permissions; they do not export")
    func staffPermissions() async {
        let reader = await IncidentHarness(.companyRole, permissions: [.incidentReportList])
        let model = reader.list()
        reader.reports.pages.set([1: .success(IncidentReportPage(reports: [IncidentSample.report()], total: 1))])
        await model.start()
        #expect(model.canView && !model.canExport)
        #expect(model.card(for: IncidentSample.report(), languageCode: "en").actionRows == [[.viewDetails]])

        let full = await IncidentHarness(
            .companyRole,
            permissions: [.incidentReportList, .incidentReportAddEditResponse, .incidentReportAssign, .incidentReportHistory],
            roleID: "r-1"
        )
        let all = full.list()
        #expect(all.card(for: IncidentSample.report(), languageCode: "en").actionRows == [[.viewDetails, .respond(isUpdate: false)], [.assign, .history]])
        // Assigned to another role, staff may not answer; assigned to theirs, they may.
        let other = IncidentSample.report(assignedRoleID: "r-2")
        #expect(all.card(for: other, languageCode: "en").actionRows == [[.viewDetails, .history]])
        let theirs = IncidentSample.report(assignedRoleID: "r-1")
        #expect(all.card(for: theirs, languageCode: "en").actionRows == [[.viewDetails, .respond(isUpdate: false), .history]])

        let hidden = await IncidentHarness(.companyRole)
        let none = hidden.list()
        await none.start()
        #expect(!none.canView && hidden.reports.listRequests.get().isEmpty)
    }

    @Test("a site supervisor writes on their own tab and answers the employees' reports until the company acts")
    func supervisorList() async {
        let harness = await IncidentHarness(.siteSupervisor)
        let model = harness.list()
        await model.start()

        #expect(model.tabs == [.siteSupervisor, .employee] && model.selectedTab == .siteSupervisor)
        #expect(model.canAdd && !model.showsSiteFilter)
        #expect(harness.directory.siteCalls.get() == 0 && harness.directory.employeeCalls.get() == 1)
        #expect(model.card(for: IncidentSample.report(), languageCode: "en").actionRows == [[.viewDetails, .edit, .delete]])
        #expect(model.card(for: IncidentSample.report(), languageCode: "en").siteName == "Tower A")

        await model.selectTab(.employee)
        #expect(!model.canAdd && model.emptyMessage == .incidentReportsEmptyViewDesc)
        #expect(harness.reports.listRequests.get().last?.query == IncidentReportQuery(reportType: 5))
        let open = IncidentSample.report()
        #expect(model.card(for: open, languageCode: "en").actionRows == [[.viewDetails, .respond(isUpdate: false), .history]])
        let answered = IncidentSample.report(siteResponses: [IncidentSample.answer("underInvestigation", at: "2023-11-14T07:00:00Z")])
        #expect(model.card(for: answered, languageCode: "en").actionRows == [[.viewDetails, .respond(isUpdate: true), .history]])
        let actedOn = IncidentSample.report(companyResponses: [IncidentSample.answer("pending", response: "Reviewed")])
        #expect(model.card(for: actedOn, languageCode: "en").actionRows == [[.viewDetails, .history]])
        let closed = IncidentSample.report(status: "close")
        #expect(model.card(for: closed, languageCode: "en").actionRows == [[.viewDetails, .history]])
    }

    @Test("filters: the site off the employees' tab, the employee on it; the export names the tab")
    func filtersAndExport() async throws {
        let harness = await IncidentHarness(.company)
        harness.reports.pages.set([1: .success(IncidentReportPage(reports: [IncidentSample.report()], total: 1))])
        let model = harness.list()
        await model.start()

        var draft = model.makeFilterDraft()
        #expect(draft.employees.map(\.id) == ["emp-1"])
        #expect(model.clock.dayText(draft.dates.earliestDate) == "2021-01-01")
        draft.status = .close
        draft.selectSite(RecordSample.sites[0])
        draft.selectEmployee(RecordSample.employees[0])
        await model.apply(draft)
        #expect(model.isFilterApplied)
        #expect(harness.reports.listRequests.get().last?.query == IncidentReportQuery(reportType: 6, status: .close, siteID: "site-1"))

        await model.selectTab(.employee)
        #expect(model.filters.site == nil)
        var employeeDraft = model.makeFilterDraft()
        employeeDraft.selectEmployee(RecordSample.employees[0])
        await model.apply(employeeDraft)
        #expect(harness.reports.listRequests.get().last?.query == IncidentReportQuery(reportType: 5, status: .close, employeeID: "emp-1"))

        await model.export(.pdf)
        #expect(harness.reports.exports.get() == [IncidentReportQuery(reportType: 5, status: .close, employeeID: "emp-1")])
        #expect(harness.files.saved.get().first?.name.hasPrefix("incident-report-list-") == true)

        await model.selectTab(.siteManagement)
        #expect(model.filters.employee == nil)
        await model.clearFilters()
        #expect(!model.isFilterApplied)
    }

    @Test("a site's own list keeps to the site on every tab")
    func siteList() async {
        let harness = await IncidentHarness(.company)
        let model = harness.list(initialSite: RecordSample.sites[1])
        await model.start()
        await model.selectTab(.employee)

        #expect(!model.showsSiteFilter && !model.isFilterApplied)
        #expect(harness.reports.listRequests.get().map(\.query.siteID) == ["site-2", "site-2"])
    }

    @Test("a deletion removes the row and says so")
    func delete() async {
        let harness = await IncidentHarness(.guard)
        harness.reports.pages.set([1: .success(IncidentReportPage(reports: [IncidentSample.report()], total: 1))])
        let model = harness.list()
        await model.start()

        await model.delete(IncidentSample.report())

        #expect(harness.reports.deleted.get() == ["ir-1"])
        #expect(model.list.items.isEmpty)
        #expect(harness.menu.successText == .key(.incidentReportDeletedSuccessfully))
    }

    @Test("a saved sheet loads the list again")
    func sheetSaved() async {
        let harness = await IncidentHarness(.company)
        let model = harness.list()
        await model.start()
        let before = harness.reports.listRequests.get().count

        await model.sheetSaved()

        #expect(harness.reports.listRequests.get().count == before + 1)
        #expect(harness.changes.revision == 1)
    }

    @Test("the routes are titled as the Flutter screens")
    func titles() {
        #expect(Route.incidentReports.title == .incidentReportList)
        #expect(Route.incidentReport(IncidentSample.report()).title == .incidentReportDetails)
        #expect(Route.incidentReportDetails(id: "ir-1").title == .incidentReportDetails)
        #expect(Route.incidentReportForm(nil).title == .addIncidentReport)
        #expect(Route.incidentReportForm(IncidentSample.report()).title == .updateIncidentReport)
    }
}

@MainActor
@Suite("Incident reports: the rules of a report")
struct IncidentReportRulesTests {
    @Test("the statuses: the latest answer, else the stored status, else pending")
    func statuses() {
        let report = IncidentSample.report(
            status: "",
            siteStatus: nil,
            siteResponses: [
                IncidentSample.answer("close", at: "2023-11-14T09:00:00Z"),
                IncidentSample.answer("underInvestigation", at: "2023-11-14T07:00:00Z"),
            ]
        )
        #expect(report.resolvedSiteStatus == "close")
        #expect(report.resolvedCompanyStatus == "pending")

        let assignedToSite = IncidentSample.report(
            status: "pending",
            siteResponses: [IncidentSample.answer("underInvestigation")],
            assignType: 6
        )
        #expect(assignedToSite.resolvedCompanyStatus == "underInvestigation")
        #expect(IncidentSample.report(status: "close").isCompanyResponseClosed)
        #expect(IncidentSample.report(siteStatus: "close").isSiteResponseClosed)
    }

    @Test("the answers with something in them, newest first")
    func visibleAnswers() {
        let report = IncidentSample.report(companyResponses: [
            IncidentSample.answer("pending", at: "2023-11-14T07:00:00Z"),
            IncidentSample.answer(nil),
            IncidentSample.answer("close", response: "Done", at: "2023-11-14T09:00:00Z"),
        ])
        #expect(report.visibleCompanyResponses.map(\.action) == ["close", "pending"])
        #expect(report.isCompanyResponseEdit)
        #expect(!IncidentSample.report(companyResponses: [IncidentSample.answer("pending")]).isCompanyResponseEdit)
    }

    @Test("whom the report is assigned to")
    func assignee() {
        var report = IncidentSample.report(assignType: 6)
        #expect(report.assigneeText == .key(.sitesManagement))
        report.assignedUserNames = ["Tower A"]
        #expect(report.assigneeText == .joined([.key(.sitesManagement), .verbatim(" - Tower A")]))
        var role = IncidentSample.report(assignType: 4)
        role.assignedRoleName = "Supervisors"
        #expect(role.assigneeText == .verbatim("Supervisors"))
        role.assignedUserNames = ["Ali", "Omar"]
        #expect(role.assigneeText == .verbatim("Supervisors - Ali, Omar"))
        #expect(IncidentSample.report().assigneeText == nil)
    }

    @Test("the status words and their colours")
    func statusText() {
        #expect(IncidentStatusText.title(nil) == .key(.incidentReportStatusPending))
        #expect(IncidentStatusText.title("Under Investigation") == .key(.incidentReportStatusUnderInvestigation))
        #expect(IncidentStatusText.title("closed") == .key(.incidentReportStatusClose))
        #expect(IncidentStatusText.title("rejected") == .key(.incidentReportStatusRejected))
        #expect(IncidentStatusText.title("escalated") == .verbatim("Escalated"))
        #expect(IncidentStatusText.tint("resolved") == .hex(IncidentColors.green))
        #expect(IncidentStatusText.tint("underInvestigation") == .brand)
        #expect(IncidentStatusText.tint("rejected") == .danger)
        #expect(IncidentStatusText.tint("pending") == .hex(IncidentColors.orange))
        #expect(IncidentStatusText.actionTitle(fromActionStatus: "Action/Status") == "Action")
        #expect(IncidentStatusText.actionTitle(fromActionStatus: "الإجراء/الحالة") == "الإجراء")
    }
}
