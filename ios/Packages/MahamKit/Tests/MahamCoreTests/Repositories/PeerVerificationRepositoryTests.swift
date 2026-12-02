import Foundation
import Testing
@testable import MahamCore

#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

private extension URLRequest {
    var peerQuery: [String: String] {
        guard let url, let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems else {
            return [:]
        }
        return Dictionary(items.map { ($0.name, $0.value ?? "") }, uniquingKeysWith: { first, _ in first })
    }
}

private func makeRepository(_ routes: [String: HTTPResponse]) throws -> (LivePeerVerificationRepository, StubTransport) {
    let (client, transport, _) = try Fixture.client(
        tokens: RepositoryFixture.tokens,
        handler: RepositoryFixture.server(routes)
    )
    return (LivePeerVerificationRepository(client: client), transport)
}

private let ok = #"{"message":"Done.","data":null}"#

/// `mapPeerVerificationRow`: a failed check with the colleagues asked, and a verified one
/// with the colleague who answered and the photo.
private let rows = """
{"data":[
 {"_id":"pv-1","status":2,"failureReason":1,"photoUrl":null,"submitNote":null,"capturedAt":null,
  "deadlineAt":"2023-11-14T20:00:00.000Z","reviewNote":null,"createdAt":"2023-11-14T19:30:00.000Z",
  "guard":{"_id":"g-1","name":"Ali Hassan"},"colleague":null,
  "assignedColleagues":[{"_id":"g-2","name":"Bilal"},{"_id":"g-3","name":" Chandra "},{}],
  "site":{"_id":"s-1","name":"Tower A"},"shift":null,
  "assignedBy":{"_id":"u-9","name":"Sami","userType":8}},
 {"_id":"pv-2","status":"1","failureReason":null,"photoUrl":"peer-verification/pv-2/a.jpg","submitNote":"All good",
  "capturedAt":"2023-11-14T19:45:00.000Z","deadlineAt":"2023-11-14T20:00:00.000Z",
  "guard":{"_id":"g-1","name":"Ali Hassan"},"colleague":{"_id":"g-2","name":"Bilal"},
  "assignedColleagues":[{"_id":"g-2","name":"Bilal"}],"assignedBy":{"_id":"c-1","name":"Owner","userType":3}},
 {"status":0}
],"meta":{"total":21,"page":1,"limit":10}}
"""

@Suite("Peer verification: what is sent and read")
struct PeerVerificationRepositoryTests {
    @Test("the list sends the search, the status, the site and the days, and reads each check")
    func list() async throws {
        let (repository, transport) = try makeRepository(["/api/peer-verifications": try Fixture.encrypted(rows)])
        let query = PeerVerificationQuery(search: "ali", status: .failed, siteID: "s-1", fromDate: "2023-11-01", toDate: "2023-11-14")

        let page = try await repository.peerVerifications(query, page: 1, limit: 10)

        #expect(try transport.onlyRequest().peerQuery == [
            "page": "1", "limit": "10", "search": "ali", "siteId": "s-1", "status": "2",
            "fromDate": "2023-11-01", "toDate": "2023-11-14",
        ])
        #expect(page.total == 21)
        #expect(page.records.map(\.id) == ["pv-1", "pv-2"])
        let failed = page.records[0]
        #expect(failed.status == .failed)
        #expect(failed.failure == .deadline)
        #expect(failed.colleagueNames == "Bilal, Chandra")
        #expect(failed.assignedBy?.accountType == .siteSupervisor)
        let verified = page.records[1]
        #expect(verified.status == .verified)
        #expect(verified.colleagueNames == "Bilal")
        #expect(verified.photoPath == "peer-verification/pv-2/a.jpg")
        #expect(verified.submitNote == "All good")
    }

    @Test("an empty query sends the page only; status 0 is sent")
    func pendingQuery() async throws {
        let (repository, transport) = try makeRepository(["/api/peer-verifications": try Fixture.encrypted(#"{"data":[]}"#)])

        _ = try await repository.peerVerifications(PeerVerificationQuery(search: "", status: .pending), page: 2, limit: 10)

        #expect(try transport.onlyRequest().peerQuery == ["page": "2", "limit": "10", "status": "0"])
    }

    @Test("the lookups of the form read sites, employees and colleagues")
    func lookups() async throws {
        let (repository, transport) = try makeRepository([
            "/api/peer-verifications/sites": try Fixture.encrypted(#"{"data":[{"_id":"s-1","name":"Tower A"},{"name":""}]}"#),
            "/api/peer-verifications/checked-in-guards": try Fixture.encrypted(#"{"data":[{"_id":"g-1","name":"Ali"}]}"#),
            "/api/peer-verifications/colleagues": try Fixture.encrypted(
                #"{"data":{"siteId":"s-1","colleagues":[{"_id":"g-2","name":"Bilal"}]}}"#
            ),
            "/api/site/site-list": try Fixture.encrypted(#"{"data":[{"_id":"s-1","name":"Tower A"}]}"#),
        ])

        let sites = try await repository.assignableSites()
        let employees = try await repository.checkedInEmployees(siteID: "s-1")
        let lookup = try await repository.colleagues(employeeID: "g-1", peerVerificationID: "pv-1", siteID: nil)
        let filterSites = try await repository.filterSites()

        #expect(sites.map(\.id) == ["s-1"])
        #expect(employees.map(\.name) == ["Ali"])
        #expect(lookup.siteID == "s-1")
        #expect(lookup.colleagues.map(\.id) == ["g-2"])
        #expect(filterSites.map(\.id) == ["s-1"])
        let requests = transport.requests
        #expect(requests[1].peerQuery == ["siteId": "s-1"])
        #expect(requests[2].peerQuery == ["guardId": "g-1", "peerVerificationId": "pv-1"])
        #expect(requests[3].peerQuery == ["isPermission": "true", "isActive": "1"])
    }

    @Test("assigning, assigning again and closing send their bodies")
    func actions() async throws {
        let (repository, transport) = try makeRepository([
            "/api/peer-verifications": try Fixture.encrypted(ok),
            "/api/peer-verifications/pv-1/reassign": try Fixture.encrypted(ok),
            "/api/peer-verifications/pv-1/close": try Fixture.encrypted(ok),
        ])

        try await repository.assign(siteID: "s-1", employeeID: "g-1", colleagueIDs: ["g-2", "g-3"], deadlineMinutes: 30)
        try await repository.reassign(id: "pv-1", colleagueIDs: ["g-4"], deadlineMinutes: 45)
        try await repository.close(id: "pv-1", reviewNote: "Duplicate")
        try await repository.close(id: "pv-1", reviewNote: "")

        let requests = transport.requests
        #expect(requests.map(\.httpMethod) == ["POST", "POST", "POST", "POST"])
        #expect(try Fixture.decryptedBody(of: requests[0]) == [
            "siteId": "s-1", "guardId": "g-1", "colleagueIds": ["g-2", "g-3"], "deadlineMinutes": 30,
        ])
        #expect(try Fixture.decryptedBody(of: requests[1]) == ["colleagueIds": ["g-4"], "deadlineMinutes": 45])
        #expect(try Fixture.decryptedBody(of: requests[2]) == ["reviewNote": "Duplicate"])
        #expect(requests[3].url?.path == "/api/peer-verifications/pv-1/close")
    }

    @Test("an answer sends the photo, the note and the position as longitude then latitude")
    func submit() async throws {
        let (repository, transport) = try makeRepository(["/api/peer-verifications/submit": try Fixture.encrypted(ok)])

        try await repository.submit(
            id: "pv-1",
            photoKey: "peer-verification/pv-1/a.jpg",
            note: "At gate",
            latitude: 29.3763,
            longitude: 47.9776
        )
        try await repository.submit(id: "pv-1", photoKey: nil, note: "Only a note", latitude: 29.5, longitude: 47.25)

        let requests = transport.requests
        #expect(try Fixture.decryptedBody(of: requests[0]) == [
            "peerVerificationId": "pv-1",
            "photo": "peer-verification/pv-1/a.jpg",
            "note": "At gate",
            "coordinates": [.double(47.9776), .double(29.3763)],
        ])
        #expect(try Fixture.decryptedBody(of: requests[1]) == [
            "peerVerificationId": "pv-1",
            "note": "Only a note",
            "coordinates": [.double(47.25), .double(29.5)],
        ])
    }

    @Test("a guard's checks come from their own path")
    func assigned() async throws {
        let (repository, transport) = try makeRepository(["/api/peer-verifications/assigned": try Fixture.encrypted(rows)])

        let records = try await repository.assigned()

        #expect(try transport.onlyRequest().httpMethod == "GET")
        #expect(records.count == 2)
    }
}
