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

private func makeRepository(_ routes: [String: HTTPResponse]) throws -> (LiveComplaintRepository, StubTransport) {
    let (client, transport, _) = try Fixture.client(
        tokens: RepositoryFixture.tokens,
        handler: RepositoryFixture.server(routes)
    )
    return (LiveComplaintRepository(client: client), transport)
}

private let ok = #"{"message":"Done.","data":null}"#

/// `complainController.getComplain`: an approved complaint assigned to a role with two
/// members, its files beside the answer's; a complaint with a status written as text and
/// no review status; a row without id.
private let listRows = """
{"data":[
 {"_id":"c-1","complainNumber":"CMP-0001","complainType":1,"subject":"Broken gate","description":"The gate is broken",
  "priority":3,"status":1,"reviewStatus":1,"reply":"On it","createdAt":"2023-11-14T06:30:00.000Z",
  "assignType":4,"assignToRoleId":"r-1","assignToUserIds":["u-1",{"_id":"u-2"}],"assignedTo":"",
  "assignToRoleData":{"roleName":"Supervisors"},"assignToUsersData":[{"_id":"u-1","name":"Ali"},{"_id":"u-2","name":"Omar"}],
  "assignToSiteManagementData":{},"assignmentNotes":"Check it",
  "user":{"_id":"g-1","name":"Sara","email":"sara@x.com","mobile":"+965 5551","profileImage":"profile/s.jpg","userType":5},
  "documents":[{"_id":"d-1","name":"gate.jpg","fileUrl":"document/gate.jpg","fileType":"image/jpeg","fileSize":"2048","type":12}],
  "replyDocuments":[{"_id":"d-2","fileUrl":"document/fix.pdf"}],"canApprove":false},
 {"_id":"c-2","complainType":"3","subject":"Late relief","status":"in_progress","priority":9,"canApprove":"true"},
 {"subject":"No id"}
],"meta":{"total":12,"page":1,"limit":10}}
"""

/// `complainController.getComplainOneDetails`: an escalated complaint with its history.
private let details = """
{"message":"Fetched","data":{"_id":"c-1","complainType":2,"subject":"Water","status":0,"reviewStatus":2,
 "assignToSiteManagementId":"s-1","assignToSiteManagementData":{"name":"Tower A"},
 "canReply":true,"canReassign":true,"companyViewOnly":false,"canApprove":true,
 "history":[
  {"actionBy":{"user":"g-1","userType":6,"name":"Tower A"},"actionAssign":{"name":"Supervisors (Role)"},
   "fromStatus":null,"toStatus":0,"action":"COMPLAINT_CREATED","createdAt":"2023-11-14T06:30:00.000Z"},
  {"actionBy":{"user":"c-9","name":"Owner"},"fromStatus":0,"toStatus":2,"action":"STATUS_CHANGED"}
 ]}}
"""

@Suite("Complaints: what is sent and read")
struct ComplaintRepositoryTests {
    @Test("the list sends the filters and reads each complaint leniently")
    func list() async throws {
        let (repository, transport) = try makeRepository(["/api/complain/get-complain": try Fixture.encrypted(listRows)])
        let query = ComplaintListQuery(
            search: "gate",
            status: .inProgress,
            siteID: "s-1",
            kind: .siteManagement,
            creatorUserType: 6,
            listScope: nil,
            fromDate: "2023-11-01",
            toDate: "2023-11-14"
        )

        let page = try await repository.complaints(query, page: 2, limit: 10)

        #expect(try transport.onlyRequest().queryItems == [
            "page": "2", "limit": "10", "search": "gate", "status": "1", "siteId": "s-1", "complainType": "2",
            "creatorUserType": "6", "fromDate": "2023-11-01", "toDate": "2023-11-14",
        ])
        #expect(page.total == 12)
        #expect(page.complaints.map(\.id) == ["c-1", "c-2"])
        let first = page.complaints[0]
        #expect(first.kind == .employee)
        #expect(first.status == .inProgress && first.reviewStatus == .approved)
        #expect(first.priority == 3)
        #expect(first.assignType == .role)
        #expect(first.assignToUserIDs == ["u-1", "u-2"])
        #expect(first.assignToRole?.roleName == "Supervisors")
        #expect(first.assignToUsers.map(\.name) == ["Ali", "Omar"])
        #expect(first.user?.profileImage == "profile/s.jpg")
        #expect(first.documents.first?.fileURL == "document/gate.jpg")
        #expect(first.documents.first?.fileSize == 2048)
        #expect(first.replyDocuments.first?.id == "d-2")
        #expect(first.assignmentNotes == "Check it")
        let second = page.complaints[1]
        #expect(second.kind == .siteSupervisor)
        #expect(second.status == .inProgress)
        #expect(second.reviewStatus == nil)
        #expect(second.canApprove)
    }

    @Test("a site supervisor's own list sends the scope; an empty query sends the page only")
    func scopeAndEmptyQuery() async throws {
        let (repository, transport) = try makeRepository(["/api/complain/get-complain": try Fixture.encrypted(#"{"data":[]}"#)])

        _ = try await repository.complaints(ComplaintListQuery(search: "", siteID: ""), page: 1, limit: 10)
        _ = try await repository.complaints(ComplaintListQuery(kind: .siteSupervisor, listScope: "own"), page: 1, limit: 10)

        let sent = transport.requests.map(\.queryItems)
        #expect(sent[0] == ["page": "1", "limit": "10"])
        #expect(sent[1] == ["page": "1", "limit": "10", "complainType": "3", "listScope": "own"])
    }

    @Test("the details read the history, the assignment and the server's decisions")
    func detailsCall() async throws {
        let (repository, transport) = try makeRepository(["/api/complain/get-complain-one-details": try Fixture.encrypted(details)])

        let complaint = try await repository.complaint(id: "c-1")

        #expect(try transport.onlyRequest().queryItems == ["complainId": "c-1"])
        #expect(complaint.kind == .siteManagement)
        #expect(complaint.reviewStatus == .escalated)
        #expect(complaint.assignToSiteManagement?.name == "Tower A")
        #expect(complaint.canReply && complaint.canReassign && complaint.canApprove && !complaint.companyViewOnly)
        #expect(complaint.history == [
            ComplaintHistoryEntry(
                action: "COMPLAINT_CREATED",
                actorName: "Tower A",
                assigneeName: "Supervisors (Role)",
                toStatus: 0,
                createdAt: Date(timeIntervalSince1970: 1_699_943_400)
            ),
            ComplaintHistoryEntry(action: "STATUS_CHANGED", actorName: "Owner", fromStatus: 0, toStatus: 2),
        ])
    }

    @Test("a new complaint sends the role, the priority and the files; a change sends what to remove")
    func addAndUpdate() async throws {
        let (repository, transport) = try makeRepository([
            "/api/complain/add-complain": try Fixture.encrypted(ok),
            "/api/complain/update-complain": try Fixture.encrypted(ok),
        ])
        let file = TaskFileUpload(path: "document/a.jpg", name: "a.jpg", size: 10, type: "document")

        try await repository.addComplaint(ComplaintDraft(
            subject: "Gate",
            description: "Broken again",
            assignToRoleID: "r-1",
            priority: 4,
            newDocuments: [file]
        ))
        try await repository.updateComplaint(ComplaintDraft(
            complaintID: "c-1",
            subject: "Gate",
            description: "Broken again",
            assignToRoleID: "r-1",
            priority: 2,
            removedDocumentIDs: ["d-1"]
        ))

        let added = try #require(transport.requests(to: "/add-complain").first)
        #expect(added.httpMethod == "POST")
        #expect(try Fixture.decryptedBody(of: added) == [
            "subject": "Gate",
            "description": "Broken again",
            "assignToRoleId": "r-1",
            "priority": 4,
            "complainDocument": [["path": "document/a.jpg", "fileUrl": "document/a.jpg", "name": "a.jpg", "size": 10, "type": "document"]],
        ])
        let updated = try #require(transport.requests(to: "/update-complain").first)
        #expect(updated.httpMethod == "PUT")
        #expect(try Fixture.decryptedBody(of: updated) == [
            "complainId": "c-1",
            "subject": "Gate",
            "description": "Broken again",
            "assignToRoleId": "r-1",
            "priority": 2,
            "complainDocument": [],
            "removecomplainDocument": ["d-1"],
        ])
    }

    @Test("the answer sends the status number, the reply and the files")
    func reply() async throws {
        let (repository, transport) = try makeRepository(["/api/complain/update-complain-status": try Fixture.encrypted(ok)])

        try await repository.reply(ComplaintReplyDraft(
            complaintID: "c-1",
            status: .resolved,
            reply: "Fixed",
            removedDocumentIDs: ["d-2"]
        ))

        let sent = try transport.onlyRequest()
        #expect(sent.httpMethod == "PUT")
        #expect(try Fixture.decryptedBody(of: sent) == [
            "complainId": "c-1", "status": 2, "reply": "Fixed", "replyDocument": [], "removereplyDocument": ["d-2"],
        ])
    }

    @Test("approval leaves out an empty assignee, notes and members; reassignment sends them")
    func approveAndReassign() async throws {
        let (repository, transport) = try makeRepository([
            "/api/complain/approve-complain": try Fixture.encrypted(ok),
            "/api/complain/reassign-complain": try Fixture.encrypted(ok),
        ])

        try await repository.approve(ComplaintAssignment(complaintID: "c-1", assignType: .siteManagement, assignTo: "", notes: ""))
        try await repository.reassign(ComplaintAssignment(
            complaintID: "c-1",
            assignType: .role,
            assignTo: "r-1",
            notes: "Urgent",
            memberIDs: ["u-1"]
        ))

        let approved = try #require(transport.requests(to: "/approve-complain").first)
        #expect(approved.httpMethod == "PUT")
        #expect(try Fixture.decryptedBody(of: approved) == ["complainId": "c-1", "assignType": 6])
        let reassigned = try #require(transport.requests(to: "/reassign-complain").first)
        #expect(try Fixture.decryptedBody(of: reassigned) == [
            "complainId": "c-1", "assignType": 4, "assignTo": "r-1", "assignmentNotes": "Urgent", "assignToUserIds": ["u-1"],
        ])
    }

    @Test("a deletion names the complaint in the query")
    func delete() async throws {
        let (repository, transport) = try makeRepository(["/api/complain/delete-complain": try Fixture.encrypted(ok)])

        try await repository.deleteComplaint(id: "c-1")

        let sent = try transport.onlyRequest()
        #expect(sent.httpMethod == "DELETE")
        #expect(sent.queryItems == ["complainId": "c-1"])
        #expect(sent.httpBody == nil)
    }

    @Test("a guard's site stands for its own list; a site supervisor's sites are listed")
    func siteOptions() async throws {
        let guardSite = #"{"data":{"_id":"s-1","name":"Tower A","supervisors":[{"_id":"ss-1","name":"Ali"}]}}"#
        let (repository, transport) = try makeRepository(["/api/common/guard-default-site": try Fixture.encrypted(guardSite)])

        let options = try await repository.siteOptions(complaintID: "c-1")

        #expect(try transport.onlyRequest().queryItems == ["complainId": "c-1"])
        #expect(options.sites == [ComplaintAssignee(id: "s-1", name: "Tower A")])
        #expect(options.supervisors == [ComplaintAssignee(id: "ss-1", name: "Ali")])

        let listed = #"{"data":{"_id":"s-1","name":"Tower A","sites":[{"_id":"s-1","name":"Tower A"},{"_id":"s-2","name":"Tower B"}]}}"#
        let (other, _) = try makeRepository(["/api/common/guard-default-site": try Fixture.encrypted(listed)])
        #expect(try await other.siteOptions(complaintID: "c-2").sites.map(\.id) == ["s-1", "s-2"])
    }

    @Test("the roles and members name the complaint module; a missing permission flag counts as granted")
    func rolesAndMembers() async throws {
        let roles = #"{"data":[{"_id":"r-1","roleName":"Supervisors"},{"_id":"r-2","roleName":"Clerks","hasComplainPermission":false},{"roleName":"No id"}]}"#
        let members = #"{"data":[{"_id":"u-1","name":"Ali","email":"ali@x.com"}]}"#
        let (repository, transport) = try makeRepository([
            "/api/common/roles-list": try Fixture.encrypted(roles),
            "/api/common/role-users": try Fixture.encrypted(members),
        ])

        let found = try await repository.roles()
        let people = try await repository.members(roleID: "r-1")

        #expect(found == [
            AssignableRole(id: "r-1", roleName: "Supervisors"),
            AssignableRole(id: "r-2", roleName: "Clerks", hasComplaintPermission: false),
        ])
        #expect(people == [RoleMember(id: "u-1", name: "Ali", email: "ali@x.com")])
        #expect(transport.requests(to: "/roles-list").first?.queryItems == ["module": "complain"])
        #expect(transport.requests(to: "/role-users").first?.queryItems == ["roleId": "r-1", "module": "complain"])
    }

    @Test("the export sends the filters and the format, without paging")
    func export() async throws {
        let file = HTTPResponse(statusCode: 200, headers: ["Content-Type": "application/pdf"], body: Data("pdf".utf8))
        let (repository, transport) = try makeRepository(["/api/complain/export-complain": file])

        let data = try await repository.exportComplaints(ComplaintListQuery(status: .pending, kind: .employee), format: .pdf)

        #expect(data == Data("pdf".utf8))
        #expect(try transport.onlyRequest().queryItems == ["status": "0", "complainType": "1", "exportType": "2"])
    }
}
