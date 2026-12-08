import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

@MainActor
@Suite("Schedules: the form")
struct ScheduleFormTests {
    private static func harness() async -> PlanningHarness {
        let harness = await PlanningHarness(.company)
        harness.shiftings.active.set([
            "s-1": .success([
                PlanningSample.shifting("sh-1"),
                PlanningSample.shifting("sh-2", name: "Evening", start: "20:00", end: "04:00", isActive: 2),
            ]),
        ])
        harness.instructions.siteLists.set(["s-1": .success([PlanningSample.instruction("in-1"), PlanningSample.instruction("in-2", title: "Visitors")])])
        return harness
    }

    @Test("a new schedule starts today; choosing a person brings their site, its shifts and its instructions")
    func create() async {
        let harness = await Self.harness()
        harness.menu.navigation.push(.schedules)
        let model = harness.scheduleForm()
        await model.start()

        #expect(model.fromDay == "2023-11-15")
        #expect(model.personChoices.map(\.id) == ["emp-1", "emp-2"])
        await model.selectPerson(id: "emp-1")
        #expect(model.siteID == "s-1")
        #expect(model.shiftChoices == [ScheduleChoice(id: "sh-1", label: "Morning (08:00 AM - 04:00 PM)")])
        #expect(model.instructionChoices.map(\.id) == ["in-1", "in-2"])
        // The site's only active shift is chosen by itself; the inactive one cannot be.
        #expect(model.shiftID == "sh-1")
        #expect(model.isShiftFixed)
        model.selectShift(id: "sh-2")
        #expect(model.shiftID == "sh-1")
        model.setInstructions(["in-2", "other", "in-1"])
        #expect(model.instructionsTitle == "Visitors, Keys")
        #expect(!model.canSave)
        model.setToDate(PlanningSample.day(20))
        #expect(model.canSave)
        await model.save()

        #expect(harness.schedules.created.get() == [ScheduleDraft(
            siteID: "s-1", shiftID: "sh-1", assigneeID: "emp-1", workforce: .employees,
            fromDate: "2023-11-15", toDate: "2023-11-20", instructionIDs: ["in-2", "in-1"]
        )])
        #expect(harness.successText == .key(.scheduleCreatedSuccessfully))
        #expect(harness.scheduleChanges.revision == 1)
        #expect(harness.pushed.isEmpty)
    }

    @Test("shift and instructions stay locked, with the hint under them, until a site is chosen")
    func lockedUntilSite() async {
        let harness = await Self.harness()
        let model = harness.scheduleForm()
        await model.start()
        #expect(model.siteID == nil)
        #expect(!model.canChooseShift && !model.canChooseInstructions)
        #expect(model.siteFirstHint == .pleaseSelectSiteFirst)

        await model.selectSite(id: "s-1")

        #expect(model.canChooseShift && model.canChooseInstructions)
        #expect(model.siteFirstHint == nil)
    }

    @Test("Create on an unfinished form shows each missing field, points at the first and sends nothing")
    func createShowsWhatIsMissing() async {
        let harness = await Self.harness()
        let model = harness.scheduleForm()
        await model.start()
        #expect(model.isSaveAvailable)
        #expect(model.personError == nil)

        await model.save()

        #expect(harness.schedules.created.get().isEmpty)
        #expect(model.check.firstInvalidField == .person)
        #expect(model.personError == .key(.penaltyPleaseSelectGuard))
        #expect(model.siteError == .key(.pleaseSelectSite))
        #expect(model.shiftError == .key(.errorExtraInputRequired))
        #expect(model.fromDateError == nil)
        #expect(model.toDateError == .key(.pleaseSelectDate))

        await model.selectPerson(id: "emp-1")
        await model.save()
        #expect(model.check.firstInvalidField == .toDate)
        #expect(model.personError == nil && model.siteError == nil && model.shiftError == nil)
        #expect(harness.schedules.created.get().isEmpty)
    }

    @Test("a site without shifts is named among what is missing")
    func siteWithoutShifts() async {
        let harness = await Self.harness()
        let model = harness.scheduleForm()
        await model.start()
        #expect(model.shiftEmptyText == .pleaseSelectSite)

        await model.selectPerson(id: "emp-2")

        #expect(model.siteID == "s-3")
        #expect(model.shiftEmptyText == .noShiftAvailableForThisSite)
        #expect(model.missingPrerequisites == [.assignGuardPrerequisiteAddShift])
        #expect(!model.canSave)
    }

    @Test("a site supervisor's schedule starts at the first of their sites")
    func supervisor() async {
        let harness = await Self.harness()
        let model = harness.scheduleForm()
        await model.start()
        await model.selectPerson(id: "emp-1")

        model.selectWorkforce(.siteSupervisors)
        #expect(model.personID == nil)
        #expect(model.siteID == nil)
        #expect(model.shiftChoices.isEmpty)
        #expect(model.personChoices.map(\.id) == ["u-1"])
        await model.selectPerson(id: "u-1")

        #expect(model.siteID == "s-1")
        #expect(harness.supervisors.queries.get() == [SiteSupervisorQuery(activeStatus: 1)])
    }

    @Test("a new first day after the last day lets the last day go")
    func days() async {
        let harness = await Self.harness()
        let model = harness.scheduleForm()
        await model.start()

        model.setToDate(PlanningSample.day(18))
        model.setFromDate(PlanningSample.day(20))

        #expect(model.fromDay == "2023-11-20")
        #expect(model.toDay == nil)
        #expect(model.toRange.lowerBound == PlanningSample.day(20))
    }

    @Test("a started schedule keeps its person and first day; an unchanged one is not sent")
    func startedUnchanged() async {
        let harness = await Self.harness()
        harness.menu.navigation.push(.schedules)
        let schedule = PlanningSample.schedule(from: 10, to: 30)
        let model = harness.scheduleForm(.edit(schedule))
        await model.start()

        #expect(model.scheduleHasStarted)
        #expect(!model.canChoosePerson)
        #expect(!model.canChooseFromDate)
        #expect(model.fromDay == "2023-11-10")
        #expect(model.instructionIDs == ["in-1"])
        #expect(model.shiftTitle == "Morning (08:00 AM - 04:00 PM)")
        model.selectWorkforce(.siteSupervisors)
        model.setFromDate(PlanningSample.day(20))
        #expect(model.workforce == .employees)
        #expect(model.fromDay == "2023-11-10")
        await model.save()

        #expect(harness.schedules.updated.get().isEmpty)
        #expect(harness.successText == .key(.scheduleUpdatedSuccessfully))
        #expect(harness.scheduleChanges.revision == 0)
        #expect(harness.pushed.isEmpty)
    }

    @Test("a change is sent with the schedule's id")
    func update() async {
        let harness = await Self.harness()
        let model = harness.scheduleForm(.edit(PlanningSample.schedule()))
        await model.start()

        model.setToDate(PlanningSample.day(25))
        await model.save()

        let sent = harness.schedules.updated.get()
        #expect(sent.map(\.id) == ["sc-1"])
        #expect(sent.first?.draft.toDate == "2023-11-25")
        #expect(sent.first?.draft.fromDate == "2023-11-16")
        #expect(harness.scheduleChanges.revision == 1)
    }

    @Test("without active employees the form says so")
    func noEmployees() async {
        let harness = await Self.harness()
        harness.directory.employeeOutcome.set(.success([EmployeeOption(id: "emp-3", name: "Old", isActive: 2)]))
        let model = harness.scheduleForm()
        await model.start()

        #expect(model.missingPrerequisites == [.assignGuardPrerequisiteAddEmployee])
    }

    @Test("the form needs the add key to add and the update key to change")
    func access() async {
        let harness = await PlanningHarness(.companyRole, permissions: [.schedulingList, .schedulingAdd])
        #expect(harness.scheduleForm().canUse)
        #expect(!harness.scheduleForm(.edit(PlanningSample.schedule())).canUse)
    }

    @Test("a refusal stays on the form and shows the server's words")
    func refusal() async {
        let harness = await Self.harness()
        harness.schedules.saveOutcome.set(.failure(.http(HTTPFailure(status: 400, message: "Already scheduled."))))
        let model = harness.scheduleForm(.edit(PlanningSample.schedule()))
        await model.start()

        model.setToDate(PlanningSample.day(25))
        await model.save()

        #expect(harness.errorText == .verbatim("Already scheduled."))
        #expect(harness.scheduleChanges.revision == 0)
    }
}
