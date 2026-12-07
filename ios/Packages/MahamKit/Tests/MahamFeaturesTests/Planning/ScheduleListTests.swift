import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

@Suite("Schedules: the first day a period can change")
struct EarliestChangeDayTests {
    @Test("a schedule that has not started can change from its first day")
    func notStarted() {
        let day = ScheduleRules.earliestChangeDay(
            today: "2023-11-15", tomorrow: "2023-11-16", scheduleFrom: "2023-11-20", shiftStart: "08:00",
            now: ShiftTime(hour: 9, minute: 0)!
        )
        #expect(day == "2023-11-20")
    }

    @Test("a running schedule can change from today until today's shift starts, then from tomorrow")
    func running() {
        let before = ScheduleRules.earliestChangeDay(
            today: "2023-11-15", tomorrow: "2023-11-16", scheduleFrom: "2023-11-10", shiftStart: "08:00",
            now: ShiftTime(hour: 7, minute: 59)!
        )
        let after = ScheduleRules.earliestChangeDay(
            today: "2023-11-15", tomorrow: "2023-11-16", scheduleFrom: "2023-11-10", shiftStart: "08:00",
            now: ShiftTime(hour: 8, minute: 0)!
        )
        let noStart = ScheduleRules.earliestChangeDay(
            today: "2023-11-15", tomorrow: "2023-11-16", scheduleFrom: "2023-11-15", shiftStart: nil,
            now: ShiftTime(hour: 0, minute: 0)!
        )
        #expect(before == "2023-11-15")
        #expect(after == "2023-11-16")
        #expect(noStart == "2023-11-16")
    }
}

@MainActor
@Suite("Schedules: the list")
struct ScheduleListTests {
    private static let everyKey: [PermissionKey] = [.schedulingList, .schedulingAdd, .schedulingUpdate, .schedulingDelete]

    @Test("the list needs the list key; adding needs the add key; a period change needs the update key")
    func access() async {
        let reader = await PlanningHarness(.companyRole, permissions: [.schedulingList])
        let model = reader.scheduleList()
        #expect(model.canView)
        #expect(!model.canAdd)
        #expect(!model.canChangePeriods)
        #expect(model.periodChangeForAny() == nil)

        let outsider = await PlanningHarness(.companyRole, permissions: [.schedulingAdd])
        #expect(!outsider.scheduleList().canView)

        let owner = await PlanningHarness(.company)
        #expect(owner.scheduleList().canAdd)
        #expect(owner.scheduleList().periodChangeForAny() == .open(workforce: .employees, site: nil))
        #expect(owner.scheduleList(site: PlanningSample.site).periodChangeForAny() == .open(workforce: .employees, site: PlanningSample.site))
    }

    @Test("the company's list starts on the employees and lists the site supervisors in the other tab")
    func tabs() async {
        let harness = await PlanningHarness(.company)
        let model = harness.scheduleList()
        await model.start()

        await model.selectWorkforce(.siteSupervisors)

        #expect(model.showsWorkforceTabs)
        #expect(harness.schedules.queries.get() == [
            CompanyScheduleQuery(workforce: .employees),
            CompanyScheduleQuery(workforce: .siteSupervisors),
        ])
    }

    @Test("a site supervisor reads the employees' schedules at their sites, without tabs or status filter")
    func supervisor() async {
        let harness = await PlanningHarness(.siteSupervisor)
        let model = harness.scheduleList()
        await model.start()

        let draft = await model.makeFilterDraft()
        await model.selectWorkforce(.siteSupervisors)

        #expect(!model.showsWorkforceTabs)
        #expect(!model.canChangePeriods)
        #expect(!draft.showsStatusFilter)
        #expect(!draft.showsSiteFilter)
        #expect(harness.schedules.queries.get().isEmpty)
        #expect(harness.schedules.supervisedQueries.get() == [CompanyScheduleQuery(workforce: .employees)])
        #expect(harness.supervisors.queries.get().isEmpty)
    }

    @Test("the filter brings a person's site along and lets a person go who is not at the chosen site")
    func filterDraft() async {
        let harness = await PlanningHarness(.company)
        let model = harness.scheduleList()
        await model.start()
        await model.search("  FAHAD ")

        var draft = await model.makeFilterDraft()
        #expect(draft.showsSiteFilter)
        #expect(draft.people.map(\.id) == ["emp-1", "emp-2", "emp-3"])
        draft.selectPerson("emp-2")
        #expect(draft.siteID == "s-3")
        draft.selectSite("s-1")
        #expect(draft.assigneeID == nil)
        #expect(draft.personChoices.map(\.id) == ["emp-1", "emp-3"])
        draft.selectPerson("emp-1")
        draft.selectStatus(.cancelled)
        await model.apply(draft)

        #expect(harness.schedules.queries.get().last == CompanyScheduleQuery(
            search: "fahad", cancelStatus: 2, siteID: "s-1", assigneeID: "emp-1", workforce: .employees
        ))
        #expect(model.isFilterApplied)

        await model.selectWorkforce(.siteSupervisors)
        #expect(model.filters.assigneeID == nil)
        let supervisors = await model.makeFilterDraft()
        #expect(supervisors.people.map(\.id) == ["u-1"])
        #expect(harness.employees.siteReads.get() == 1)

        await model.clearFilters()
        #expect(harness.schedules.queries.get().last == CompanyScheduleQuery(search: "fahad", workforce: .siteSupervisors))
    }

    @Test("a list opened from a site keeps that site whatever the filter says")
    func siteList() async {
        let harness = await PlanningHarness(.company)
        let model = harness.scheduleList(site: PlanningSample.site)
        await model.start()

        var draft = await model.makeFilterDraft()
        #expect(!draft.showsSiteFilter)
        draft.selectSite("s-3")
        await model.apply(draft)

        #expect(harness.schedules.queries.get().map(\.siteID) == ["s-1", "s-1"])
        #expect(!model.isFilterApplied)
    }

    @Test("the card offers what the role, the days and the people allow")
    func actions() async {
        let harness = await PlanningHarness(.company)
        let model = harness.scheduleList()

        #expect(model.card(for: PlanningSample.schedule(from: 16, to: 30)).actions == [.edit, .changePeriod, .delete, .cancel])
        // Ends today, before today's shift starts: only the period can still change.
        #expect(model.card(for: PlanningSample.schedule(from: 10, to: 15)).actions == [.changePeriod])
        // Ends today and today's shift has started.
        #expect(model.card(for: PlanningSample.schedule(from: 10, to: 15, shiftStart: "00:30")).actions.isEmpty)
        #expect(model.card(for: PlanningSample.schedule(from: 16, to: 30, isCancel: 2)).actions == [.delete])
        #expect(model.card(for: PlanningSample.schedule(siteActive: 2)).actions == [.changePeriod, .delete, .cancel])
        #expect(model.card(for: PlanningSample.schedule(assigneeDeleted: 1)).actions == [.delete])

        let deleter = await PlanningHarness(.companyRole, permissions: [.schedulingList, .schedulingDelete])
        #expect(deleter.scheduleList().card(for: PlanningSample.schedule()).actions == [.delete])
    }

    @Test("the card shows the person, the site, the shift, the days and the numbered instructions")
    func card() async {
        let harness = await PlanningHarness(.company)
        let model = harness.scheduleList()

        let card = model.card(for: PlanningSample.schedule(workforce: .siteSupervisors))

        #expect(card.personName == "Fahad")
        #expect(card.personRole == .siteSupervisor)
        #expect(card.siteName == "Tower A")
        #expect(card.siteMobile == "+965 22212345")
        #expect(card.shiftName == "Morning")
        #expect(card.hours == "08:00 AM-04:30 PM")
        #expect(card.dates == "2023-11-16 To 2023-11-30")
        #expect(card.instructions.map(\.title) == ["1. Keys"])
        #expect(card.statusTitle == .active)
        #expect(model.card(for: PlanningSample.schedule()).personRole == .employee)
    }

    @Test("cancelling and deleting ask first with the error colour")
    func questions() async {
        let harness = await PlanningHarness(.company)
        let model = harness.scheduleList()

        #expect(model.question(for: .cancel)?.confirmTitle == .yesLabel)
        #expect(model.question(for: .cancel)?.isDestructive == true)
        #expect(model.question(for: .delete)?.confirmTitle == .delete)
        #expect(model.question(for: .edit) == nil)
    }

    @Test("a confirmed cancel marks the card cancelled; a confirmed delete removes it")
    func perform() async {
        let harness = await PlanningHarness(.company)
        harness.schedules.pages.set([1: .success(CompanySchedulePage(schedules: [
            PlanningSample.schedule("sc-1"), PlanningSample.schedule("sc-2"),
        ], total: 2))])
        let model = harness.scheduleList()
        await model.start()

        await model.perform(.cancel, on: PlanningSample.schedule("sc-1"))
        #expect(model.list.items.first?.isActiveSchedule == false)
        #expect(harness.successText == .key(.cancelScheduleSuccessfully))

        await model.perform(.delete, on: PlanningSample.schedule("sc-2"))
        #expect(model.list.items.map(\.id) == ["sc-1"])
        #expect(harness.successText == .key(.deleteScheduleSuccessfully))
        #expect(harness.schedules.calls.get() == [.cancel("sc-1"), .delete("sc-2")])
    }

    @Test("a schedule whose last shift has started cannot change its period, and the user is told")
    func startedPeriod() async {
        let harness = await PlanningHarness(.company)
        let model = harness.scheduleList()

        #expect(model.periodChange(for: PlanningSample.schedule(from: 10, to: 15, shiftStart: "00:30")) == nil)
        #expect(harness.errorText == .key(.cannotChangeStartedScheduling))
        let open = PlanningSample.schedule()
        #expect(model.periodChange(for: open) == .schedule(open))
    }

    @Test("adding and editing open the form; the list loads again after a change")
    func openingAndReturning() async {
        let harness = await PlanningHarness(.company)
        let model = harness.scheduleList()
        await model.start()

        model.add()
        model.edit(PlanningSample.schedule(from: 10, to: 15))
        model.edit(PlanningSample.schedule())
        #expect(harness.pushed == [.scheduleForm(.add), .scheduleForm(.edit(PlanningSample.schedule()))])

        harness.scheduleChanges.recordChange()
        await model.reappeared()
        #expect(harness.schedules.queries.get().count == 2)
    }
}
