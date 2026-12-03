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

private func makeRepository(_ routes: [String: HTTPResponse]) throws -> (LiveEmployeeRepository, StubTransport) {
    let (client, transport, _) = try Fixture.client(
        tokens: RepositoryFixture.tokens,
        handler: RepositoryFixture.server(routes)
    )
    return (LiveEmployeeRepository(client: client), transport)
}

private let ok = #"{"message":"Done.","data":null}"#

/// `guardController.guardList`: a row with its type, site and an expired document; one
/// whose missing type and site arrive as empty objects; a row without id.
private let employeeRows = """
{"data":[
 {"_id":"u-1","name":"Sara","email":"sara@example.com","mobile":"+965 55512345","isActive":1,"profileImage":"profile/sara.jpg",
  "guardType":{"_id":"t-1","title":"Night guard","isActive":1},"siteDetails":{"_id":"s-1","name":"Tower A","email":"a@example.com"},
  "isDocumentExpired":true,"guard":{"_id":"g-1","guardNumber":"EMP-1","siteManagementId":"s-1","weekOffDays":[5,6]},
  "createdAt":"2023-11-14T06:30:00.000Z"},
 {"_id":"u-2","name":"Omar","isActive":"2","guardType":{},"siteDetails":{}},
 {"name":"No id"}
],"meta":{"total":3,"page":1,"limit":10}}
"""

/// `guardController.getGuard`: the whole record, with the populated policy, nationality,
/// address locations and stored documents.
private let employeeRecord = """
{"data":{"_id":"u-1","name":"Sara","isActive":1,"countryId":"c-1","stateId":"st-1","cityId":"ci-1",
 "address":{"fullAddress":"Block 4","country":"Kuwait","state":"Hawalli","city":"Salmiya"},
 "guard":{"_id":"g-1","gender":"female","guardNumber":"EMP-1","siteManagementId":"s-1","leavePolicyId":"lp-1",
  "civilId":"123456789012","civilIdExpiryDate":"2027-01-31T00:00:00.000Z","weekOffDays":[5],"assetReturnEnabled":true,
  "presentAddress":{"fullAddress":"Flat 2","country":"Kuwait"}},
 "guardType":{"_id":"t-1","title":"Night guard"},"siteDetails":{"_id":"s-1","name":"Tower A"},
 "nationalityDisplay":" Kuwaiti ","nationalityCountry":{"_id":"n-1","name":"Kuwait","nationality":"Kuwaiti"},
 "permanentAddressLocation":{"country":"Kuwait"},"presentAddressLocation":{"country":"Kuwait","city":"Jabriya"},
 "guardDocuments":[{"_id":"d-1","name":"civil.pdf","fileUrl":"document/civil.pdf","fileType":"application/pdf","fileSize":"2048"}],
 "leavePolicyDetails":{"_id":"lp-1","policyName":"Standard"}}}
"""

@Suite("Employees: what is sent and read")
struct EmployeeRepositoryTests {
    @Test("the list sends the permission flag and every filter, and reads each row leniently")
    func list() async throws {
        let (repository, transport) = try makeRepository(["/api/gaurd/guard-list": try Fixture.encrypted(employeeRows)])
        let query = EmployeeQuery(search: "sara", activeStatus: 1, siteID: "s-1", employeeTypeID: "t-1", expiredOnly: true)

        let page = try await repository.employees(query, page: 1, limit: 10)

        #expect(try transport.onlyRequest().queryItems == [
            "isPermission": "true", "page": "1", "limit": "10", "search": "sara",
            "isActive": "1", "siteId": "s-1", "guardTypeId": "t-1", "isExpire": "1",
        ])
        #expect(page.total == 3)
        #expect(page.employees.map(\.id) == ["u-1", "u-2"])
        let first = page.employees[0]
        #expect(first.employeeType == EmployeeType(id: "t-1", title: "Night guard", isActive: 1))
        #expect(first.site == SiteOption(id: "s-1", name: "Tower A", email: "a@example.com"))
        #expect(first.isDocumentExpired)
        #expect(first.details?.guardNumber == "EMP-1")
        #expect(first.siteID == "s-1")
        #expect(first.isActiveStatus)
        let second = page.employees[1]
        #expect(second.employeeType == nil)
        #expect(second.site == nil)
        #expect(!second.isActiveStatus)
        #expect(!second.isDocumentExpired)
    }

    @Test("an unfiltered list sends only the permission flag and the page")
    func plainList() async throws {
        let (repository, transport) = try makeRepository(["/api/gaurd/guard-list": try Fixture.encrypted(#"{"data":[]}"#)])

        _ = try await repository.employees(EmployeeQuery(search: ""), page: 2, limit: 20)

        #expect(try transport.onlyRequest().queryItems == ["isPermission": "true", "page": "2", "limit": "20"])
    }

    @Test("the record reads the site from the employee record, the policy, nationality and documents")
    func record() async throws {
        let (repository, transport) = try makeRepository(["/api/gaurd/get-guard": try Fixture.encrypted(employeeRecord)])

        let employee = try await repository.employee(id: "u-1")

        #expect(try transport.onlyRequest().queryItems == ["guardId": "u-1"])
        #expect(employee.siteID == "s-1")
        #expect(employee.leavePolicyID == "lp-1")
        #expect(employee.leavePolicy == LeavePolicyOption(id: "lp-1", policyName: "Standard"))
        #expect(employee.nationalityName == "Kuwaiti")
        #expect(employee.details?.gender == .female)
        #expect(employee.details?.civilID == "123456789012")
        #expect(employee.details?.weekOffDays == [5])
        #expect(employee.details?.assetReturnEnabled == true)
        #expect(employee.permanentAddress?.city == "Salmiya")
        #expect(employee.presentAddress?.fullAddress == "Flat 2")
        #expect(employee.presentLocation?.city == "Jabriya")
        #expect(employee.documents.map(\.id) == ["d-1"])
        #expect(employee.documents.first?.fileSize == 2048)
        #expect(employee.countryID == "c-1")
        #expect(employee.stateID == "st-1")
        #expect(employee.cityID == "ci-1")
    }

    @Test("without a stored address the record shows the names of its location")
    func addressFallback() {
        let employee = Employee(
            id: "u-1",
            permanentLocation: Address(country: "Kuwait"),
            presentLocation: Address(city: "Jabriya")
        )
        #expect(employee.permanentAddress == Address(country: "Kuwait"))
        #expect(employee.presentAddress == Address(city: "Jabriya"))
        let withSite = Employee(id: "u-2", site: SiteOption(id: "s-9"))
        #expect(withSite.siteID == "s-9")
    }

    @Test("a new employee sends the password and the number, and leaves out an empty passport")
    func create() async throws {
        let (repository, transport) = try makeRepository(["/api/gaurd/add-guard": try Fixture.encrypted(ok)])
        let draft = EmployeeDraft(
            name: "Sara",
            email: "sara@example.com",
            mobile: "+965 55512345",
            password: "Secret#12",
            gender: .female,
            dateOfBirth: "1990-04-01",
            height: "165.5",
            weight: "60",
            employeeTypeID: "t-1",
            joinDate: "2024-01-01",
            employeeNumber: "EMP-1",
            address: "Block 4",
            country: "Kuwait",
            state: "Hawalli",
            city: "Salmiya",
            countryID: "c-1",
            stateID: "st-1",
            cityID: "ci-1",
            presentAddress: EmployeePresentAddress(fullAddress: "Block 4", country: "Kuwait", state: "Hawalli", city: "Salmiya", countryID: "c-1", stateID: "st-1", cityID: "ci-1"),
            nationalityID: "n-1",
            civilID: "123456789012",
            civilIDExpiry: "2027-01-31",
            passportNumber: "",
            qualification: "Diploma",
            experience: 4,
            siteID: "s-1",
            leavePolicyID: "lp-1",
            weekOffDays: [5, 6],
            assetReturnEnabled: true,
            notes: "Night shifts",
            profileImage: "profile/sara.jpg",
            newDocuments: [TaskFileUpload(path: "document/civil.pdf", name: "civil.pdf", size: 2048, type: "application/pdf")]
        )

        try await repository.createEmployee(draft)

        let sent = try transport.onlyRequest()
        #expect(sent.httpMethod == "POST")
        #expect(try Fixture.decryptedBody(of: sent) == [
            "name": "Sara",
            "email": "sara@example.com",
            "mobile": "+965 55512345",
            "password": "Secret#12",
            "gender": "female",
            "dateOfBirth": "1990-04-01",
            "height": "165.5",
            "weight": "60",
            "guardType": "t-1",
            "joinDate": "2024-01-01",
            "guardNumber": "EMP-1",
            "address": "Block 4",
            "country": "Kuwait",
            "state": "Hawalli",
            "city": "Salmiya",
            "countryId": "c-1",
            "stateId": "st-1",
            "cityId": "ci-1",
            "presentAddress": ["fullAddress": "Block 4", "country": "Kuwait", "state": "Hawalli", "city": "Salmiya"],
            "presentAddressCountryId": "c-1",
            "presentAddressStateId": "st-1",
            "presentAddressCityId": "ci-1",
            "nationality": "n-1",
            "civilId": "123456789012",
            "civilIdExpiryDate": "2027-01-31",
            "qualification": "Diploma",
            "experience": 4,
            "siteManagementId": "s-1",
            "leavePolicyId": "lp-1",
            "weekOffDays": [5, 6],
            "assetReturnEnabled": true,
            "notes": "Night shifts",
            "profileImage": "profile/sara.jpg",
            "guardDocument": [
                ["path": "document/civil.pdf", "fileUrl": "document/civil.pdf", "name": "civil.pdf", "size": 2048, "type": "application/pdf"],
            ],
        ])
    }

    @Test("a change names the employee, clears what was taken out, and lists removed documents")
    func update() async throws {
        let (repository, transport) = try makeRepository(["/api/gaurd/update-guard": try Fixture.encrypted(ok)])
        let draft = EmployeeDraft(
            name: "Sara",
            mobile: "+965 55512345",
            password: "ignored",
            employeeNumber: "EMP-1",
            passportNumber: "P1234567",
            passportExpiry: "2030-05-01",
            drivingLicenceExpiry: "2029-01-01",
            removedDocumentIDs: ["d-1"]
        )

        try await repository.updateEmployee(id: "u-1", draft)

        let sent = try transport.onlyRequest()
        #expect(sent.httpMethod == "PUT")
        guard case .object(let body) = try Fixture.decryptedBody(of: sent) else {
            Issue.record("The body is not an object.")
            return
        }
        #expect(body["guardId"] == "u-1")
        #expect(body["password"] == nil)
        #expect(body["guardNumber"] == "EMP-1")
        #expect(body["civilId"] == .null)
        #expect(body["civilIdExpiryDate"] == .null)
        #expect(body["passportNumber"] == "P1234567")
        #expect(body["passportExpiryDate"] == "2030-05-01")
        #expect(body["drivingLicence"] == .null)
        #expect(body["drivingLicenceExpiryDate"] == .null)
        #expect(body["removeDocument"] == ["d-1"])
        #expect(body["guardDocument"] == nil)
        #expect(body["profileImage"] == nil)
        #expect(body["stateId"] == nil)
        #expect(body["experience"] == nil)
    }

    @Test("a new employee leaves out a civil ID, passport or licence that is empty, and removed documents")
    func createLeavesOutEmpty() throws {
        let body = EmployeeDraft(password: "Secret#12", removedDocumentIDs: ["d-1"]).body(employeeID: nil)
        guard case .object(let object) = body else {
            Issue.record("The body is not an object.")
            return
        }
        #expect(object["civilId"] == nil)
        #expect(object["passportNumber"] == nil)
        #expect(object["drivingLicence"] == nil)
        #expect(object["removeDocument"] == nil)
        #expect(object["guardNumber"] == nil)
        #expect(object["password"] == "Secret#12")
    }

    @Test("deleting, switching and the document reminder name the employee")
    func actions() async throws {
        let (repository, transport) = try makeRepository([
            "/api/gaurd/delete-guard": try Fixture.encrypted(ok),
            "/api/gaurd/guard-status": try Fixture.encrypted(ok),
            "/api/gaurd/send-manual-notification": try Fixture.encrypted(ok),
        ])

        try await repository.deleteEmployee(id: "u-1")
        try await repository.toggleEmployeeStatus(id: "u-1")
        try await repository.sendDocumentNotification(employeeID: "u-1")

        let sent = transport.requests
        #expect(sent.map(\.httpMethod) == ["DELETE", "PATCH", "POST"])
        #expect(sent[0].queryItems == ["guardId": "u-1"])
        #expect(sent[1].queryItems == ["guardId": "u-1"])
        #expect(try Fixture.decryptedBody(of: sent[2]) == ["guardId": "u-1"])
    }

    @Test("the types list, add, rename, switch and delete")
    func types() async throws {
        let (repository, transport) = try makeRepository([
            "/api/gaurd/get-guard-types": try Fixture.encrypted(#"{"data":[{"_id":"t-1","title":" Night guard ","isActive":"2"},{"title":"No id"}],"meta":{"total":1}}"#),
            "/api/gaurd/add-guard-type": try Fixture.encrypted(ok),
            "/api/gaurd/update-guard-type": try Fixture.encrypted(ok),
            "/api/gaurd/active-guard-types": try Fixture.encrypted(ok),
            "/api/gaurd/delete-guard-type": try Fixture.encrypted(ok),
        ])

        let page = try await repository.employeeTypes(EmployeeTypeQuery(search: "night", activeStatus: 2), page: 1, limit: 10)
        try await repository.createEmployeeType(title: "Day guard")
        try await repository.updateEmployeeType(EmployeeType(id: "t-1", title: "Night guard", isActive: 2), title: "Night guards")
        try await repository.toggleEmployeeTypeStatus(id: "t-1")
        try await repository.deleteEmployeeType(id: "t-1")

        #expect(page.total == 1)
        #expect(page.types.map(\.displayTitle) == ["Night guard"])
        #expect(page.types.first?.isActiveStatus == false)
        let sent = transport.requests
        #expect(sent.map(\.httpMethod) == ["GET", "POST", "PUT", "PATCH", "DELETE"])
        #expect(sent[0].queryItems == ["isPermission": "true", "page": "1", "limit": "10", "search": "night", "isActive": "2"])
        #expect(try Fixture.decryptedBody(of: sent[1]) == ["title": "Day guard"])
        #expect(try Fixture.decryptedBody(of: sent[2]) == ["_id": "t-1", "title": "Night guards", "isActive": 2])
        #expect(sent[3].queryItems == ["guardTypeId": "t-1"])
        #expect(try Fixture.decryptedBody(of: sent[4]) == ["_id": "t-1"])
    }

    @Test("every type of a status is asked for with page and limit 0")
    func allTypes() async throws {
        let (repository, transport) = try makeRepository([
            "/api/gaurd/get-guard-types": try Fixture.encrypted(#"{"data":[{"_id":"t-1","title":"Night guard","isActive":1}]}"#),
        ])

        let types = try await repository.allEmployeeTypes(activeStatus: 1)

        #expect(types.map(\.id) == ["t-1"])
        #expect(try transport.onlyRequest().queryItems == ["isPermission": "true", "page": "0", "limit": "0", "isActive": "1"])
    }

    @Test("the form's sites, policies, states and cities are read with the server's own query names")
    func choices() async throws {
        let (repository, transport) = try makeRepository([
            "/api/site/site-list": try Fixture.encrypted(#"{"data":[{"_id":"s-1","name":"Tower A","email":"a@example.com","isActive":1},{"_id":"s-2","name":"Tower B","isActive":2}]}"#),
            "/api/company-leave-policy/company-get-leave-policies": try Fixture.encrypted(#"{"data":[{"_id":"lp-1","policyName":"Standard"}]}"#),
            "/api/countries/list-states": try Fixture.encrypted(#"{"data":[{"_id":"st-1","name":"Hawalli"}]}"#),
            "/api/countries/list-cities": try Fixture.encrypted(#"{"data":[{"_id":"ci-1","name":"Salmiya"},{"name":"No id"}]}"#),
        ])

        let sites = try await repository.sites()
        let policies = try await repository.leavePolicies()
        let states = try await repository.states(countryID: "c-1")
        let cities = try await repository.cities(stateID: "st-1")

        #expect(sites.map(\.isActiveSite) == [true, false])
        #expect(sites.first?.option == SiteOption(id: "s-1", name: "Tower A", email: "a@example.com"))
        #expect(policies == [LeavePolicyOption(id: "lp-1", policyName: "Standard")])
        #expect(states == [PlaceOption(id: "st-1", name: "Hawalli")])
        #expect(cities == [PlaceOption(id: "ci-1", name: "Salmiya")])
        let sent = transport.requests
        #expect(sent[0].queryItems == ["isPermission": "true"])
        #expect(sent[1].queryItems == [:])
        #expect(sent[2].queryItems == ["country_id": "c-1"])
        #expect(sent[3].queryItems == ["state_id": "st-1"])
    }

    @Test("the form defaults come as the bare settings document")
    func formDefaults() async throws {
        let (repository, _) = try makeRepository([
            "/api/setting/v2/get-setting": try Fixture.encrypted(#"{"_id":"set-1","guardAssetReturnEnabled":true}"#),
        ])

        let defaults = try await repository.formDefaults()

        #expect(defaults == EmployeeFormDefaults(assetReturnEnabled: true))
    }

    @Test("selfie reminders: a site's own choice wins over the company's")
    func selfieSettings() async throws {
        let answer = """
        {"data":{"companyDefaults":{"selfieReminderEnabled":true},
          "siteOverrides":[{"siteId":"s-1","selfieReminderEnabled":false},{"siteId":"s-2","selfieReminderEnabled":null},{"siteId":{"_id":"s-3"},"selfieReminderEnabled":true}]}}
        """
        let (repository, transport) = try makeRepository(["/api/setting/selfie-reminder": try Fixture.encrypted(answer)])

        let settings = try await repository.selfieReminderSettings(skipsPermission: true)
        _ = try await repository.selfieReminderSettings(skipsPermission: false)

        #expect(settings.isEnabled)
        #expect(settings.siteOverrides == ["s-1": false, "s-3": true])
        #expect(!settings.isEnabled(atSite: "s-1"))
        #expect(settings.isEnabled(atSite: "s-2"))
        #expect(settings.isEnabled(atSite: nil))
        #expect(transport.requests.map(\.queryItems) == [["isPermission": "true"], [:]])
    }

    @Test("a change of leave policy is checked, previewed and confirmed on the employee's path")
    func leavePolicyChange() async throws {
        let preview = """
        {"data":{"currentPolicyId":"lp-1","newPolicyId":"lp-2","newPolicyName":"Senior",
          "oldLeaveSummary":[{"leaveCode":"AL","leaveName":"Annual","allocated":"30","taken":4,"remaining":26}],
          "newLeaveSummary":[{"leaveCode":"AL","leaveName":"Annual","allocated":35,"taken":4,"remaining":31}],
          "newLeaveBalances":[{"leaveCode":"AL","leaveName":"Annual","leaveType":1,"allocatedDays":35},{"leaveCode":"SL","leaveName":"Sick","leaveType":"2","allocatedDays":10.5}]}}
        """
        let (repository, transport) = try makeRepository([
            "/api/gaurd/u-1/leave-policy/can-change": try Fixture.encrypted(#"{"data":{"canChange":false,"reason":"LEAVE_PENDING"}}"#),
            "/api/gaurd/u-1/leave-policy/change": try Fixture.encrypted(preview),
            "/api/gaurd/u-1/leave-policy/confirm": try Fixture.encrypted(ok),
        ])

        let check = try await repository.leavePolicyChangeCheck(employeeID: "u-1")
        let answer = try await repository.previewLeavePolicyChange(employeeID: "u-1", policyID: "lp-2")
        try await repository.confirmLeavePolicyChange(
            employeeID: "u-1",
            policyID: "lp-2",
            overrides: [LeaveBalanceOverride(leaveCode: "AL", allocatedDays: 35), LeaveBalanceOverride(leaveCode: "SL", allocatedDays: 10.5)]
        )

        #expect(check == LeavePolicyChangeCheck(canChange: false, reason: "LEAVE_PENDING"))
        #expect(answer.currentPolicyID == "lp-1")
        #expect(answer.newPolicyName == "Senior")
        #expect(answer.currentSummary == [LeaveSummaryItem(leaveCode: "AL", leaveName: "Annual", allocated: 30, taken: 4, remaining: 26)])
        #expect(answer.newSummary.first?.remaining == 31)
        #expect(answer.newBalances == [
            LeavePolicyNewBalance(leaveCode: "AL", leaveName: "Annual", leaveType: 1, allocatedDays: 35),
            LeavePolicyNewBalance(leaveCode: "SL", leaveName: "Sick", leaveType: 2, allocatedDays: 10.5),
        ])
        let sent = transport.requests
        #expect(sent.map(\.httpMethod) == ["GET", "PUT", "POST"])
        #expect(try Fixture.decryptedBody(of: sent[1]) == ["newPolicyId": "lp-2"])
        #expect(try Fixture.decryptedBody(of: sent[2]) == [
            "newPolicyId": "lp-2",
            "leaveBalanceOverrides": [
                ["leaveCode": "AL", "allocatedDays": 35],
                ["leaveCode": "SL", "allocatedDays": .double(10.5)],
            ],
        ])
    }
}

@Suite("Account passwords: what is sent")
struct AccountPasswordRepositoryTests {
    @Test("a reset names the account and sends both passwords")
    func reset() async throws {
        let (client, transport, _) = try Fixture.client(
            tokens: RepositoryFixture.tokens,
            handler: RepositoryFixture.server(["/api/user/auth/reset-user-password": try Fixture.encrypted(ok)])
        )
        let repository = LiveAccountPasswordRepository(client: client)

        try await repository.resetPassword(userID: "u-1", newPassword: "Secret#12", confirmation: "Secret#12")

        let sent = try transport.onlyRequest()
        #expect(sent.httpMethod == "POST")
        #expect(try Fixture.decryptedBody(of: sent) == [
            "userId": "u-1", "newPassword": "Secret#12", "confirmPassword": "Secret#12",
        ])
    }
}
