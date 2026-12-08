import Foundation
import Testing
@testable import MahamCore

#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

private extension URLRequest {
    var selfieQuery: [String: String] {
        guard let url, let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems else {
            return [:]
        }
        return Dictionary(items.map { ($0.name, $0.value ?? "") }, uniquingKeysWith: { first, _ in first })
    }
}

private func makeRepository(_ routes: [String: HTTPResponse]) throws -> (LiveSelfieRequestRepository, StubTransport) {
    let (client, transport, _) = try Fixture.client(
        tokens: RepositoryFixture.tokens,
        handler: RepositoryFixture.server(routes)
    )
    return (LiveSelfieRequestRepository(client: client), transport)
}

private let ok = #"{"message":"Done.","data":null}"#

/// A resolved request rejected with a penalty, its reviewers as ids or objects, and a row
/// without an id that is dropped.
private let rows = """
{"data":[
 {"_id":"sr-1","sentAt":"2023-11-14T18:00:00.000Z","deadlineAt":"2023-11-14T18:10:00.000Z",
  "graceDeadlineAt":"2023-11-14T18:15:00.000Z","guardReason":"Phone died","selfieImageUrl":null,
  "reviewNotes":"No excuse","siteReviewNotes":"Recommend penalty","reviewedAt":"2023-11-14T19:00:00.000Z",
  "source":1,"penalty":{"sitePenaltyAmount":null,"companyPenaltyAmount":"5.5"},
  "requestedBy":null,"siteReviewedBy":{"_id":"ss-1"},"companyReviewedBy":"c-1",
  "reviewDecision":2,"reviewAction":3,"siteReviewDecision":2,"siteReviewAction":3,
  "siteStatus":3,"companyStatus":3,"actionStatus":2,"status":7,
  "guard":{"_id":"g-1","name":"Ali","profileImage":"p.jpg"},"site":{"_id":"s-1","name":"Tower A"},
  "shift":{"shiftName":"Morning","startTime":"08:00","endTime":"16:00"},
  "requestedByUser":{"name":"Sami","userType":8},
  "isDayFinalAttendanceAction":true,"dayFinalRevoked":false,"hasPreviousDayFinalAction":true,
  "previousDayFinalActionLabel":"Half Day","previousDayFinalRejectionActionType":null,"previousDayFinalPenaltyAmount":null},
 {"status":4}
],"meta":{"total":31,"page":1,"limit":10}}
"""

@Suite("Selfie requests: what is sent and read")
struct SelfieRequestRepositoryTests {
    @Test("the list sends the tab, the search, the site and the days under both names")
    func list() async throws {
        let (repository, transport) = try makeRepository(["/api/selfie-reminders/missed": try Fixture.encrypted(rows)])
        let query = SelfieRequestQuery(listType: .resolved, search: "ali", siteID: "s-1", fromDate: "2023-11-01", toDate: "2023-11-14")

        let page = try await repository.requests(query, page: 2, limit: 10)

        #expect(try transport.onlyRequest().selfieQuery == [
            "page": "2", "limit": "10", "search": "ali", "siteId": "s-1",
            "startDate": "2023-11-01", "endDate": "2023-11-14", "fromDate": "2023-11-01", "toDate": "2023-11-14",
            "listType": "resolved",
        ])
        #expect(page.total == 31)
        let request = try #require(page.requests.first)
        #expect(page.requests.count == 1)
        #expect(request.companyPenaltyAmount == 5.5)
        #expect(request.siteReviewedBy == "ss-1")
        #expect(request.companyReviewedBy == "c-1")
        #expect(request.employee?.name == "Ali")
        #expect(request.shift?.name == "Morning")
        #expect(request.requestedBy?.accountType == .siteSupervisor)
        #expect(request.isDayFinalAttendanceAction == true)
        #expect(request.previousDayFinalActionLabel == "Half Day")
    }

    @Test("the export sends the tab's filters with the format, without paging")
    func export() async throws {
        let file = Data("pdf".utf8)
        let (repository, transport) = try makeRepository([
            "/api/selfie-reminders/missed/export": HTTPResponse(statusCode: 200, body: file),
        ])

        let data = try await repository.exportRequests(SelfieRequestQuery(listType: .missed), format: .pdf)

        #expect(data == file)
        #expect(try transport.onlyRequest().selfieQuery == ["exportType": "2", "listType": "missed"])
    }

    @Test("a workforce goes as the assignee's account type")
    func workforce() async throws {
        let (repository, transport) = try makeRepository(["/api/selfie-reminders/missed": try Fixture.encrypted(rows)])
        let query = SelfieRequestQuery(listType: .missed, fromDate: "2026-02-01", toDate: "2026-02-28", workforce: .employees)

        _ = try await repository.requests(query, page: 1, limit: 1)

        #expect(try transport.onlyRequest().selfieQuery == [
            "page": "1", "limit": "1", "startDate": "2026-02-01", "endDate": "2026-02-28",
            "fromDate": "2026-02-01", "toDate": "2026-02-28", "listType": "missed", "assigneeUserType": "5",
        ])
    }

    @Test("the history reads the request's events and the shift's other actions in number order")
    func history() async throws {
        let answer = """
        {"data":{"history":[{"_id":"h-1","eventType":2,"newReviewAction":3,"newPenaltyAmount":5,"remark":"ok",
          "performedByName":"Owner","performedAt":"2023-11-14T19:00:00.000Z"}],
         "shiftContext":{"warningMessageKey":"attendance.Shift_action_warning_multiple",
          "displayableExistingActions":[{"requestNumber":2,"type":3},{"requestNumber":1,"type":1,"performedByUserType":3}]}}}
        """
        let (repository, transport) = try makeRepository([
            "/api/selfie-reminders/sr-1/action-history": try Fixture.encrypted(answer),
        ])

        let history = try await repository.history(id: "sr-1")

        #expect(try transport.onlyRequest().httpMethod == "GET")
        #expect(history.history.first?.newPenaltyAmount == 5)
        #expect(history.existingActions.map(\.requestNumber) == [1, 2])
        #expect(history.existingActions.first?.performedByType == .company)
        #expect(history.warningMessageKey == "attendance.Shift_action_warning_multiple")
    }

    @Test("an approval sends the decision and the trimmed reason; a rejection its action and penalty")
    func review() async throws {
        let (repository, transport) = try makeRepository(["/api/selfie-reminders/sr-1/review": try Fixture.encrypted(ok)])

        try await repository.review(id: "sr-1", SelfieReviewDraft(decision: .accepted, notes: "  Was on patrol "))
        try await repository.review(id: "sr-1", SelfieReviewDraft(
            decision: .rejected,
            action: .penalty,
            notes: "No reason given",
            penaltyOptionID: "po-1",
            penaltyAmount: 7.5
        ))

        let requests = transport.requests
        #expect(try Fixture.decryptedBody(of: requests[0]) == ["decision": 1, "reviewNotes": "Was on patrol"])
        #expect(try Fixture.decryptedBody(of: requests[1]) == [
            "decision": 2, "reviewAction": 3, "reviewNotes": "No reason given",
            "penaltyOptionId": "po-1", "penaltyAmount": 7.5,
        ])
    }

    @Test("a revoke sends the reason and the attendance choice")
    func revoke() async throws {
        let (repository, transport) = try makeRepository(["/api/selfie-reminders/sr-1/revoke": try Fixture.encrypted(ok)])

        try await repository.revoke(id: "sr-1", reason: "Wrong person", attendance: .keepPrevious)

        #expect(try Fixture.decryptedBody(of: transport.onlyRequest()) == [
            "revokeReason": "Wrong person", "attendanceAction": "keep_previous",
        ])
    }

    @Test("each target is sent the way the Flutter sheet sends it")
    func send() async throws {
        let (repository, transport) = try makeRepository(["/api/selfie-reminders/send": try Fixture.encrypted(ok)])

        try await repository.sendReminder(to: .employee("g-1"))
        try await repository.sendReminder(to: .employees(["g-1", "g-2"]))
        try await repository.sendReminder(to: .employees(["g-3"]))
        try await repository.sendReminder(to: .site("s-1"))
        try await repository.sendReminder(to: .sites(["s-1", "s-2"]))

        let bodies = try transport.requests.map { try Fixture.decryptedBody(of: $0) }
        #expect(bodies == [
            ["targetType": 1, "targetId": "g-1"],
            ["targetType": 1, "guardIds": ["g-1", "g-2"]],
            ["targetType": 1, "guardIds": ["g-3"], "targetId": "g-3"],
            ["targetType": 3, "targetId": "s-1"],
            ["targetType": 4, "siteIds": ["s-1", "s-2"]],
        ])
    }

    @Test("the lookups read the checked-in employees and the active penalty options")
    func lookups() async throws {
        let (repository, transport) = try makeRepository([
            "/api/selfie-reminders/checked-in-guards": try Fixture.encrypted(#"{"data":[{"_id":"g-1","name":"Ali"}]}"#),
            "/api/penalty-options/active": try Fixture.encrypted(#"{"data":[{"_id":"po-1","title":{"en":"Late"},"amount":5}]}"#),
        ])

        let employees = try await repository.checkedInEmployees()
        let options = try await repository.activePenaltyOptions()

        #expect(employees.map(\.id) == ["g-1"])
        #expect(options.map(\.id) == ["po-1"])
        #expect(transport.requests[1].selfieQuery.isEmpty)
    }
}
