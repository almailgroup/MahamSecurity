import Foundation
import Testing
@testable import MahamCore

#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

private extension URLRequest {
    /// The query as a dictionary. Every name is sent once.
    var queryItems: [String: String] {
        guard let url, let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems else {
            return [:]
        }
        return Dictionary(items.map { ($0.name, $0.value ?? "") }, uniquingKeysWith: { first, _ in first })
    }
}

private func makeClient(_ routes: [String: HTTPResponse]) throws -> (APIClient, StubTransport) {
    let (client, transport, _) = try Fixture.client(
        tokens: RepositoryFixture.tokens,
        handler: RepositoryFixture.server(routes)
    )
    return (client, transport)
}

private let richDay = """
{"_id":"day-1","date":"2026-01-05T00:00:00.000Z","status":"6","autoAttendanceStatus":1,
 "grossMinutes":485,"effectiveMinutes":"470",
 "guard":{"_id":"emp-1","name":"sara ahmed","profileImage":"users/sara.jpg","userType":5},
 "site":{"_id":"site-1","name":"Tower A"},
 "shifting":{"_id":"shift-1","shiftName":"Morning","startTime":"08:00","endTime":"16:00"},
 "schedule":{"_id":"sched-1","siteManagementId":"site-1"},
 "hasApprovalRejection":true,"approvalRejectionActionType":3,
 "hasManualEntryAction":false,"manualEntrySource":2,"manualEntryAppliedByName":"Owner One",
 "dayFinalActionSource":1,"dayFinalActionType":3,"dayFinalActionPenaltyAmount":2.5,"dayFinalActionApprovalType":2,
 "pendingManualEntryRequests":[{"_id":"req-1","actionType":4,"checkInTime":"08:00 AM","requestedByName":"Site Lead"}],
 "selfieReminders":[{"_id":"rem-1","sentAt":"2026-01-05T06:00:00.000Z","source":2,
   "selfieImageUrl":"selfies/rem-1.jpg","selfieUploadedAt":"2026-01-05T06:03:00.000Z"}],
 "attendances":[{"_id":"visit-1","checkIn":"2026-01-05T05:10:00.000Z","checkOut":"2026-01-05T13:00:00.000Z",
   "autoCheckedOut":true,"manualCheckIn":true,"manualCheckInByName":"Site Lead",
   "checkInLocation":{"address":{"fullAddress":"Block 4, Kuwait City"},"location":{"type":"Point","coordinates":[47.9,29.3]}},
   "checkOutLocation":{"address":{"fullAddress":"Gate 2"},"location":{"type":"Point","coordinates":[]}},
   "checkInApprovalStatus":1,
   "checkInApprovalRequest":{"_id":"appr-1","type":1,"siteStatus":2,"companyStatus":1},
   "selfieVerifications":{"imageUrl":"selfies/in.jpg"},"checkOutSelfieVerifications":{"imageUrl":null},
   "checkInPenaltyAmount":1.5,"checkOutPenaltyAmount":null}]}
"""

@Suite("Attendance lists and one day in full")
struct AttendanceRecordsRepositoryTests {
    @Test("the employee list sends its page and only the filters that are set")
    func listRequest() async throws {
        let body = #"{"data":[\#(richDay)],"meta":{"total":23,"page":2,"limit":10}}"#
        let (client, transport) = try makeClient(["/api/attendance/daily-attendance/list": try Fixture.encrypted(body)])
        let query = AttendanceListQuery(
            siteID: "site-1", personID: "emp-1", fromDate: "2026-01-01", toDate: "2026-01-31",
            filter: .late, workforce: .siteSupervisors
        )

        let page = try await LiveAttendanceRepository(client: client).employeeAttendance(query, page: 2, limit: 10)

        let request = try transport.onlyRequest()
        #expect(request.httpMethod == "GET")
        #expect(request.queryItems == [
            "page": "2", "limit": "10", "siteId": "site-1", "guardId": "emp-1",
            "fromDate": "2026-01-01", "toDate": "2026-01-31", "checkInTiming": "late", "assigneeUserType": "8",
        ])
        #expect(page.total == 23)
        #expect(page.days.map(\.id) == ["day-1"])
    }

    @Test("an unfiltered list sends the page, the limit and the workforce only")
    func bareListRequest() async throws {
        let (client, transport) = try makeClient([
            "/api/attendance/daily-attendance/list": try Fixture.encrypted(#"{"data":[]}"#),
        ])

        let page = try await LiveAttendanceRepository(client: client)
            .employeeAttendance(AttendanceListQuery(workforce: .employees), page: 1, limit: 10)

        #expect(try transport.onlyRequest().queryItems == ["page": "1", "limit": "10", "assigneeUserType": "5"])
        #expect(page == AttendancePage())
    }

    @Test("each status choice sends a status number or a check-in timing, never both")
    func filterValues() {
        #expect(AttendanceListFilter.absent.status == 2)
        #expect(AttendanceListFilter.leave.status == 3)
        #expect(AttendanceListFilter.onTime.status == nil)
        #expect(AttendanceListFilter.late.status == nil)
        #expect(AttendanceListFilter.onTime.checkInTiming == "onTime")
        #expect(AttendanceListFilter.late.checkInTiming == "late")
        #expect(AttendanceListFilter.absent.checkInTiming == nil)
        #expect(AttendanceListQuery(filter: .absent).parameters["status"] == "2")
        #expect(AttendanceListQuery(filter: .absent).parameters["checkInTiming"] == nil)
    }

    @Test("a day is read with its person, visits, requests, reminders and day action")
    func decoding() throws {
        let day = try JSONDecoder().decode(DailyAttendance.self, from: Data(richDay.utf8))

        #expect(day.status == .scheduled)
        #expect(day.autoStatus == .present)
        #expect(day.grossMinutes == 485)
        #expect(day.effectiveMinutes == 470)
        #expect(day.person?.name == "sara ahmed")
        #expect(day.person?.profileImage == "users/sara.jpg")
        #expect(day.site?.name == "Tower A")
        #expect(day.shift == ShiftTiming(id: "shift-1", name: "Morning", startTime: "08:00", endTime: "16:00"))
        #expect(day.scheduleID == "sched-1")
        #expect(day.hasApprovalRejection)
        #expect(day.approvalRejectionActionType == 3)
        #expect(!day.hasManualEntryAction)
        #expect(day.manualEntrySource == 2)
        #expect(day.manualEntryAppliedByName == "Owner One")
        #expect(day.dayFinalActionSource == 1)
        #expect(day.dayFinalActionType == 3)
        #expect(day.dayFinalActionPenaltyAmount == 2.5)
        #expect(day.dayFinalActionApprovalType == 2)
        #expect(day.pendingManualEntries == [
            PendingManualEntry(id: "req-1", actionType: 4, checkInTime: "08:00 AM", requestedByName: "Site Lead"),
        ])
        #expect(day.selfieReminders == [
            SelfieReminder(
                id: "rem-1", sentAt: ServerDate.parse("2026-01-05T06:00:00.000Z"), source: 2,
                imagePath: "selfies/rem-1.jpg", uploadedAt: ServerDate.parse("2026-01-05T06:03:00.000Z")
            ),
        ])

        let visit = try #require(day.periods.first)
        #expect(visit.isAutoCheckedOut)
        #expect(visit.isManualCheckIn)
        #expect(!visit.isManualCheckOut)
        #expect(visit.isManual)
        #expect(visit.manualCheckInByName == "Site Lead")
        #expect(visit.checkInPlace?.address?.fullAddress == "Block 4, Kuwait City")
        #expect(visit.checkInPlace?.point == GeoPoint(longitude: 47.9, latitude: 29.3))
        // A place without a pair of coordinates keeps its address and has no point.
        #expect(visit.checkOutPlace?.address?.fullAddress == "Gate 2")
        #expect(visit.checkOutPlace?.point == nil)
        #expect(visit.checkInApprovalStatus == .pending)
        #expect(visit.checkOutApprovalStatus == nil)
        #expect(visit.checkInApproval == AttendanceApprovalRequest(id: "appr-1", siteStatus: .approved, companyStatus: .pending))
        #expect(visit.checkOutApproval == nil)
        #expect(visit.checkInSelfiePath == "selfies/in.jpg")
        #expect(visit.checkOutSelfiePath == nil)
        #expect(visit.checkInPenaltyAmount == 1.5)
        #expect(visit.checkOutPenaltyAmount == nil)
    }

    @Test("the status numbers are the server's, and an unknown one is no status")
    func statusValues() throws {
        #expect(AttendanceDayStatus.allCases.map(\.rawValue) == [1, 2, 3, 4, 5, 6])
        #expect(AttendanceDayStatus(rawValue: 5) == .weekOff)
        #expect(AttendanceApprovalStatus.allCases.map(\.rawValue) == [1, 2, 3, 4])
        #expect(AttendanceApprovalStatus(rawValue: 4) == .escalated)

        let day = try JSONDecoder().decode(
            DailyAttendance.self, from: Data(#"{"_id":"d","status":9,"autoAttendanceStatus":null}"#.utf8)
        )
        #expect(day.status == nil)
        #expect(day.autoStatus == nil)
        #expect(day.periods.isEmpty)
        #expect(day.pendingManualEntries.isEmpty)
        #expect(!day.hasManualEntryAction)
    }

    @Test("one day is asked for by its id")
    func oneDay() async throws {
        let (client, transport) = try makeClient([
            "/api/attendance/daily-attendance/get-one": try Fixture.encrypted(#"{"data":\#(richDay)}"#),
        ])

        let day = try await LiveAttendanceRepository(client: client).attendanceDay(id: "day-1")

        let request = try transport.onlyRequest()
        #expect(request.httpMethod == "GET")
        #expect(request.queryItems == ["attendanceId": "day-1"])
        #expect(day.id == "day-1")
        #expect(day.periods.count == 1)
    }

    @Test("a visit is deleted by its id in the query")
    func deleteVisit() async throws {
        let (client, transport) = try makeClient([
            "/api/attendance/delete_attendance": try Fixture.encrypted(#"{"message":"Deleted"}"#),
        ])

        try await LiveAttendanceRepository(client: client).deleteVisit(id: "visit-1")

        let request = try transport.onlyRequest()
        #expect(request.httpMethod == "DELETE")
        #expect(request.queryItems == ["_id": "visit-1"])
    }

    @Test("the export sends the list's filters with the format and returns the file's bytes")
    func export() async throws {
        let file = Data([0x25, 0x50, 0x44, 0x46])
        let (client, transport) = try makeClient([
            "/api/attendance/daily-attendance/export-list": HTTPResponse(statusCode: 200, body: file),
        ])
        let query = AttendanceListQuery(siteID: "site-1", filter: .leave, workforce: .employees)

        let data = try await LiveAttendanceRepository(client: client).exportEmployeeAttendance(query, format: .pdf)

        #expect(try transport.onlyRequest().queryItems == [
            "siteId": "site-1", "status": "3", "assigneeUserType": "5", "exportType": "2",
        ])
        #expect(data == file)
        #expect(AttendanceExportFormat.excel.rawValue == 1)
        #expect(AttendanceExportFormat.excel.fileExtension == "xlsx")
        #expect(AttendanceExportFormat.pdf.fileExtension == "pdf")
    }

    @Test("a refused list call is the server's error")
    func refused() async throws {
        let (client, _) = try makeClient([
            "/api/attendance/daily-attendance/list": Fixture.plain(#"{"error":"Not allowed"}"#, status: 406),
        ])

        await #expect(throws: APIError.self) {
            _ = try await LiveAttendanceRepository(client: client).employeeAttendance(AttendanceListQuery(), page: 1, limit: 10)
        }
    }
}

@Suite("Sites and employees to choose from")
struct DirectoryRepositoryTests {
    @Test("the sites are asked for whole, with the permission flag and no paging")
    func sites() async throws {
        let body = """
        {"data":[{"_id":"site-1","name":" Tower A ","email":"a@site.com"},{"name":"No id"},{"_id":"site-2","email":"b@site.com"}]}
        """
        let (client, transport) = try makeClient(["/api/site/site-list": try Fixture.encrypted(body)])

        let sites = try await LiveDirectoryRepository(client: client).sites()

        let request = try transport.onlyRequest()
        #expect(request.httpMethod == "GET")
        #expect(request.queryItems == ["isPermission": "true"])
        #expect(sites.map(\.id) == ["site-1", "site-2"])
        #expect(sites.map(\.label) == ["Tower A (a@site.com)", "b@site.com"])
    }

    @Test("an employee's site is read from wherever the record names it")
    func employees() async throws {
        let body = """
        {"data":[{"_id":"e1","name":"Ali","email":"ali@x.com","siteId":"site-1"},
        {"_id":"e2","name":"Bilal","guard":{"siteId":"site-2"}},
        {"_id":"e3","name":"Chandra","siteDetails":{"_id":"site-3","name":"Tower C"}},
        {"_id":"e4","name":"Dev"}]}
        """
        let (client, transport) = try makeClient(["/api/gaurd/guard-list": try Fixture.encrypted(body)])

        let employees = try await LiveDirectoryRepository(client: client).employees()

        #expect(try transport.onlyRequest().queryItems == ["isPermission": "true"])
        #expect(employees.map(\.siteID) == ["site-1", "site-2", "site-3", nil])
        #expect(employees.map(\.label) == ["Ali (ali@x.com)", "Bilal", "Chandra", "Dev"])
    }
}
