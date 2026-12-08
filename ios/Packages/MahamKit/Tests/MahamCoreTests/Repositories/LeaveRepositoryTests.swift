import Foundation
import Testing
@testable import MahamCore

#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

private extension URLRequest {
    var leaveQuery: [String: String] {
        guard let url, let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems else {
            return [:]
        }
        return Dictionary(items.map { ($0.name, $0.value ?? "") }, uniquingKeysWith: { first, _ in first })
    }
}

private func makeRepository(_ routes: [String: HTTPResponse]) throws -> (LiveLeaveRepository, StubTransport) {
    let (client, transport, _) = try Fixture.client(
        tokens: RepositoryFixture.tokens,
        handler: RepositoryFixture.server(routes)
    )
    return (LiveLeaveRepository(client: client), transport)
}

private let ok = #"{"message":"Done.","data":null}"#

/// `leaveController.getLeaveList`: a guard's leave the company decided, and a cancelled
/// one with `approvedBy: {}` and an escalated site step.
private let leaveList = """
{"data":[
 {"_id":"l-1","leaveType":1,"createdAt":"2026-11-30T09:00:00.000Z",
  "leaveDate":[{"_id":"d1","date":"2026-12-01T21:00:00.000Z","durationType":1},{"date":"2026-12-02T21:00:00.000Z","durationType":"3"}],
  "totalDays":"1.5","reason":"Family function","status":2,"leaveCode":"CL","leaveName":"Casual Leave",
  "companyLeaveTypeId":"t-1","siteStatus":4,"companyStatus":2,"appliedByType":5,
  "siteActionBy":null,"companyActionBy":{"_id":"u-9","name":"Owner","userType":3},
  "appliedBy":{"_id":"g-1","name":"Ali","email":"ali@x.com"},
  "userId":{"_id":"g-1","name":"Ali","email":"ali@x.com","profileImage":"profile/a.jpg"},
  "approvedBy":{"_id":"u-9","name":"Owner"},"approvedAt":"2026-11-30T10:00:00.000Z",
  "isSalaryReleased":false,"isPolicyChanged":false,"siteName":" Tower A ",
  "documents":[{"_id":"doc-1","name":"note.pdf","fileUrl":"document/note.pdf","fileType":"document","fileSize":"20"}]},
 {"_id":"l-2","status":4,"isCancelled":true,"siteStatus":3,"companyStatus":3,"approvedBy":{},"leaveDate":[],"documents":[]}
],"meta":{"total":12,"page":1,"limit":10}}
"""

@Suite("Leave: reading the lists")
struct LeaveListRepositoryTests {
    @Test("the company list sends the search, the filters, the site and the workforce")
    func listQuery() async throws {
        let (repository, transport) = try makeRepository(["/api/leave/leave-list": try Fixture.encrypted(leaveList)])
        let query = LeaveListQuery(
            search: "ali",
            status: .pending,
            category: .compOff,
            fromDate: "2026-12-01",
            toDate: "2026-12-31",
            siteID: "site-1",
            workforce: .siteSupervisors
        )

        let page = try await repository.leaves(query, page: 2, limit: 10)

        let request = try transport.onlyRequest()
        #expect(request.httpMethod == "GET")
        #expect(request.leaveQuery == [
            "page": "2", "limit": "10", "search": "ali", "status": "1", "leaveType": "3",
            "startDate": "2026-12-01", "endDate": "2026-12-31", "siteId": "site-1", "assigneeUserType": "8",
        ])
        #expect(page.total == 12)
        #expect(page.records.map(\.id) == ["l-1", "l-2"])
    }

    @Test("an empty query sends the page only, and the site list has its own path")
    func siteList() async throws {
        let (repository, transport) = try makeRepository([
            "/api/leave/get-site-leave-list": try Fixture.encrypted(#"{"message":"No scheduling found","data":[]}"#),
        ])

        let page = try await repository.siteLeaves(LeaveListQuery(search: "", workforce: .employees), page: 1, limit: 10)

        #expect(page.records.isEmpty)
        #expect(try transport.onlyRequest().leaveQuery == ["page": "1", "limit": "10", "assigneeUserType": "5"])
    }

    @Test("a leave reads its steps apart from its status, its days, people, files and flags")
    func decoding() async throws {
        let (repository, _) = try makeRepository(["/api/leave/leave-list": try Fixture.encrypted(leaveList)])

        let records = try await repository.leaves(LeaveListQuery(), page: 1, limit: 10).records

        let first = records[0]
        #expect(first.category == .paid)
        #expect(first.status == .approved)
        #expect(first.siteStatus == .escalated)
        #expect(first.companyStatus == .approved)
        #expect(first.totalDays == 1.5)
        #expect(first.days.map(\.duration) == [.firstHalf, .fullDay])
        #expect(first.days.first?.date == ISO8601DateFormatter().date(from: "2026-12-01T21:00:00Z"))
        #expect(first.person?.profileImage == "profile/a.jpg")
        #expect(first.companyActionBy?.userType == 3)
        #expect(first.siteActionBy == nil)
        #expect(first.leaveTypeID == "t-1")
        #expect(first.leaveName == "Casual Leave")
        #expect(first.documents.first?.fileURL == "document/note.pdf")
        #expect(first.documents.first?.fileSize == 20)
        #expect(first.isCancelledLeave == false)

        let second = records[1]
        #expect(second.isCancelledLeave)
        #expect(second.approvedBy?.isSomebody == false)
        #expect(second.days.isEmpty)
    }

    @Test("the details read their files from document")
    func details() async throws {
        let answer = """
        {"data":{"_id":"l-1","status":1,"siteStatus":1,"companyStatus":1,
         "userId":{"_id":"ss-1","name":"Sami","userType":8},
         "document":[{"_id":"doc-2","fileUrl":"document/b.jpg"}],"documents":[{"_id":"doc-x"}],
         "editHistory":[]}}
        """
        let (repository, transport) = try makeRepository(["/api/leave/leave-details/l-1": try Fixture.encrypted(answer)])

        let record = try await repository.leave(id: "l-1")

        #expect(try transport.onlyRequest().httpMethod == "GET")
        #expect(record.person?.userType == 8)
        #expect(record.documents.map(\.id) == ["doc-2"])
    }

    @Test("the export sends the list's own filters with the format, and returns the file")
    func export() async throws {
        let file = Data("pdf".utf8)
        let (repository, transport) = try makeRepository(["/api/leave/export": HTTPResponse(statusCode: 200, body: file)])
        let query = LeaveListQuery(search: "ali", status: .cancelled, siteID: "site-1", workforce: .employees)

        let data = try await repository.exportLeaves(query, format: .pdf)

        #expect(data == file)
        #expect(try transport.onlyRequest().leaveQuery == [
            "search": "ali", "status": "4", "siteId": "site-1", "assigneeUserType": "5", "exportType": "2",
        ])
    }
}

@Suite("Leave: what is sent")
struct LeaveRequestBodyTests {
    @Test("a new leave on behalf sends the person, the policy type, the days, the reason and the files")
    func applyOnBehalf() async throws {
        let (repository, transport) = try makeRepository(["/api/leave/apply-leave": try Fixture.encrypted(ok)])
        let draft = LeaveDraft(
            assigneeID: "g-1",
            leaveTypeID: "t-1",
            leaveTypeNumber: 1,
            days: [LeaveDayDraft(day: "2026-12-02", duration: .firstHalf), LeaveDayDraft(day: "2026-12-03", duration: .fullDay)],
            reason: "Family function",
            attachments: [TaskFileUpload(path: "document/a.pdf", name: "a.pdf", size: 10, type: "application/pdf", thumbnail: "x")]
        )

        try await repository.saveLeave(draft)

        let request = try transport.onlyRequest()
        #expect(request.httpMethod == "POST")
        #expect(try Fixture.decryptedBody(of: request) == [
            "assigneeId": "g-1",
            "leaveType": 1,
            "companyLeaveTypeId": "t-1",
            "leaveDate": [["date": "2026-12-02", "durationType": 1], ["date": "2026-12-03", "durationType": 3]],
            "reason": "Family function",
            "attachments": [["path": "document/a.pdf", "fileUrl": "document/a.pdf", "name": "a.pdf", "size": 10, "type": "document"]],
        ])
    }

    @Test("a change of one's own leave sends its id and the files to delete, without a person")
    func editOwn() async throws {
        let (repository, transport) = try makeRepository(["/api/leave/apply-leave": try Fixture.encrypted(ok)])
        let draft = LeaveDraft(
            leaveID: "l-1",
            leaveTypeID: "t-2",
            leaveTypeNumber: 0,
            days: [LeaveDayDraft(day: "2026-12-05", duration: .secondHalf)],
            reason: "Moved",
            removedDocumentIDs: ["doc-1"]
        )

        try await repository.saveLeave(draft)

        #expect(try Fixture.decryptedBody(of: transport.onlyRequest()) == [
            "_id": "l-1",
            "leaveType": 0,
            "companyLeaveTypeId": "t-2",
            "leaveDate": [["date": "2026-12-05", "durationType": 2]],
            "reason": "Moved",
            "attachments": [],
            "removeAttachments": ["doc-1"],
        ])
    }

    @Test("an approval sends status 2; a rejection status 3 and its reason; a cancel no body")
    func decisions() async throws {
        let (repository, transport) = try makeRepository([
            "/api/leave/update-leave-status": try Fixture.encrypted(ok),
            "/api/leave/l-1/cancel": try Fixture.encrypted(ok),
        ])

        try await repository.decideLeave(id: "l-1", approve: true, rejectionReason: "ignored")
        try await repository.decideLeave(id: "l-1", approve: false, rejectionReason: "Short staffed")
        try await repository.cancelLeave(id: "l-1")

        let requests = transport.requests
        #expect(requests.count == 3)
        #expect(try Fixture.decryptedBody(of: requests[0]) == ["leaveId": "l-1", "status": 2])
        #expect(try Fixture.decryptedBody(of: requests[1]) == ["leaveId": "l-1", "status": 3, "rejectionReason": "Short staffed"])
        #expect(requests[2].httpMethod == "PUT")
        #expect(requests[2].httpBody == nil)
    }

    @Test("a decision on several leaves sends each with its status, and a rejection's trimmed reason")
    func bulkDecisions() async throws {
        let (repository, transport) = try makeRepository([
            "/api/leave/bulk-update-leave-status": try Fixture.encrypted(ok),
        ])

        try await repository.bulkDecideLeaves([
            LeaveBulkDecision(leaveID: "l-1", approve: true, rejectionReason: "ignored"),
            LeaveBulkDecision(leaveID: "l-2", approve: false, rejectionReason: "  Short staffed "),
        ])

        let requests = transport.requests
        #expect(requests.count == 1)
        #expect(requests[0].httpMethod == "POST")
        #expect(try Fixture.decryptedBody(of: requests[0]) == [
            "leaves": [
                ["leaveId": "l-1", "status": 2],
                ["leaveId": "l-2", "status": 3, "rejectionReason": "Short staffed"],
            ],
        ])
    }
}

@Suite("Leave: what the apply form looks up")
struct LeaveLookupRepositoryTests {
    @Test("balances read the assignment, every name of an amount, and make leave types")
    func balances() async throws {
        let answer = """
        {"data":{"assignment":{"_id":"a-1","policyId":"p-1","policyName":"Standard","leaveYearType":1,"effectiveFrom":"2026-04-01T00:00:00.000Z"},
         "leaveBalances":[
          {"companyLeaveTypeId":"t-1","leaveName":"Casual","leaveCode":"CL","leaveType":1,"allocatedDays":12,"takenDays":2.5,
           "remainingDays":9.5,"medicalDocumentRequired":true,"advanceNoticeRequired":true,
           "advanceNoticeDays":[{"leaveDays":3,"applyBeforeDays":7},{"leaveDays":"0.5","applyBeforeDays":"1"}]},
          {"leaveTypeId":"t-2","leaveName":"Unpaid","leaveCode":"UL","leaveType":0,"allowed":"5","consumed":1}
         ]}}
        """
        let (repository, transport) = try makeRepository(["/api/gaurd/g-1/leave-balances": try Fixture.encrypted(answer)])

        let balances = try await repository.balances(personID: "g-1")

        #expect(try transport.onlyRequest().leaveQuery == ["isPermission": "true"])
        #expect(balances.hasAssignment)
        #expect(balances.policyID == "p-1")
        #expect(balances.leaveYearType == 1)
        #expect(balances.effectiveFrom == ISO8601DateFormatter().date(from: "2026-04-01T00:00:00Z"))
        #expect(balances.balances.count == 2)
        #expect(balances.balances[0].remaining == 9.5)
        #expect(balances.balances[0].advanceNoticeDays == [
            LeaveNoticeRule(leaveDays: 3, applyBeforeDays: 7),
            LeaveNoticeRule(leaveDays: 0.5, applyBeforeDays: 1),
        ])
        #expect(balances.balances[1].remaining == 4)
        #expect(balances.leaveTypes.map(\.id) == ["t-1", "t-2"])
        #expect(balances.leaveTypes[0].medicalDocumentRequired)
        #expect(balances.leaveTypes[1].paidType == 0)
        #expect(balances.balance(forType: "t-2")?.leaveCode == "UL")
    }

    @Test("no assignment reads as no policy")
    func noAssignment() async throws {
        let (repository, _) = try makeRepository([
            "/api/gaurd/g-1/leave-balances": try Fixture.encrypted(#"{"data":{"assignment":null,"leaveBalances":[]}}"#),
        ])

        let balances = try await repository.balances(personID: "g-1")

        #expect(!balances.hasAssignment)
        #expect(balances.balances.isEmpty)
    }

    @Test("leave types send the policy, the person when there is one, and the permission flag")
    func leaveTypes() async throws {
        let answer = """
        {"data":[{"_id":"t-1","leaveName":"Sick","leaveCode":"SL","leaveType":1,"numberOfDaysPerYear":10,
          "medicalDocumentRequired":true,"advanceNoticeRequired":false,"advanceNoticeDays":[]},{"leaveName":"No id"}],
         "meta":{"total":1}}
        """
        let (repository, transport) = try makeRepository([
            "/api/company-leave-policy/company-get-leave-types": try Fixture.encrypted(answer),
        ])

        let types = try await repository.leaveTypes(policyID: "p-1", assigneeID: "g-1")
        _ = try await repository.leaveTypes(policyID: "p-1", assigneeID: nil)

        #expect(types == [LeaveTypeOption(id: "t-1", name: "Sick", code: "SL", paidType: 1, daysPerYear: 10, medicalDocumentRequired: true)])
        let requests = transport.requests
        #expect(requests[0].leaveQuery == ["policyId": "p-1", "assigneeId": "g-1", "isPermission": "true"])
        #expect(requests[1].leaveQuery == ["policyId": "p-1", "isPermission": "true"])
    }

    @Test("holidays come in one large page")
    func holidays() async throws {
        let answer = #"{"data":[{"_id":"h-1","title":"National Day","date":"2026-02-24T21:00:00.000Z"}]}"#
        let (repository, transport) = try makeRepository([
            "/api/holiday-setting/get-holiday-setting": try Fixture.encrypted(answer),
        ])

        let holidays = try await repository.holidays()

        #expect(holidays.map(\.title) == ["National Day"])
        #expect(try transport.onlyRequest().leaveQuery == ["page": "1", "limit": "500", "isPermission": "true"])
    }

    @Test("an employee's and a site supervisor's week offs, join date and policy")
    func profiles() async throws {
        let guardAnswer = """
        {"data":{"_id":"g-1","name":"Ali","leavePolicyId":"p-1",
         "guard":{"_id":"gd-1","weekOffDays":[5,"6"],"joinDate":"2026-01-10T00:00:00.000Z","leavePolicyId":"p-old"}}}
        """
        let supervisorAnswer = """
        {"data":{"_id":"ss-1","name":"Sami","supervisor":{"weekOffDays":[0],"joinDate":"2025-06-01T00:00:00.000Z"},
         "leavePolicy":{"_id":"p-2","policyName":"Supervisors"}}}
        """
        let (repository, transport) = try makeRepository([
            "/api/gaurd/get-guard": try Fixture.encrypted(guardAnswer),
            "/api/site-supervisor/get": try Fixture.encrypted(supervisorAnswer),
        ])

        let employee = try await repository.employeeProfile(id: "g-1")
        let supervisor = try await repository.siteSupervisorProfile(id: "ss-1")

        #expect(employee.weekOffDays == [5, 6])
        #expect(employee.leavePolicyID == "p-1")
        #expect(employee.joinDate == ISO8601DateFormatter().date(from: "2026-01-10T00:00:00Z"))
        #expect(supervisor.weekOffDays == [0])
        #expect(supervisor.leavePolicyID == "p-2")
        let requests = transport.requests
        #expect(requests[0].leaveQuery == ["guardId": "g-1", "isPermission": "true"])
        #expect(requests[1].leaveQuery == ["siteSupervisorId": "ss-1", "isPermission": "true"])
    }

    @Test("site supervisors come whole and active; an employee's schedules are the active ones at the user's sites")
    func peopleAndSchedules() async throws {
        let schedules = """
        {"data":[{"_id":"s-1","fromDate":"2026-12-01T00:00:00.000Z","toDate":"2026-12-31T00:00:00.000Z","isCancel":1},
         {"_id":"s-2","isCancel":2}]}
        """
        let (repository, transport) = try makeRepository([
            "/api/site-supervisor/list": try Fixture.encrypted(#"{"data":[{"_id":"ss-1","name":"Sami","email":"s@x.com"}]}"#),
            "/api/scheduling/assigned-schedules": try Fixture.encrypted(schedules),
        ])

        let supervisors = try await repository.siteSupervisors()
        let windows = try await repository.employeeSchedules(employeeID: "g-1")

        #expect(supervisors.map(\.label) == ["Sami (s@x.com)"])
        #expect(windows.map(\.isActive) == [true, false])
        let requests = transport.requests
        #expect(requests[0].leaveQuery == ["page": "0", "limit": "0", "isActive": "1", "isPermission": "true"])
        #expect(requests[1].leaveQuery == [
            "page": "1", "limit": "500", "isCancel": "1", "assigneeId": "g-1", "assigneeUserType": "5",
        ])
    }
}
