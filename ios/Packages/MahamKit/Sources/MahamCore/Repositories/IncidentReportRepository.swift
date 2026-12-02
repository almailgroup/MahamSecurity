import Foundation

/// Incident reports: the lists, one report, writing and changing one, the answers of the
/// company side and the site side, and the company's assignment with its history.
public protocol IncidentReportRepository: Sendable {
    /// `GET /incident-report/list-incident-reports`: one page of reports.
    func reports(_ query: IncidentReportQuery, page: Int, limit: Int) async throws -> IncidentReportPage

    /// `GET /incident-report/get-incident-report-details`: one report as it is now.
    func report(id: String) async throws -> IncidentReport

    /// `GET /incident-report/export-incident-reports`: the filtered reports as a file.
    func exportReports(_ query: IncidentReportQuery, format: AttendanceExportFormat) async throws -> Data

    /// `GET /incident-types/active`: the kinds of incident a report can name.
    func activeTypes() async throws -> [IncidentType]

    /// `POST /incident-report/add-incident-report`.
    func addReport(_ draft: IncidentReportDraft) async throws

    /// `PUT /incident-report/update-incident-report`: while neither side has acted.
    func updateReport(_ draft: IncidentReportDraft) async throws

    /// `DELETE /incident-report/delete-incident-report`: while neither side has acted.
    func deleteReport(id: String) async throws

    /// `POST /incident-report/add-company-incident-response`.
    func addCompanyResponse(_ draft: IncidentResponseDraft) async throws

    /// `POST /incident-report/add-site-incident-response`.
    func addSiteResponse(_ draft: IncidentResponseDraft) async throws

    /// `POST /incident-report/assign-incident-report`.
    func assign(_ draft: IncidentAssignmentDraft) async throws

    /// `GET /incident-report/incident-assignment-history`, oldest first.
    func assignmentHistory(reportID: String) async throws -> [IncidentAssignmentRecord]

    /// `GET /common/roles-list?module=incident-reports`.
    func roles() async throws -> [AssignableRole]

    /// `GET /common/role-users?module=incident-reports`: the staff members of one role.
    func members(roleID: String) async throws -> [RoleMember]

    /// `GET /site/site-list?isPermission=true&isActive=1` without paging: the active sites
    /// a report can be assigned to.
    func activeSites() async throws -> [SiteOption]
}

public struct LiveIncidentReportRepository: IncidentReportRepository {
    static let module = "incident-reports"

    private let client: APIClient

    public init(client: APIClient) {
        self.client = client
    }

    public func reports(_ query: IncidentReportQuery, page: Int, limit: Int) async throws -> IncidentReportPage {
        let request = APIRequest.get("/incident-report/list-incident-reports", query: query.parameters(page: page, limit: limit))
        let response = try await client.send(request, as: LossyList<IncidentReport>.self)
        return IncidentReportPage(reports: response.data.elements, total: response.total)
    }

    public func report(id: String) async throws -> IncidentReport {
        let request = APIRequest.get("/incident-report/get-incident-report-details", query: ["incidentReportId": id])
        return try await client.send(request, as: IncidentReport.self).data
    }

    public func exportReports(_ query: IncidentReportQuery, format: AttendanceExportFormat) async throws -> Data {
        let request = APIRequest.get("/incident-report/export-incident-reports", query: query.exportParameters(format: format))
        return try await client.data(for: request).body
    }

    public func activeTypes() async throws -> [IncidentType] {
        try await client.send(APIRequest.get("/incident-types/active"), as: LossyList<IncidentType>.self).data.elements
    }

    public func addReport(_ draft: IncidentReportDraft) async throws {
        try await client.perform(APIRequest(.post, "/incident-report/add-incident-report", body: .json(try draft.body())))
    }

    public func updateReport(_ draft: IncidentReportDraft) async throws {
        try await client.perform(APIRequest(.put, "/incident-report/update-incident-report", body: .json(try draft.body())))
    }

    public func deleteReport(id: String) async throws {
        let body: JSONValue = ["incidentReportId": .string(id)]
        try await client.perform(APIRequest(.delete, "/incident-report/delete-incident-report", body: .json(body)))
    }

    public func addCompanyResponse(_ draft: IncidentResponseDraft) async throws {
        try await client.perform(APIRequest(.post, "/incident-report/add-company-incident-response", body: .json(draft.body)))
    }

    public func addSiteResponse(_ draft: IncidentResponseDraft) async throws {
        try await client.perform(APIRequest(.post, "/incident-report/add-site-incident-response", body: .json(draft.body)))
    }

    public func assign(_ draft: IncidentAssignmentDraft) async throws {
        // The Flutter call sends this body in plain text with `env: test`; the server reads
        // the encrypted body the same way, and the client never sends `env`.
        try await client.perform(APIRequest(.post, "/incident-report/assign-incident-report", body: .json(draft.body)))
    }

    public func assignmentHistory(reportID: String) async throws -> [IncidentAssignmentRecord] {
        let request = APIRequest.get("/incident-report/incident-assignment-history", query: ["incidentReportId": reportID])
        return try await client.send(request, as: LossyList<IncidentAssignmentRecord>.self).data.elements
    }

    public func roles() async throws -> [AssignableRole] {
        try await AssignableRoles.roles(module: Self.module, client: client)
    }

    public func members(roleID: String) async throws -> [RoleMember] {
        try await AssignableRoles.members(roleID: roleID, module: Self.module, client: client)
    }

    public func activeSites() async throws -> [SiteOption] {
        let request = APIRequest.get("/site/site-list", query: ["isPermission": true, "isActive": 1])
        return try await client.send(request, as: LossyList<SiteOption>.self).data.elements
    }
}
