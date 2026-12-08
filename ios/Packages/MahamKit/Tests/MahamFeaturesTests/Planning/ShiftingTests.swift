import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

@MainActor
@Suite("Shifts: the list")
struct ShiftingListTests {
    @Test("a staff member needs the list key to see shifts and the add key as well to add one")
    func access() async {
        let viewer = await PlanningHarness(.companyRole, permissions: [.shiftingList])
        #expect(viewer.shiftingList().canView)
        #expect(!viewer.shiftingList().canAdd)

        let adder = await PlanningHarness(.companyRole, permissions: [.shiftingList, .shiftingAdd])
        #expect(adder.shiftingList().canAdd)

        let outsider = await PlanningHarness(.companyRole, permissions: [.shiftingAdd])
        let model = outsider.shiftingList()
        #expect(!model.canView)
        await model.start()
        #expect(outsider.shiftings.queries.get().isEmpty)

        let supervisor = await PlanningHarness(.siteSupervisor)
        #expect(supervisor.shiftingList().canView)
        #expect(!supervisor.shiftingList().canAdd)
    }

    @Test("the list opened from a site asks for that site's shifts and offers no site filter")
    func siteList() async {
        let harness = await PlanningHarness(.company)
        let model = harness.shiftingList(site: PlanningSample.site)

        await model.start()
        let draft = await model.makeFilterDraft()

        #expect(harness.shiftings.queries.get() == [ShiftingQuery(siteID: "s-1")])
        #expect(!model.isFilterApplied)
        #expect(!draft.showsSiteFilter)
        #expect(harness.employees.siteReads.get() == 0)
    }

    @Test("a site supervisor's list never names a site")
    func supervisorQuery() {
        let filters = ShiftingFilters(status: .active, siteID: "s-1")
        #expect(ShiftingListModel.query(for: filters, search: "x", accountType: .siteSupervisor).siteID == nil)
        #expect(ShiftingListModel.query(for: filters, search: "x", accountType: .company).siteID == "s-1")
    }

    @Test("the search is trimmed and lower-cased; the filters are read once and sent")
    func searchAndFilters() async {
        let harness = await PlanningHarness(.company)
        let model = harness.shiftingList()
        await model.start()

        await model.search("  Tower ")
        var draft = await model.makeFilterDraft()
        #expect(draft.showsSiteFilter)
        #expect(draft.sites.map(\.id) == ["s-1", "s-2", "s-3"])
        draft.filters = ShiftingFilters(status: .inactive, siteID: "s-3")
        await model.apply(draft)
        _ = await model.makeFilterDraft()

        #expect(harness.shiftings.queries.get().last == ShiftingQuery(search: "tower", activeStatus: 2, siteID: "s-3"))
        #expect(model.isFilterApplied)
        #expect(harness.employees.siteReads.get() == 1)

        await model.clearFilters()
        #expect(harness.shiftings.queries.get().last == ShiftingQuery(search: "tower"))
        #expect(!model.isFilterApplied)
    }

    @Test("the card offers what the role and the site allow")
    func actions() async {
        let harness = await PlanningHarness(.companyRole, permissions: [.shiftingList, .shiftingUpdate, .shiftingDelete])
        let model = harness.shiftingList()

        #expect(model.card(for: PlanningSample.shifting()).actions == [.toggleStatus, .edit, .delete])
        #expect(model.card(for: PlanningSample.shifting(siteActive: 2)).actions == [.toggleStatus, .delete])
        #expect(model.card(for: PlanningSample.shifting(siteDeleted: 1)).actions == [.delete])

        let reader = await PlanningHarness(.companyRole, permissions: [.shiftingList])
        #expect(reader.shiftingList().card(for: PlanningSample.shifting()).actions.isEmpty)
        let supervisor = await PlanningHarness(.siteSupervisor)
        #expect(supervisor.shiftingList().card(for: PlanningSample.shifting()).actions.isEmpty)
    }

    @Test("the card shows the name, the hours on a twelve-hour clock and the site")
    func card() async {
        let harness = await PlanningHarness(.company)
        let card = harness.shiftingList().card(for: PlanningSample.shifting(end: "16:30", isActive: 2))

        #expect(card.name == "Morning")
        #expect(card.hours == "08:00 AM - 04:30 PM")
        #expect(card.siteName == "Tower A")
        #expect(card.statusTitle == .inactive)
        #expect(card.toggleTitle == .active)
    }

    @Test("switching off asks with the error colour; switching on does not")
    func toggleQuestion() async {
        let harness = await PlanningHarness(.company)
        let model = harness.shiftingList()

        let off = model.question(for: .toggleStatus, on: PlanningSample.shifting())
        #expect(off?.isDestructive == true)
        #expect(off?.confirmTitle == .inActive)
        let on = model.question(for: .toggleStatus, on: PlanningSample.shifting(isActive: 2))
        #expect(on?.isDestructive == false)
        #expect(on?.confirmTitle == .active)
        #expect(model.question(for: .delete, on: PlanningSample.shifting())?.isDestructive == true)
    }

    @Test("a confirmed switch changes the card's status in place")
    func toggle() async {
        let harness = await PlanningHarness(.company)
        harness.shiftings.pages.set([1: .success(ShiftingPage(shiftings: [PlanningSample.shifting()], total: 1))])
        let model = harness.shiftingList()
        await model.start()

        await model.perform(.toggleStatus, on: PlanningSample.shifting())

        #expect(harness.shiftings.calls.get() == [.toggle("sh-1")])
        #expect(model.list.items.first?.isActiveShift == false)
        #expect(model.busyShiftingID == nil)
    }

    @Test("a confirmed delete removes the card and says so; a refusal keeps it")
    func delete() async {
        let harness = await PlanningHarness(.company)
        harness.shiftings.pages.set([1: .success(ShiftingPage(shiftings: [
            PlanningSample.shifting("sh-1"), PlanningSample.shifting("sh-2"),
        ], total: 2))])
        let model = harness.shiftingList()
        await model.start()

        await model.perform(.delete, on: PlanningSample.shifting("sh-1"))
        #expect(model.list.items.map(\.id) == ["sh-2"])
        #expect(harness.successText == .key(.shiftDeletedSuccessfully))

        harness.shiftings.callOutcome.set(.failure(.http(HTTPFailure(status: 400, message: "Shift has active schedules."))))
        await model.perform(.delete, on: PlanningSample.shifting("sh-2"))
        #expect(model.list.items.map(\.id) == ["sh-2"])
        #expect(harness.errorText == .verbatim("Shift has active schedules."))
    }

    @Test("adding and editing open the form only when allowed")
    func opening() async {
        let harness = await PlanningHarness(.company)
        let model = harness.shiftingList()

        model.add()
        model.edit(PlanningSample.shifting(siteActive: 2))
        model.edit(PlanningSample.shifting())

        #expect(harness.pushed == [.shiftingForm(.add), .shiftingForm(.edit(PlanningSample.shifting()))])
    }

    @Test("the list loads again when it comes back after a save")
    func reappeared() async {
        let harness = await PlanningHarness(.company)
        let model = harness.shiftingList()
        await model.start()

        await model.reappeared()
        #expect(harness.shiftings.queries.get().count == 1)
        harness.shiftingChanges.recordChange()
        await model.reappeared()
        #expect(harness.shiftings.queries.get().count == 2)
    }
}

@MainActor
@Suite("Shifts: the form")
struct ShiftingFormTests {
    @Test("a new shift is sent with its site, its duty type and its hours, and the list is told")
    func create() async {
        let harness = await PlanningHarness(.company)
        harness.menu.navigation.push(.shiftings)
        let model = harness.shiftingForm()
        await model.start()

        #expect(model.activeSites.map(\.id) == ["s-1", "s-3"])
        #expect(!model.canSave)
        model.selectSite(id: "s-2")
        #expect(model.siteID == nil)
        model.selectSite(id: "s-1")
        model.selectShiftName(.evening)
        model.setFromTime(ShiftTime(hour: 22, minute: 0)!)
        #expect(!model.canSave)
        model.setToTime(ShiftTime(hour: 6, minute: 0)!)
        #expect(model.canSave)
        await model.save()

        #expect(harness.shiftings.created.get() == [
            ShiftingDraft(siteID: "s-1", name: "Evening", startTime: "22:00", endTime: "06:00"),
        ])
        #expect(harness.successText == .key(.shiftingCreatedSuccessfully))
        #expect(harness.shiftingChanges.revision == 1)
        #expect(harness.pushed.isEmpty)
    }

    @Test("an early tap on Create says what is missing and sends nothing")
    func createShowsWhatIsMissing() async {
        let harness = await PlanningHarness(.company)
        let model = harness.shiftingForm()
        await model.start()
        #expect(model.isSaveAvailable && !model.canSave)
        #expect(model.error(for: .site) == nil)

        await model.save()

        #expect(harness.shiftings.created.get().isEmpty)
        #expect(model.check.firstInvalidField == .site)
        #expect(model.error(for: .site) == .key(.pleaseSelectSite))
        #expect(model.error(for: .name) == .key(.selectDutyType))
        #expect(model.error(for: .fromTime) == .key(.pleaseSelectTime))
        // The end waits for the start.
        #expect(model.error(for: .toTime) == nil)
        model.selectSite(id: "s-1")
        model.selectShiftName(.morning)
        model.setFromTime(ShiftTime(hour: 8, minute: 0)!)
        #expect(model.error(for: .site) == nil && model.error(for: .fromTime) == nil)
        #expect(model.error(for: .toTime) == .key(.pleaseSelectTime))
        await model.save()
        #expect(model.check.firstInvalidField == .toTime && harness.shiftings.created.get().isEmpty)
    }

    @Test("a shift cannot start and end at the same minute, and a new start clears the end")
    func times() async {
        let harness = await PlanningHarness(.company)
        let model = harness.shiftingForm()
        await model.start()
        model.selectSite(id: "s-1")
        model.selectShiftName(.morning)

        model.setToTime(ShiftTime(hour: 9, minute: 0)!)
        #expect(model.toTime == nil)
        model.setFromTime(ShiftTime(hour: 8, minute: 0)!)
        model.setToTime(ShiftTime(hour: 8, minute: 0)!)
        #expect(model.timeError == .key(.fromAndToTimeCannotBeTheSame))
        #expect(model.error(for: .toTime) == .key(.fromAndToTimeCannotBeTheSame))
        #expect(!model.canSave)
        model.setFromTime(ShiftTime(hour: 7, minute: 30)!)
        #expect(model.toTime == nil)
        #expect(model.timeError == nil)
    }

    @Test("a change keeps the site, and a shift with hours of its own keeps its name")
    func update() async {
        let harness = await PlanningHarness(.company)
        let custom = PlanningSample.shifting(name: "Custom 08:00-17:00", end: "17:00")
        let model = harness.shiftingForm(.edit(custom))
        await model.start()

        #expect(model.keptName == "Custom 08:00-17:00")
        #expect(!model.canChooseSite)
        model.selectSite(id: "s-3")
        model.selectShiftName(.morning)
        model.setFromTime(ShiftTime(hour: 9, minute: 0)!)
        model.setToTime(ShiftTime(hour: 18, minute: 0)!)
        await model.save()

        let sent = harness.shiftings.updated.get()
        #expect(sent.map(\.id) == ["sh-1"])
        #expect(sent.first?.draft == ShiftingDraft(siteID: "s-1", name: "Custom 08:00-17:00", startTime: "09:00", endTime: "18:00"))
        #expect(harness.successText == .key(.shiftingUpdateSuccessfully))
    }

    @Test("a shift of an inactive site, or a company without active sites, is held back")
    func prerequisites() async {
        let harness = await PlanningHarness(.company)
        let model = harness.shiftingForm(.edit(PlanningSample.shifting(siteID: "s-2")))
        await model.start()
        #expect(model.missingPrerequisites == [.guardPrerequisiteInactiveSite])
        #expect(!model.canSave && !model.isSaveAvailable)

        let empty = await PlanningHarness(.company)
        empty.employees.siteList.set(.success([EmployeeSiteOption(id: "s-2", name: "Tower B", isActive: 2)]))
        let form = empty.shiftingForm()
        #expect(form.missingPrerequisites.isEmpty)
        await form.start()
        #expect(form.missingPrerequisites == [.guardPrerequisiteAddSite])
    }

    @Test("the form needs the add key to add and the update key to change")
    func access() async {
        let harness = await PlanningHarness(.companyRole, permissions: [.shiftingList, .shiftingUpdate])
        #expect(!harness.shiftingForm().canUse)
        #expect(harness.shiftingForm(.edit(PlanningSample.shifting())).canUse)
    }

    @Test("a refusal stays on the form and shows the server's words")
    func refusal() async {
        let harness = await PlanningHarness(.company)
        harness.shiftings.saveOutcome.set(.failure(.http(HTTPFailure(status: 400, message: "Shift already exists."))))
        let model = harness.shiftingForm(.edit(PlanningSample.shifting()))
        await model.start()

        await model.save()

        #expect(harness.errorText == .verbatim("Shift already exists."))
        #expect(harness.shiftingChanges.revision == 0)
    }
}

@Suite("Shift times")
struct ShiftTimeTests {
    @Test("the time now is read in the company's zone")
    func current() {
        let clock = CompanyClock(timeZoneName: "Asia/Kuwait", now: { Date(timeIntervalSince1970: 1_700_000_000) })
        #expect(ShiftTime.current(in: clock) == ShiftTime(hour: 1, minute: 13))
    }

    @Test("the pickers list a shift with its hours")
    func label() {
        #expect(ShiftHoursText.label(name: "Morning", start: "08:00", end: "16:30") == "Morning (08:00 AM - 04:30 PM)")
        #expect(ShiftHoursText.label(name: nil, start: "20:00", end: "04:00") == "08:00 PM - 04:00 AM")
        #expect(ShiftHoursText.label(name: "Evening", start: nil, end: nil) == "Evening")
    }
}
