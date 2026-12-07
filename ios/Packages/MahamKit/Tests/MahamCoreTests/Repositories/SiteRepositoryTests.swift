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

private func makeRepository(_ routes: [String: HTTPResponse]) throws -> (LiveSiteRepository, StubTransport) {
    let (client, transport, _) = try Fixture.client(
        tokens: RepositoryFixture.tokens,
        handler: RepositoryFixture.server(routes)
    )
    return (LiveSiteRepository(client: client), transport)
}

private let ok = #"{"message":"Done.","data":null}"#

/// `siteController.getAllSites`: a whole row, one whose position is the server's empty
/// `[0, 0]` and whose status arrives as text, and a row without id.
private let siteRows = """
{"data":[
 {"_id":"s-1","name":"Tower A","email":"a@site.com","mobile":"+965 55512345","isActive":1,
  "address":{"fullAddress":"Block 4","displayAddress":"Gate 2, Block 4","country":"Kuwait","state":"Hawalli","city":"Salmiya"},
  "location":{"type":"Point","coordinates":[47.9776,29.3763]},"allowedRadius":"0.5",
  "createdAt":"2023-11-14T06:30:00.000Z","updatedAt":"2023-11-15T06:30:00.000Z"},
 {"_id":"s-2","name":"Tower B","isActive":"2","location":{"type":"Point","coordinates":[0,0]}},
 {"name":"No id"}
],"meta":{"total":3,"page":1,"limit":10}}
"""

@Suite("Sites: what is sent and read")
struct SiteRepositoryTests {
    @Test("the list sends the permission flag, the search and the status, and reads each row leniently")
    func list() async throws {
        let (repository, transport) = try makeRepository(["/api/site/site-list": try Fixture.encrypted(siteRows)])

        let page = try await repository.sites(SiteQuery(search: "tower", activeStatus: 2), page: 1, limit: 10)

        #expect(try transport.onlyRequest().queryItems == [
            "isPermission": "true", "page": "1", "limit": "10", "search": "tower", "isActive": "2",
        ])
        #expect(page.total == 3)
        #expect(page.sites.map(\.id) == ["s-1", "s-2"])
        let first = page.sites[0]
        #expect(first.isActiveStatus)
        #expect(first.allowedRadius == 0.5)
        #expect(first.address?.displayAddress == "Gate 2, Block 4")
        #expect(first.position == GeoPoint(longitude: 47.9776, latitude: 29.3763))
        #expect(first.option == SiteOption(id: "s-1", name: "Tower A", email: "a@site.com"))
        let second = page.sites[1]
        #expect(!second.isActiveStatus)
        #expect(second.position == nil)
    }

    @Test("an unfiltered list sends only the permission flag and the page")
    func plainList() async throws {
        let (repository, transport) = try makeRepository(["/api/site/site-list": try Fixture.encrypted(#"{"data":[]}"#)])

        _ = try await repository.sites(SiteQuery(search: ""), page: 2, limit: 20)

        #expect(try transport.onlyRequest().queryItems == ["isPermission": "true", "page": "2", "limit": "20"])
    }

    @Test("a new site sends its password and position; the state and city only when chosen")
    func create() async throws {
        let (repository, transport) = try makeRepository(["/api/site/add-site": try Fixture.encrypted(ok)])
        let draft = SiteDraft(
            name: "Tower A",
            email: "a@site.com",
            mobile: "+965 55512345",
            password: "Secret#12",
            address: "Block 4",
            country: "Kuwait",
            countryID: "c-kw",
            latitude: 29.3763,
            longitude: 47.9776,
            displayAddress: "Gate 2, Block 4",
            allowedRadius: 0.5
        )

        try await repository.createSite(draft)

        let sent = try transport.onlyRequest()
        #expect(sent.httpMethod == "POST")
        #expect(try Fixture.decryptedBody(of: sent) == [
            "name": "Tower A",
            "email": "a@site.com",
            "mobile": "+965 55512345",
            "password": "Secret#12",
            "address": "Block 4",
            "country": "Kuwait",
            "countryId": "c-kw",
            "latitude": 29.3763,
            "longitude": 47.9776,
            "displayAddress": "Gate 2, Block 4",
            "allowedRadius": 0.5,
        ])
    }

    @Test("a change names the site, never sends a password, and sends the state and city")
    func update() async throws {
        let (repository, transport) = try makeRepository(["/api/site/update-site": try Fixture.encrypted(ok)])
        let draft = SiteDraft(
            name: "Tower A",
            email: "a@site.com",
            mobile: "+965 55512345",
            password: "ignored",
            address: "Block 4",
            country: "Kuwait",
            state: "Hawalli",
            city: "Salmiya",
            countryID: "c-kw",
            stateID: "st-1",
            cityID: "ci-1",
            latitude: 29.5,
            longitude: 48,
            displayAddress: "Block 4",
            allowedRadius: 2
        )

        try await repository.updateSite(id: "s-1", draft)

        let sent = try transport.onlyRequest()
        #expect(sent.httpMethod == "PUT")
        #expect(try Fixture.decryptedBody(of: sent) == [
            "siteId": "s-1",
            "name": "Tower A",
            "email": "a@site.com",
            "mobile": "+965 55512345",
            "address": "Block 4",
            "country": "Kuwait",
            "state": "Hawalli",
            "city": "Salmiya",
            "countryId": "c-kw",
            "stateId": "st-1",
            "cityId": "ci-1",
            "latitude": 29.5,
            // Whole numbers travel without a fraction.
            "longitude": 48,
            "displayAddress": "Block 4",
            "allowedRadius": 2,
        ])
    }

    @Test("deleting and switching name the site in the query")
    func actions() async throws {
        let (repository, transport) = try makeRepository([
            "/api/site/delete-site": try Fixture.encrypted(ok),
            "/api/site/site-status": try Fixture.encrypted(ok),
        ])

        try await repository.deleteSite(id: "s-1")
        try await repository.toggleSiteStatus(id: "s-1")

        let sent = transport.requests
        #expect(sent.map(\.httpMethod) == ["DELETE", "PATCH"])
        #expect(sent[0].queryItems == ["siteId": "s-1"])
        #expect(sent[1].queryItems == ["siteId": "s-1"])
    }

    @Test("the QR code is read from the site's record and made anew by its id")
    func qrCode() async throws {
        let (repository, transport) = try makeRepository([
            "/api/site/get-site": try Fixture.encrypted(
                #"{"data":{"_id":"s-1","name":"Tower A","qrKey":"czE.abc","qrGeneratedAt":"2026-12-01T08:00:00.000Z"}}"#
            ),
            "/api/site/regenerate-qr": try Fixture.encrypted(
                #"{"data":{"qrKey":"czE.def","siteId":"s-1","generatedAt":"2026-12-07T09:30:00.000Z"}}"#
            ),
        ])

        let stored = try await repository.qrCode(siteID: "s-1")
        let fresh = try await repository.regenerateQRCode(siteID: "s-1")

        let sent = transport.requests
        #expect(sent.map(\.httpMethod) == ["GET", "POST"])
        #expect(sent[0].queryItems == ["siteId": "s-1", "isPermission": "true"])
        #expect(try Fixture.decryptedBody(of: sent[1]) == ["siteId": "s-1"])
        #expect(stored.key == "czE.abc" && stored.isScannable)
        #expect(stored.generatedAt == ISO8601DateFormatter().date(from: "2026-12-01T08:00:00Z"))
        #expect(fresh.key == "czE.def" && fresh.isScannable)
        #expect(fresh.generatedAt == ISO8601DateFormatter().date(from: "2026-12-07T09:30:00Z"))
    }

    @Test("only a key of two filled parts can be scanned")
    func scannable() {
        #expect(SiteQRCode(key: "czE.abc").isScannable)
        #expect(!SiteQRCode(key: "s-1").isScannable)
        #expect(!SiteQRCode(key: "czE.").isScannable)
        #expect(!SiteQRCode(key: ".abc").isScannable)
        #expect(!SiteQRCode(key: "a.b.c").isScannable)
        #expect(!SiteQRCode(key: nil).isScannable)
    }
}
