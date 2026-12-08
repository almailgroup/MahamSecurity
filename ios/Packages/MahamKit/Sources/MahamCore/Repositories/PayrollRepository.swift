import Foundation

/// The company's payroll: wage and bank settings, the months' salaries, their release and
/// the payslips sent by email.
public protocol PayrollRepository: Sendable {
    /// `GET /payroll/payroll-setting/list`.
    func settings(search: String?, workforce: Workforce, page: Int, limit: Int) async throws -> PayrollSettingPage

    /// `PUT /payroll/payroll-setting/update`.
    func updateSetting(_ update: PayrollSettingUpdate) async throws

    /// `GET /payroll/payroll-setting/history`: a person's wage revisions.
    func history(personID: String) async throws -> PayrollHistory

    /// `GET /payroll/monthly-status`: how far each month of a year got.
    func monthStatuses(year: Int, workforce: Workforce) async throws -> [PayrollMonthStatus]

    /// `GET /payroll/dashboard-summary`: the totals of a month.
    func dashboardSummary(month: Int, year: Int, workforce: Workforce) async throws -> PayrollDashboardSummary

    /// `GET /payroll/bulk-monthly-summary`: the people of a month with their salaries.
    func monthlySummaries(_ query: MonthlyPayrollQuery, page: Int, limit: Int) async throws -> MonthlyPayrollPage

    /// `GET /payroll/monthly-summary`: one person's month, or nil when the server has none.
    func monthlySummary(personID: String, month: Int, year: Int) async throws -> MonthlyPayrollSummary?

    /// The person a payslip viewer is for: `GET /gaurd/get-guard` for an employee (without
    /// the employee permission, as the payroll screens read it), `GET /site-supervisor/get`
    /// for a site supervisor.
    func profile(personID: String, workforce: Workforce) async throws -> PayrollProfile

    /// `POST /payroll/calculate-salary`: works out the month's salaries again. Answers the
    /// names of the people left out because they have no net wage.
    func calculateSalaries(month: Int, year: Int, workforce: Workforce) async throws -> [String]

    /// `GET /payroll/incomplete-task-penalties`: the incomplete tasks of these people that
    /// need a decision before their salaries are released.
    func incompleteTaskPenalties(month: Int, year: Int, personIDs: [String]) async throws -> [IncompleteTaskPenalty]

    /// `POST /payroll/incomplete-task-penalties/decide`.
    func decideIncompleteTaskPenalties(month: Int, year: Int, decisions: [IncompleteTaskDecision]) async throws

    /// `POST /payroll/release-bulk`.
    func release(month: Int, year: Int, personIDs: [String], workforce: Workforce) async throws -> PayrollReleaseOutcome

    /// `POST /payroll/send-payslip-email`.
    func emailPayslips(month: Int, year: Int, personIDs: [String], workforce: Workforce) async throws

    /// `GET /payroll/guard-list`: the people of a month with their bank details and the
    /// salary figures the bonus is added to.
    func people(month: Int, year: Int, search: String?, workforce: Workforce, page: Int, limit: Int) async throws -> PayrollPersonPage

    /// `PUT /payroll/payroll-setting/update-multiple-bank-details`.
    func updateBankDetails(month: Int, year: Int, _ updates: [PayrollBankUpdate]) async throws

    /// `POST /payroll/update-overtime-bonus`.
    func updateBonuses(month: Int, year: Int, _ updates: [PayrollBonusUpdate]) async throws
}

public struct LivePayrollRepository: PayrollRepository {
    /// The server's word for "work the salaries out again first".
    static let recalculationRequired = "recalculation_required"
    static let netWageNotSet = "NET_WAGE_NOT_SET"

    private let client: APIClient

    public init(client: APIClient) {
        self.client = client
    }

    public func settings(search: String?, workforce: Workforce, page: Int, limit: Int) async throws -> PayrollSettingPage {
        var query: QueryParameters = ["page": page, "limit": limit, "assigneeUserType": workforce.rawValue]
        query.set("search", search)
        let response = try await client.send(.get("/payroll/payroll-setting/list", query: query), as: LossyList<PayrollSetting>.self)
        return PayrollSettingPage(settings: response.data.elements, total: response.total)
    }

    public func updateSetting(_ update: PayrollSettingUpdate) async throws {
        try await client.perform(APIRequest(.put, "/payroll/payroll-setting/update", body: .json(update.body)))
    }

    public func history(personID: String) async throws -> PayrollHistory {
        let request = APIRequest.get("/payroll/payroll-setting/history", query: ["guardId": personID])
        return try await client.send(request, as: PayrollHistory.self).data
    }

    public func monthStatuses(year: Int, workforce: Workforce) async throws -> [PayrollMonthStatus] {
        let request = APIRequest.get("/payroll/monthly-status", query: ["year": year, "assigneeUserType": workforce.rawValue])
        return try await client.send(request, as: LossyList<PayrollMonthStatus>.self).data.elements
    }

    public func dashboardSummary(month: Int, year: Int, workforce: Workforce) async throws -> PayrollDashboardSummary {
        let request = APIRequest.get(
            "/payroll/dashboard-summary",
            query: ["month": month, "year": year, "assigneeUserType": workforce.rawValue]
        )
        return try await client.send(request, as: PayrollDashboardSummary.self).data
    }

    public func monthlySummaries(_ query: MonthlyPayrollQuery, page: Int, limit: Int) async throws -> MonthlyPayrollPage {
        let request = APIRequest.get("/payroll/bulk-monthly-summary", query: query.parameters(page: page, limit: limit))
        let response = try await client.send(request, as: LossyList<MonthlyPayrollSummary>.self)
        return MonthlyPayrollPage(summaries: response.data.elements, total: response.total)
    }

    public func monthlySummary(personID: String, month: Int, year: Int) async throws -> MonthlyPayrollSummary? {
        let request = APIRequest.get("/payroll/monthly-summary", query: ["guardId": personID, "month": month, "year": year])
        let response = try await client.send(request, as: JSONValue.self)
        // The server answers a month without a record with an empty object.
        guard response.hasData, response.data["guard"] != nil else { return nil }
        return try? JSONDecoder().decode(MonthlyPayrollSummary.self, from: response.data.serialized())
    }

    public func profile(personID: String, workforce: Workforce) async throws -> PayrollProfile {
        let request: APIRequest
        switch workforce {
        case .employees:
            request = .get("/gaurd/get-guard", query: ["guardId": personID, "isPermission": true])
        case .siteSupervisors:
            request = .get("/site-supervisor/get", query: ["siteSupervisorId": personID])
        }
        return try await client.send(request, as: PayrollProfile.self).data
    }

    public func calculateSalaries(month: Int, year: Int, workforce: Workforce) async throws -> [String] {
        let body: JSONValue = ["month": .int(month), "year": .int(year), "assigneeUserType": .int(workforce.rawValue)]
        let response = try await client.send(
            APIRequest(.post, "/payroll/calculate-salary", body: .json(body)),
            as: LossyList<PayrollResultRow>.self
        )
        return response.data.elements
            .filter { $0.code == Self.netWageNotSet }
            .compactMap { $0.name?.trimmingCharacters(in: .whitespacesAndNewlines) }
            .filter { !$0.isEmpty }
    }

    public func incompleteTaskPenalties(month: Int, year: Int, personIDs: [String]) async throws -> [IncompleteTaskPenalty] {
        let request = APIRequest.get(
            "/payroll/incomplete-task-penalties",
            query: ["month": month, "year": year, "guardIds": personIDs.joined(separator: ",")]
        )
        return try await client.send(request, as: LossyList<IncompleteTaskPenalty>.self).data.elements
    }

    public func decideIncompleteTaskPenalties(month: Int, year: Int, decisions: [IncompleteTaskDecision]) async throws {
        let body: JSONValue = [
            "month": .int(month),
            "year": .int(year),
            "decisions": .array(decisions.map(\.body)),
        ]
        try await client.perform(APIRequest(.post, "/payroll/incomplete-task-penalties/decide", body: .json(body)))
    }

    public func release(month: Int, year: Int, personIDs: [String], workforce: Workforce) async throws -> PayrollReleaseOutcome {
        let request = APIRequest(.post, "/payroll/release-bulk", body: .json(Self.batchBody(month, year, personIDs, workforce)))
        do {
            let response = try await client.send(request, as: LossyList<PayrollResultRow>.self)
            let failures = response.data.elements.compactMap { (row: PayrollResultRow) -> PayrollReleaseFailure? in
                guard let reason = row.error, !reason.isEmpty else { return nil }
                return PayrollReleaseFailure(name: row.name ?? "", reason: reason)
            }
            return failures.isEmpty ? .released : .partiallyReleased(failures)
        } catch let error as APIError {
            if error.serverMessage == Self.recalculationRequired { return .recalculationRequired }
            throw error
        }
    }

    public func emailPayslips(month: Int, year: Int, personIDs: [String], workforce: Workforce) async throws {
        let request = APIRequest(.post, "/payroll/send-payslip-email", body: .json(Self.batchBody(month, year, personIDs, workforce)))
        try await client.perform(request)
    }

    public func people(month: Int, year: Int, search: String?, workforce: Workforce, page: Int, limit: Int) async throws -> PayrollPersonPage {
        var query: QueryParameters = [
            "month": month,
            "year": year,
            "page": page,
            "limit": limit,
            "assigneeUserType": workforce.rawValue,
        ]
        query.set("search", search)
        let response = try await client.send(.get("/payroll/guard-list", query: query), as: LossyList<PayrollPerson>.self)
        return PayrollPersonPage(people: response.data.elements, total: response.total)
    }

    public func updateBankDetails(month: Int, year: Int, _ updates: [PayrollBankUpdate]) async throws {
        let body: JSONValue = ["month": .int(month), "year": .int(year), "guards": .array(updates.map(\.body))]
        try await client.perform(APIRequest(.put, "/payroll/payroll-setting/update-multiple-bank-details", body: .json(body)))
    }

    public func updateBonuses(month: Int, year: Int, _ updates: [PayrollBonusUpdate]) async throws {
        let body: JSONValue = ["month": .int(month), "year": .int(year), "guards": .array(updates.map(\.body))]
        try await client.perform(APIRequest(.post, "/payroll/update-overtime-bonus", body: .json(body)))
    }

    private static func batchBody(_ month: Int, _ year: Int, _ personIDs: [String], _ workforce: Workforce) -> JSONValue {
        [
            "year": .int(year),
            "month": .int(month),
            "guardIds": .array(personIDs.map(JSONValue.string)),
            "assigneeUserType": .int(workforce.rawValue),
        ]
    }
}
