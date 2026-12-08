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

private func makeRepository(_ routes: [String: HTTPResponse]) throws -> (LiveAssetRepository, StubTransport) {
    let (client, transport, _) = try Fixture.client(
        tokens: RepositoryFixture.tokens,
        handler: RepositoryFixture.server(routes)
    )
    return (LiveAssetRepository(client: client), transport)
}

private let ok = #"{"message":"Done.","data":null}"#

/// `assetController.getAssets`: an asset held by an employee, populated by `formatAssetDoc`
/// with its photos and active assignment; one at a site named by an id list; a row
/// without id.
private let assetRows = """
{"data":[
 {"_id":"a-1","name":"Radio","serialNumber":"RD-1","category":"c-1","categoryName":"Device","condition":2,
  "description":"Handheld","photos":[{"name":"radio.jpg","fileUrl":"asset/radio.jpg","fileType":"image/jpeg","fileSize":"120","thumbnail":"asset/thumbnail/radio.jpg"}],
  "status":4,"currentGuardId":"g-1","currentGuardName":"Sara","currentSupervisorId":null,"currentSiteIds":["s-1"],"currentSiteName":"Tower A",
  "isActive":1,"addedByName":"Owner","createdAt":"2023-11-14T06:30:00.000Z",
  "activeAssignment":{"batchId":"b-1","lineId":"l-1","level":2,"batchStatus":2},"canReturn":true},
 {"_id":"a-2","name":"Vest","category":{"_id":"c-2","title":"Uniform"},"status":3,"currentSupervisorId":{"_id":"ss-1","name":"Omar"},
  "currentSiteId":"null","currentSiteIds":[{"_id":"s-2","name":"Tower B"}],"isActive":"1"},
 {"name":"No id"}
],"meta":{"total":3,"page":1,"limit":10}}
"""

@Suite("Assets: what is sent and read")
struct AssetRepositoryTests {
    @Test("the list sends the filters and reads each asset leniently")
    func list() async throws {
        let (repository, transport) = try makeRepository(["/api/assets": try Fixture.encrypted(assetRows)])
        let query = AssetQuery(search: "rad", holding: .withEmployee, categoryID: "c-1", condition: .fair, siteID: "s-1")

        let page = try await repository.assets(query, page: 1, limit: 10)

        #expect(try transport.onlyRequest().queryItems == [
            "page": "1", "limit": "10", "search": "rad", "status": "4", "category": "c-1", "condition": "2", "siteId": "s-1",
        ])
        #expect(page.total == 3)
        #expect(page.assets.map(\.id) == ["a-1", "a-2"])
        let first = page.assets[0]
        #expect(first.categoryID == "c-1")
        #expect(first.categoryName == "Device")
        #expect(first.photos == [TaskDocument(
            name: "radio.jpg", fileURL: "asset/radio.jpg", fileType: "image/jpeg", fileSize: 120, thumbnail: "asset/thumbnail/radio.jpg"
        )])
        #expect(first.currentGuardID == "g-1")
        #expect(first.currentSupervisorID == nil)
        #expect(first.currentSiteID == "s-1")
        #expect(first.activeAssignment == AssetActiveAssignment(batchID: "b-1", lineID: "l-1", level: 2, batchStatus: 2))
        #expect(first.serverCanReturn == true)
        #expect(first.isWithEmployee)
        let second = page.assets[1]
        #expect(second.categoryID == "c-2")
        #expect(second.categoryName == "Uniform")
        #expect(second.currentSupervisorID == "ss-1")
        #expect(second.currentSiteID == "s-2")
        #expect(second.isActiveStatus)
    }

    @Test("an assignment that waits for a handover cannot be returned; an unknown state can")
    func returnRules() {
        let site = Asset(id: "a", status: 3, currentSiteID: "s-1", activeAssignment: AssetActiveAssignment(batchID: "b", level: 1, batchStatus: 2))
        #expect(site.canReturn)
        let siteByEmployeeLevel = Asset(id: "a", status: 3, activeAssignment: AssetActiveAssignment(batchID: "b", level: 2, batchStatus: 3))
        #expect(!siteByEmployeeLevel.canReturn)
        let siteWithoutAssignment = Asset(id: "a", status: 3, currentSiteID: "s-1")
        #expect(siteWithoutAssignment.canReturn)
        let pending = Asset(id: "a", status: 4, activeAssignment: AssetActiveAssignment(batchID: "b", level: 2, batchStatus: 1))
        #expect(!pending.canReturn)
        let unknown = Asset(id: "a", status: 4, activeAssignment: AssetActiveAssignment(batchID: "b", level: 2, batchStatus: 9))
        #expect(unknown.canReturn)
        #expect(!Asset(id: "a", status: 1).canReturn)
        #expect(!Asset(id: "a", status: 4, serverCanReturn: false).canReturn)
    }

    @Test("who can move an asset depends on where it is")
    func reassignRules() {
        let withSite = Asset(id: "a", status: 3, isActive: 1)
        let withEmployee = Asset(id: "a", status: 4, isActive: 1)
        #expect(withSite.showsReassign(isSiteActor: false, isCompanyActor: true))
        #expect(!withSite.showsReassign(isSiteActor: true, isCompanyActor: false))
        #expect(withEmployee.showsReassign(isSiteActor: true, isCompanyActor: false))
        #expect(withEmployee.showsReassign(isSiteActor: false, isCompanyActor: false))
        #expect(!Asset(id: "a", status: 4, isActive: 2).showsReassign(isSiteActor: false, isCompanyActor: true))
    }

    @Test("a guard's own assets send the page and the search only")
    func held() async throws {
        let (repository, transport) = try makeRepository(["/api/gaurd/assets": try Fixture.encrypted(#"{"data":[]}"#)])

        _ = try await repository.heldAssets(search: "radio", page: 2, limit: 10)

        #expect(try transport.onlyRequest().queryItems == ["page": "2", "limit": "10", "search": "radio"])
    }

    @Test("the details read the history with its populated people, newest first as sent")
    func details() async throws {
        let one = """
        {"data":{"_id":"a-1","name":"Radio","history":[
          {"_id":"h-2","action":"ASSIGN","createdAt":"2023-11-15T06:30:00.000Z","actorId":{"_id":"u-1","name":"Owner"},"actorName":"Owner",
           "fromSiteName":null,"toGuardName":"Sara","toSiteId":{"_id":"s-1","name":"Tower A"},"fromStatus":1,"toStatus":"4","notes":" Shift "},
          {"_id":"h-1","action":"CREATED","actorId":"u-9","fromStatus":null}
        ]}}
        """
        let (repository, transport) = try makeRepository(["/api/assets/a-1": try Fixture.encrypted(one)])

        let asset = try await repository.asset(id: "a-1")

        #expect(try transport.onlyRequest().httpMethod == "GET")
        #expect(asset.history.count == 2)
        let assign = asset.history[0]
        #expect(assign.actorName == "Owner")
        #expect(assign.toGuardName == "Sara")
        #expect(assign.toSiteName == "Tower A")
        #expect(assign.toStatus == 4)
        #expect(assign.notes == "Shift")
        #expect(assign.movement == "Sara")
        #expect(asset.history[1].actorName == "u-9")
        #expect(AssetHistoryEntry(id: "x", fromGuardName: "Ali", toSupervisorName: "Omar").movement == "Ali \u{2192} Omar")
    }

    @Test("a new asset sends every field, with null for an empty description and each photo")
    func create() async throws {
        let (repository, transport) = try makeRepository(["/api/assets": try Fixture.encrypted(ok)])
        let draft = AssetDraft(
            name: "Radio",
            serialNumber: "RD-1",
            categoryID: "c-1",
            condition: 1,
            photos: [
                AssetPhotoFile(name: "old.jpg", fileURL: "asset/old.jpg"),
                AssetPhotoFile(name: "new.png", fileURL: "asset/new.png", fileType: "image/png", fileSize: 3, thumbnail: "asset/thumbnail/new.png"),
            ]
        )

        try await repository.createAsset(draft)

        let sent = try transport.onlyRequest()
        #expect(sent.httpMethod == "POST")
        #expect(try Fixture.decryptedBody(of: sent) == [
            "name": "Radio",
            "serialNumber": "RD-1",
            "category": "c-1",
            "condition": 1,
            "description": nil,
            "photos": [
                ["name": "old.jpg", "fileUrl": "asset/old.jpg", "fileType": nil, "fileSize": nil],
                ["name": "new.png", "fileUrl": "asset/new.png", "fileType": "image/png", "fileSize": 3, "thumbnail": "asset/thumbnail/new.png"],
            ],
        ])
    }

    @Test("a change, the status, a deletion and a handover go to the asset's own path")
    func changes() async throws {
        let (repository, transport) = try makeRepository([
            "/api/assets/a-1": try Fixture.encrypted(ok),
            "/api/assets/a-1/status": try Fixture.encrypted(ok),
            "/api/assets/a-1/reassign-guard": try Fixture.encrypted(ok),
        ])

        try await repository.updateAsset(id: "a-1", AssetDraft(name: "Radio", serialNumber: "RD-1", categoryID: "c-1", condition: 3, description: "Cracked"))
        try await repository.setAssetActive(id: "a-1", isActive: 2)
        try await repository.deleteAsset(id: "a-1")
        try await repository.handOver(id: "a-1", fromEmployeeID: "g-1", toEmployeeID: "g-2", notes: "")

        let sent = transport.requests
        #expect(sent.map(\.httpMethod) == ["PUT", "PATCH", "DELETE", "POST"])
        #expect(try Fixture.decryptedBody(of: sent[0])["description"] == "Cracked")
        #expect(try Fixture.decryptedBody(of: sent[1]) == ["isActive": 2])
        #expect(try Fixture.decryptedBody(of: sent[3]) == ["fromGuardId": "g-1", "toGuardId": "g-2"])
    }

    @Test("an assignment sends the level, the site for a supervisor, the person and the move flag")
    func assign() async throws {
        let (repository, transport) = try makeRepository(["/api/assets/assignments": try Fixture.encrypted(ok)])

        try await repository.assign(AssetAssignmentDraft(assetIDs: ["a-1", "a-2"], level: .companyToSite, siteID: "s-1", recipientID: "ss-1"))
        try await repository.assign(AssetAssignmentDraft(
            assetIDs: ["a-1"], level: .siteToEmployee, recipientID: "g-1", notes: "Night", isReassignment: true
        ))

        let sent = transport.requests
        #expect(try Fixture.decryptedBody(of: sent[0]) == [
            "level": 1, "assetIds": ["a-1", "a-2"], "toSiteId": "s-1", "toUserId": "ss-1",
        ])
        #expect(try Fixture.decryptedBody(of: sent[1]) == [
            "level": 2, "assetIds": ["a-1"], "toUserId": "g-1", "notes": "Night", "reassign": true,
        ])
    }

    @Test("a return names where the asset goes only when asked, and its notes")
    func returnAsset() async throws {
        let (repository, transport) = try makeRepository(["/api/assets/a-1/return": try Fixture.encrypted(ok)])

        try await repository.returnAsset(id: "a-1", destination: .site, notes: "Worn")
        try await repository.returnAsset(id: "a-1", destination: nil, notes: "Done")

        let sent = transport.requests
        #expect(try Fixture.decryptedBody(of: sent[0]) == ["returnTo": "site", "notes": "Worn"])
        #expect(try Fixture.decryptedBody(of: sent[1]) == ["notes": "Done"])
    }

    @Test("the active categories are read 200 at a time until a page is short")
    func activeCategories() async throws {
        let full = (1...200).map { #"{"_id":"c-\#($0)","title":"C\#($0)","isActive":1}"# }.joined(separator: ",")
        let (client, transport, _) = try Fixture.client(tokens: RepositoryFixture.tokens) { request in
            if request.queryItems["page"] == "1" {
                return try Fixture.encrypted(#"{"data":[\#(full)]}"#)
            }
            return try Fixture.encrypted(#"{"data":[{"_id":"c-200","title":"C200"},{"_id":"c-201","title":"C201"}]}"#)
        }
        let repository = LiveAssetRepository(client: client)

        let categories = try await repository.activeCategories()

        #expect(categories.count == 201)
        #expect(transport.requests.map(\.queryItems) == [
            ["page": "1", "limit": "200", "isActive": "1"],
            ["page": "2", "limit": "200", "isActive": "1"],
        ])
    }

    @Test("the categories list, add, rename and switch")
    func categories() async throws {
        let (repository, transport) = try makeRepository([
            "/api/assets/categories": try Fixture.encrypted(#"{"data":[{"_id":"c-1","title":" Device ","isActive":2}],"meta":{"total":1}}"#),
            "/api/assets/categories/status": try Fixture.encrypted(ok),
        ])

        let page = try await repository.categories(AssetCategoryQuery(search: "dev", activeStatus: 2), page: 1, limit: 10)
        try await repository.createCategory(title: "Device")
        try await repository.updateCategory(id: "c-1", title: "Devices")
        try await repository.toggleCategoryStatus(id: "c-1")

        #expect(page.categories.first?.displayTitle == "Device")
        #expect(page.categories.first?.isActiveStatus == false)
        let sent = transport.requests
        #expect(sent[0].queryItems == ["page": "1", "limit": "10", "search": "dev", "isActive": "2"])
        #expect(try Fixture.decryptedBody(of: sent[1]) == ["title": "Device"])
        #expect(sent[2].httpMethod == "PUT")
        #expect(try Fixture.decryptedBody(of: sent[2]) == ["_id": "c-1", "title": "Devices"])
        #expect(sent[3].httpMethod == "PATCH")
        #expect(sent[3].queryItems == ["categoryId": "c-1"])
    }

    @Test("the people an asset can go to are read with their site or number")
    func recipients() async throws {
        let (repository, transport) = try makeRepository([
            "/api/assets/handover-guards": try Fixture.encrypted(#"{"data":[{"_id":"g-2","name":"Bilal"}]}"#),
            "/api/site/site-list": try Fixture.encrypted(#"{"data":[{"_id":"s-1","name":"Tower A"}]}"#),
            "/api/site-supervisor/list": try Fixture.encrypted(#"{"data":[{"_id":"ss-1","name":"Omar","supervisorNumber":"SS-7"}]}"#),
            "/api/gaurd/guard-list": try Fixture.encrypted(#"{"data":[{"_id":"g-1","name":"Sara","siteDetails":{"_id":"s-1","name":"Tower A"}}]}"#),
        ])

        let handover = try await repository.handoverEmployees()
        let sites = try await repository.activeSites()
        let supervisors = try await repository.activeSiteSupervisors(siteID: "s-1")
        let employees = try await repository.activeEmployees(siteID: "s-1")
        _ = try await repository.activeEmployees(siteID: nil)

        #expect(handover == [AssetRecipient(id: "g-2", name: "Bilal")])
        #expect(sites.map(\.id) == ["s-1"])
        #expect(supervisors == [AssetRecipient(id: "ss-1", name: "Omar", supervisorNumber: "SS-7")])
        #expect(employees == [AssetRecipient(id: "g-1", name: "Sara", siteName: "Tower A")])
        let sent = transport.requests
        #expect(sent[1].queryItems == ["isPermission": "true", "isActive": "1"])
        #expect(sent[2].queryItems == ["page": "1", "limit": "500", "isActive": "1", "siteId": "s-1", "isPermission": "true"])
        #expect(sent[3].queryItems == ["isPermission": "true", "isActive": "1", "siteId": "s-1"])
        #expect(sent[4].queryItems == ["isPermission": "true", "isActive": "1"])
    }
}
