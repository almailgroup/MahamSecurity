import Foundation
import Testing
@testable import MahamCore

#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

private extension URLRequest {
    var queryItems: [String: String] {
        guard let url, let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems else {
            return [:]
        }
        return Dictionary(items.map { ($0.name, $0.value ?? "") }, uniquingKeysWith: { first, _ in first })
    }
}

private func makeClient(_ routes: [String: HTTPResponse]) throws -> (APIClient, StubTransport) {
    let (client, transport, _) = try Fixture.client(
        tokens: RepositoryFixture.tokens,
        handler: RepositoryFixture.server(routes)
    )
    return (client, transport)
}

private let ok = #"{"message":"Done.","data":null}"#

@Suite("Shifts: what is sent and read")
struct ShiftingRepositoryTests {
    @Test("the list sends the permission flag, the filters and the page, and reads the site from either key")
    func list() async throws {
        let (client, transport) = try makeClient(["/api/shifting/shift-list": try Fixture.encrypted("""
        {"data":[
         {"_id":"sh-1","shiftName":"Morning","startTime":"08:00","endTime":"16:00","isActive":1,
          "siteManagementId":"s-1","site":{"_id":"s-1","name":"Tower A","isActive":1}},
         {"_id":"sh-2","shiftName":"Custom 08:00-17:00","isActive":"2","site":{"_id":"s-2","name":"Tower B"}},
         {"shiftName":"No id"}
        ],"meta":{"total":2}}
        """)])
        let repository = LiveShiftingRepository(client: client)

        let page = try await repository.shiftings(ShiftingQuery(search: "tower", activeStatus: 2, siteID: "s-1"), page: 1, limit: 10)

        #expect(try transport.onlyRequest().queryItems == [
            "isPermission": "true", "page": "1", "limit": "10", "search": "tower", "isActive": "2", "siteId": "s-1",
        ])
        #expect(page.total == 2)
        #expect(page.shiftings.map(\.id) == ["sh-1", "sh-2"])
        #expect(page.shiftings[0].name == "Morning")
        #expect(page.shiftings[0].isActiveShift)
        #expect(page.shiftings[0].hasStandardName)
        #expect(page.shiftings[1].siteID == "s-2")
        #expect(!page.shiftings[1].isActiveShift)
        #expect(!page.shiftings[1].hasStandardName)
    }

    @Test("a site's active shifts ask for the whole list")
    func activeShiftings() async throws {
        let (client, transport) = try makeClient(["/api/shifting/shift-list": try Fixture.encrypted(#"{"data":[{"_id":"sh-1"}]}"#)])

        let shifts = try await LiveShiftingRepository(client: client).activeShiftings(siteID: "s-1")

        #expect(try transport.onlyRequest().queryItems == [
            "isPermission": "true", "page": "0", "limit": "0", "isActive": "1", "siteId": "s-1",
        ])
        #expect(shifts.map(\.id) == ["sh-1"])
    }

    @Test("a new shift sends the site, the name and the hours; a change names the shift")
    func createAndUpdate() async throws {
        let (client, transport) = try makeClient([
            "/api/shifting/add-shifting": try Fixture.encrypted(ok),
            "/api/shifting/update-shifting": try Fixture.encrypted(ok),
        ])
        let repository = LiveShiftingRepository(client: client)
        let draft = ShiftingDraft(siteID: "s-1", name: "Morning", startTime: "08:00", endTime: "16:00")

        try await repository.createShifting(draft)
        try await repository.updateShifting(id: "sh-1", draft)

        let sent = transport.requests
        try #require(sent.count == 2)
        #expect(sent[0].httpMethod == "POST")
        #expect(try Fixture.decryptedBody(of: sent[0]) == [
            "siteManagementId": "s-1", "shiftName": "Morning", "startTime": "08:00", "endTime": "16:00",
        ])
        #expect(sent[1].httpMethod == "PUT")
        #expect(try Fixture.decryptedBody(of: sent[1]) == [
            "shiftingId": "sh-1", "siteManagementId": "s-1", "shiftName": "Morning", "startTime": "08:00", "endTime": "16:00",
        ])
    }

    @Test("deleting and switching a shift name it in the query")
    func deleteAndToggle() async throws {
        let (client, transport) = try makeClient([
            "/api/shifting/delete-shifting": try Fixture.encrypted(ok),
            "/api/shifting/shifting-status": try Fixture.encrypted(ok),
        ])
        let repository = LiveShiftingRepository(client: client)

        try await repository.deleteShifting(id: "sh-1")
        try await repository.toggleShiftingStatus(id: "sh-2")

        let sent = transport.requests
        try #require(sent.count == 2)
        #expect(sent[0].httpMethod == "DELETE")
        #expect(sent[0].queryItems == ["shiftingId": "sh-1"])
        #expect(sent[1].httpMethod == "PATCH")
        #expect(sent[1].queryItems == ["shiftingId": "sh-2"])
    }
}

@Suite("Instructions: what is sent and read")
struct InstructionRepositoryTests {
    @Test("the list sends the search and the site, and reads the text from the description")
    func list() async throws {
        let (client, transport) = try makeClient(["/api/instruction/get-instruction": try Fixture.encrypted("""
        {"data":[
         {"_id":"in-1","title":"Keys","description":"<p>Lock the <b>gate</b></p>",
          "site":{"_id":"s-1","name":"Tower A","mobile":"+965 55512345","isActive":1}},
         {"title":"No id"}
        ],"meta":{"total":1}}
        """)])
        let repository = LiveInstructionRepository(client: client)

        let page = try await repository.instructions(InstructionQuery(search: "keys", siteID: "s-1"), page: 2, limit: 10)

        #expect(try transport.onlyRequest().queryItems == [
            "isPermission": "true", "page": "2", "limit": "10", "search": "keys", "siteId": "s-1",
        ])
        #expect(page.total == 1)
        #expect(page.instructions.map(\.id) == ["in-1"])
        #expect(page.instructions[0].details == "<p>Lock the <b>gate</b></p>")
        #expect(page.instructions[0].site?.isActiveSite == true)
    }

    @Test("a site's instructions ask for the whole list")
    func siteInstructions() async throws {
        let (client, transport) = try makeClient(["/api/instruction/get-instruction": try Fixture.encrypted(#"{"data":[]}"#)])

        _ = try await LiveInstructionRepository(client: client).siteInstructions(siteID: "s-1")

        #expect(try transport.onlyRequest().queryItems == ["isPermission": "true", "page": "0", "limit": "0", "siteId": "s-1"])
    }

    @Test("a new instruction sends the site, the title and the HTML; a change names it by its id")
    func createUpdateDelete() async throws {
        let (client, transport) = try makeClient([
            "/api/instruction/create-instruction": try Fixture.encrypted(ok),
            "/api/instruction/update-instruction": try Fixture.encrypted(ok),
            "/api/instruction/delete-instruction": try Fixture.encrypted(ok),
        ])
        let repository = LiveInstructionRepository(client: client)
        let draft = InstructionDraft(siteID: "s-1", title: "Keys", details: "<p>Lock</p>")

        try await repository.createInstruction(draft)
        try await repository.updateInstruction(id: "in-1", draft)
        try await repository.deleteInstruction(id: "in-1")

        let sent = transport.requests
        try #require(sent.count == 3)
        #expect(sent[0].httpMethod == "POST")
        #expect(try Fixture.decryptedBody(of: sent[0]) == ["site": "s-1", "title": "Keys", "description": "<p>Lock</p>"])
        #expect(sent[1].httpMethod == "PUT")
        #expect(try Fixture.decryptedBody(of: sent[1]) == [
            "_id": "in-1", "site": "s-1", "title": "Keys", "description": "<p>Lock</p>",
        ])
        #expect(sent[2].httpMethod == "DELETE")
        #expect(sent[2].queryItems == ["instructionId": "in-1"])
    }
}

@Suite("Schedules: what is sent and read")
struct ScheduleRepositoryTests {
    @Test("the list sends every filter and reads the person from guard, the shift name and the type")
    func list() async throws {
        let (client, transport) = try makeClient(["/api/scheduling/scheduling-list": try Fixture.encrypted("""
        {"data":[
         {"_id":"sc-1","shiftId":"sh-1","assigneeId":"emp-1","assigneeUserType":8,"siteManagementId":"s-1",
          "fromDate":"2023-11-14T21:00:00.000Z","toDate":"2023-11-20T21:00:00.000Z","isCancel":1,
          "instructions":[{"_id":"in-1","title":"Keys","description":"<p>Lock</p>"}],
          "guard":{"name":"Fahad","mobile":"+965 55512345","isActive":1,"isDeleted":0},
          "site":{"name":"Tower A","isActive":2},
          "shift":{"shiftName":"Morning","startTime":"08:00","endTime":"16:00"}},
         {"_id":"sc-2","siteId":"s-2","isCancel":"2"},
         {"isCancel":1}
        ],"meta":{"total":2}}
        """)])
        let query = CompanyScheduleQuery(
            search: "fahad",
            cancelStatus: 1,
            siteID: "s-1",
            assigneeID: "emp-1",
            fromDate: "2023-11-15",
            toDate: "2023-11-30",
            workforce: .siteSupervisors
        )

        let page = try await LiveScheduleRepository(client: client).schedules(query, page: 1, limit: 10)

        #expect(try transport.onlyRequest().queryItems == [
            "isPermission": "true", "page": "1", "limit": "10", "search": "fahad", "isCancel": "1", "siteId": "s-1",
            "assigneeId": "emp-1", "fromDate": "2023-11-15", "toDate": "2023-11-30", "assigneeUserType": "8",
        ])
        #expect(page.total == 2)
        #expect(page.schedules.map(\.id) == ["sc-1", "sc-2"])
        let first = page.schedules[0]
        #expect(first.assigneeWorkforce == .siteSupervisors)
        #expect(first.isActiveSchedule)
        #expect(first.assignee?.name == "Fahad")
        #expect(first.site?.isInactive == true)
        #expect(first.shift?.name == "Morning")
        #expect(first.instructions.first?.id == "in-1")
        #expect(first.fromDate == Date(timeIntervalSince1970: 1_699_995_600))
        let second = page.schedules[1]
        #expect(second.siteID == "s-2")
        #expect(second.assigneeWorkforce == .employees)
        #expect(!second.isActiveSchedule)
    }

    @Test("a site supervisor's list leaves out the status and the site, which the server does not read")
    func supervisedList() async throws {
        let (client, transport) = try makeClient(["/api/scheduling/assigned-schedules": try Fixture.encrypted(#"{"data":[]}"#)])
        let query = CompanyScheduleQuery(search: "", cancelStatus: 1, siteID: "s-1", assigneeID: "emp-1", workforce: .employees)

        _ = try await LiveScheduleRepository(client: client).supervisedSchedules(query, page: 1, limit: 10)

        #expect(try transport.onlyRequest().queryItems == [
            "page": "1", "limit": "10", "assigneeId": "emp-1", "assigneeUserType": "5",
        ])
    }

    @Test("a new schedule sends its person, type, site, shift, days and instructions; a change names it")
    func createAndUpdate() async throws {
        let (client, transport) = try makeClient([
            "/api/scheduling/add-scheduling": try Fixture.encrypted(ok),
            "/api/scheduling/update-scheduling": try Fixture.encrypted(ok),
        ])
        let repository = LiveScheduleRepository(client: client)
        let draft = ScheduleDraft(
            siteID: "s-1",
            shiftID: "sh-1",
            assigneeID: "emp-1",
            workforce: .employees,
            fromDate: "2023-11-16",
            toDate: "2023-11-30",
            instructionIDs: ["in-1", "in-2"]
        )

        try await repository.createSchedule(draft)
        try await repository.updateSchedule(id: "sc-1", draft)

        let sent = transport.requests
        try #require(sent.count == 2)
        let expected: [String: JSONValue] = [
            "siteId": "s-1", "shiftId": "sh-1", "assigneeId": "emp-1", "assigneeUserType": 5,
            "fromDate": "2023-11-16", "toDate": "2023-11-30", "instructions": ["in-1", "in-2"],
        ]
        #expect(sent[0].httpMethod == "POST")
        #expect(try Fixture.decryptedBody(of: sent[0]) == .object(expected))
        var updated = expected
        updated["schedulingId"] = "sc-1"
        #expect(sent[1].httpMethod == "PUT")
        #expect(try Fixture.decryptedBody(of: sent[1]) == .object(updated))
    }

    @Test("cancelling and deleting name the schedule in the query")
    func cancelAndDelete() async throws {
        let (client, transport) = try makeClient([
            "/api/scheduling/cancel-scheduling": try Fixture.encrypted(ok),
            "/api/scheduling/delete-scheduling": try Fixture.encrypted(ok),
        ])
        let repository = LiveScheduleRepository(client: client)

        try await repository.cancelSchedule(id: "sc-1")
        try await repository.deleteSchedule(id: "sc-2")

        let sent = transport.requests
        try #require(sent.count == 2)
        #expect(sent[0].httpMethod == "PATCH")
        #expect(sent[0].queryItems == ["schedulingId": "sc-1"])
        #expect(sent[1].httpMethod == "DELETE")
        #expect(sent[1].queryItems == ["schedulingId": "sc-2"])
    }

    @Test("a change of period sends the people and the hours, and keeps the server's sentence and counts")
    func changePeriod() async throws {
        let (client, transport) = try makeClient(["/api/scheduling/change-period": try Fixture.encrypted(
            #"{"message":"Period changed for 1 of 2.","data":{"successCount":1,"total":2}}"#
        )])
        let draft = PeriodChangeDraft(
            assigneeIDs: ["emp-1", "emp-2"],
            scheduleID: "",
            siteID: "s-1",
            workforce: .employees,
            fromDate: "2023-11-16",
            toDate: "2023-11-18",
            startTime: "09:00",
            endTime: "17:00",
            shiftName: "Morning"
        )

        let outcome = try await LiveScheduleRepository(client: client).changePeriod(draft)

        let sent = try transport.onlyRequest()
        #expect(sent.httpMethod == "POST")
        #expect(try Fixture.decryptedBody(of: sent) == [
            "assigneeIds": ["emp-1", "emp-2"], "assigneeUserType": 5, "siteId": "s-1",
            "fromDate": "2023-11-16", "toDate": "2023-11-18", "startTime": "09:00", "endTime": "17:00",
            "shiftName": "Morning",
        ])
        #expect(outcome == PeriodChangeOutcome(successCount: 1, total: 2, message: "Period changed for 1 of 2."))
        #expect(outcome.isPartial)
    }

    @Test("a change of period for one schedule names it and lets the server name the hours")
    func changePeriodOfSchedule() async throws {
        let (client, transport) = try makeClient(["/api/scheduling/change-period": try Fixture.encrypted(
            #"{"message":"Period changed.","data":null}"#
        )])
        let draft = PeriodChangeDraft(
            assigneeIDs: ["emp-1"],
            scheduleID: "sc-1",
            siteID: nil,
            workforce: .siteSupervisors,
            fromDate: "2023-11-16",
            toDate: "2023-11-16",
            startTime: "07:30",
            endTime: "15:30",
            shiftName: nil
        )

        let outcome = try await LiveScheduleRepository(client: client).changePeriod(draft)

        #expect(try Fixture.decryptedBody(of: transport.onlyRequest()) == [
            "assigneeIds": ["emp-1"], "assigneeUserType": 8, "schedulingId": "sc-1",
            "fromDate": "2023-11-16", "toDate": "2023-11-16", "startTime": "07:30", "endTime": "15:30",
        ])
        #expect(outcome.message == "Period changed.")
        #expect(!outcome.isPartial)
    }

    @Test("availability asks for an exact match on the days left and the type")
    func availability() async throws {
        let (client, transport) = try makeClient(["/api/scheduling/employee-availability": try Fixture.encrypted("""
        {"data":[
         {"guardId":"emp-1","guardName":"Fahad","status":"free"},
         {"guardId":"emp-2","guardName":"Salem","siteName":"Tower A","daysLeft":"3","status":"scheduled",
          "hasUpcomingScheduleGap":true,"gapFreeDays":2}
        ],"meta":{"total":2}}
        """)])

        let page = try await LiveScheduleRepository(client: client).availability(
            search: "fa",
            daysLeft: "3",
            workforce: .siteSupervisors,
            page: 1,
            limit: 10
        )

        #expect(try transport.onlyRequest().queryItems == [
            "page": "1", "limit": "10", "search": "fa", "daysLeft": "3", "exactMatch": "true", "assigneeUserType": "8",
        ])
        #expect(page.total == 2)
        #expect(page.people.map(\.personID) == ["emp-1", "emp-2"])
        #expect(page.people[0].isFree)
        #expect(page.people[1].daysLeft == 3)
        #expect(page.people[1].gapFreeDays == 2)
    }

    @Test("the sites without staff read the site's id and name and send the search")
    func unstaffedSites() async throws {
        let rows = #"{"data":[{"siteManagementId":"s-1","siteName":"Tower A","email":"a@site.com"},{"siteName":"No id"}],"meta":{"total":1}}"#
        let (client, transport) = try makeClient([
            "/api/dashboard/sites-without-assigned-guard": try Fixture.encrypted(rows),
            "/api/dashboard/unassigned-site-managements": try Fixture.encrypted(rows),
        ])
        let repository = LiveScheduleRepository(client: client)

        let withoutEmployee = try await repository.sitesWithoutEmployee(search: "tower", page: 1, limit: 10)
        let withoutSupervisor = try await repository.sitesWithoutSupervisor(search: nil, page: 2, limit: 10)

        let sent = transport.requests
        try #require(sent.count == 2)
        #expect(sent[0].queryItems == ["page": "1", "limit": "10", "search": "tower"])
        #expect(sent[1].queryItems == ["page": "2", "limit": "10"])
        #expect(withoutEmployee.sites == [UnstaffedSite(id: "s-1", name: "Tower A", email: "a@site.com")])
        #expect(withoutEmployee.total == 1)
        #expect(withoutSupervisor.sites.map(\.id) == ["s-1"])
    }
}
