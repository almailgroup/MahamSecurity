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

private func makeRepository(_ routes: [String: HTTPResponse]) throws -> (LiveDeliveryRepository, StubTransport) {
    let (client, transport, _) = try Fixture.client(
        tokens: RepositoryFixture.tokens,
        handler: RepositoryFixture.server(routes)
    )
    return (LiveDeliveryRepository(client: client), transport)
}

private let ok = #"{"message":"Done.","data":null}"#

/// `presentDelivery`: an expected delivery with its type, the people populated, a document
/// whose size the server keeps as text, and its history.
private let record = """
{"_id":"d-1","origin":2,"status":"2","deliveryType":{"_id":"t-1","title":{"en":"Parcel","ar":"طرد","hi":"","ur":null}},
 "comment":"Laptop box","expectedAt":"2023-11-14T10:00:00.000Z","createdAt":"2023-11-14T08:00:00.000Z",
 "documents":[{"name":"label.jpg","type":"image/jpeg","fileUrl":"document/label.jpg","size":"2048"},{"name":"empty"}],
 "guardId":{"_id":"g-1","name":"Ali"},"siteManagementId":{"_id":"s-1","name":"Tower A"},"createdById":"s-1",
 "reminderCount":1,
 "activities":[
  {"action":1,"actorId":{"_id":"s-1","name":"Tower A"},"actorType":6,"comment":"Laptop box","documents":[],"createdAt":"2023-11-14T08:00:00.000Z"},
  {"action":2,"actorId":{"_id":"g-1","name":"Ali"},"actorType":5,"comment":"","createdAt":"2023-11-14T08:10:00.000Z"}
 ]}
"""

@Suite("Deliveries: what is sent and read")
struct DeliveryRepositoryTests {
    @Test("the list sends the search, the status, the type, the site and the days, and reads each delivery")
    func list() async throws {
        let rows = #"{"data":[\#(record),{"status":3}],"meta":{"total":4,"page":1,"limit":10}}"#
        let (repository, transport) = try makeRepository(["/api/delivery/list": try Fixture.encrypted(rows)])
        let query = DeliveryQuery(search: "box", status: .expected, typeID: "t-1", siteID: "s-1", fromDate: "2023-11-01", toDate: "2023-11-14")

        let page = try await repository.deliveries(query, page: 1, limit: 10)

        #expect(try transport.onlyRequest().queryItems == [
            "page": "1", "limit": "10", "search": "box", "status": "2", "deliveryType": "t-1",
            "siteManagementId": "s-1", "fromDate": "2023-11-01", "toDate": "2023-11-14",
        ])
        #expect(page.total == 4)
        #expect(page.deliveries.map(\.id) == ["d-1"])
        let delivery = page.deliveries[0]
        #expect(delivery.stage == .expected)
        #expect(!delivery.isWalkIn)
        #expect(delivery.type?.title(for: "ar") == "طرد")
        #expect(delivery.type?.title(for: "hi") == "Parcel")
        #expect(delivery.documents == [DeliveryDocument(fileURL: "document/label.jpg", name: "label.jpg", type: "image/jpeg", size: 2048)])
        #expect(delivery.documents[0].isImage)
        #expect(delivery.assignedGuard == DeliveryPerson(id: "g-1", name: "Ali"))
        #expect(delivery.createdBy == DeliveryPerson(id: "s-1"))
        #expect(delivery.activities.map(\.kind) == [.created, .accepted])
        #expect(delivery.activities[0].actorType == .siteManagement)
        #expect(delivery.reminderCount == 1)
    }

    @Test("the details are asked by id; a report, an acceptance and a receipt send their bodies")
    func steps() async throws {
        let answer = #"{"message":"Done","data":\#(record)}"#
        let (repository, transport) = try makeRepository([
            "/api/delivery/details": try Fixture.encrypted(answer),
            "/api/delivery/create": try Fixture.encrypted(answer),
            "/api/delivery/accept": try Fixture.encrypted(answer),
            "/api/delivery/received": try Fixture.encrypted(answer),
        ])
        let proof = DeliveryDocument(fileURL: "document/a.jpg", name: "a.jpg", type: "image/jpeg", size: 10)

        _ = try await repository.delivery(id: "d-1")
        _ = try await repository.createDelivery(typeID: "t-1", comment: "Box at gate", documents: [proof])
        _ = try await repository.acceptDelivery(id: "d-1", comment: "")
        let received = try await repository.markReceived(id: "d-1", comment: "Arrived", documents: [proof])

        let requests = transport.requests
        #expect(requests[0].queryItems == ["deliveryId": "d-1"])
        let document: JSONValue = ["name": "a.jpg", "description": "", "type": "image/jpeg", "fileUrl": "document/a.jpg", "size": 10]
        #expect(try Fixture.decryptedBody(of: requests[1]) == ["deliveryType": "t-1", "comment": "Box at gate", "documents": [document]])
        #expect(try Fixture.decryptedBody(of: requests[2]) == ["deliveryId": "d-1", "comment": ""])
        #expect(try Fixture.decryptedBody(of: requests[3]) == ["deliveryId": "d-1", "comment": "Arrived", "documents": [document]])
        #expect(received.id == "d-1")
    }

    @Test("passing a delivery on leaves out an empty comment; the guards to choose from need an id")
    func transfer() async throws {
        let answer = #"{"message":"Done","data":\#(record)}"#
        let (repository, transport) = try makeRepository([
            "/api/delivery/assignable-guards": try Fixture.encrypted(#"{"data":[{"_id":"g-2","name":"Bilal"},{"name":"No id"}]}"#),
            "/api/delivery/assign": try Fixture.encrypted(answer),
        ])

        let guards = try await repository.assignableGuards(deliveryID: "d-1")
        _ = try await repository.assignDelivery(id: "d-1", toGuardID: "g-2", comment: "  ")
        _ = try await repository.assignDelivery(id: "d-1", toGuardID: "g-2", comment: " Shift over ")

        let requests = transport.requests
        #expect(guards == [DeliveryPerson(id: "g-2", name: "Bilal")])
        #expect(requests[0].queryItems == ["deliveryId": "d-1"])
        #expect(try Fixture.decryptedBody(of: requests[1]) == ["deliveryId": "d-1", "toGuardId": "g-2"])
        #expect(try Fixture.decryptedBody(of: requests[2]) == ["deliveryId": "d-1", "toGuardId": "g-2", "comment": "Shift over"])
    }

    @Test("an action whose answer has no delivery fails")
    func missingAnswer() async throws {
        let (repository, _) = try makeRepository(["/api/delivery/accept": try Fixture.encrypted(ok)])

        await #expect(throws: APIError.self) {
            _ = try await repository.acceptDelivery(id: "d-1", comment: "")
        }
    }

    @Test("the types are listed by status and search; every active type is read in pages of 200")
    func types() async throws {
        let full = (0..<200).map { #"{"_id":"t-\#($0)","title":{"en":"Type \#($0)"},"isActive":1}"# }.joined(separator: ",")
        let (client, transport, _) = try Fixture.client(tokens: RepositoryFixture.tokens) { request in
            if request.queryItems["page"] == "1" {
                return try Fixture.encrypted(#"{"data":[\#(full)]}"#)
            }
            return try Fixture.encrypted(#"{"data":[{"_id":"t-0","title":"Repeated"},{"_id":"t-x","title":"Last","isActive":"1"}],"meta":{"total":201}}"#)
        }
        let repository = LiveDeliveryRepository(client: client)

        let page = try await repository.deliveryTypes(DeliveryTypeQuery(search: "par", activeStatus: 2), page: 1, limit: 10)
        let active = try await repository.activeDeliveryTypes()

        let requests = transport.requests
        #expect(requests[0].queryItems == ["page": "1", "limit": "10", "isActive": "2", "search": "par"])
        #expect(page.types.count == 200)
        #expect(requests[1].queryItems == ["page": "1", "limit": "200", "isActive": "1"])
        #expect(requests[2].queryItems == ["page": "2", "limit": "200", "isActive": "1"])
        #expect(requests.count == 3)
        #expect(active.count == 201)
        #expect(active.last?.id == "t-x")
        #expect(active.last?.title(for: "en") == "Last")
    }

    @Test("a type is created and renamed with its trimmed names; its status is switched by id")
    func typeChanges() async throws {
        let (repository, transport) = try makeRepository([
            "/api/delivery/types": try Fixture.encrypted(ok),
            "/api/delivery/types/status": try Fixture.encrypted(ok),
        ])

        try await repository.createDeliveryType(titles: ["en": " Parcel ", "ar": "طرد"])
        try await repository.updateDeliveryType(id: "t-1", titles: ["en": "Box"])
        try await repository.toggleDeliveryTypeStatus(id: "t-1")

        let requests = transport.requests
        #expect(requests.map(\.httpMethod) == ["POST", "PUT", "PATCH"])
        #expect(try Fixture.decryptedBody(of: requests[0]) == ["title": ["en": "Parcel", "ar": "طرد"]])
        #expect(try Fixture.decryptedBody(of: requests[1]) == ["_id": "t-1", "title": ["en": "Box"]])
        #expect(requests[2].queryItems == ["typeId": "t-1"])
    }

    @Test("the filter's sites are the active ones, at most 500")
    func sites() async throws {
        let (repository, transport) = try makeRepository([
            "/api/site/site-list": try Fixture.encrypted(#"{"data":[{"_id":"s-1","name":"Tower A"}]}"#),
        ])

        let sites = try await repository.filterSites()

        #expect(sites.map(\.id) == ["s-1"])
        #expect(try transport.onlyRequest().queryItems == ["isPermission": "true", "page": "1", "limit": "500", "isActive": "1"])
    }
}
