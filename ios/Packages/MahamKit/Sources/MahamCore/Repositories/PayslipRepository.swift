import Foundation

/// The signed-in employee's own payslips.
public protocol PayslipRepository: Sendable {
    /// `GET /payroll`: the salary record of one month, or nil when the month has none (the
    /// server answers with an empty object).
    func payslip(month: Int, year: Int) async throws -> Payslip?

    /// `GET /payroll/download-salary-slip`: the payslip as a PDF.
    func downloadPayslip(personID: String, month: Int, year: Int) async throws -> Data
}

public struct LivePayslipRepository: PayslipRepository {
    private let client: APIClient

    public init(client: APIClient) {
        self.client = client
    }

    public func payslip(month: Int, year: Int) async throws -> Payslip? {
        let request = APIRequest.get("/payroll", query: ["month": month, "year": year])
        let response = try await client.send(request, as: Payslip.self)
        // The Flutter screen treats a record without a month as "no payslip".
        return response.data.month == nil ? nil : response.data
    }

    public func downloadPayslip(personID: String, month: Int, year: Int) async throws -> Data {
        let request = APIRequest.get(
            "/payroll/download-salary-slip",
            query: ["guardId": personID, "month": month, "year": year]
        )
        return try await client.data(for: request).body
    }
}
