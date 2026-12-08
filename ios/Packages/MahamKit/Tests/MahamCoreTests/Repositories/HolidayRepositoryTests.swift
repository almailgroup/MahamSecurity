import Foundation
import Testing
@testable import MahamCore

#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

private func makeRepository(_ routes: [String: HTTPResponse]) throws -> (LiveHolidayRepository, StubTransport) {
    let (client, transport, _) = try Fixture.client(
        tokens: RepositoryFixture.tokens,
        handler: RepositoryFixture.server(routes)
    )
    return (LiveHolidayRepository(client: client), transport)
}

@Suite("Holidays: what is sent and read")
struct HolidayRepositoryTests {
    @Test("the list sends the page and reads each holiday and the total")
    func list() async throws {
        let (repository, transport) = try makeRepository([
            "/api/holiday-setting/get-holiday-setting": try Fixture.encrypted(
                #"{"data":[{"_id":"h-1","title":"National Day","date":"2026-02-24T21:00:00.000Z"},{"_id":"h-2","title":"Liberation Day"}],"meta":{"total":2,"page":1,"limit":10}}"#
            ),
        ])

        let page = try await repository.holidays(page: 2, limit: 10)

        let url = try #require(try transport.onlyRequest().url)
        let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems ?? []
        #expect(Set(items.map { "\($0.name)=\($0.value ?? "")" }) == ["page=2", "limit=10"])
        #expect(page.holidays.map(\.id) == ["h-1", "h-2"])
        #expect(page.holidays[0].date == ISO8601DateFormatter().date(from: "2026-02-24T21:00:00Z"))
        #expect(page.holidays[1].date == nil)
        #expect(page.total == 2)
    }

    @Test("adding sends one holiday; removing sends its id and no holidays, to the same address")
    func writes() async throws {
        let (repository, transport) = try makeRepository([
            "/api/holiday-setting/add-holiday-setting": try Fixture.encrypted(#"{"message":"Done.","data":null}"#),
        ])

        try await repository.addHoliday(title: "National Day", day: "2026-02-25")
        try await repository.deleteHoliday(id: "h-1")

        let sent = transport.requests
        #expect(sent.map(\.httpMethod) == ["POST", "POST"])
        #expect(try Fixture.decryptedBody(of: sent[0]) == ["holidays": [["title": "National Day", "date": "2026-02-25"]]])
        #expect(try Fixture.decryptedBody(of: sent[1]) == ["removeHolidays": ["h-1"], "holidays": []])
    }
}
