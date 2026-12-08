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

private func makeRepository(_ routes: [String: HTTPResponse]) throws -> (LiveVisitorRepository, StubTransport) {
    let (client, transport, _) = try Fixture.client(
        tokens: RepositoryFixture.tokens,
        handler: RepositoryFixture.server(routes)
    )
    return (LiveVisitorRepository(client: client), transport)
}

private let ok = #"{"message":"Done.","data":null}"#

/// `visitorController.getVisitor`: a checked-in visitor with populated guard and site, the
/// documents beside the references, and a vehicle whose photo is named by id only; a
/// checked-out visitor of an older record with a single document path; a row without id.
private let visitorRows = """
{"data":[
 {"_id":"v-1","guard":{"_id":"g-1","name":"Ali","email":"ali@x.com","mobile":"+965 5551","profileImage":"profile/a.jpg"},
  "site":{"_id":"s-1","name":"Tower A","email":"tower@x.com","mobile":"+965 2221"},
  "name":"Sara Ahmed","mobile":"+965 55512345","email":"","checkIn":"2023-11-14T06:30:00.000Z","checkOut":null,
  "civilIdImages":[{"fileId":"65a0aaaaaaaaaaaaaaaaaaaa"}],
  "civilIdImagesData":[{"_id":"65a0aaaaaaaaaaaaaaaaaaaa","name":"civil.jpg","fileUrl":"document/civil.jpg","fileType":"image/jpeg","fileSize":"2048","thumbnail":null}],
  "passportImages":[],"passportImagesData":[],
  "hasVehicle":true,"vehicles":[{"vehicleNo":"KA53J2497","vehicleImage":"65a0bbbbbbbbbbbbbbbbbbbb"}],
  "civilId":"123456789012","passportNumber":null,"purpose":"6","reason":"Courier","notes":"Gate 2","visitorPassId":"VS-231114-ABC123"},
 {"_id":"v-2","name":"Omar","checkIn":"2023-11-13T06:30:00.000Z","checkOut":"2023-11-13T08:00:00.000Z",
  "documentImage":"document/old.jpg","purpose":1,"vehicles":[]},
 {"name":"No id"}
],"meta":{"total":12,"page":1,"limit":10}}
"""

/// `visitorController.getVisitorScanHistory`: the visitor populated and the scans.
private let history = """
{"message":"Fetched","data":{
 "visitor":{"_id":"v-1","name":"Sara Ahmed","guard":{"_id":"g-1","name":"Ali"},"site":{"_id":"s-1","name":"Tower A"},
  "civilId":"123456789012",
  "civilIdImages":[{"fileId":{"_id":"d-1","fileUrl":"document/civil.jpg","fileType":"image/png","fileSize":10}}],
  "passportImages":[],
  "vehicles":[{"vehicleNo":"KA53J2497","vehicleImage":{"_id":"d-2","fileUrl":"document/car.jpg"}}],
  "purpose":6},
 "movementHistory":[
  {"_id":"h-2","visitor":"v-1","location":"Lobby","scannedBy":{"_id":"g-2","name":"Bilal","userType":5},"createdAt":"2023-11-14T08:00:00.000Z"},
  {"_id":"h-1","visitor":"v-1","location":"","scannedBy":"g-3","createdAt":"2023-11-14T07:00:00.000Z"}
 ]}}
"""

@Suite("Visitors: what is sent and read")
struct VisitorRepositoryTests {
    @Test("the list sends the search, the site, the employee and the days, and reads each visitor")
    func list() async throws {
        let (repository, transport) = try makeRepository(["/api/visitor/get-visitors": try Fixture.encrypted(visitorRows)])
        let query = VisitorQuery(search: "sara", siteID: "s-1", employeeID: "g-1", fromDate: "2023-11-01", toDate: "2023-11-14")

        let page = try await repository.visitors(query, page: 2, limit: 10)

        #expect(try transport.onlyRequest().queryItems == [
            "page": "2", "limit": "10", "search": "sara", "siteId": "s-1", "guardId": "g-1",
            "fromDate": "2023-11-01", "toDate": "2023-11-14",
        ])
        #expect(page.total == 12)
        #expect(page.visitors.map(\.id) == ["v-1", "v-2"])
        let first = page.visitors[0]
        #expect(first.registeredBy?.name == "Ali")
        #expect(first.site?.email == "tower@x.com")
        #expect(first.isCheckedIn)
        #expect(first.visitPurpose == .other)
        #expect(first.reason == "Courier")
        #expect(first.passID == "VS-231114-ABC123")
        #expect(first.civilIDImages == [VisitorFile(fileURL: "document/civil.jpg", fileType: "image/jpeg", fileSize: 2048, name: "civil.jpg")])
        #expect(first.passportImages.isEmpty)
        // The list names a vehicle's photo by its id, which is no path.
        #expect(first.vehicles == [VisitorVehicle(vehicleNo: "KA53J2497", imagePath: nil, imageID: "65a0bbbbbbbbbbbbbbbbbbbb")])
        #expect(first.vehicles[0].vehicleID == "65a0bbbbbbbbbbbbbbbbbbbb")
        #expect(first.documentImagePaths == ["document/civil.jpg"])
        let second = page.visitors[1]
        #expect(!second.isCheckedIn)
        #expect(second.documentImagePath == "document/old.jpg")
    }

    @Test("an empty query sends the page only")
    func emptyQuery() async throws {
        let (repository, transport) = try makeRepository(["/api/visitor/get-visitors": try Fixture.encrypted(#"{"data":[]}"#)])

        _ = try await repository.visitors(VisitorQuery(search: "", siteID: ""), page: 1, limit: 10)

        #expect(try transport.onlyRequest().queryItems == ["page": "1", "limit": "10"])
    }

    @Test("the scan history reads the populated visitor and the scans")
    func scanHistory() async throws {
        let (repository, transport) = try makeRepository(["/api/visitor/scan-history/v-1": try Fixture.encrypted(history)])

        let answer = try await repository.scanHistory(visitorID: "v-1")

        #expect(try transport.onlyRequest().httpMethod == "GET")
        let visitor = try #require(answer.visitor)
        #expect(visitor.civilIDImages == [VisitorFile(fileURL: "document/civil.jpg", fileType: "image/png", fileSize: 10)])
        #expect(visitor.vehicles == [VisitorVehicle(vehicleNo: "KA53J2497", imagePath: "document/car.jpg", imageID: "d-2")])
        #expect(answer.scans.map(\.id) == ["h-2", "h-1"])
        #expect(answer.scans[0].location == "Lobby")
        #expect(answer.scans[0].scannedBy == "Bilal")
        #expect(answer.scans[1].scannedBy == nil)
    }

    @Test("a scan sends the pass and the place, and reads the visitor without its bare references")
    func scan() async throws {
        let answer = """
        {"message":"Recorded","data":{"scanHistory":{"_id":"h-3"},
         "visitor":{"_id":"v-1","name":"Sara","guard":"g-1","site":"s-1","purpose":2},"movementHistory":[]}}
        """
        let (repository, transport) = try makeRepository(["/api/visitor/scan": try Fixture.encrypted(answer)])

        let visitor = try await repository.scanVisitor(id: "VS-231114-ABC123", location: "Gate 1")

        #expect(try Fixture.decryptedBody(of: transport.onlyRequest()) == ["visitorId": "VS-231114-ABC123", "location": "Gate 1"])
        #expect(visitor.id == "v-1")
        #expect(visitor.registeredBy == nil)
        #expect(visitor.site == nil)
        #expect(visitor.visitPurpose == .meeting)
    }

    @Test("an answer without the visitor is not a scan")
    func scanWithoutVisitor() async throws {
        let (repository, _) = try makeRepository(["/api/visitor/scan": try Fixture.encrypted(ok)])

        await #expect(throws: APIError.self) {
            _ = try await repository.scanVisitor(id: "v-1", location: "Gate")
        }
    }

    @Test("a new visitor leaves out the empty fields and sends the pictures and vehicles")
    func create() async throws {
        let (repository, transport) = try makeRepository(["/api/visitor/add-visitor": try Fixture.encrypted(ok)])
        let photo = VisitorFile(fileURL: "document/a.jpg", fileType: "image/jpeg", fileSize: 10)
        let request = VisitorRequest.create(
            site: "s-1",
            name: "Sara",
            mobile: "+965 55512345",
            email: "",
            vehicleNo: "",
            purpose: 1,
            reason: "",
            notes: "",
            civilID: "123456789012",
            passportNumber: "",
            hasVehicle: true,
            vehicles: [VisitorVehicleEntry(vehicleNo: "AB-12", image: VisitorFile(fileURL: "document/car.jpg", name: "car.jpg"))],
            civilIDImages: [photo],
            passportImages: []
        )

        try await repository.addVisitor(request)

        let sent = try transport.onlyRequest()
        #expect(sent.httpMethod == "POST")
        #expect(try Fixture.decryptedBody(of: sent) == [
            "site": "s-1",
            "name": "Sara",
            "mobile": "+965 55512345",
            "purpose": 1,
            "notes": "",
            "civilId": "123456789012",
            "hasVehicle": true,
            "vehicles": [[
                "vehicleNo": "AB-12",
                "vehicleImage": ["fileUrl": "document/car.jpg", "fileType": "image/jpeg", "fileSize": 0, "name": "car.jpg"],
            ]],
            "civilIdImages": [["fileUrl": "document/a.jpg", "fileType": "image/jpeg", "fileSize": 10]],
        ])
    }

    @Test("a change sends the times, the cleared documents as empty lists and the removed vehicles")
    func update() async throws {
        let (repository, transport) = try makeRepository(["/api/visitor/update-visitor": try Fixture.encrypted(ok)])
        let request = VisitorRequest.update(
            visitorID: "v-1",
            name: "Sara",
            mobile: "",
            email: "sara@x.com",
            checkIn: "2023-11-14T09:30:00.000",
            checkOut: nil,
            purpose: 6,
            reason: "Courier",
            notes: "",
            civilID: "",
            passportNumber: "A1234567",
            hasVehicle: false,
            vehicles: [],
            removedVehicleIDs: ["d-2"],
            civilIDImages: [],
            passportImages: [VisitorFile(fileURL: "document/p.jpg")]
        )

        try await repository.updateVisitor(request)

        let sent = try transport.onlyRequest()
        #expect(sent.httpMethod == "PUT")
        #expect(try Fixture.decryptedBody(of: sent) == [
            "visitorId": "v-1",
            "name": "Sara",
            "email": "sara@x.com",
            "checkIn": "2023-11-14T09:30:00.000",
            "purpose": 6,
            "reason": "Courier",
            "notes": "",
            "civilId": "",
            "passportNumber": "A1234567",
            "hasVehicle": false,
            "removeVehicles": ["d-2"],
            "civilIdImages": [],
            "passportImages": [["fileUrl": "document/p.jpg", "fileType": "image/jpeg", "fileSize": 0]],
        ])
    }

    @Test("the one-tap check-out sends the visitor, the time and the civil ID with its pictures as objects, nothing else")
    func checkOut() async throws {
        let (repository, transport) = try makeRepository(["/api/visitor/update-visitor": try Fixture.encrypted(ok)])
        let request = VisitorCheckOutRequest(
            visitorID: "v-1",
            checkOut: "2023-11-14T17:05:12.000",
            identity: .civilID("123456789012", images: [
                VisitorFile(fileURL: "document/civil.jpg", fileType: "image/png", fileSize: 10, name: "civil.jpg"),
                VisitorFile(fileURL: "document/civil-back.jpg"),
            ])
        )

        try await repository.checkOutVisitor(request)

        let sent = try transport.onlyRequest()
        #expect(sent.httpMethod == "PUT")
        #expect(try Fixture.decryptedBody(of: sent) == [
            "visitorId": "v-1",
            "checkOut": "2023-11-14T17:05:12.000",
            "civilId": "123456789012",
            "civilIdImages": [
                ["fileUrl": "document/civil.jpg", "fileType": "image/png", "fileSize": 10, "name": "civil.jpg"],
                ["fileUrl": "document/civil-back.jpg", "fileType": "image/jpeg", "fileSize": 0],
            ],
        ])
    }

    @Test("a passport-only check-out sends the passport number with its pictures as objects, nothing else")
    func checkOutWithPassport() async throws {
        let (repository, transport) = try makeRepository(["/api/visitor/update-visitor": try Fixture.encrypted(ok)])
        let request = VisitorCheckOutRequest(
            visitorID: "v-1",
            checkOut: "2023-11-14T17:05:12.000",
            identity: .passport("A1234567", images: [VisitorFile(fileURL: "document/p.jpg", fileSize: 2048)])
        )

        try await repository.checkOutVisitor(request)

        #expect(try Fixture.decryptedBody(of: transport.onlyRequest()) == [
            "visitorId": "v-1",
            "checkOut": "2023-11-14T17:05:12.000",
            "passportNumber": "A1234567",
            "passportImages": [["fileUrl": "document/p.jpg", "fileType": "image/jpeg", "fileSize": 2048]],
        ])
    }

    @Test("the check-out takes the stored civil ID and pictures of the details, each picture as an object with its path")
    func checkOutFromDetails() async throws {
        let (repository, transport) = try makeRepository([
            "/api/visitor/scan-history/v-1": try Fixture.encrypted(history),
            "/api/visitor/update-visitor": try Fixture.encrypted(ok),
        ])
        let stored = try #require(try await repository.scanHistory(visitorID: "v-1").visitor)
        let identity = try #require(VisitorCheckOutRequest.Identity(storedIn: stored))

        try await repository.checkOutVisitor(VisitorCheckOutRequest(visitorID: stored.id, checkOut: "2023-11-14T17:05:12.000", identity: identity))

        let requests = transport.requests
        #expect(requests.count == 2)
        #expect(try Fixture.decryptedBody(of: requests[1]) == [
            "visitorId": "v-1",
            "checkOut": "2023-11-14T17:05:12.000",
            "civilId": "123456789012",
            "civilIdImages": [["fileUrl": "document/civil.jpg", "fileType": "image/png", "fileSize": 10]],
        ])
    }

    @Test("the check-out's identity: a civil ID of twelve digits with one or two pictures, else a passport number of seven to ten letters or digits with one or two")
    func checkOutIdentity() {
        let one = [VisitorFile(fileURL: "document/a.jpg")]
        let two = one + [VisitorFile(fileURL: "document/b.jpg")]
        let three = two + [VisitorFile(fileURL: "document/c.jpg")]
        func identity(
            civilID: String? = nil,
            passport: String? = nil,
            civilImages: [VisitorFile] = [],
            passportImages: [VisitorFile] = [],
            paths: [String] = []
        ) -> VisitorCheckOutRequest.Identity? {
            VisitorCheckOutRequest.Identity(storedIn: Visitor(
                id: "v-1",
                civilID: civilID,
                passportNumber: passport,
                documentPaths: paths,
                civilIDImages: civilImages,
                passportImages: passportImages
            ))
        }

        #expect(identity(civilID: " 123456789012 ", civilImages: two) == .civilID("123456789012", images: two))
        // The civil ID goes when both could.
        #expect(identity(civilID: "123456789012", passport: "A1234567", civilImages: one, passportImages: two) == .civilID("123456789012", images: one))
        // A civil ID that cannot go leaves the passport.
        #expect(identity(civilID: "12345678901", passport: "A1234567", civilImages: one, passportImages: one) == .passport("A1234567", images: one))
        #expect(identity(civilID: "123456789012", passport: "a1b2c3d4e5", passportImages: two) == .passport("a1b2c3d4e5", images: two))
        #expect(identity(civilID: "123456789012", passport: "A1234567", civilImages: three, passportImages: one) == .passport("A1234567", images: one))
        // Neither can go.
        #expect(identity(civilID: "123456789012") == nil)
        #expect(identity(civilID: "١٢٣٤٥٦٧٨٩٠١٢", civilImages: one) == nil)
        #expect(identity(civilID: "12345678901X", civilImages: one) == nil)
        #expect(identity(passport: "A12345", passportImages: one) == nil)
        #expect(identity(passport: "A1234567890", passportImages: one) == nil)
        #expect(identity(passport: "A123-4567", passportImages: one) == nil)
        #expect(identity(passport: "A1234567", passportImages: three) == nil)
        #expect(identity() == nil)
        // Older records keep the pictures in the single document field, as the form loads them.
        #expect(identity(civilID: "123456789012", paths: ["document/old.jpg"]) == .civilID("123456789012", images: [VisitorFile(fileURL: "document/old.jpg")]))
        #expect(identity(
            civilID: "1234",
            passport: "A1234567",
            paths: ["document/one.jpg", "65a0aaaaaaaaaaaaaaaaaaaa", "document/two.jpg"]
        ) == .passport("A1234567", images: [VisitorFile(fileURL: "document/two.jpg")]))
    }

    @Test("a deletion names the visitor in the path; the export sends the filters and the format")
    func deleteAndExport() async throws {
        let file = Data("pdf".utf8)
        let (repository, transport) = try makeRepository([
            "/api/visitor/delete-visitor/v-1": try Fixture.encrypted(ok),
            "/api/visitor/export": HTTPResponse(statusCode: 200, body: file),
        ])

        try await repository.deleteVisitor(id: "v-1")
        let data = try await repository.exportVisitors(VisitorQuery(siteID: "s-1", fromDate: "2023-11-01", toDate: "2023-11-14"), format: .pdf)

        let requests = transport.requests
        #expect(requests[0].httpMethod == "DELETE")
        #expect(data == file)
        #expect(requests[1].queryItems == ["siteId": "s-1", "fromDate": "2023-11-01", "toDate": "2023-11-14", "exportType": "2"])
    }

    @Test("the details keep the list's documents where they have none")
    func filling() {
        let listed = Visitor(id: "v-1", documentPaths: ["document/old.jpg"], civilIDImages: [VisitorFile(fileURL: "document/c.jpg")])
        let populated = Visitor(id: "v-1", name: "Sara", passportImages: [VisitorFile(fileURL: "document/p.jpg")])

        let merged = populated.filling(documentsFrom: listed)

        #expect(merged.name == "Sara")
        #expect(merged.civilIDImages == [VisitorFile(fileURL: "document/c.jpg")])
        #expect(merged.passportImages == [VisitorFile(fileURL: "document/p.jpg")])
        // The populated record has documents of its own, so the old path is not added.
        #expect(merged.documentPaths.isEmpty)
    }
}
