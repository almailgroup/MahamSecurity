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

private func makeRepository(_ routes: [String: HTTPResponse]) throws -> (LiveSiteSupervisorRepository, StubTransport) {
    let (client, transport, _) = try Fixture.client(
        tokens: RepositoryFixture.tokens,
        handler: RepositoryFixture.server(routes)
    )
    return (LiveSiteSupervisorRepository(client: client), transport)
}

private let ok = #"{"message":"Done.","data":null}"#

/// `siteSupervisorController.list`: a row with its sites, one with a text status and no
/// sites, and a row without id.
private let supervisorRows = """
{"data":[
 {"_id":"u-1","name":"Huda","email":"huda@example.com","mobile":"+965 55512345","isActive":1,"profileImage":"profile/huda.jpg",
  "supervisorNumber":"SUP-1","joinDate":"2024-01-01T00:00:00.000Z","createdAt":"2024-01-02T00:00:00.000Z",
  "sites":[{"_id":"s-1","name":"Tower A"},{"_id":"s-2","name":"Tower B"},{"name":"No id"}]},
 {"_id":"u-2","name":"Omar","isActive":"2"},
 {"name":"No id"}
],"meta":{"total":3,"page":1,"limit":10}}
"""

/// `siteSupervisorController.getSiteSupervisorById`: the whole record.
private let supervisorRecord = """
{"data":{"_id":"u-1","name":"Huda","email":"huda@example.com","isActive":1,"countryId":"c-kw","stateId":"st-1","cityId":"ci-1",
 "address":{"fullAddress":"Block 4","country":"Kuwait","state":"Hawalli","city":"Salmiya"},
 "permanentAddressLocation":{"country":"State of Kuwait"},"presentAddressLocation":{"city":"Jabriya"},
 "nationalityDisplay":"Kuwaiti",
 "supervisor":{"supervisorNumber":"SUP-1","gender":"female","dateOfBirth":"1990-04-01T00:00:00.000Z","height":"165",
  "joinDate":"2024-01-01T00:00:00.000Z","nationality":"c-kw","civilId":"123456789012","civilIdExpiryDate":"2027-01-31T00:00:00.000Z",
  "presentAddress":{"fullAddress":"Flat 2","country":"Kuwait"},"presentAddressCountryId":"c-kw","isPresentSameAsPermanent":false,
  "qualification":"Diploma","experience":"4","leavePolicyId":"lp-1","weekOffDays":[5,"6"],"siteManagementIds":["s-1","s-2"]},
 "sites":[{"_id":"s-1","name":"Tower A","isActive":1},{"_id":"s-2","name":"Tower B","isActive":2}],
 "leavePolicy":{"_id":"lp-1","policyName":"Supervisors"},
 "documents":[{"_id":"d-1","name":"civil.pdf","fileUrl":"document/civil.pdf","fileType":"application/pdf","fileSize":"2048"}]}}
"""

@Suite("Site supervisors: what is sent and read")
struct SiteSupervisorRepositoryTests {
    @Test("the list sends the search and the status, and reads each row leniently")
    func list() async throws {
        let (repository, transport) = try makeRepository(["/api/site-supervisor/list": try Fixture.encrypted(supervisorRows)])

        let page = try await repository.supervisors(SiteSupervisorQuery(search: "huda", activeStatus: 1), page: 1, limit: 10)

        #expect(try transport.onlyRequest().queryItems == ["page": "1", "limit": "10", "search": "huda", "isActive": "1"])
        #expect(page.total == 3)
        #expect(page.supervisors.map(\.id) == ["u-1", "u-2"])
        let first = page.supervisors[0]
        #expect(first.isActiveStatus)
        #expect(first.supervisorNumber == "SUP-1")
        #expect(first.sites.map(\.id) == ["s-1", "s-2"])
        #expect(!page.supervisors[1].isActiveStatus)
        #expect(page.supervisors[1].sites.isEmpty)
    }

    @Test("the record reads the profile, the sites, the policy and the files; the location's names win")
    func record() async throws {
        let (repository, transport) = try makeRepository(["/api/site-supervisor/get": try Fixture.encrypted(supervisorRecord)])

        let record = try await repository.supervisor(id: "u-1")

        #expect(try transport.onlyRequest().queryItems == ["siteSupervisorId": "u-1"])
        #expect(record.profile?.gender == .female)
        #expect(record.profile?.experience == 4)
        #expect(record.profile?.weekOffDays == [5, 6])
        #expect(record.profile?.nationalityID == "c-kw")
        #expect(record.siteIDs == ["s-1", "s-2"])
        #expect(record.sites.map(\.isActiveSite) == [true, false])
        #expect(record.leavePolicyID == "lp-1")
        #expect(record.leavePolicy == LeavePolicyOption(id: "lp-1", policyName: "Supervisors"))
        #expect(record.documents.map(\.id) == ["d-1"])
        #expect(record.permanentAddress?.country == "State of Kuwait")
        #expect(record.permanentAddress?.fullAddress == "Block 4")
        #expect(record.presentAddress?.city == "Jabriya")
        #expect(record.presentAddress?.fullAddress == "Flat 2")
    }

    @Test("a new supervisor sends the password and nulls what is empty")
    func create() async throws {
        let (repository, transport) = try makeRepository(["/api/site-supervisor/add": try Fixture.encrypted(ok)])
        let draft = SiteSupervisorDraft(
            name: "Huda",
            email: "huda@example.com",
            mobile: "",
            password: "Secret#12",
            gender: .female,
            dateOfBirth: "1990-04-01",
            joinDate: "2024-01-01",
            address: "Block 4",
            country: "Kuwait",
            countryID: "c-kw",
            nationalityID: "c-kw",
            passportNumber: "AB12345",
            passportExpiry: "2030-01-01",
            presentAddress: EmployeePresentAddress(fullAddress: "", country: "", state: "", city: "", countryID: "", stateID: nil, cityID: nil),
            siteIDs: ["s-1"],
            leavePolicyID: "lp-1",
            weekOffDays: [5]
        )

        try await repository.createSupervisor(draft)

        let sent = try transport.onlyRequest()
        #expect(sent.httpMethod == "POST")
        #expect(try Fixture.decryptedBody(of: sent) == [
            "name": "Huda",
            "email": "huda@example.com",
            "mobile": "",
            "password": "Secret#12",
            "gender": "female",
            "dateOfBirth": "1990-04-01",
            "joinDate": "2024-01-01",
            "address": "Block 4",
            "country": "Kuwait",
            "countryId": "c-kw",
            "nationality": "c-kw",
            "civilId": nil,
            "civilIdExpiryDate": nil,
            "passportNumber": "AB12345",
            "passportExpiryDate": "2030-01-01",
            "drivingLicence": nil,
            "drivingLicenceExpiryDate": nil,
            "presentAddress": ["fullAddress": "", "country": "", "state": "", "city": ""],
            "presentAddressCountryId": nil,
            "presentAddressStateId": nil,
            "presentAddressCityId": nil,
            "isPresentSameAsPermanent": false,
            "qualification": nil,
            "experience": nil,
            "siteManagementIds": ["s-1"],
            "leavePolicyId": "lp-1",
            "weekOffDays": [5],
            "siteSupervisorDocument": [],
        ])
    }

    @Test("a change names the supervisor and the files to remove, and never sends a password")
    func update() async throws {
        let (repository, transport) = try makeRepository(["/api/site-supervisor/update": try Fixture.encrypted(ok)])
        let draft = SiteSupervisorDraft(
            name: "Huda",
            email: "",
            mobile: "+965 55512345",
            password: "ignored",
            supervisorNumber: "SUP-1",
            gender: .female,
            dateOfBirth: "1990-04-01",
            height: "165",
            joinDate: "2024-01-01",
            address: "Block 4",
            country: "Kuwait",
            state: "Hawalli",
            city: "Salmiya",
            countryID: "c-kw",
            stateID: "st-1",
            cityID: "ci-1",
            notes: "Day shifts",
            profileImage: "profile/huda.jpg",
            nationalityID: "c-kw",
            civilID: "123456789012",
            civilIDExpiry: "2027-01-31",
            presentAddress: EmployeePresentAddress(fullAddress: "Block 4", country: "Kuwait", state: "Hawalli", city: "Salmiya", countryID: "c-kw", stateID: "st-1", cityID: "ci-1"),
            isPresentSameAsPermanent: true,
            qualification: "Diploma",
            experience: 4,
            siteIDs: ["s-1", "s-2"],
            leavePolicyID: "lp-1",
            weekOffDays: [5, 6],
            newDocuments: [TaskFileUpload(path: "document/civil.pdf", name: "civil.pdf", size: 2048, type: "application/pdf")],
            removedDocumentIDs: ["d-9"]
        )

        try await repository.updateSupervisor(id: "u-1", draft)

        let sent = try transport.onlyRequest()
        #expect(sent.httpMethod == "PUT")
        guard case .object(let body) = try Fixture.decryptedBody(of: sent) else {
            Issue.record("The body is not an object.")
            return
        }
        #expect(body["siteSupervisorId"] == "u-1")
        #expect(body["password"] == nil)
        #expect(body["removeDocument"] == ["d-9"])
        #expect(body["supervisorNumber"] == "SUP-1")
        #expect(body["height"] == "165")
        #expect(body["weight"] == nil)
        #expect(body["stateId"] == "st-1")
        #expect(body["notes"] == "Day shifts")
        #expect(body["profileImage"] == "profile/huda.jpg")
        #expect(body["civilIdExpiryDate"] == "2027-01-31")
        #expect(body["presentAddressStateId"] == "st-1")
        #expect(body["isPresentSameAsPermanent"] == true)
        #expect(body["experience"] == 4)
        #expect(body["siteManagementIds"] == ["s-1", "s-2"])
        #expect(body["siteSupervisorDocument"] == [
            ["path": "document/civil.pdf", "fileUrl": "document/civil.pdf", "name": "civil.pdf", "size": 2048, "type": "application/pdf"],
        ])
    }

    @Test("deleting and switching name the supervisor; the policies are those for supervisors")
    func actions() async throws {
        let (repository, transport) = try makeRepository([
            "/api/site-supervisor/delete": try Fixture.encrypted(ok),
            "/api/site-supervisor/status": try Fixture.encrypted(ok),
            "/api/company-leave-policy/company-get-leave-policies": try Fixture.encrypted(
                #"{"data":[{"_id":"lp-1","policyName":"Supervisors"},{"policyName":"No id"}]}"#
            ),
        ])

        try await repository.deleteSupervisor(id: "u-1")
        try await repository.toggleSupervisorStatus(id: "u-1")
        let policies = try await repository.siteLeavePolicies()

        let sent = transport.requests
        #expect(sent.map(\.httpMethod) == ["DELETE", "PATCH", "GET"])
        #expect(sent[0].queryItems == ["siteSupervisorId": "u-1"])
        #expect(sent[1].queryItems == ["siteSupervisorId": "u-1"])
        #expect(sent[2].queryItems == ["page": "1", "limit": "500", "usableFor": "2", "isPermission": "true"])
        #expect(policies.map(\.id) == ["lp-1"])
    }
}

@Suite("Site supervisors: the list for another screen's picker")
struct SiteSupervisorPickerQueryTests {
    @Test("a picker's list asks the server to skip the list permission; the screen's own list does not")
    func skipsPermissionCheck() {
        let picker = SiteSupervisorQuery(search: "huda", activeStatus: 1, skipsPermissionCheck: true)
        let own = SiteSupervisorQuery(search: "huda", activeStatus: 1)

        #expect(picker.parameters(page: 1, limit: 30).percentEncoded == "page=1&limit=30&search=huda&isActive=1&isPermission=true")
        #expect(own.parameters(page: 1, limit: 30).percentEncoded == "page=1&limit=30&search=huda&isActive=1")
    }
}
