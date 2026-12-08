import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

private struct ListA {}
private struct ListB {}

@MainActor
@Suite("Prefill: the obvious values and the filters used last")
struct PrefillTests {
    @Test("Kuwait is found by its English name, whatever its case or spaces; nil without it")
    func homeCountry() {
        let countries = [
            NationalityOption(id: "c-in", name: "India"),
            NationalityOption(id: "c-kw", name: " KUWAIT "),
        ]
        #expect(Prefill.homeCountry(in: countries)?.id == "c-kw")
        #expect(Prefill.homeCountry(in: [NationalityOption(id: "c-in", name: "India")]) == nil)
        #expect(Prefill.homeCountry(in: []) == nil)
    }

    @Test("today is the start of the day in the company's time zone")
    func today() {
        // 21:30 UTC is already the next day in Kuwait.
        let clock = CompanyClock(timeZoneName: "Asia/Kuwait", now: { HomeSample.date("2023-11-14T21:30:00Z") })
        #expect(clock.dayText(Prefill.today(clock)) == "2023-11-15")
        #expect(Prefill.today(clock) == HomeSample.date("2023-11-14T21:00:00Z"))
    }

    @Test("filters are kept per list and per context, and filters that hide nothing are forgotten")
    func memory() {
        let memory = FilterMemory()
        #expect(memory.recall(LeaveFilters.self, in: ListA.self) == nil)

        memory.remember(LeaveFilters(status: .pending), in: ListA.self, unfiltered: LeaveFilters())
        #expect(memory.recall(LeaveFilters.self, in: ListA.self) == LeaveFilters(status: .pending))
        #expect(memory.recall(LeaveFilters.self, in: ListB.self) == nil)
        #expect(memory.recall(LeaveFilters.self, in: ListA.self, context: "news") == nil)

        memory.remember("site-1", in: ListA.self, context: "news", unfiltered: "")
        #expect(memory.recall(String.self, in: ListA.self, context: "news") == "site-1")

        memory.remember(LeaveFilters(), in: ListA.self, unfiltered: LeaveFilters())
        #expect(memory.recall(LeaveFilters.self, in: ListA.self) == nil)

        memory.clear()
        #expect(memory.recall(String.self, in: ListA.self, context: "news") == nil)
    }

    @Test("the leave list opens again on the filters used last, and sends them")
    func leaveListReopens() async {
        let harness = await LeaveHarness(.company)
        let first = harness.list()
        await first.start()
        var draft = first.makeFilterDraft()
        draft.status = .pending
        await first.apply(draft)

        let again = harness.list()
        #expect(again.filters == LeaveFilters(status: .pending))
        #expect(again.isFilterApplied)
        await again.start()
        #expect(harness.leaves.listQueries.get().last == LeaveListQuery(status: .pending, workforce: .employees))

        await again.clearFilters()
        #expect(!harness.list().isFilterApplied)
    }

    @Test("a list opened for one site neither starts on nor changes the filters used last")
    func siteListKeepsItsOwn() async {
        let harness = await LeaveHarness(.company)
        let general = harness.list()
        var draft = general.makeFilterDraft()
        draft.status = .approved
        await general.apply(draft)

        let forSite = harness.list(initialSite: SiteOption(id: "site-1", name: "Tower A"))
        #expect(!forSite.isFilterApplied)
        var siteDraft = forSite.makeFilterDraft()
        siteDraft.status = .rejected
        await forSite.apply(siteDraft)

        #expect(harness.list().filters == LeaveFilters(status: .approved))
    }

    @Test("signing out forgets every list's filters")
    func signOutForgets() async throws {
        let harness = await LeaveHarness(.company)
        let model = harness.list()
        var draft = model.makeFilterDraft()
        draft.status = .pending
        await model.apply(draft)

        try await harness.session.signOut()

        #expect(harness.session.filterMemory.recall(LeaveFilters.self, in: LeaveListModel.self) == nil)
    }

    @Test("a supervisor's own days remember the filter on the Site tab only, the one with a filter button")
    func ownDaysRememberWhereFiltered() async {
        let harness = await TaskHarness(.siteSupervisor)
        let siteTab = harness.assigned(remembersFilters: true)
        var draft = siteTab.makeFilterDraft()
        draft.status = .completed
        await siteTab.apply(draft)

        #expect(harness.assigned(remembersFilters: true).filters == AssignedTaskFilters(status: .completed))
        // The Tasks/Logs tab has no filter button, so it must not open on a hidden filter.
        let logsTab = harness.assigned()
        #expect(!logsTab.isFilterApplied)
        await logsTab.clearFilters()
        #expect(harness.assigned(remembersFilters: true).filters == AssignedTaskFilters(status: .completed))
    }

    @Test("a status list opens again on the status chosen last")
    func statusListReopens() async {
        let harness = await SiteHarness(.company)
        let first = harness.list()
        await first.start()
        await first.apply(.inactive)

        let again = harness.list()
        #expect(again.status == .inactive)
        await again.start()
        #expect(harness.sites.queries.get().last == SiteQuery(activeStatus: 2))
    }
}
