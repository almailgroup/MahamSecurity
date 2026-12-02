import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

/// A signed-in session with the "Shift" list and what it talks to.
@MainActor
private struct ShiftHarness {
    let menu: MenuHarness
    let scheduling = StubSchedulingRepository()
    let time = TestTime()

    init(_ accountType: AccountType, createdAt: Date? = nil) async {
        var user = HomeSample.user(accountType)
        user.createdAt = createdAt
        menu = await MenuHarness(user: user)
    }

    var clock: CompanyClock { menu.session.companyClock(now: { [time] in time.now }) }

    func model() -> ShiftListModel {
        ShiftListModel(
            session: menu.session,
            navigation: menu.navigation,
            scheduling: scheduling,
            timekeeper: time.running
        )
    }
}

private func detailedShift() -> AssignedShift {
    AssignedShift(
        id: "a-1",
        siteID: "site-1",
        fromDate: HomeSample.date("2023-11-14T21:00:00Z"),
        toDate: HomeSample.date("2023-12-14T21:00:00Z"),
        site: ScheduleSite(
            id: "site-1",
            name: "tower A",
            address: Address(fullAddress: "Block 4, Kuwait City"),
            email: "tower@example.com",
            mobile: "22233344"
        ),
        shift: ShiftTiming(id: "s-1", name: "morning", startTime: "08:00", endTime: "16:30"),
        instructions: [
            ShiftInstruction(id: "i-1", title: "Gate", details: "<p>Lock the <strong>north</strong> gate.</p>"),
            ShiftInstruction(id: "i-2", title: nil, details: nil),
        ],
        assignee: ContactPerson(id: "u-1", name: "sara ahmed", email: "sara@example.com", mobile: "99988877")
    )
}

@Suite("Shift: the user's own schedules")
@MainActor
struct ShiftListTests {
    @Test("a site supervisor asks for their own schedules; a guard for whatever the server gives")
    func workforce() async {
        let supervisor = await ShiftHarness(.siteSupervisor)
        await supervisor.model().list.loadIfNeeded()
        #expect(supervisor.scheduling.listRequests.get().map(\.query) == [AssignedShiftQuery(workforce: .siteSupervisors)])
        #expect(supervisor.scheduling.listRequests.get().map(\.limit) == [10])

        let guardHarness = await ShiftHarness(.guard)
        await guardHarness.model().list.loadIfNeeded()
        #expect(guardHarness.scheduling.listRequests.get().map(\.query) == [AssignedShiftQuery()])
    }

    @Test("the search is trimmed and lower-cased, and the same query is not loaded twice")
    func search() async {
        let harness = await ShiftHarness(.guard)
        let model = harness.model()
        await model.list.loadIfNeeded()

        await model.search("  Tower A ")
        #expect(harness.scheduling.listRequests.get().last?.query.search == "tower a")
        let count = harness.scheduling.listRequests.get().count
        await model.search("tower a")
        #expect(harness.scheduling.listRequests.get().count == count)
        await model.search("")
        #expect(harness.scheduling.listRequests.get().last?.query.search == "")
    }

    @Test("dates run from the day the account was created to five years ahead")
    func filterRange() async {
        let harness = await ShiftHarness(.guard, createdAt: HomeSample.date("2023-06-10T22:30:00Z"))
        let model = harness.model()
        var draft = model.makeFilterDraft()

        // Created late on 10 June UTC, which is already the 11th in Kuwait.
        #expect(harness.clock.dayText(draft.earliestDate) == "2023-06-11")
        #expect(harness.clock.dayText(draft.latestDate) == "2028-11-15")
        #expect(!draft.canClear)

        draft.setFromDate(HomeSample.date("2024-02-01T09:00:00Z"))
        draft.setToDate(HomeSample.date("2024-01-01T09:00:00Z"))
        // "To" cannot be earlier than "From".
        #expect(draft.toDay == "2024-02-01")
        #expect(harness.clock.dayText(draft.suggestedDate(in: draft.fromRange)) == "2023-11-15")

        await model.apply(draft)
        #expect(model.isFilterApplied)
        #expect(harness.scheduling.listRequests.get().last?.query == AssignedShiftQuery(
            fromDate: "2024-02-01", toDate: "2024-02-01"
        ))
        #expect(model.makeFilterDraft().canClear)
        #expect(model.makeFilterDraft().fromDay == "2024-02-01")

        await model.clearFilters()
        #expect(!model.isFilterApplied)
        #expect(harness.scheduling.listRequests.get().last?.query == AssignedShiftQuery())
    }

    @Test("without a creation date the earliest day is today")
    func noCreationDate() async {
        let harness = await ShiftHarness(.siteSupervisor)
        let draft = harness.model().makeFilterDraft()
        #expect(harness.clock.dayText(draft.earliestDate) == "2023-11-15")
    }

    @Test("a card shows the shift, the site and the dates in the company's time zone")
    func card() async {
        let harness = await ShiftHarness(.guard)
        harness.scheduling.listPages.update {
            $0[1] = .success(AssignedShiftPage(shifts: [detailedShift(), AssignedShift()], total: 2))
        }
        let model = harness.model()
        await model.list.loadIfNeeded()

        #expect(model.list.items.map(\.id) == ["a-1", "page-1-1"])
        #expect(!model.list.hasMore)
        let card = model.card(for: model.list.items[0])
        #expect(card.shiftName == "morning")
        #expect(card.hours == "08:00 AM to 04:30 PM")
        #expect(card.siteName == "tower A")
        #expect(card.siteEmail == "tower@example.com")
        #expect(card.siteMobile == "22233344")
        #expect(card.fromDate == "2023-11-15")
        #expect(card.toDate == "2023-12-15")
        #expect(card.address == "Block 4, Kuwait City")

        let empty = model.card(for: model.list.items[1])
        #expect(empty.hours == " to ")
        #expect(empty.fromDate.isEmpty)

        model.open(model.list.items[0])
        #expect(harness.menu.pushed == [.shiftDetails(detailedShift())])
    }

    @Test("the details show the shift, the person, the site and the instructions")
    func details() async {
        let harness = await ShiftHarness(.guard)
        let details = ShiftDetails(shift: detailedShift(), clock: harness.clock)

        #expect(details.hours == "08:00 AM to 04:30 PM")
        #expect(details.shiftName == "Morning")
        #expect(details.fromDate == "2023-11-15")
        #expect(details.personName == "Sara ahmed")
        #expect(details.personEmail == "sara@example.com")
        #expect(details.personMobile == "99988877")
        #expect(details.siteName == "Tower A")
        #expect(details.siteMobile == "22233344")
        #expect(details.instructions.map(\.title) == ["Gate", ""])
        #expect(details.instructions[0].text.plainText == "Lock the north gate.")
        #expect(!details.instructions[1].text.hasText)
        #expect(Route.shiftDetails(detailedShift()).title == .shift)
        #expect(Route.ownShifts.title == .shift)
    }
}
