import Foundation
import Testing
@testable import MahamCore

#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

@Suite("Account deletion requests: repository")
struct AccountDeletionRepositoryTests {
    private func makeClient(_ routes: [String: HTTPResponse]) throws -> (APIClient, StubTransport) {
        let (client, transport, _) = try Fixture.client(tokens: RepositoryFixture.tokens, handler: RepositoryFixture.server(routes))
        return (client, transport)
    }

    @Test("the list sends the search and the kind of requester, and reads every member")
    func list() async throws {
        let body = """
        {"data":[{"_id":"r-1","userId":"u-1","name":"Ali","requesterUserType":5,"siteId":"s-1","siteName":"Tower",
          "status":1,"companyStatus":1,"siteStatus":2,"companyRejectReason":null,"siteRejectReason":"",
          "accountDeleteReason":"Leaving","createdAt":"2026-11-30T06:30:00.000Z","canSiteAct":false}],
         "meta":{"total":1,"page":1,"limit":10}}
        """
        let (client, transport) = try makeClient(["/api/user/account-delete-request-list": try Fixture.encrypted(body)])

        let page = try await LiveAccountDeletionRepository(client: client)
            .requests(AccountDeletionQuery(search: "ali", requesterType: .guard), page: 1, limit: 10)

        let url = try #require(try transport.onlyRequest().url)
        let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems ?? []
        #expect(Set(items.map { "\($0.name)=\($0.value ?? "")" }) == ["page=1", "limit=10", "search=ali", "requesterUserType=5"])
        #expect(page.requests == [AccountDeletionRequest(
            id: "r-1", userID: "u-1", name: "Ali", requesterType: 5, siteID: "s-1", siteName: "Tower",
            status: 1, companyStatus: 1, siteStatus: 2, siteRejectReason: "", reason: "Leaving",
            createdAt: ServerDate.parse("2026-11-30T06:30:00.000Z")
        )])
    }

    @Test("an approval and a rejection send the request, the status and the reason")
    func decide() async throws {
        let (client, transport) = try makeClient([
            "/api/user/account-delete-request-approval-reject": try Fixture.encrypted(#"{"message":"ok"}"#),
        ])
        let repository = LiveAccountDeletionRepository(client: client)

        try await repository.decide(requestID: "r-1", .approve)
        try await repository.decide(requestID: "r-2", .reject(reason: "Audit"))

        let requests = transport.requests
        #expect(requests.map(\.httpMethod) == ["POST", "POST"])
        #expect(try Fixture.decryptedBody(of: requests[0]) == .object(["requestId": "r-1", "status": 2]))
        #expect(try Fixture.decryptedBody(of: requests[1]) == .object(["requestId": "r-2", "status": 3, "rejectReason": "Audit"]))
    }
}
