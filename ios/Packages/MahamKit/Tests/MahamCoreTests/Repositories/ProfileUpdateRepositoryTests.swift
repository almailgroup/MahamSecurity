import Foundation
import Testing
@testable import MahamCore

#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

@Suite("Profile update requests: repository")
struct ProfileUpdateRepositoryTests {
    private func makeClient(_ routes: [String: HTTPResponse]) throws -> (APIClient, StubTransport) {
        let (client, transport, _) = try Fixture.client(tokens: RepositoryFixture.tokens, handler: RepositoryFixture.server(routes))
        return (client, transport)
    }

    private static let listBody = """
    {"data":[{"_id":"p-1","guardId":{"_id":"g-1","name":"Ali"},"companyId":"c-1",
      "siteManagementId":{"_id":"s-1","name":"Tower"},
      "email":{"currentValue":"a@x.com","requestedValue":"b@x.com"},
      "name":{"currentValue":"Ali","requestedValue":"Ali Hassan"},
      "dateOfBirth":{"currentValue":null,"requestedValue":"1990-05-01T00:00:00.000Z"},
      "presentAddress":{"currentValue":{"fullAddress":"Block 1"},"requestedValue":{"fullAddress":"Block 2","city":"Hawalli"}},
      "experience":{"currentValue":3,"requestedValue":5},
      "nationalityId":{"currentValue":"n-1","requestedValue":"n-2"},
      "siteActionBy":{"_id":"u-9","name":"Sam","userType":8},
      "siteStatus":1,"companyStatus":0,"status":0,"rejectionReason":null,
      "createdAt":"2026-11-30T06:30:00.000Z","__v":0}],
     "meta":{"total":4,"page":1,"limit":10}}
    """

    @Test("the list sends the filters under the Flutter names and the server's, and reads each change")
    func list() async throws {
        let (client, transport) = try makeClient(["/api/profile-update-requests": try Fixture.encrypted(Self.listBody)])
        let query = ProfileUpdateQuery(
            search: "ali", companyStatus: 0, siteStatus: 3, siteID: "s-1", fromDate: "2026-11-01", toDate: "2026-11-30"
        )

        let page = try await LiveProfileUpdateRepository(client: client).requests(query, page: 1, limit: 10)

        let url = try #require(try transport.onlyRequest().url)
        let items = Set((URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems ?? []).map { "\($0.name)=\($0.value ?? "")" })
        #expect(items == [
            "page=1", "limit=10", "companyStatus=0", "siteStatus=3", "siteId=s-1", "search=ali",
            "fromDate=2026-11-01", "startDate=2026-11-01", "toDate=2026-11-30", "endDate=2026-11-30",
        ])
        #expect(page.total == 4)
        let request = try #require(page.requests.first)
        #expect(request.employee == ProfileUpdateParty(id: "g-1", name: "Ali"))
        #expect(request.site?.name == "Tower")
        #expect(request.siteStatus == 1)
        #expect(request.companyStatus == 0)
        // Ordered as the server's model lists the fields; ids and base members are left out.
        #expect(request.changes == [
            ProfileUpdateChange(field: "name", currentValue: "Ali", requestedValue: "Ali Hassan"),
            ProfileUpdateChange(field: "email", currentValue: "a@x.com", requestedValue: "b@x.com"),
            ProfileUpdateChange(field: "dateOfBirth", currentValue: nil, requestedValue: "1990-05-01T00:00:00.000Z"),
            ProfileUpdateChange(field: "presentAddress", currentValue: "Block 1", requestedValue: "Block 2"),
            ProfileUpdateChange(field: "experience", currentValue: "3", requestedValue: "5"),
        ])
    }

    @Test("one request is read from the bare document the server sends, and stored changes are kept")
    func single() async throws {
        let body = #"{"_id":"p-2","employee":{"_id":"g-1","name":"Ali","profileImage":"profile/a.jpg"},"site":{"_id":"s-1","name":"Tower"},"changes":[{"field":"mobile","currentValue":"+965 1","requestedValue":"+965 2"}],"rejectionReason":"Blurry"}"#
        let (client, transport) = try makeClient(["/api/profile-update-requests/p-2": Fixture.plain(body)])

        let request = try await LiveProfileUpdateRepository(client: client).request(id: "p-2")

        #expect(try transport.onlyRequest().httpMethod == "GET")
        #expect(request.id == "p-2")
        #expect(request.employee?.profileImage == "profile/a.jpg")
        #expect(request.changes == [ProfileUpdateChange(field: "mobile", currentValue: "+965 1", requestedValue: "+965 2")])
        #expect(request.rejectionReason == "Blurry")
    }

    @Test("an answer is a PUT on the request's action with the reason of a rejection")
    func decide() async throws {
        let (client, transport) = try makeClient([
            "/api/profile-update-requests/p-1/action": try Fixture.encrypted(#"{"message":"ok"}"#),
        ])
        let repository = LiveProfileUpdateRepository(client: client)

        try await repository.decide(requestID: "p-1", .approve)
        try await repository.decide(requestID: "p-1", .reject(reason: "Photo is blurry"))

        let requests = transport.requests
        #expect(requests.map(\.httpMethod) == ["PUT", "PUT"])
        #expect(try Fixture.decryptedBody(of: requests[0]) == .object(["action": 1]))
        #expect(try Fixture.decryptedBody(of: requests[1]) == .object(["action": 2, "rejectionReason": "Photo is blurry"]))
    }
}
