import Foundation

/// Schedules: who works where and when.
public protocol SchedulingRepository: Sendable {
    /// `GET /scheduling/running-schedule`: the schedule the user can check in to now, or
    /// nil when there is none.
    func runningSchedule() async throws -> RunningSchedule?

    /// `GET /scheduling/assigned-schedules`: the user's assignments between two calendar
    /// dates (`yyyy-MM-dd`, both included), one page of them.
    func assignedShifts(from fromDate: String, to toDate: String, page: Int, limit: Int) async throws -> [AssignedShift]

    /// `GET /scheduling/assigned-schedules` for the "Shift" list: one page of the user's
    /// schedules that are not cancelled, searched and filtered by dates.
    func assignedShifts(_ query: AssignedShiftQuery, page: Int, limit: Int) async throws -> AssignedShiftPage

    /// `GET /scheduling/employee-availability`. `daysLeft` is `free` for people without a
    /// schedule, or the number of days within which a schedule ends.
    func employeeAvailability(
        daysLeft: String,
        workforce: Workforce,
        page: Int,
        limit: Int
    ) async throws -> [EmployeeAvailability]
}

public struct LiveSchedulingRepository: SchedulingRepository {
    private let client: APIClient

    public init(client: APIClient) {
        self.client = client
    }

    public func runningSchedule() async throws -> RunningSchedule? {
        let response = try await client.send(.get("/scheduling/running-schedule"), as: RunningSchedule.self)
        // Without a running schedule the server answers with `data: null`.
        return response.hasData ? response.data : nil
    }

    public func assignedShifts(
        from fromDate: String,
        to toDate: String,
        page: Int,
        limit: Int
    ) async throws -> [AssignedShift] {
        let request = APIRequest.get(
            "/scheduling/assigned-schedules",
            query: ["page": page, "limit": limit, "fromDate": fromDate, "toDate": toDate]
        )
        return try await client.send(request, as: LossyList<AssignedShift>.self).data.elements
    }

    public func assignedShifts(_ query: AssignedShiftQuery, page: Int, limit: Int) async throws -> AssignedShiftPage {
        let request = APIRequest.get("/scheduling/assigned-schedules", query: query.parameters(page: page, limit: limit))
        let response = try await client.send(request, as: LossyList<AssignedShift>.self)
        return AssignedShiftPage(shifts: response.data.elements, total: response.total)
    }

    public func employeeAvailability(
        daysLeft: String,
        workforce: Workforce,
        page: Int,
        limit: Int
    ) async throws -> [EmployeeAvailability] {
        let request = APIRequest.get(
            "/scheduling/employee-availability",
            query: [
                "page": page,
                "limit": limit,
                "daysLeft": daysLeft,
                "exactMatch": false,
                "assigneeUserType": workforce.rawValue,
            ]
        )
        return try await client.send(request, as: LossyList<EmployeeAvailability>.self).data.elements
    }
}
