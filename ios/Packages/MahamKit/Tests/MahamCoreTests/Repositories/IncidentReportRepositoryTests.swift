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

private func makeRepository(_ routes: [String: HTTPResponse]) throws -> (LiveIncidentReportRepository, StubTransport) {
    let (client, transport, _) = try Fixture.client(
        tokens: RepositoryFixture.tokens,
        handler: RepositoryFixture.server(routes)
    )
    return (LiveIncidentReportRepository(client: client), transport)
}

private let ok = #"{"message":"Done.","data":null}"#

/// `incidentReportController.listIncidentReports`: a guard's report with populated people
/// and type, the answers of both sides with their embedded files, an assignment to a role;
/// a report named by ids only; a row without id.
private let listRows = """
{"data":[
 {"_id":"ir-1","subject":"Fire alarm","description":"Alarm went off at night","incidentDate":"2023-11-14T01:00:00.000Z",
  "status":"underInvestigation","siteStatus":"pending","createdAt":"2023-11-14T06:30:00.000Z","createdByType":5,
  "incidentTypeId":{"_id":"t-1","title":{"en":"Fire","ar":"حريق","HI":"आग"},"isActive":1},
  "guardId":{"_id":"g-1","name":"Sara"},"siteManagementId":{"_id":"s-1","name":"Tower A"},"siteId":{"_id":"s-1","name":"Tower A"},
  "siteSupervisorId":{"_id":"ss-1","name":"Omar"},"companyId":{"_id":"c-1","name":"Maham"},
  "address":{"fullAddress":"Gulf Road, Kuwait City"},"location":{"type":"Point","coordinates":[47.9776,29.3763]},
  "document":[{"_id":"d-1","name":"alarm.jpg","fileUrl":"document/alarm.jpg","fileType":"document","fileSize":"10"}],
  "companyResponse":[{"action":"underInvestigation","response":"Checking","document":[{"name":"note.pdf","type":"document","fileUrl":"document/note.pdf","size":"20"}],
    "createdAt":"2023-11-14T08:00:00.000Z","updatedAt":"2023-11-14T08:00:00.000Z"}],
  "siteResponse":[],
  "assignType":4,"assignedTo":["u-1"],"assignedToRoleId":"r-1",
  "assignedToRoleData":{"_id":"r-1","roleName":"Supervisors"},"assignedToUsers":[{"_id":"u-1","name":"Ali"},{"_id":"u-2","name":""}]},
 {"_id":"ir-2","subject":"Theft","incidentDate":null,"incidentTypeId":"t-2","guardId":"g-2","siteId":null,"assignedToRoleData":null},
 {"subject":"No id"}
],"meta":{"total":3,"page":1,"limit":10}}
"""

@Suite("Incident reports: what is sent and read")
struct IncidentReportRepositoryTests {
    @Test("the list sends the kind and the filters, and reads each report leniently")
    func list() async throws {
        let (repository, transport) = try makeRepository(["/api/incident-report/list-incident-reports": try Fixture.encrypted(listRows)])
        let query = IncidentReportQuery(
            reportType: 5,
            search: "fire",
            status: .underInvestigation,
            siteID: "",
            employeeID: "g-1",
            fromDate: "2023-11-01",
            toDate: "2023-11-14"
        )

        let page = try await repository.reports(query, page: 1, limit: 10)

        #expect(try transport.onlyRequest().queryItems == [
            "page": "1", "limit": "10", "reportType": "5", "search": "fire", "status": "underInvestigation",
            "guardId": "g-1", "fromDate": "2023-11-01", "toDate": "2023-11-14",
        ])
        #expect(page.total == 3)
        #expect(page.reports.map(\.id) == ["ir-1", "ir-2"])
        let first = page.reports[0]
        #expect(first.incidentType?.titles == ["en": "Fire", "ar": "حريق", "hi": "आग"])
        #expect(first.employee == IncidentParty(id: "g-1", name: "Sara"))
        #expect(first.site == IncidentParty(id: "s-1", name: "Tower A"))
        #expect(first.siteSupervisors == [IncidentParty(id: "ss-1", name: "Omar")])
        #expect(first.address?.fullAddress == "Gulf Road, Kuwait City")
        #expect(first.location == GeoPoint(longitude: 47.9776, latitude: 29.3763))
        #expect(first.documents.first?.fileURL == "document/alarm.jpg")
        let answer = try #require(first.companyResponses.first)
        #expect(answer.action == "underInvestigation")
        #expect(answer.documents == [TaskDocument(name: "note.pdf", fileURL: "document/note.pdf", fileType: "document", fileSize: 20)])
        #expect(first.createdByType == 5)
        #expect(first.assignType == 4)
        #expect(first.assignedRoleName == "Supervisors")
        #expect(first.assignedUserNames == ["Ali"])
        #expect(first.assignedUserIDs == ["u-1"])
        #expect(first.assignedRoleID == "r-1")
        #expect(first.incidentDate == Date(timeIntervalSince1970: 1_699_923_600))
        let second = page.reports[1]
        #expect(second.incidentDate == nil)
        #expect(second.incidentType == IncidentType(id: "t-2"))
        #expect(second.employee == IncidentParty(id: "g-2"))
        #expect(second.site == nil)
        #expect(second.assignedRoleName == nil)
    }

    @Test("a guard's list sends the page only")
    func guardList() async throws {
        let (repository, transport) = try makeRepository(["/api/incident-report/list-incident-reports": try Fixture.encrypted(#"{"data":[]}"#)])

        _ = try await repository.reports(IncidentReportQuery(), page: 1, limit: 10)

        #expect(try transport.onlyRequest().queryItems == ["page": "1", "limit": "10"])
    }

    @Test("one report is read from the detail call")
    func detail() async throws {
        let one = #"{"data":{"_id":"ir-1","subject":"Fire","status":"close","siteResponse":[{"action":"close","response":"Done"}]}}"#
        let (repository, transport) = try makeRepository(["/api/incident-report/get-incident-report-details": try Fixture.encrypted(one)])

        let report = try await repository.report(id: "ir-1")

        #expect(try transport.onlyRequest().queryItems == ["incidentReportId": "ir-1"])
        #expect(report.status == "close")
        #expect(report.siteResponses == [IncidentResponseEntry(action: "close", response: "Done")])
    }

    @Test("the details read the incident's moment, or none for a report written before the server kept it")
    func detailIncidentDate() async throws {
        let dated = #"{"data":{"_id":"ir-1","incidentDate":"2023-11-14T01:00:00.000Z","createdAt":"2023-11-14T06:30:00.000Z"}}"#
        let (repository, _) = try makeRepository(["/api/incident-report/get-incident-report-details": try Fixture.encrypted(dated)])
        #expect(try await repository.report(id: "ir-1").incidentDate == Date(timeIntervalSince1970: 1_699_923_600))

        let older = #"{"data":{"_id":"ir-2","incidentDate":null,"createdAt":"2023-11-14T06:30:00.000Z"}}"#
        let (olderRepository, _) = try makeRepository(["/api/incident-report/get-incident-report-details": try Fixture.encrypted(older)])
        let report = try await olderRepository.report(id: "ir-2")
        #expect(report.incidentDate == nil)
        #expect(report.createdAt == Date(timeIntervalSince1970: 1_699_943_400))
    }

    @Test("a new report sends the moment in UTC, the place, the files and the empty answers")
    func add() async throws {
        let (repository, transport) = try makeRepository(["/api/incident-report/add-incident-report": try Fixture.encrypted(ok)])
        let draft = IncidentReportDraft(
            incidentTypeID: "t-1",
            subject: "Fire alarm",
            description: "Alarm went off at night",
            incidentDate: Date(timeIntervalSince1970: 1_699_923_600),
            documents: [IncidentFile(path: "document/a.jpg", name: "a.jpg", size: 10, type: "document")],
            address: Address(fullAddress: "Gulf Road", displayAddress: "Gulf Road", country: "Kuwait"),
            latitude: "29.3763",
            longitude: "47.9776",
            siteID: "s-1"
        )

        try await repository.addReport(draft)

        let sent = try transport.onlyRequest()
        #expect(sent.httpMethod == "POST")
        #expect(try Fixture.decryptedBody(of: sent) == [
            "incidentTypeId": "t-1",
            "subject": "Fire alarm",
            "description": "Alarm went off at night",
            "incidentDate": "2023-11-14T01:00:00.000Z",
            "document": [["path": "document/a.jpg", "fileUrl": "document/a.jpg", "name": "a.jpg", "size": 10, "type": "document"]],
            "address": ["fullAddress": "Gulf Road", "displayAddress": "Gulf Road", "country": "Kuwait"],
            "latitude": "29.3763",
            "longitude": "47.9776",
            "siteId": "s-1",
            "siteResponse": [:],
            "companyResponse": [:],
        ])
    }

    @Test("a change names the report and sends the files to keep and the ones taken out")
    func update() async throws {
        let (repository, transport) = try makeRepository(["/api/incident-report/update-incident-report": try Fixture.encrypted(ok)])
        let draft = IncidentReportDraft(
            reportID: "ir-1",
            incidentTypeID: "t-1",
            subject: "Fire alarm",
            description: "Alarm went off at night",
            incidentDate: Date(timeIntervalSince1970: 1_699_923_600),
            documents: [IncidentFile(path: "document/kept.jpg", name: "kept.jpg", size: 0)],
            removedDocumentIDs: ["d-2"]
        )

        try await repository.updateReport(draft)

        let sent = try transport.onlyRequest()
        #expect(sent.httpMethod == "PUT")
        #expect(try Fixture.decryptedBody(of: sent) == [
            "incidentReportId": "ir-1",
            "incidentTypeId": "t-1",
            "subject": "Fire alarm",
            "description": "Alarm went off at night",
            "incidentDate": "2023-11-14T01:00:00.000Z",
            "document": [["path": "document/kept.jpg", "fileUrl": "document/kept.jpg", "name": "kept.jpg", "size": 0]],
            "removeDocument": ["d-2"],
            "siteResponse": [:],
            "companyResponse": [:],
        ])
    }

    @Test("a deletion sends the report in the body")
    func delete() async throws {
        let (repository, transport) = try makeRepository(["/api/incident-report/delete-incident-report": try Fixture.encrypted(ok)])

        try await repository.deleteReport(id: "ir-1")

        let sent = try transport.onlyRequest()
        #expect(sent.httpMethod == "DELETE")
        #expect(try Fixture.decryptedBody(of: sent) == ["incidentReportId": "ir-1"])
    }

    @Test("the two sides' answers go to their own calls; files are left out when there are none")
    func responses() async throws {
        let (repository, transport) = try makeRepository([
            "/api/incident-report/add-company-incident-response": try Fixture.encrypted(ok),
            "/api/incident-report/add-site-incident-response": try Fixture.encrypted(ok),
        ])

        try await repository.addCompanyResponse(IncidentResponseDraft(reportID: "ir-1", action: .close, response: "Closed"))
        try await repository.addSiteResponse(IncidentResponseDraft(
            reportID: "ir-1",
            action: .underInvestigation,
            response: "Looking",
            documents: [IncidentFile(path: "document/n.pdf", name: "n.pdf", size: 5, type: "document", thumbnail: "")]
        ))

        let company = try #require(transport.requests(to: "/add-company-incident-response").first)
        #expect(try Fixture.decryptedBody(of: company) == ["incidentReportId": "ir-1", "action": "close", "response": "Closed"])
        let site = try #require(transport.requests(to: "/add-site-incident-response").first)
        #expect(try Fixture.decryptedBody(of: site) == [
            "incidentReportId": "ir-1",
            "action": "underInvestigation",
            "response": "Looking",
            "document": [["path": "document/n.pdf", "fileUrl": "document/n.pdf", "name": "n.pdf", "size": 5, "type": "document"]],
        ])
    }

    @Test("an assignment to a role sends its code, id and members; to Site Management the site")
    func assign() async throws {
        let (repository, transport) = try makeRepository(["/api/incident-report/assign-incident-report": try Fixture.encrypted(ok)])

        try await repository.assign(IncidentAssignmentDraft(
            reportID: "ir-1",
            target: .role(roleID: "r-1", roleCode: "Supervisors", memberIDs: ["u-1", "u-2"]),
            notes: "Please check"
        ))
        try await repository.assign(IncidentAssignmentDraft(reportID: "ir-1", target: .siteManagement(siteID: "s-1")))

        let sent = transport.requests
        #expect(sent.count == 2)
        #expect(sent.allSatisfy { $0.httpMethod == "POST" && $0.value(forHTTPHeaderField: "env") == nil })
        #expect(try Fixture.decryptedBody(of: sent[0]) == [
            "incidentReportId": "ir-1",
            "assignType": 4,
            "roleCode": "Supervisors",
            "assignToRoleId": "r-1",
            "assignToUserIds": ["u-1", "u-2"],
            "assignmentNotes": "Please check",
        ])
        #expect(try Fixture.decryptedBody(of: sent[1]) == [
            "incidentReportId": "ir-1", "assignType": 6, "assignToSiteManagementId": "s-1",
        ])
    }

    @Test("the history reads the role name, the people and the step")
    func history() async throws {
        let entries = """
        {"data":[
         {"_id":"h-1","action":"ASSIGNED","assignedToRoleName":"Supervisors","assignmentNotes":"First",
          "assignedBy":{"user":"c-1","name":"Owner","userType":3},"assignedTo":[{"user":"u-1","name":"Ali"},{"user":"u-2"}],
          "createdAt":"2023-11-14T08:00:00.000Z"},
         {"_id":"h-2","roleCode":"Clerks","assignedToRoleName":"Ignored","action":"REASSIGNED","assignedBy":{"user":null}}
        ]}
        """
        let (repository, transport) = try makeRepository([
            "/api/incident-report/incident-assignment-history": try Fixture.encrypted(entries),
        ])

        let records = try await repository.assignmentHistory(reportID: "ir-1")

        #expect(try transport.onlyRequest().queryItems == ["incidentReportId": "ir-1"])
        #expect(records == [
            IncidentAssignmentRecord(
                id: "h-1",
                roleName: "Supervisors",
                action: "ASSIGNED",
                assigneeNames: ["Ali"],
                assignedByName: "Owner",
                notes: "First",
                createdAt: Date(timeIntervalSince1970: 1_699_948_800)
            ),
            IncidentAssignmentRecord(id: "h-2", roleName: "Clerks", action: "REASSIGNED"),
        ])
    }

    @Test("the active types, the roles of the incident module and the active sites")
    func choices() async throws {
        let types = #"{"data":[{"_id":"t-1","title":{"en":"Fire","ar":"حريق"}},{"_id":"t-2","title":"Theft"},{"title":"No id"}]}"#
        let roles = #"{"data":[{"_id":"r-1","roleName":"Supervisors","hasIncidentReportPermission":false}]}"#
        let sites = #"{"data":[{"_id":"s-1","name":"Tower A"}]}"#
        let (repository, transport) = try makeRepository([
            "/api/incident-types/active": try Fixture.encrypted(types),
            "/api/common/roles-list": try Fixture.encrypted(roles),
            "/api/common/role-users": try Fixture.encrypted(#"{"data":[]}"#),
            "/api/site/site-list": try Fixture.encrypted(sites),
        ])

        let foundTypes = try await repository.activeTypes()
        let foundRoles = try await repository.roles()
        _ = try await repository.members(roleID: "r-1")
        let foundSites = try await repository.activeSites()

        #expect(foundTypes.map(\.id) == ["t-1", "t-2"])
        #expect(foundTypes[0].name(for: "ar") == "حريق")
        #expect(foundTypes[0].name(for: "ur") == "Fire")
        #expect(foundTypes[1].name(for: "hi") == "Theft")
        #expect(foundRoles == [AssignableRole(id: "r-1", roleName: "Supervisors", hasIncidentPermission: false)])
        #expect(foundSites == [SiteOption(id: "s-1", name: "Tower A")])
        #expect(transport.requests(to: "/roles-list").first?.queryItems == ["module": "incident-reports"])
        #expect(transport.requests(to: "/role-users").first?.queryItems == ["roleId": "r-1", "module": "incident-reports"])
        #expect(transport.requests(to: "/site-list").first?.queryItems == ["isPermission": "true", "isActive": "1"])
    }

    @Test("the export always names the kind and sends the format")
    func export() async throws {
        let file = HTTPResponse(statusCode: 200, headers: ["Content-Type": "application/vnd.ms-excel"], body: Data("xlsx".utf8))
        let (repository, transport) = try makeRepository(["/api/incident-report/export-incident-reports": file])

        _ = try await repository.exportReports(IncidentReportQuery(reportType: 6, siteID: "s-1"), format: .excel)

        #expect(try transport.onlyRequest().queryItems == ["reportType": "6", "siteId": "s-1", "exportType": "1"])
    }

    @Test("an action is read without regard to case, spaces or dashes")
    func actionParsing() {
        #expect(IncidentAction(serverText: "Under Investigation") == .underInvestigation)
        #expect(IncidentAction(serverText: "under_investigation") == .underInvestigation)
        #expect(IncidentAction(serverText: "Closed") == .close)
        #expect(IncidentAction(serverText: "PENDING") == .pending)
        #expect(IncidentAction(serverText: "rejected") == nil)
        #expect(IncidentAction(serverText: nil) == nil)
    }
}
