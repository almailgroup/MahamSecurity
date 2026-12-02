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

@Suite("Payslips")
struct PayslipRepositoryTests {
    @Test("a month's record is read in full")
    func record() async throws {
        let body = """
        {"message":"List fetched","data":{"_id":"s-1","month":3,"year":2026,
          "assigneeId":{"_id":"u-1","name":"Sara","email":"sara@example.com","mobile":"55512345"},
          "basicWage":250,"grossWage":"300.5","netWage":280.25,"totalWorkingDays":26,
          "totalAttendanceDays":null,"totalPresentDays":24,"totalHolidays":2,"presentDaysWage":259.6,
          "overtimeAmount":0,"leaveDeductions":10,"penaltyDeductions":5.5,
          "leaves":{"paid":1,"unpaid":2,"compOffs":0,"floater":0},
          "bankDetails":{"accountNumber":"123456789012","accountHolderName":"Sara","bankName":"NBK","swiftCode":"NBOKKWKW"},
          "bonus":15,"bonusNote":"Good work","finalSalary":274.1,"status":2}}
        """
        let (client, transport) = try makeClient(["/api/payroll": try Fixture.encrypted(body)])

        let payslip = try #require(try await LivePayslipRepository(client: client).payslip(month: 3, year: 2026))

        #expect(try transport.onlyRequest().queryItems == ["month": "3", "year": "2026"])
        #expect(payslip.assignee == ContactPerson(id: "u-1", name: "Sara", email: "sara@example.com", mobile: "55512345"))
        #expect(payslip.grossWage == 300.5)
        #expect(payslip.totalAttendanceDays == nil)
        #expect(payslip.totalPresentDays == 24)
        #expect(payslip.unpaidLeaveDays == 2)
        #expect(payslip.bank == PayslipBankDetails(
            accountNumber: "123456789012", accountHolderName: "Sara", bankName: "NBK", swiftCode: "NBOKKWKW"
        ))
        #expect(payslip.bonusNote == "Good work")
        #expect(payslip.finalSalary == 274.1)
    }

    @Test("a month without a record answers with an empty object, read as no payslip")
    func noRecord() async throws {
        let (client, _) = try makeClient(["/api/payroll": try Fixture.encrypted(#"{"message":"x","data":{}}"#)])

        #expect(try await LivePayslipRepository(client: client).payslip(month: 1, year: 2026) == nil)
    }

    @Test("the PDF is fetched for the person and month, and returned as it came")
    func download() async throws {
        let pdf = Data("%PDF-1.4 payslip".utf8)
        let (client, transport) = try makeClient([
            "/api/payroll/download-salary-slip": HTTPResponse(
                statusCode: 200,
                headers: ["Content-Type": "application/pdf"],
                body: pdf
            ),
        ])

        let data = try await LivePayslipRepository(client: client).downloadPayslip(personID: "u-1", month: 11, year: 2026)

        #expect(data == pdf)
        #expect(try transport.onlyRequest().queryItems == ["guardId": "u-1", "month": "11", "year": "2026"])
    }
}

@Suite("Schedules: the Shift list")
struct AssignedShiftListTests {
    @Test("the list sends the search, the dates and the workforce, and reads the total")
    func query() async throws {
        let body = """
        {"data":[{"_id":"a-1","fromDate":"2026-01-01T00:00:00.000Z","toDate":"2026-01-31T00:00:00.000Z",
          "site":{"_id":"site-1","name":"Tower A","email":"tower@example.com","mobile":"22233344",
                  "address":{"fullAddress":"Block 4"}},
          "guard":{"_id":"u-8","name":"omar","email":"omar@example.com","mobile":"99988877"},
          "shift":{"_id":"s-1","shiftName":"Morning","startTime":"08:00","endTime":"16:00"},
          "instructions":[{"_id":"i-1","title":"Gate","description":"<p>Lock it</p>"}]}],
         "meta":{"total":7,"page":1,"limit":10}}
        """
        let (client, transport) = try makeClient(["/api/scheduling/assigned-schedules": try Fixture.encrypted(body)])
        let query = AssignedShiftQuery(search: "tower", fromDate: "2026-01-01", toDate: "2026-01-31", workforce: .siteSupervisors)

        let page = try await LiveSchedulingRepository(client: client).assignedShifts(query, page: 1, limit: 10)

        #expect(try transport.onlyRequest().queryItems == [
            "page": "1", "limit": "10", "search": "tower", "fromDate": "2026-01-01", "toDate": "2026-01-31",
            "assigneeUserType": "8",
        ])
        #expect(page.total == 7)
        let shift = try #require(page.shifts.first)
        #expect(shift.site?.email == "tower@example.com")
        #expect(shift.site?.mobile == "22233344")
        #expect(shift.assignee == ContactPerson(id: "u-8", name: "omar", email: "omar@example.com", mobile: "99988877"))
    }

    @Test("an empty filter sends the page alone")
    func plain() async throws {
        let (client, transport) = try makeClient([
            "/api/scheduling/assigned-schedules": try Fixture.encrypted(#"{"data":[{"_id":"a-1","guard":"u-1"}]}"#),
        ])

        let page = try await LiveSchedulingRepository(client: client)
            .assignedShifts(AssignedShiftQuery(search: ""), page: 2, limit: 10)

        #expect(try transport.onlyRequest().queryItems == ["page": "2", "limit": "10"])
        // An unpopulated person is the id alone.
        #expect(page.shifts.first?.assignee == ContactPerson(id: "u-1"))
        #expect(page.total == nil)
    }
}

@Suite("Free text rules (Flutter ExtraInput)")
struct ExtraInputRuleTests {
    private let title = ExtraInputRule(minLength: 5, maxLength: 150, requiresLetter: true)

    @Test("empty is required; spaces only are too short")
    func emptiness() {
        #expect(title.failure(for: "") == .required)
        #expect(title.failure(for: "      ") == .tooShort)
        #expect(ExtraInputRule(isRequired: false).failure(for: "") == nil)
    }

    @Test("lengths count the trimmed text in UTF-16 code units")
    func lengths() {
        #expect(title.failure(for: "  abcd  ") == .tooShort)
        #expect(title.failure(for: "abcde") == nil)
        #expect(title.failure(for: String(repeating: "a", count: 151)) == .tooLong)
        // Fewer than five characters as Swift counts them, but six code units.
        #expect(title.failure(for: "नमस्ते") == nil)
    }

    @Test("a letter of any script is needed where the rule asks for one")
    func letters() {
        #expect(title.failure(for: "12345") == .noLetter)
        #expect(title.failure(for: "١٢٣٤٥ب") == nil)
        #expect(ExtraInputRule.untouched.failure(for: "12") == nil)
        #expect(ExtraInputRule.untouched.failure(for: "1") == .tooShort)
    }
}
