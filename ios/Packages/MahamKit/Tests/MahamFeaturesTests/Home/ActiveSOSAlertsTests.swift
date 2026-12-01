import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

@MainActor
@Suite("Active SOS alerts")
struct ActiveSOSAlertsTests {
    private func started(as accountType: AccountType = .company) async -> HomeHarness {
        let harness = await HomeHarness.signedIn(as: accountType)
        harness.home.sosAlerts.start()
        harness.socket.establish()
        return harness
    }

    @Test("the list is asked for on every connection, not before one exists")
    func snapshotRequests() async {
        let harness = await HomeHarness.signedIn(as: .company)
        let alerts = harness.home.sosAlerts

        alerts.requestSnapshot()
        #expect(harness.socket.emitted.isEmpty)

        alerts.start()
        alerts.start()
        #expect(harness.socket.emitted.isEmpty)

        harness.socket.establish()
        #expect(harness.socket.emitted == ["getActiveSosAlerts"])
        harness.socket.establish()
        alerts.requestSnapshot()
        #expect(harness.socket.emitted.count == 3)
    }

    @Test("the answer to a request replaces the list, newest first, without the expired")
    func snapshot() async {
        let harness = await started()
        let alerts = harness.home.sosAlerts

        harness.socket.deliver("getActiveSosAlerts", ["data": [
            HomeSample.alert("old", minutesAgo: 8),
            HomeSample.alert("expired", minutesAgo: 10),
            HomeSample.alert("new", minutesAgo: 1),
            HomeSample.alert("undated", minutesAgo: nil),
            ["message": "no id"],
            "noise",
        ]])

        #expect(alerts.alerts.map(\.id) == ["new", "old", "undated"])

        alerts.requestSnapshot()
        harness.socket.deliver("getActiveSosAlerts", [])
        #expect(alerts.alerts.isEmpty)
    }

    @Test("a pushed alert is merged into the list and replaces its earlier version")
    func push() async {
        let harness = await started()
        let alerts = harness.home.sosAlerts
        harness.socket.deliver("getActiveSosAlerts", [HomeSample.alert("a", minutesAgo: 5)])

        harness.socket.deliver("sosAlert", HomeSample.alert("b", minutesAgo: 0))
        harness.socket.deliver("sosAlert", ["alerts": [HomeSample.alert("a", minutesAgo: 2)]])
        // An empty push changes nothing.
        harness.socket.deliver("sosAlert", ["data": []])

        #expect(alerts.alerts.map(\.id) == ["b", "a"])
        #expect(alerts.alerts[1].raisedAt == HomeSample.now.addingTimeInterval(-120))
    }

    @Test("a removal takes the named alerts out", arguments: ["remove", "Removed", "delete", "DELETED"])
    func removal(type: String) async {
        let harness = await started()
        let alerts = harness.home.sosAlerts
        harness.socket.deliver("getActiveSosAlerts", [
            HomeSample.alert("a", minutesAgo: 1), HomeSample.alert("b", minutesAgo: 2),
        ])

        harness.socket.deliver("sosAlert", ["type": .string(type), "data": ["_id": "a"]])

        #expect(alerts.alerts.map(\.id) == ["b"])
    }

    @Test("alerts leave the list ten minutes after they were raised")
    func expiry() async {
        let harness = await started()
        let alerts = harness.home.sosAlerts
        harness.socket.deliver("getActiveSosAlerts", [
            HomeSample.alert("a", minutesAgo: 9), HomeSample.alert("b", minutesAgo: 3),
        ])

        harness.time.advance(by: 59)
        alerts.removeExpired()
        #expect(alerts.alerts.map(\.id) == ["b", "a"])

        harness.time.advance(by: 1)
        alerts.removeExpired()
        #expect(alerts.alerts.map(\.id) == ["b"])
    }

    @Test("a guard sees the alerts of site supervisors and site management only")
    func senders() async {
        let harness = await started(as: .guard)
        harness.socket.deliver("getActiveSosAlerts", [
            HomeSample.alert("from-guard", minutesAgo: 1, sender: .guard),
            HomeSample.alert("from-supervisor", minutesAgo: 2, sender: .siteSupervisor),
            HomeSample.alert("from-site", minutesAgo: 3, sender: .siteManagement),
            HomeSample.alert("anonymous", minutesAgo: 4, sender: nil),
        ])

        #expect(harness.home.visibleAlerts.map(\.id) == ["from-supervisor", "from-site"])
        #expect(harness.home.sosAlerts.visible().count == 4)

        let supervisor = await started(as: .siteSupervisor)
        supervisor.socket.deliver("getActiveSosAlerts", [HomeSample.alert("from-guard", minutesAgo: 1, sender: .guard)])
        #expect(supervisor.home.visibleAlerts.map(\.id) == ["from-guard"])
    }

    @Test("an alert's card names the sender, their role, the place and the time in the company's zone")
    func summary() async {
        let harness = await HomeHarness.signedIn(as: .company)
        let full = SOSAlert(
            id: "a",
            message: " Fire at gate ",
            address: Address(fullAddress: "Gate 2"),
            createdAt: HomeSample.now.addingTimeInterval(-300),
            sender: PersonSummary(name: "sara ahmed", profileImage: "profile/s.jpg", accountType: .guard, employeeTypeTitle: "Bodyguard")
        )

        let card = harness.home.summary(of: full, languageCode: "en")

        #expect(card.senderName == "Sara ahmed")
        #expect(card.senderImagePath == "profile/s.jpg")
        #expect(card.roleTitle == "Bodyguard")
        #expect(card.roleKey == LKey("securityEmployee"))
        #expect(card.message == "Fire at gate")
        #expect(card.address == "Gate 2")
        #expect(card.time == "Nov 15, 2023 \u{2022} 01:08 AM")
        #expect(card.age == .verbatim("5m"))

        let bare = harness.home.summary(of: SOSAlert(id: "b", message: " "), languageCode: "en")
        #expect(bare.senderName == nil)
        #expect(bare.roleTitle == nil)
        #expect(bare.roleKey == nil)
        #expect(bare.message == nil)
        #expect(bare.address == nil)
        #expect(bare.time == nil)
        #expect(bare.age == nil)
    }

    @Test("tapping an alert opens it, and the list is emptied with the session")
    func openAndReset() async throws {
        let harness = await started()
        harness.socket.deliver("getActiveSosAlerts", [HomeSample.alert("a", minutesAgo: 1)])
        let alert = try #require(harness.home.visibleAlerts.first)

        harness.home.openAlert(alert)
        #expect(harness.pushed == [.sosAlertDetails(id: "a")])

        try await harness.session.signOut()
        #expect(harness.home.sosAlerts.alerts.isEmpty)
    }
}

@MainActor
@Suite("Employee availability overview")
struct EmployeeAvailabilityOverviewTests {
    private static let asha = EmployeeAvailability(personID: "1", name: "asha", status: "Free")
    private static let bilal = EmployeeAvailability(personID: "2", name: "Bilal", daysLeft: 3, status: "scheduled")

    @Test("both lists are fetched five at a time for the chosen workforce")
    func fetch() async {
        let scheduling = StubSchedulingRepository()
        scheduling.availability.set(["free": .success([Self.asha]), "7": .success([Self.bilal])])
        let overview = EmployeeAvailabilityOverview(scheduling: scheduling)

        await overview.fetch()

        #expect(Set(scheduling.availabilityRequests.get()) == [
            .init(daysLeft: "free", workforce: .employees, page: 1, limit: 5),
            .init(daysLeft: "7", workforce: .employees, page: 1, limit: 5),
        ])
        #expect(overview.free == [Self.asha])
        #expect(overview.freeingSoon == [Self.bilal])
        #expect(overview.isLoading == false)
        #expect(overview.listRoute == .employeeAvailability)
        #expect(overview.freeTitle == .freeEmployees)
        #expect(overview.freeingSoonTitle == .employeeWillBeFree)
        #expect(overview.emptyText == .noEmployeesFound)
    }

    @Test("switching the workforce empties the lists until the new ones arrive, and a late answer is dropped")
    func switching() async {
        let scheduling = StubSchedulingRepository()
        scheduling.availability.set(["free": .success([Self.asha]), "7": .success([Self.bilal])])
        let overview = EmployeeAvailabilityOverview(scheduling: scheduling)
        await overview.fetch()

        let gate = Gate()
        scheduling.availabilityGates.set([.employees: gate])
        let slow = Task { await overview.fetch() }
        #expect(await eventually { await gate.hasArrival })
        #expect(overview.showsPlaceholder == false)

        scheduling.availability.set(["free": .success([]), "7": .success([Self.bilal, Self.bilal])])
        await overview.fetch(workforce: .siteSupervisors)

        #expect(overview.workforce == .siteSupervisors)
        #expect(overview.free.isEmpty)
        #expect(overview.freeingSoon.count == 2)
        #expect(overview.listRoute == .siteSupervisorAvailability)
        #expect(overview.freeTitle == .freeSiteSupervisors)
        #expect(overview.freeingSoonTitle == .supervisorWillBeFree)
        #expect(overview.emptyText == .noSiteSupervisorsMatchAvailability)

        scheduling.availability.set(["free": .success([Self.asha]), "7": .success([])])
        await gate.open()
        await slow.value
        #expect(overview.workforce == .siteSupervisors)
        #expect(overview.freeingSoon.count == 2)
    }

    @Test("a failure keeps what was shown")
    func failure() async {
        let scheduling = StubSchedulingRepository()
        scheduling.availability.set(["free": .success([Self.asha]), "7": .success([Self.bilal])])
        let overview = EmployeeAvailabilityOverview(scheduling: scheduling)
        await overview.fetch()

        scheduling.availability.set(["free": .success([]), "7": .failure(.timeout)])
        await overview.fetch()

        #expect(overview.free == [Self.asha])
        #expect(overview.freeingSoon == [Self.bilal])
        #expect(overview.isLoading == false)
    }

    @Test("a person's badge says free, ends today, or the days left", arguments: [
        (EmployeeAvailability(daysLeft: 3, status: "FREE"), AvailabilityStatus.label(.freeEmployee)),
        (EmployeeAvailability(daysLeft: nil), .label(.endsToday)),
        (EmployeeAvailability(daysLeft: 0), .label(.endsToday)),
        (EmployeeAvailability(daysLeft: 1), .label(.day1)),
        (EmployeeAvailability(daysLeft: 7), .label(.day7)),
        (EmployeeAvailability(daysLeft: 12), .days(12)),
    ])
    func status(person: EmployeeAvailability, expected: AvailabilityStatus) {
        #expect(EmployeeAvailabilityOverview.status(of: person) == expected)
        #expect(expected.isFree == person.isFree)
    }

    @Test("initial and gap warning")
    func rowDetails() {
        #expect(EmployeeAvailabilityOverview.initial(of: Self.asha) == "A")
        #expect(EmployeeAvailabilityOverview.initial(of: EmployeeAvailability()) == "G")
        #expect(EmployeeAvailabilityOverview.gapWarning(for: Self.asha) == nil)
        #expect(EmployeeAvailabilityOverview.gapWarning(for: EmployeeAvailability(gapFreeDays: 0)) == nil)
        #expect(EmployeeAvailabilityOverview.gapWarning(for: EmployeeAvailability(gapFreeDays: 1))
            == .key(.freeDayBeforeNextScheduling, ["1"]))
        #expect(EmployeeAvailabilityOverview.gapWarning(for: EmployeeAvailability(gapFreeDays: 4))
            == .key(.freeDaysBeforeNextScheduling, ["4"]))
    }
}
