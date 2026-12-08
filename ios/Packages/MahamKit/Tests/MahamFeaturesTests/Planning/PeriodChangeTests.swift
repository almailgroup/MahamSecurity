import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

@MainActor
@Suite("Schedules: change period")
struct PeriodChangeTests {
    private static func harness(_ accountType: AccountType = .company, permissions: [PermissionKey] = []) async -> PlanningHarness {
        let harness = await PlanningHarness(accountType, permissions: permissions)
        harness.shiftings.active.set([
            "s-1": .success([
                PlanningSample.shifting("sh-9", name: "Custom 09:00-17:00", start: "09:00", end: "17:00"),
                PlanningSample.shifting("sh-1"),
                PlanningSample.shifting("sh-3", name: "Evening", start: "20:00", end: "04:00"),
            ]),
        ])
        return harness
    }

    @Test("the sheet needs the update key")
    func access() async {
        let reader = await PlanningHarness(.companyRole, permissions: [.schedulingList])
        let model = reader.periodChange(.open(workforce: .employees, site: nil))
        #expect(!model.canUse)
        await model.start()
        #expect(model.phase == .idle)

        let staff = await PlanningHarness(.companyRole, permissions: [.schedulingList, .schedulingUpdate])
        #expect(staff.periodChange(.open(workforce: .employees, site: nil)).canUse)
    }

    @Test("an empty sheet says what is missing and sends nothing")
    func validation() async {
        let harness = await Self.harness()
        let model = harness.periodChange(.open(workforce: .siteSupervisors, site: nil))
        await model.start()

        await model.submit()

        #expect(model.errors == [
            .site: .key(.pleaseSelectSite),
            .people: .key(.pleaseSelectSiteSupervisor),
            .fromDate: .key(.fromDateRequired),
            .toDate: .key(.toDateRequired),
            .shift: .key(.selectShift),
            .startTime: .key(.selectStartTime),
            .endTime: .key(.selectEndTime),
        ])
        #expect(harness.schedules.periodDrafts.get().isEmpty)
        #expect(!model.isFinished)
        // The sheet scrolls to the first field with an error.
        #expect(model.check.firstInvalidField == .site)
    }

    @Test("the hours belong to the shift section, which the sheet scrolls to")
    func hoursScrollToShift() {
        #expect(PeriodChangeModel.section(of: .startTime) == .shift)
        #expect(PeriodChangeModel.section(of: .endTime) == .shift)
        #expect(PeriodChangeModel.section(of: .shiftName) == .shift)
        #expect(PeriodChangeModel.section(of: .people) == .people)
    }

    @Test("people get one of the site's shifts for some days, and the list is told")
    func existingShift() async {
        let harness = await Self.harness()
        let model = harness.periodChange(.open(workforce: .employees, site: PlanningSample.site))
        await model.start()

        #expect(model.sites.map(\.id) == ["s-1", "s-3"])
        #expect(model.personChoices.map(\.id) == ["emp-1", "emp-2"])
        await model.loadShifts()
        #expect(model.siteShifts.map(\.id) == ["sh-1", "sh-3", "sh-9"])
        model.setPeople(["emp-1", "emp-2", "emp-3"])
        model.setFromDate(PlanningSample.day(16))
        model.setToDate(PlanningSample.day(18))
        model.selectShift(id: "sh-1")
        await model.submit()

        #expect(model.errors.isEmpty)
        #expect(harness.schedules.periodDrafts.get() == [PeriodChangeDraft(
            assigneeIDs: ["emp-1", "emp-2"], scheduleID: nil, siteID: "s-1", workforce: .employees,
            fromDate: "2023-11-16", toDate: "2023-11-18", startTime: "08:00", endTime: "16:00", shiftName: "Morning"
        )])
        #expect(harness.successText == .key(.periodChangedSuccessfully))
        #expect(harness.scheduleChanges.revision == 1)
        #expect(model.isFinished)
    }

    @Test("opened from an inactive site, the site starts empty; an active one stays chosen")
    func inactiveOpeningSite() async {
        let harness = await Self.harness()
        let inactive = harness.periodChange(.open(workforce: .employees, site: SiteOption(id: "s-2", name: "Tower B")))
        #expect(inactive.siteID == "s-2")
        await inactive.start()
        #expect(inactive.siteID == nil && inactive.siteTitle == nil)
        #expect(!inactive.canChooseShift)
        #expect(inactive.sites.map(\.id) == ["s-1", "s-3"])

        let active = harness.periodChange(.open(workforce: .employees, site: PlanningSample.site))
        await active.start()
        #expect(active.siteID == "s-1" && active.siteTitle != nil)
    }

    @Test("a shift with hours of its own lets the server name the new hours")
    func customShift() async {
        let harness = await Self.harness()
        let model = harness.periodChange(.open(workforce: .employees, site: PlanningSample.site))
        await model.start()
        await model.loadShifts()

        model.selectShift(id: "sh-9")

        #expect(model.draft == nil)
        model.setPeople(["emp-1"])
        model.setFromDate(PlanningSample.day(16))
        model.setToDate(PlanningSample.day(16))
        #expect(model.draft?.shiftName == nil)
        #expect(model.draft?.startTime == "09:00")
    }

    @Test("new hours need a site first; a duty type the site has brings its hours along")
    func newShift() async {
        let harness = await Self.harness()
        let model = harness.periodChange(.open(workforce: .employees, site: nil))
        await model.start()

        model.selectShiftMode(.new)
        #expect(model.shiftMode == .existing)
        #expect(harness.errorText == .key(.pleaseSelectSiteFirst))

        model.selectSite(id: "s-1")
        await model.loadShifts()
        model.selectShiftMode(.new)
        model.selectShiftName(.evening)
        #expect(model.newShiftName == .evening)
        #expect(model.startTime == ShiftTime(hour: 20, minute: 0))
        #expect(model.endTime == ShiftTime(hour: 4, minute: 0))
        model.selectShiftName(.afternoon)
        #expect(model.startTime == nil)
        model.setStartTime(ShiftTime(hour: 13, minute: 0)!)
        model.setEndTime(ShiftTime(hour: 13, minute: 0)!)
        model.setPeople(["emp-1"])
        model.setFromDate(PlanningSample.day(16))
        model.setToDate(PlanningSample.day(17))
        await model.submit()
        #expect(model.errors == [.endTime: .key(.fromAndToTimeCannotBeTheSame)])

        model.setEndTime(ShiftTime(hour: 21, minute: 0)!)
        await model.submit()
        #expect(harness.schedules.periodDrafts.get().first?.shiftName == "Afternoon")
        #expect(harness.schedules.periodDrafts.get().first?.endTime == "21:00")
    }

    @Test("hours that already began today cannot be given")
    func pastTime() async {
        let harness = await Self.harness()
        let model = harness.periodChange(.open(workforce: .employees, site: PlanningSample.site))
        await model.start()
        await model.loadShifts()
        model.setPeople(["emp-1"])
        model.setFromDate(PlanningSample.day(15))
        model.setToDate(PlanningSample.day(15))
        model.selectShiftMode(.new)
        model.selectShiftName(.morning)
        model.setStartTime(ShiftTime(hour: 0, minute: 30)!)
        model.setEndTime(ShiftTime(hour: 8, minute: 0)!)

        await model.submit()

        #expect(model.errors == [.startTime: .key(.cannotChangeToPastTime)])
    }

    @Test("with one person, the schedules the period overlaps are found; several have to be chosen between")
    func overlapping() async {
        let harness = await Self.harness()
        harness.schedules.pages.set([1: .success(CompanySchedulePage(schedules: [
            PlanningSample.schedule("sc-1", from: 10, to: 20),
            PlanningSample.schedule("sc-2", from: 17, to: 25, shiftName: "Evening"),
            PlanningSample.schedule("sc-3", from: 19, to: 30),
            PlanningSample.schedule("sc-4", from: 10, to: 20, isCancel: 2),
        ]))])
        let model = harness.periodChange(.open(workforce: .employees, site: PlanningSample.site))
        await model.start()
        await model.loadShifts()
        model.setPeople(["emp-1"])
        model.setFromDate(PlanningSample.day(16))
        model.setToDate(PlanningSample.day(18))

        await model.refreshOverlappingSchedules()

        #expect(harness.schedules.queries.get() == [
            CompanyScheduleQuery(cancelStatus: 1, siteID: "s-1", assigneeID: "emp-1", workforce: .employees),
        ])
        #expect(model.overlappingSchedules == [
            ScheduleChoice(id: "sc-1", label: "Morning (10-11-2023 – 20-11-2023)"),
            ScheduleChoice(id: "sc-2", label: "Evening (17-11-2023 – 25-11-2023)"),
        ])
        #expect(model.showsSchedulePicker)
        #expect(model.scheduleID == nil)
        model.selectShift(id: "sh-1")
        await model.submit()
        #expect(model.errors == [.schedule: .key(.selectSchedule)])

        model.selectSchedule(id: "sc-2")
        await model.submit()
        #expect(harness.schedules.periodDrafts.get().first?.scheduleID == "sc-2")
    }

    @Test("a single overlapping schedule is chosen by itself; a second person drops it")
    func singleOverlap() async {
        let harness = await Self.harness()
        harness.schedules.pages.set([1: .success(CompanySchedulePage(schedules: [PlanningSample.schedule("sc-1", from: 10, to: 20)]))])
        let model = harness.periodChange(.open(workforce: .employees, site: PlanningSample.site))
        await model.start()
        model.setPeople(["emp-1"])
        model.setFromDate(PlanningSample.day(16))
        model.setToDate(PlanningSample.day(18))

        await model.refreshOverlappingSchedules()
        #expect(model.scheduleID == "sc-1")
        #expect(!model.showsSchedulePicker)

        model.setPeople(["emp-1", "emp-2"])
        await model.refreshOverlappingSchedules()
        #expect(model.scheduleID == nil)
        #expect(model.overlappingSchedules.isEmpty)
    }

    @Test("from one schedule, the person is fixed and the period stays inside the schedule")
    func locked() async {
        let harness = await Self.harness()
        let schedule = PlanningSample.schedule("sc-7", from: 10, to: 20)
        let model = harness.periodChange(.schedule(schedule))
        await model.start()
        await model.loadShifts()

        #expect(model.isLocked)
        #expect(!model.canChoosePeople)
        #expect(model.peopleTitle == "Fahad")
        #expect(model.earliestDay == "2023-11-15")
        #expect(model.latestDay == "2023-11-20")
        model.setPeople(["emp-2"])
        model.selectWorkforce(.siteSupervisors)
        #expect(model.personIDs == ["emp-1"])
        model.setFromDate(PlanningSample.day(21))
        model.setToDate(PlanningSample.day(22))
        model.selectShift(id: "sh-1")
        await model.submit()
        #expect(model.errors == [
            .fromDate: .key(.periodMustBeWithinSchedule),
            .toDate: .key(.periodMustBeWithinSchedule),
        ])

        model.setFromDate(PlanningSample.day(18))
        model.setToDate(PlanningSample.day(22))
        await model.submit()
        #expect(model.errors == [.toDate: .key(.periodMustBeWithinSchedule)])

        model.setToDate(PlanningSample.day(19))
        await model.submit()
        #expect(harness.schedules.periodDrafts.get() == [PeriodChangeDraft(
            assigneeIDs: ["emp-1"], scheduleID: "sc-7", siteID: "s-1", workforce: .employees,
            fromDate: "2023-11-18", toDate: "2023-11-19", startTime: "08:00", endTime: "16:00", shiftName: "Morning"
        )])
    }

    @Test("when only some people got the new hours, the server's words are shown")
    func partial() async {
        let harness = await Self.harness()
        harness.schedules.periodOutcome.set(.success(PeriodChangeOutcome(successCount: 1, total: 2, message: "Changed for 1 of 2.")))
        let model = harness.periodChange(.open(workforce: .employees, site: PlanningSample.site))
        await model.start()
        await model.loadShifts()
        model.setPeople(["emp-1", "emp-2"])
        model.setFromDate(PlanningSample.day(16))
        model.setToDate(PlanningSample.day(16))
        model.selectShift(id: "sh-1")

        await model.submit()

        #expect(harness.menu.messages.current?.kind == .info)
        #expect(harness.menu.messages.current?.text == .verbatim("Changed for 1 of 2."))
        #expect(model.isFinished)
    }

    @Test("repeated labels are numbered, and a custom name is told from a word that starts alike")
    func labels() {
        let choices = PeriodChangeModel.uniqueLabels([
            ScheduleChoice(id: "a", label: "Morning"),
            ScheduleChoice(id: "b", label: "Evening"),
            ScheduleChoice(id: "c", label: "Morning"),
        ])
        #expect(choices.map(\.label) == ["Morning (1)", "Evening", "Morning (2)"])
        #expect(PeriodChangeModel.dashDay("2023-11-05") == "05-11-2023")
        #expect(PeriodChangeModel.isCustomName("Custom 08:00-17:00"))
        #expect(PeriodChangeModel.isCustomName("custom"))
        #expect(!PeriodChangeModel.isCustomName("Customer gate"))
        #expect(!PeriodChangeModel.isCustomName("Morning"))
    }
}
