import Foundation
import Testing
@testable import MahamCore

#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

private extension URLRequest {
    var approvalQuery: [String: String] {
        guard let url, let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems else {
            return [:]
        }
        return Dictionary(items.map { ($0.name, $0.value ?? "") }, uniquingKeysWith: { first, _ in first })
    }
}

private func makeRepository(_ routes: [String: HTTPResponse]) throws -> (LiveAttendanceApprovalRepository, StubTransport) {
    let (client, transport, _) = try Fixture.client(
        tokens: RepositoryFixture.tokens,
        handler: RepositoryFixture.server(routes)
    )
    return (LiveAttendanceApprovalRepository(client: client), transport)
}

private let ok = #"{"message":"Done.","data":null}"#

/// A late check-in rejected with a penalty at the company step, and a row without an id
/// that is dropped.
private let approvalRows = """
{"data":[
 {"_id":"ap-1","attendanceId":"att-1","guardId":"g-1","schedulingId":"sch-1","type":1,"siteStatus":2,
  "companyStatus":3,"scheduledTime":"2023-11-14T05:00:00.000Z","actualTime":"2023-11-14T05:25:00.000Z",
  "graceMinutes":"10","minutesDeviation":25,"rejectionReason":"Late again","rejectionActionType":3,
  "penaltyAmount":"2.5","penaltyRevoked":false,"createdAt":"2023-11-14T05:26:00.000Z",
  "guard":{"_id":"g-1","name":"Ali","email":"ali@example.com","profileImage":"p.jpg","userType":5},
  "attendance":{"checkIn":"2023-11-14T05:25:00.000Z","checkOut":null},
  "isDayFinalAttendanceAction":true,"hasPreviousDayFinalAction":false},
 {"type":2}
],"meta":{"total":12,"page":1,"limit":10}}
"""

@Suite("Attendance approval and manual entry: what is sent and read")
struct AttendanceApprovalRepositoryTests {
    @Test("the company's list sends the company step as status and the site step as siteStatus")
    func companyList() async throws {
        let (repository, transport) = try makeRepository(["/api/attendance/approval/list": try Fixture.encrypted(approvalRows)])
        let query = AttendanceApprovalQuery(
            workforce: .siteSupervisors,
            search: "  ali ",
            type: .lateCheckIn,
            siteStatus: .approved,
            companyStatus: .pending,
            fromDate: "2023-11-01",
            toDate: "2023-11-14"
        )

        let page = try await repository.approvals(query, page: 2, limit: 10)

        #expect(try transport.onlyRequest().approvalQuery == [
            "page": "2", "limit": "10", "assigneeUserType": "8", "search": "ali", "type": "1",
            "status": "1", "siteStatus": "2", "fromDate": "2023-11-01", "toDate": "2023-11-14",
        ])
        #expect(page.total == 12)
        let approval = try #require(page.approvals.first)
        #expect(page.approvals.count == 1)
        #expect(approval.graceMinutes == 10)
        #expect(approval.penaltyAmount == 2.5)
        #expect(approval.person?.email == "ali@example.com")
        #expect(approval.person?.accountType == .guard)
        #expect(approval.checkIn != nil)
        #expect(approval.checkOut == nil)
        #expect(approval.isDayFinalAttendanceAction == true)
    }

    @Test("a site supervisor's list sends the site step as status and the company step as companyStatus")
    func siteList() async throws {
        let (repository, transport) = try makeRepository(["/api/attendance/approval/list": try Fixture.encrypted(approvalRows)])
        let query = AttendanceApprovalQuery(siteStatus: .escalated, companyStatus: .rejected, isSiteSide: true)

        _ = try await repository.approvals(query, page: 1, limit: 20)

        #expect(try transport.onlyRequest().approvalQuery == [
            "page": "1", "limit": "20", "status": "4", "companyStatus": "3",
        ])
    }

    @Test("several company statuses go as a comma list in the viewer's status")
    func companyStatuses() async throws {
        let (repository, transport) = try makeRepository(["/api/attendance/approval/list": try Fixture.encrypted(approvalRows)])
        let query = AttendanceApprovalQuery(
            workforce: .employees,
            companyStatus: .approved,
            companyStatuses: [.pending, .rejected],
            fromDate: "2026-02-01",
            toDate: "2026-02-28"
        )

        _ = try await repository.approvals(query, page: 1, limit: 500)

        #expect(try transport.onlyRequest().approvalQuery == [
            "page": "1", "limit": "500", "assigneeUserType": "5", "status": "1,3",
            "fromDate": "2026-02-01", "toDate": "2026-02-28",
        ])
    }

    @Test("the detail reads the shift's actions, the request's history and the shift's history by request")
    func approvalDetail() async throws {
        let answer = """
        {"data":{"_id":"ap-1","type":2,"siteStatus":1,"companyStatus":1,
          "shiftContext":{"guardName":"Ali","shiftDate":"2023-11-14T00:00:00.000Z","shiftName":"Morning",
            "displayableExistingActions":[{"requestNumber":2,"type":2},{"requestNumber":1,"type":1}]},
          "requestActionHistory":[{"_id":"h-1","eventType":1,"newStatus":1,"performedByName":"Ali","performedByUserType":5}],
          "shiftActionHistoryByRequest":[
            {"approvalRequestId":"ap-0","requestNumber":1,"requestType":1,"status":3,"displayStatus":5,
             "supersededByRequestNumber":2,"entries":[{"eventType":3,"newRejectionActionType":1}]},
            {"manualEntryRequestId":"me-1","requestNumber":2,"actionType":2,"status":2,"entries":[]}
          ]}}
        """
        let (repository, transport) = try makeRepository(["/api/attendance/approval/detail": try Fixture.encrypted(answer)])

        let detail = try await repository.approvalDetail(id: "ap-1")

        #expect(try transport.onlyRequest().approvalQuery == ["approvalRequestId": "ap-1"])
        #expect(detail.approval.id == "ap-1")
        #expect(detail.shiftContext?.guardName == "Ali")
        #expect(detail.shiftContext?.existingActions.map(\.requestNumber) == [1, 2])
        #expect(detail.requestHistory.first?.performedByType == .guard)
        #expect(detail.historyGroups.map(\.requestID) == ["ap-0", "me-1"])
        #expect(detail.historyGroups.map(\.isManualEntry) == [false, true])
        // The status the server shows wins over the stored one.
        #expect(detail.historyGroups.map(\.status) == [5, 2])
        #expect(detail.historyGroups.first?.entries.first?.newRejectionActionType == 1)
    }

    @Test("an approval sends the id; a rejection its action, the trimmed reason and a penalty's option and amount")
    func answer() async throws {
        let (repository, transport) = try makeRepository([
            "/api/attendance/approval/approve": try Fixture.encrypted(ok),
            "/api/attendance/approval/reject": try Fixture.encrypted(ok),
        ])

        try await repository.approve(approvalID: "ap-1")
        try await repository.reject(approvalID: "ap-1", ApprovalRejectionDraft(
            action: .penalty, reason: " Late again ", penaltyOptionID: "po-1", penaltyAmount: 2.5
        ))
        try await repository.reject(approvalID: "ap-1", ApprovalRejectionDraft(
            action: .halfDayLeave, reason: "Left early", penaltyOptionID: "po-1", penaltyAmount: 2.5
        ))

        let bodies = try transport.requests.map { try Fixture.decryptedBody(of: $0) }
        #expect(bodies == [
            ["approvalRequestId": "ap-1"],
            ["approvalRequestId": "ap-1", "rejectionReason": "Late again", "rejectionActionType": 3,
             "penaltyOptionId": "po-1", "penaltyAmount": 2.5],
            ["approvalRequestId": "ap-1", "rejectionReason": "Left early", "rejectionActionType": 2],
        ])
    }

    @Test("a revoke sends the reason and, where asked, what becomes of the attendance")
    func revoke() async throws {
        let (repository, transport) = try makeRepository([
            "/api/attendance/approval/revoke-penalty": try Fixture.encrypted(ok),
            "/api/attendance/manual/revoke-penalty": try Fixture.encrypted(ok),
        ])

        try await repository.revokeApproval(id: "ap-1", reason: "Wrong shift", attendance: .keepPrevious)
        try await repository.revokeManualEntry(id: "me-1", reason: "Wrong day", attendance: nil)

        let bodies = try transport.requests.map { try Fixture.decryptedBody(of: $0) }
        #expect(bodies == [
            ["approvalRequestId": "ap-1", "revokeReason": "Wrong shift", "attendanceAction": "keep_previous"],
            ["requestId": "me-1", "revokeReason": "Wrong day"],
        ])
    }

    @Test("the manual list sends the tab, the search, the status and the days")
    func manualList() async throws {
        let rows = """
        {"data":[
         {"_id":"me-1","guardId":"g-1","siteManagementId":"s-1","schedulingId":"sch-1","date":"2023-11-14T00:00:00.000Z",
          "actionType":"1","checkInTime":"08:00","checkOutTime":"16:00","penaltyAmount":3,"reason":"Forgot",
          "status":1,"source":2,"requestedByUser":{"name":"Sami","userType":8},
          "guard":{"_id":"g-1","name":"Ali"},"site":{"name":"Tower A"},
          "shift":{"shiftName":"Morning","startTime":"08:00","endTime":"16:00"},
          "targetAttendance":{"checkIn":"2023-11-14T05:00:00.000Z","checkOut":"2023-11-14T13:00:00.000Z"}},
         {"status":1}
        ],"meta":{"total":3}}
        """
        let (repository, transport) = try makeRepository(["/api/attendance/manual/list": try Fixture.encrypted(rows)])
        let query = ManualEntryQuery(workforce: .employees, search: "ali", status: .pending, fromDate: "2023-11-01", toDate: "")

        let page = try await repository.manualEntries(query, page: 1, limit: 10)

        #expect(try transport.onlyRequest().approvalQuery == [
            "page": "1", "limit": "10", "assigneeUserType": "5", "search": "ali", "status": "1", "fromDate": "2023-11-01",
        ])
        #expect(page.total == 3)
        let request = try #require(page.requests.first)
        #expect(page.requests.count == 1)
        #expect(request.actionType == 1)
        #expect(request.siteID == "s-1")
        #expect(request.siteName == "Tower A")
        #expect(request.requestedBy?.accountType == .siteSupervisor)
        #expect(request.shift?.name == "Morning")
        #expect(request.targetCheckIn != nil)
    }

    @Test("the payroll review asks for several statuses and the day's deciding actions only")
    func manualStatuses() async throws {
        let (repository, transport) = try makeRepository(["/api/attendance/manual/list": try Fixture.encrypted(#"{"data":[]}"#)])
        let query = ManualEntryQuery(
            workforce: .siteSupervisors,
            statuses: [.pending, .applied],
            fromDate: "2026-02-01",
            toDate: "2026-02-28",
            hasPenalty: true
        )

        _ = try await repository.manualEntries(query, page: 1, limit: 500)

        #expect(try transport.onlyRequest().approvalQuery == [
            "page": "1", "limit": "500", "assigneeUserType": "8", "status": "1,2",
            "fromDate": "2026-02-01", "toDate": "2026-02-28", "hasPenalty": "true",
        ])
    }

    @Test("the manual detail and the shift context read the day's requests")
    func manualDetail() async throws {
        let detail = """
        {"data":{"_id":"me-1","status":2,"appliedActionType":2,
          "shiftContext":{"guardName":"Ali","dayRequests":[
            {"requestId":"me-0","requestNumber":1,"actionType":1,"status":2,"displayStatus":5,"penaltyAmount":"4",
             "performedByName":"Owner","performedByUserType":3}]},
          "requestActionHistory":[],"shiftActionHistoryByRequest":[]}}
        """
        let context = """
        {"data":{"shiftContext":{"guardName":"Ali","dayRequests":[{"requestId":"me-0","status":1}]}}}
        """
        let (repository, transport) = try makeRepository([
            "/api/attendance/manual/detail": try Fixture.encrypted(detail),
            "/api/attendance/manual/shift-context": try Fixture.encrypted(context),
        ])

        let answer = try await repository.manualEntryDetail(id: "me-1")
        let shift = try await repository.manualShiftContext(guardID: "g-1", schedulingID: "sch-1", date: "2023-11-14")

        #expect(transport.requests[0].approvalQuery == ["id": "me-1"])
        #expect(transport.requests[1].approvalQuery == ["guardId": "g-1", "schedulingId": "sch-1", "date": "2023-11-14"])
        #expect(answer.request.appliedActionType == 2)
        #expect(answer.shiftContext?.dayRequests.first?.status == 5)
        #expect(answer.shiftContext?.dayRequests.first?.penaltyAmount == 4)
        #expect(answer.shiftContext?.dayRequests.first?.performedByType == .company)
        #expect(shift?.dayRequests.map(\.requestID) == ["me-0"])
    }

    @Test("a manual approval sends the action and times the company applies, or only the id to confirm")
    func manualApprove() async throws {
        let (repository, transport) = try makeRepository(["/api/attendance/manual/approve": try Fixture.encrypted(ok)])

        try await repository.approveManualEntry(id: "me-1", ManualEntryApprovalDraft(
            action: .penalty, checkInTime: "08:00", checkOutTime: "16:00", penaltyAmount: 3
        ))
        try await repository.approveManualEntry(id: "me-1", ManualEntryApprovalDraft(
            action: .absent, checkInTime: "08:00", checkOutTime: "16:00", penaltyAmount: 3
        ))
        try await repository.approveManualEntry(id: "me-1", ManualEntryApprovalDraft())
        // Times alone, as the company corrected them.
        try await repository.approveManualEntry(id: "me-1", ManualEntryApprovalDraft(checkInTime: "08:30", checkOutTime: "16:00"))

        let bodies = try transport.requests.map { try Fixture.decryptedBody(of: $0) }
        #expect(bodies == [
            ["requestId": "me-1", "appliedActionType": 1, "appliedCheckInTime": "08:00",
             "appliedCheckOutTime": "16:00", "appliedPenaltyAmount": 3],
            ["requestId": "me-1", "appliedActionType": 3],
            ["requestId": "me-1"],
            ["requestId": "me-1", "appliedCheckInTime": "08:30", "appliedCheckOutTime": "16:00"],
        ])
    }

    @Test("a manual rejection sends the trimmed reason; a cancel only the id")
    func manualRejectAndCancel() async throws {
        let (repository, transport) = try makeRepository([
            "/api/attendance/manual/reject": try Fixture.encrypted(ok),
            "/api/attendance/manual/cancel": try Fixture.encrypted(ok),
        ])

        try await repository.rejectManualEntry(id: "me-1", reason: " Not on site ")
        try await repository.cancelManualEntry(id: "me-2")

        let bodies = try transport.requests.map { try Fixture.decryptedBody(of: $0) }
        #expect(bodies == [
            ["requestId": "me-1", "rejectionReason": "Not on site"],
            ["requestId": "me-2"],
        ])
    }

    @Test("a day's manual entry sends a request with an action, the visit's times without one, and each changed time")
    func manualFromDay() async throws {
        let (repository, transport) = try makeRepository([
            "/api/attendance/manual/create": try Fixture.encrypted(ok),
            "/api/attendance/manual/times": try Fixture.encrypted(ok),
            "/api/attendance/manual/update": try Fixture.encrypted(ok),
        ])

        try await repository.createManualEntry(ManualEntryCreateDraft(
            guardID: "g-1", schedulingID: "sch-1", date: "2023-11-14", action: .penalty,
            checkInTime: "08:00", checkOutTime: "16:00", penaltyAmount: 1.5, reason: " Late ", attendanceID: "att-1"
        ))
        try await repository.createManualEntry(ManualEntryCreateDraft(
            guardID: "g-1", schedulingID: "sch-1", date: "2023-11-14", action: .absent,
            checkInTime: "08:00", checkOutTime: "16:00", penaltyAmount: 1.5, reason: "Away"
        ))
        try await repository.addManualVisit(ManualVisitDraft(
            guardID: "g-1", schedulingID: "sch-1", date: "2023-11-14", checkInTime: "08:00", checkOutTime: "16:00"
        ))
        try await repository.changeManualTime(ManualTimeChange(attendanceID: "att-1", side: .checkOut, date: "2023-11-14", time: "17:30"))

        let bodies = try transport.requests.map { try Fixture.decryptedBody(of: $0) }
        #expect(bodies == [
            ["guardId": "g-1", "schedulingId": "sch-1", "date": "2023-11-14", "actionType": 1, "reason": "Late",
             "checkInTime": "08:00", "checkOutTime": "16:00", "penaltyAmount": 1.5, "attendanceId": "att-1"],
            ["guardId": "g-1", "schedulingId": "sch-1", "date": "2023-11-14", "actionType": 3, "reason": "Away"],
            ["guardId": "g-1", "schedulingId": "sch-1", "date": "2023-11-14", "checkInTime": "08:00", "checkOutTime": "16:00"],
            ["attendanceId": "att-1", "type": 2, "date": "2023-11-14", "time": "17:30"],
        ])
    }
}
