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

private func makeRepository(_ routes: [String: HTTPResponse]) throws -> (LiveSOSRepository, StubTransport) {
    let (client, transport, _) = try Fixture.client(
        tokens: RepositoryFixture.tokens,
        handler: RepositoryFixture.server(routes)
    )
    return (LiveSOSRepository(client: client), transport)
}

private let ok = #"{"message":"Done.","data":null}"#

/// `sosController.sosHistoryList`: a guard's alert with an address and an answer, and an
/// alert without text whose stored position is the `[0, 0]` default.
private let history = """
{"data":[
 {"_id":"sos-1","userId":"g-1","alertType":"emergency","alertTime":"2023-11-14T00:00:00.000Z",
  "message":"Intruder at gate 2","createdAt":"2023-11-14T19:05:00.000Z",
  "address":{"fullAddress":"Gulf Road, Kuwait City","country":"Kuwait","city":"Kuwait City"},
  "location":{"type":"Point","coordinates":[29.3763,47.9776]},
  "sender":{"_id":"g-1","name":"ali hassan","profileImage":"profile/a.jpg","userType":5,"guardTypeTitle":"Bodyguard"},
  "responses":[{"_id":"r-1","userId":"c-1","message":"On our way","createdAt":"2023-11-14T19:07:00.000Z",
    "user":{"_id":"c-1","name":"Owner","userType":3}}]},
 {"_id":"sos-2","message":"","location":{"type":"Point","coordinates":[0,0]},"responses":[]}
],"meta":{"total":14,"page":2,"limit":10}}
"""

@Suite("SOS: what is sent and read")
struct SOSRepositoryTests {
    @Test("an alert sends the address parts, the position as latitude then longitude, and the note")
    func sendAlert() async throws {
        let (repository, transport) = try makeRepository(["/api/sos/send-alert": try Fixture.encrypted(ok)])
        let draft = SOSAlertDraft(
            position: SOSPosition(latitude: 29.3763, longitude: 47.9776),
            fullAddress: "Gulf Road, Kuwait City",
            street: "Gulf Road",
            city: "Kuwait City",
            state: "Al Asimah",
            country: "Kuwait",
            zipCode: "15000",
            message: "Intruder"
        )

        try await repository.sendAlert(draft)

        let request = try transport.onlyRequest()
        #expect(request.httpMethod == "POST")
        #expect(try Fixture.decryptedBody(of: request) == [
            "address": "Gulf Road, Kuwait City",
            "street": "Gulf Road",
            "city": "Kuwait City",
            "state": "Al Asimah",
            "country": "Kuwait",
            "zipcode": "15000",
            "coordinates": [.double(29.3763), .double(47.9776)],
            "message": "Intruder",
        ])
    }

    @Test("unknown address parts and an empty note are left out; the address itself is always sent")
    func sendAlertWithoutAddress() async throws {
        let (repository, transport) = try makeRepository(["/api/sos/send-alert": try Fixture.encrypted(ok)])

        try await repository.sendAlert(SOSAlertDraft(position: SOSPosition(latitude: 29.5, longitude: 48.25)))

        #expect(try Fixture.decryptedBody(of: transport.onlyRequest()) == [
            "address": "",
            "coordinates": [.double(29.5), .double(48.25)],
        ])
    }

    @Test("the history sends the page and the days, and reads alerts with their position and answers")
    func historyQuery() async throws {
        let (repository, transport) = try makeRepository(["/api/sos/history": try Fixture.encrypted(history)])

        let page = try await repository.history(fromDate: "2023-11-01", toDate: "2023-11-14", page: 2, limit: 10)

        let request = try transport.onlyRequest()
        #expect(request.httpMethod == "GET")
        #expect(request.queryItems == ["page": "2", "limit": "10", "startDate": "2023-11-01", "endDate": "2023-11-14"])
        #expect(page.total == 14)
        #expect(page.alerts.map(\.id) == ["sos-1", "sos-2"])
        let first = try #require(page.alerts.first)
        #expect(first.position == SOSPosition(latitude: 29.3763, longitude: 47.9776))
        #expect(first.sender?.employeeTypeTitle == "Bodyguard")
        #expect(first.sender?.accountType == .guard)
        #expect(first.replies.map(\.message) == ["On our way"])
        #expect(first.replies.first?.user?.accountType == .company)
        // The server's alert time is the start of the day; the creation time is the moment.
        #expect(first.raisedAt == first.createdAt)
        #expect(page.alerts[1].position == nil)
        #expect(page.alerts[1].replies.isEmpty)
    }

    @Test("without days the history sends the page only")
    func historyWithoutDays() async throws {
        let (repository, transport) = try makeRepository(["/api/sos/history": try Fixture.encrypted(#"{"data":[]}"#)])

        let page = try await repository.history(fromDate: nil, toDate: "", page: 1, limit: 10)

        #expect(try transport.onlyRequest().queryItems == ["page": "1", "limit": "10"])
        #expect(page.alerts.isEmpty)
    }

    @Test("the export sends the days with the format and returns the file")
    func export() async throws {
        let file = Data("xlsx".utf8)
        let (repository, transport) = try makeRepository(["/api/sos/export": HTTPResponse(statusCode: 200, body: file)])

        let data = try await repository.exportHistory(fromDate: "2023-11-01", toDate: nil, format: .excel)

        #expect(data == file)
        #expect(try transport.onlyRequest().queryItems == ["startDate": "2023-11-01", "exportType": "1"])
    }

    @Test("one alert is read from its own path")
    func details() async throws {
        let alert = """
        {"message":"Fetched","data":{"_id":"sos-1","message":"Help","createdAt":"2023-11-14T19:05:00.000Z",
         "location":{"type":"Point","coordinates":["29.1","48.2"]},"responses":[]}}
        """
        let (repository, transport) = try makeRepository(["/api/sos/details/sos-1": try Fixture.encrypted(alert)])

        let read = try await repository.alert(id: "sos-1")

        #expect(try transport.onlyRequest().httpMethod == "GET")
        #expect(read.id == "sos-1")
        #expect(read.position == SOSPosition(latitude: 29.1, longitude: 48.2))
    }

    @Test("an answer sends the alert and the trimmed text")
    func reply() async throws {
        let (repository, transport) = try makeRepository(["/api/sos/response": try Fixture.encrypted(ok)])

        try await repository.reply(toAlert: "sos-1", message: "  On our way \n")

        #expect(try Fixture.decryptedBody(of: transport.onlyRequest()) == ["sosId": "sos-1", "message": "On our way"])
    }

    @Test("a position without an address is written with five decimals")
    func positionText() {
        #expect(SOSPosition(latitude: 29.37631234, longitude: 47.9).text == "29.37631, 47.90000")
    }
}
