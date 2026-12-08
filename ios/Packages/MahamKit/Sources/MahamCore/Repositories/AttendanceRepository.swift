import Foundation

/// Attendance: the signed-in user's own days and punches, and the days of the people a
/// manager looks after.
public protocol AttendanceRepository: Sendable {
    /// `GET /attendance/daily-attendance/user-list`: the user's attendance days between
    /// two calendar dates (`yyyy-MM-dd`, in the company's time zone, both included).
    func dailyAttendance(from fromDate: String, to toDate: String) async throws -> [DailyAttendance]

    /// `POST /attendance/check-in` or `POST /attendance/check-out`, for a guard and a site
    /// supervisor. The server tests the site code, the schedule, the distance to the site
    /// and, for a guard, the face on the selfie; each refusal comes back as an HTTP error
    /// whose message says which.
    func submit(_ punch: AttendancePunch) async throws -> PunchReceipt

    /// `POST /attendance/selfie-verification` or `POST /selfie-reminders/upload`: the selfie
    /// a notification asked for while a visit is open. The server tests the distance to the
    /// site, the reminder's deadline and who may answer; each refusal comes back as an HTTP
    /// error whose message says which.
    func verifySelfie(_ request: SelfieVerificationRequest) async throws

    /// `GET /attendance/daily-attendance/list`: the days of employees and site supervisors,
    /// newest first, one page of them. For the owner, a Company role with
    /// `attendance_list`, and a site supervisor (who gets their own sites only).
    func employeeAttendance(_ query: AttendanceListQuery, page: Int, limit: Int) async throws -> AttendancePage

    /// `GET /attendance/daily-attendance/get-one`: one day in full.
    func attendanceDay(id: String) async throws -> DailyAttendance

    /// `DELETE /attendance/delete_attendance`: removes one visit from a day.
    func deleteVisit(id: String) async throws

    /// `GET /attendance/daily-attendance/export-list`: the filtered list as a file.
    func exportEmployeeAttendance(_ query: AttendanceListQuery, format: AttendanceExportFormat) async throws -> Data
}

public struct LiveAttendanceRepository: AttendanceRepository {
    private let client: APIClient

    public init(client: APIClient) {
        self.client = client
    }

    public func dailyAttendance(from fromDate: String, to toDate: String) async throws -> [DailyAttendance] {
        let request = APIRequest.get(
            "/attendance/daily-attendance/user-list",
            query: ["fromDate": fromDate, "toDate": toDate]
        )
        return try await client.send(request, as: LossyList<DailyAttendance>.self).data.elements
    }

    public func submit(_ punch: AttendancePunch) async throws -> PunchReceipt {
        let request = APIRequest(.post, punch.path, body: .json(punch.body))
        let response = try await client.send(request, as: PunchRecord.self)
        return PunchReceipt(attendanceID: response.data.id, message: response.message)
    }

    public func verifySelfie(_ request: SelfieVerificationRequest) async throws {
        try await client.perform(APIRequest(.post, request.path, body: .json(request.body)))
    }

    public func employeeAttendance(
        _ query: AttendanceListQuery,
        page: Int,
        limit: Int
    ) async throws -> AttendancePage {
        var parameters = query.parameters
        parameters.set("page", page)
        parameters.set("limit", limit)
        let request = APIRequest.get("/attendance/daily-attendance/list", query: parameters)
        let response = try await client.send(request, as: LossyList<DailyAttendance>.self)
        return AttendancePage(days: response.data.elements, total: response.total)
    }

    public func attendanceDay(id: String) async throws -> DailyAttendance {
        let request = APIRequest.get("/attendance/daily-attendance/get-one", query: ["attendanceId": id])
        return try await client.send(request, as: DailyAttendance.self).data
    }

    public func deleteVisit(id: String) async throws {
        try await client.perform(APIRequest(.delete, "/attendance/delete_attendance", query: ["_id": id]))
    }

    public func exportEmployeeAttendance(
        _ query: AttendanceListQuery,
        format: AttendanceExportFormat
    ) async throws -> Data {
        var parameters = query.parameters
        parameters.set("exportType", format.rawValue)
        let request = APIRequest.get("/attendance/daily-attendance/export-list", query: parameters)
        return try await client.data(for: request).body
    }
}

/// The attendance record a punch answers with. Only its id is read.
private struct PunchRecord: Decodable, Sendable {
    let id: String?

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
    }

    init(from decoder: any Decoder) throws {
        // A check-out may answer without a record at all.
        let container = try? decoder.container(keyedBy: CodingKeys.self)
        id = container?.lenientID(.id)
    }
}
