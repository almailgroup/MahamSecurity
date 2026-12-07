import Foundation

/// The company's schedules: who works where, in which shift, between which days. A
/// Company role needs `scheduling_list` for every call, and the key of the action on top;
/// cancelling and changing a period need `scheduling_update`.
public protocol ScheduleRepository: Sendable {
    /// `GET /scheduling/scheduling-list?isPermission=true`: one page of schedules.
    func schedules(_ query: CompanyScheduleQuery, page: Int, limit: Int) async throws -> CompanySchedulePage

    /// `GET /scheduling/assigned-schedules`: a site supervisor's view of the active
    /// schedules at their sites.
    func supervisedSchedules(_ query: CompanyScheduleQuery, page: Int, limit: Int) async throws -> CompanySchedulePage

    /// `POST /scheduling/add-scheduling`. Refused when the person already works then.
    func createSchedule(_ draft: ScheduleDraft) async throws

    /// `PUT /scheduling/update-scheduling`.
    func updateSchedule(id: String, _ draft: ScheduleDraft) async throws

    /// `PATCH /scheduling/cancel-scheduling`. A cancelled schedule cannot be made active
    /// again.
    func cancelSchedule(id: String) async throws

    /// `DELETE /scheduling/delete-scheduling`. Refused once the person checked in.
    func deleteSchedule(id: String) async throws

    /// `POST /scheduling/change-period`.
    func changePeriod(_ draft: PeriodChangeDraft) async throws -> PeriodChangeOutcome

    /// `GET /scheduling/employee-availability` with an exact match on the days left: one
    /// page of the people who are free or whose schedule ends soon.
    /// - Parameter daysLeft: `free`, a number of days from 1 to 7, or nil for both.
    func availability(
        search: String?,
        daysLeft: String?,
        workforce: Workforce,
        page: Int,
        limit: Int
    ) async throws -> EmployeeAvailabilityPage

    /// `GET /dashboard/sites-without-assigned-guard`: active sites no employee is scheduled
    /// at today. The server searches the site's name.
    func sitesWithoutEmployee(search: String?, page: Int, limit: Int) async throws -> UnstaffedSitePage

    /// `GET /dashboard/unassigned-site-managements`: active sites without an active site
    /// supervisor. The server searches the site's name.
    func sitesWithoutSupervisor(search: String?, page: Int, limit: Int) async throws -> UnstaffedSitePage
}

public struct LiveScheduleRepository: ScheduleRepository {
    private let client: APIClient

    public init(client: APIClient) {
        self.client = client
    }

    public func schedules(_ query: CompanyScheduleQuery, page: Int, limit: Int) async throws -> CompanySchedulePage {
        let request = APIRequest.get("/scheduling/scheduling-list", query: query.listParameters(page: page, limit: limit))
        let response = try await client.send(request, as: LossyList<CompanySchedule>.self)
        return CompanySchedulePage(schedules: response.data.elements, total: response.total)
    }

    public func supervisedSchedules(_ query: CompanyScheduleQuery, page: Int, limit: Int) async throws -> CompanySchedulePage {
        let request = APIRequest.get(
            "/scheduling/assigned-schedules",
            query: query.supervisedParameters(page: page, limit: limit)
        )
        let response = try await client.send(request, as: LossyList<CompanySchedule>.self)
        return CompanySchedulePage(schedules: response.data.elements, total: response.total)
    }

    public func createSchedule(_ draft: ScheduleDraft) async throws {
        let request = APIRequest(.post, "/scheduling/add-scheduling", body: .json(draft.body(scheduleID: nil)))
        try await client.perform(request)
    }

    public func updateSchedule(id: String, _ draft: ScheduleDraft) async throws {
        let request = APIRequest(.put, "/scheduling/update-scheduling", body: .json(draft.body(scheduleID: id)))
        try await client.perform(request)
    }

    public func cancelSchedule(id: String) async throws {
        try await client.perform(APIRequest(.patch, "/scheduling/cancel-scheduling", query: ["schedulingId": id]))
    }

    public func deleteSchedule(id: String) async throws {
        try await client.perform(APIRequest(.delete, "/scheduling/delete-scheduling", query: ["schedulingId": id]))
    }

    public func changePeriod(_ draft: PeriodChangeDraft) async throws -> PeriodChangeOutcome {
        let request = APIRequest(.post, "/scheduling/change-period", body: .json(draft.body))
        let response = try await client.send(request, as: PeriodChangeOutcome.self)
        var outcome = response.hasData ? response.data : PeriodChangeOutcome()
        outcome.message = response.message
        return outcome
    }

    public func availability(
        search: String?,
        daysLeft: String?,
        workforce: Workforce,
        page: Int,
        limit: Int
    ) async throws -> EmployeeAvailabilityPage {
        var query: QueryParameters = ["page": page, "limit": limit]
        if let search, !search.isEmpty {
            query.set("search", search)
        }
        query.set("daysLeft", daysLeft)
        query.set("exactMatch", true)
        query.set("assigneeUserType", workforce.rawValue)
        let request = APIRequest.get("/scheduling/employee-availability", query: query)
        let response = try await client.send(request, as: LossyList<EmployeeAvailability>.self)
        return EmployeeAvailabilityPage(people: response.data.elements, total: response.total)
    }

    public func sitesWithoutEmployee(search: String?, page: Int, limit: Int) async throws -> UnstaffedSitePage {
        try await unstaffedSites("/dashboard/sites-without-assigned-guard", search: search, page: page, limit: limit)
    }

    public func sitesWithoutSupervisor(search: String?, page: Int, limit: Int) async throws -> UnstaffedSitePage {
        try await unstaffedSites("/dashboard/unassigned-site-managements", search: search, page: page, limit: limit)
    }

    private func unstaffedSites(_ path: String, search: String?, page: Int, limit: Int) async throws -> UnstaffedSitePage {
        var query: QueryParameters = ["page": page, "limit": limit]
        if let search, !search.isEmpty {
            query.set("search", search)
        }
        let response = try await client.send(APIRequest.get(path, query: query), as: LossyList<UnstaffedSite>.self)
        return UnstaffedSitePage(sites: response.data.elements, total: response.total)
    }
}
