import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

@MainActor
@Suite("Employee availability")
struct AvailabilityTests {
    @Test("a staff member needs employee_availability_list, which the server now asks instead of scheduling_list")
    func access() async {
        let one = await PlanningHarness(.companyRole, permissions: [.employeeAvailabilityList])
        #expect(one.availability().canView)
        let scheduleOnly = await PlanningHarness(.companyRole, permissions: [.schedulingList])
        let refused = scheduleOnly.availability()
        #expect(!refused.canView)
        await refused.start()
        #expect(scheduleOnly.schedules.availabilityRequests.get().isEmpty)
        let both = await PlanningHarness(.companyRole, permissions: [.employeeAvailabilityList, .schedulingList])
        #expect(both.availability().canView)
        let owner = await PlanningHarness(.company)
        #expect(owner.availability().canView)
        let supervisor = await PlanningHarness(.siteSupervisor)
        let model = supervisor.availability()
        #expect(!model.canView)
        await model.start()
        #expect(supervisor.schedules.availabilityRequests.get().isEmpty)
    }

    @Test("the people tabs send the type, the trimmed search and the window")
    func people() async {
        let harness = await PlanningHarness(.company)
        let model = harness.availability()
        await model.start()

        await model.search("  Fa ")
        await model.applyWindow(.day3)
        #expect(model.isFilterApplied)
        await model.applyWindow(.free)
        await model.selectTab(.siteSupervisors)

        #expect(harness.schedules.availabilityRequests.get() == [
            .init(search: nil, daysLeft: nil, workforce: .employees, page: 1),
            .init(search: "Fa", daysLeft: nil, workforce: .employees, page: 1),
            .init(search: "Fa", daysLeft: "3", workforce: .employees, page: 1),
            .init(search: "Fa", daysLeft: "free", workforce: .employees, page: 1),
            .init(search: nil, daysLeft: nil, workforce: .siteSupervisors, page: 1),
        ])
        #expect(model.window == .all)
        #expect(model.showsFilter)

        // The emptied field of the new tab loads nothing more.
        await model.search("")
        #expect(harness.schedules.availabilityRequests.get().count == 5)
    }

    @Test("the site tabs search by name and have no availability filter")
    func sites() async {
        let harness = await PlanningHarness(.company)
        harness.schedules.sitesWithoutSupervisorOutcome.set(.success(UnstaffedSitePage(
            sites: [UnstaffedSite(id: "s-1", name: "Tower A")], total: 1
        )))
        let model = harness.availability(.sitesWithoutSupervisor)
        await model.start()

        await model.search("Tower")
        await model.applyWindow(.day1)
        await model.selectTab(.sitesWithoutEmployee)

        #expect(model.sitesWithoutSupervisor.items.map(\.id) == ["s-1"])
        #expect(!model.showsFilter)
        #expect(model.window == .all)
        #expect(harness.schedules.availabilityRequests.get().isEmpty)
        #expect(harness.schedules.siteRequests.get() == [
            .init(withoutSupervisor: true, search: nil, page: 1),
            .init(withoutSupervisor: true, search: "Tower", page: 1),
            .init(withoutSupervisor: false, search: nil, page: 1),
        ])
        #expect(model.emptyTitle == .sitesWithoutGuardEmpty)
        #expect(model.failureTitle == .sitesWithoutGuardError)
        #expect(model.siteBadge == .noGuard)
    }

    @Test("people without an id still get rows of their own")
    func rowIDs() async {
        let harness = await PlanningHarness(.company)
        harness.schedules.availabilityPages.set([1: .success(EmployeeAvailabilityPage(people: [
            EmployeeAvailability(personID: "emp-1", name: "Fahad"),
            EmployeeAvailability(name: "No id"),
        ], total: 2))])
        let model = harness.availability()
        await model.start()

        #expect(model.people.items.map(\.id) == ["emp-1", "row-1-1"])
    }

    @Test("the card says how soon the person is free, the free days before the next schedule and the period")
    func card() async {
        let harness = await PlanningHarness(.company)
        let model = harness.availability()
        func card(_ person: EmployeeAvailability) -> AvailabilityCard {
            model.card(for: AvailabilityRow(id: "row", person: person), languageCode: "en")
        }

        let free = card(EmployeeAvailability(name: "Fahad", siteName: "Tower A", status: "Free"))
        #expect(free.isFree)
        #expect(free.badge == .key(.freeEmployee))
        #expect(free.siteName == nil)
        #expect(free.period == nil)

        let soon = card(EmployeeAvailability(
            name: "Salem",
            siteName: "Tower A",
            scheduleFrom: PlanningSample.day(16),
            scheduleTo: PlanningSample.day(30),
            daysLeft: 3,
            status: "scheduled",
            gapFreeDays: 1
        ))
        #expect(soon.badge == .key(.day3))
        #expect(soon.gapNote == .key(.freeDayBeforeNextScheduling, ["1"]))
        #expect(soon.siteName == "Tower A")
        #expect(soon.period == .joined([
            .key(.from), .verbatim(": Nov 16, 2023  •  "), .key(.to), .verbatim(": Nov 30, 2023"),
        ]))

        #expect(card(EmployeeAvailability(daysLeft: 0, status: "scheduled")).badge == .key(.endsToday))
        #expect(card(EmployeeAvailability(daysLeft: 12, status: "scheduled", gapFreeDays: 4)).badge
            == .joined([.verbatim("12 "), .key(.days)]))
        #expect(card(EmployeeAvailability(daysLeft: 12, status: "scheduled", gapFreeDays: 4)).gapNote
            == .key(.freeDaysBeforeNextScheduling, ["4"]))
    }
}
