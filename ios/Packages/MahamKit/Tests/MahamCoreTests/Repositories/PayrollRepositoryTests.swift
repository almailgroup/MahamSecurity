import Foundation
import Testing
@testable import MahamCore

#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

private extension URLRequest {
    var payrollQuery: [String: String] {
        guard let url, let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems else {
            return [:]
        }
        return Dictionary(items.map { ($0.name, $0.value ?? "") }, uniquingKeysWith: { first, _ in first })
    }
}

private func makeRepository(_ routes: [String: HTTPResponse]) throws -> (LivePayrollRepository, StubTransport) {
    let (client, transport, _) = try Fixture.client(
        tokens: RepositoryFixture.tokens,
        handler: RepositoryFixture.server(routes)
    )
    return (LivePayrollRepository(client: client), transport)
}

private let ok = #"{"message":"Done.","data":null}"#

/// A month summary with every part the screens read.
private let summaryJSON = """
{"guard":{"_id":"g-1","name":"Ali","email":"ali@example.com","mobile":"+96550000000","profileImage":"p.jpg",
  "guardDetails":{"guardNumber":"EMP-7","joinDate":"2025-01-10T00:00:00.000Z","guardType":{"title":"Guard"}}},
 "company":{"name":"Maham","companyDetails":{"salaryUpdateAt":"2026-03-31T08:00:00.000Z"}},
 "payrollSetting":{"basicWage":200,"grossWage":"250","netWage":300.5,
  "bankDetails":{"_id":"b-1","accountNumber":"1234567890123456","accountHolderName":"Ali","bankName":"NBK","swiftCode":"NBOKKWKW"}},
 "summary":{"totalWorkingDays":26,"totalPresentDays":24,"totalLeaves":2,"totalHolidays":4,"overtimeMinutes":90,
  "leaves":{"paid":1,"unpaid":1}},
 "payrollSummary":{"perDayWage":11.5,"presentDaysWage":276,"overTimeAmount":"12.25","unpaidLeaveCut":11.5,
  "leaveDeductions":0,"absentDeductions":5,"penaltyDeductions":2,"taxAmount":0,"finalPay":281.25,"netSalary":281.25},
 "isSalaryGiven":true,"isEmailSent":false,"bonus":10,"bonusNote":"Extra shifts","salarySetting":{"days":15},
 "deletedDayOfMonth":null,"isEligibleForSalary":true}
"""

@Suite("Company payroll: what is sent and read")
struct PayrollRepositoryTests {
    @Test("the payroll list sends the tab and the search, and drops rows without an id")
    func settingsList() async throws {
        let rows = """
        {"data":[
         {"_id":"ps-1","guard":"g-1","basicWage":200,"grossWage":"250.5","netWage":300,"effectedDate":"2026-03",
          "bankDetails":{"_id":"b-1","accountNumber":"1234","bankName":"NBK"},
          "guardDetails":{"_id":"g-1","name":"Ali","email":"ali@example.com","isDeleted":0},
          "isReleasedAllMonthSalary":false,"hasValidWorkPeriod":true,"employeeUserType":5},
         {"guard":"g-2"}
        ],"meta":{"total":9}}
        """
        let (repository, transport) = try makeRepository(["/api/payroll/payroll-setting/list": try Fixture.encrypted(rows)])

        let page = try await repository.settings(search: "ali", workforce: .siteSupervisors, page: 2, limit: 10)

        #expect(try transport.onlyRequest().payrollQuery == ["page": "2", "limit": "10", "assigneeUserType": "8", "search": "ali"])
        #expect(page.total == 9)
        let setting = try #require(page.settings.first)
        #expect(page.settings.count == 1)
        #expect(setting.personID == "g-1")
        #expect(setting.grossWage == 250.5)
        #expect(setting.effectiveMonth == "2026-03")
        #expect(setting.bank?.bankName == "NBK")
        #expect(setting.person?.name == "Ali")
        #expect(setting.hasValidWorkPeriod == true)
        #expect(setting.employeeUserType == 5)
    }

    @Test("a list without a search leaves it out")
    func settingsWithoutSearch() async throws {
        let (repository, transport) = try makeRepository([
            "/api/payroll/payroll-setting/list": try Fixture.encrypted(#"{"data":[],"meta":{"total":0}}"#),
        ])

        _ = try await repository.settings(search: nil, workforce: .employees, page: 1, limit: 10)

        #expect(try transport.onlyRequest().payrollQuery == ["page": "1", "limit": "10", "assigneeUserType": "5"])
    }

    @Test("an update puts the wages as numbers, whole ones without decimals, and the bank details")
    func updateSetting() async throws {
        let (repository, transport) = try makeRepository(["/api/payroll/payroll-setting/update": try Fixture.encrypted(ok)])

        try await repository.updateSetting(PayrollSettingUpdate(
            settingID: "ps-1", personID: "g-1", basicWage: 200, grossWage: 250.5, netWage: 300,
            effectiveMonth: "2026-04", accountNumber: "1234567890123456", accountHolderName: "Ali",
            bankName: "NBK", swiftCode: "NBOKKWKW"
        ))

        let request = try transport.onlyRequest()
        #expect(request.httpMethod == "PUT")
        #expect(try Fixture.decryptedBody(of: request) == [
            "payrollSettingId": "ps-1", "guardId": "g-1", "basicWage": 200, "grossWage": 250.5, "netWage": 300,
            "effectedDate": "2026-04", "accountNumber": "1234567890123456", "accountHolderName": "Ali",
            "bankName": "NBK", "swiftCode": "NBOKKWKW",
        ])
    }

    @Test("the history names the person and reads the person and the revisions")
    func history() async throws {
        let body = """
        {"data":{"employee":{"_id":"g-1","name":"Ali","email":"ali@example.com","mobile":"+965"},
          "records":[{"_id":"r-2","basicWage":220,"grossWage":260,"netWage":310,"effectedDate":"2026-04-01T00:00:00.000Z","isCurrent":true},
                     {"_id":"r-1","basicWage":200,"grossWage":250,"netWage":300},{"basicWage":1}]}}
        """
        let (repository, transport) = try makeRepository(["/api/payroll/payroll-setting/history": try Fixture.encrypted(body)])

        let history = try await repository.history(personID: "g-1")

        #expect(try transport.onlyRequest().payrollQuery == ["guardId": "g-1"])
        #expect(history.person?.name == "Ali")
        #expect(history.revisions.map(\.id) == ["r-2", "r-1"])
        #expect(history.revisions.first?.isCurrent == true)
        #expect(history.revisions.first?.effectiveDate != nil)
    }

    @Test("the month statuses and the month's totals send the year, the month and the tab")
    func dashboard() async throws {
        let statuses = """
        {"data":[{"month":1,"year":2026,"totalGuards":4,"paid":4,"status":"COMPLETED"},
                 {"month":"2","year":2026,"status":"PARTIAL"},{"month":3,"status":"SOMETHING_NEW"},{"year":2026}]}
        """
        let (repository, transport) = try makeRepository([
            "/api/payroll/monthly-status": try Fixture.encrypted(statuses),
            "/api/payroll/dashboard-summary": try Fixture.encrypted(#"{"data":{"totalGuards":"12","guardToBePaid":5,"totalBankTransfer":1500.75}}"#),
        ])

        let months = try await repository.monthStatuses(year: 2026, workforce: .employees)
        let totals = try await repository.dashboardSummary(month: 3, year: 2026, workforce: .siteSupervisors)

        #expect(transport.requests.map(\.payrollQuery) == [
            ["year": "2026", "assigneeUserType": "5"],
            ["month": "3", "year": "2026", "assigneeUserType": "8"],
        ])
        #expect(months.map(\.month) == [1, 2, 3])
        #expect(months.map(\.state) == [.completed, .partial, nil])
        #expect(months.first?.totalPeople == 4)
        #expect(totals == PayrollDashboardSummary(totalPeople: 12, peopleToBePaid: 5, totalBankTransfer: 1500.75))
    }

    @Test("the month's people send the filter and read every part of a summary")
    func monthlySummaries() async throws {
        let (repository, transport) = try makeRepository([
            "/api/payroll/bulk-monthly-summary": try Fixture.encrypted(#"{"data":[\#(summaryJSON),{"guard":{}}],"meta":{"total":3}}"#),
        ])
        let query = MonthlyPayrollQuery(month: 3, year: 2026, workforce: .employees, search: "ali", employeeTypeID: "t-1")

        let page = try await repository.monthlySummaries(query, page: 1, limit: 10)

        #expect(try transport.onlyRequest().payrollQuery == [
            "month": "3", "year": "2026", "page": "1", "limit": "10", "assigneeUserType": "5",
            "guardTypeId": "t-1", "search": "ali",
        ])
        #expect(page.total == 3)
        #expect(page.summaries.count == 1)
        let summary = try #require(page.summaries.first)
        #expect(summary.id == "g-1")
        #expect(summary.personNumber == "EMP-7")
        #expect(summary.employeeTypeTitle == "Guard")
        #expect(summary.companyName == "Maham")
        #expect(summary.salaryUpdatedAt != nil)
        #expect(summary.wages?.grossWage == 250)
        #expect(summary.wages?.bank?.swiftCode == "NBOKKWKW")
        #expect(summary.attendance?.unpaidLeaves == 1)
        #expect(summary.salary?.overtimeAmount == 12.25)
        #expect(summary.salary?.netSalary == 281.25)
        #expect(summary.isSalaryGiven)
        #expect(!summary.isEmailSent)
        #expect(summary.salarySettingDays == 15)
        #expect(summary.deletedDayOfMonth == nil)
    }

    @Test("one person's month is nil when the server sends an empty record")
    func monthlySummary() async throws {
        let (emptyRepository, transport) = try makeRepository([
            "/api/payroll/monthly-summary": try Fixture.encrypted(#"{"data":{}}"#),
        ])
        let (filledRepository, _) = try makeRepository([
            "/api/payroll/monthly-summary": try Fixture.encrypted(#"{"data":\#(summaryJSON)}"#),
        ])

        let empty = try await emptyRepository.monthlySummary(personID: "g-1", month: 2, year: 2026)
        let filled = try await filledRepository.monthlySummary(personID: "g-1", month: 3, year: 2026)

        #expect(empty == nil)
        #expect(filled?.bonus == 10)
        #expect(try transport.onlyRequest().payrollQuery == ["guardId": "g-1", "month": "2", "year": "2026"])
    }

    @Test("a profile is read from the employee or the site supervisor record, with its join date")
    func profiles() async throws {
        let (repository, transport) = try makeRepository([
            "/api/gaurd/get-guard": try Fixture.encrypted(
                #"{"data":{"name":"Ali","email":"ali@example.com","isDeleted":1,"deletedAt":"2026-02-10T00:00:00.000Z","guard":{"joinDate":"2025-01-10T00:00:00.000Z"}}}"#
            ),
            "/api/site-supervisor/get": try Fixture.encrypted(
                #"{"data":{"name":"Sara","supervisor":{"joinDate":"2024-06-01T00:00:00.000Z"}}}"#
            ),
        ])

        let employee = try await repository.profile(personID: "g-1", workforce: .employees)
        let supervisor = try await repository.profile(personID: "s-1", workforce: .siteSupervisors)

        #expect(transport.requests.map(\.payrollQuery) == [
            ["guardId": "g-1", "isPermission": "true"],
            ["siteSupervisorId": "s-1"],
        ])
        #expect(employee.isDeleted == 1)
        #expect(employee.deletedAt != nil)
        #expect(employee.joinDate == ISO8601DateFormatter().date(from: "2025-01-10T00:00:00Z"))
        #expect(supervisor.name == "Sara")
        #expect(supervisor.joinDate == ISO8601DateFormatter().date(from: "2024-06-01T00:00:00Z"))
    }

    @Test("working the salaries out names the people without a net wage")
    func calculate() async throws {
        let rows = """
        {"data":[{"name":"Ali","code":"NET_WAGE_NOT_SET"},{"name":"Sara","code":"OK"},{"name":"  ","code":"NET_WAGE_NOT_SET"},
                 {"name":" Omar ","code":"NET_WAGE_NOT_SET"}]}
        """
        let (repository, transport) = try makeRepository(["/api/payroll/calculate-salary": try Fixture.encrypted(rows)])

        let missing = try await repository.calculateSalaries(month: 3, year: 2026, workforce: .siteSupervisors)

        #expect(missing == ["Ali", "Omar"])
        #expect(try Fixture.decryptedBody(of: transport.onlyRequest()) == ["month": 3, "year": 2026, "assigneeUserType": 8])
    }

    @Test("incomplete tasks are asked for with the people joined by commas, and decided with or without a penalty")
    func incompleteTasks() async throws {
        let tasks = """
        {"data":[{"_id":"st-1","guardId":"g-1","guardName":"Ali","taskTitle":"Patrol","startDate":"2026-03-04T06:00:00.000Z","taskId":"t-1"},{"guardName":"x"}]}
        """
        let (repository, transport) = try makeRepository([
            "/api/payroll/incomplete-task-penalties": try Fixture.encrypted(tasks),
            "/api/payroll/incomplete-task-penalties/decide": try Fixture.encrypted(ok),
        ])

        let found = try await repository.incompleteTaskPenalties(month: 3, year: 2026, personIDs: ["g-1", "g-2"])
        try await repository.decideIncompleteTaskPenalties(month: 3, year: 2026, decisions: [
            IncompleteTaskDecision(scheduledTaskID: "st-1", appliesPenalty: true, penaltyAmount: 2.5, comments: "Missed it"),
            IncompleteTaskDecision(scheduledTaskID: "st-2", appliesPenalty: false, penaltyAmount: 9, comments: "ignored"),
        ])

        #expect(found.map(\.id) == ["st-1"])
        #expect(found.first?.personName == "Ali")
        #expect(found.first?.taskTitle == "Patrol")
        #expect(transport.requests[0].payrollQuery == ["month": "3", "year": "2026", "guardIds": "g-1,g-2"])
        #expect(try Fixture.decryptedBody(of: transport.requests[1]) == [
            "month": 3, "year": 2026,
            "decisions": [
                ["scheduledTaskId": "st-1", "applyPenalty": true, "penaltyAmount": 2.5, "comments": "Missed it"],
                ["scheduledTaskId": "st-2", "applyPenalty": false],
            ],
        ])
    }

    @Test("a release that pays everyone is released, with the people and the tab sent")
    func released() async throws {
        let (repository, transport) = try makeRepository([
            "/api/payroll/release-bulk": try Fixture.encrypted(#"{"data":[{"name":"Ali"},{"name":"Sara","error":""}]}"#),
        ])

        let outcome = try await repository.release(month: 3, year: 2026, personIDs: ["g-1", "g-2"], workforce: .employees)

        #expect(outcome == .released)
        #expect(try Fixture.decryptedBody(of: transport.onlyRequest()) == [
            "year": 2026, "month": 3, "guardIds": ["g-1", "g-2"], "assigneeUserType": 5,
        ])
    }

    @Test("a release with rows that failed names them and their reasons")
    func partiallyReleased() async throws {
        let (repository, _) = try makeRepository([
            "/api/payroll/release-bulk": try Fixture.encrypted(#"{"data":[{"name":"Ali"},{"name":"Sara","error":"No bank details"}]}"#),
        ])

        let outcome = try await repository.release(month: 3, year: 2026, personIDs: ["g-1", "g-2"], workforce: .employees)

        #expect(outcome == .partiallyReleased([PayrollReleaseFailure(name: "Sara", reason: "No bank details")]))
    }

    @Test("a month whose salaries changed asks for them to be worked out again; other errors are thrown")
    func releaseErrors() async throws {
        let (recalculate, _) = try makeRepository([
            "/api/payroll/release-bulk": Fixture.plain(#"{"error":"recalculation_required"}"#, status: 400),
        ])
        let (failing, _) = try makeRepository([
            "/api/payroll/release-bulk": Fixture.plain(#"{"error":"Payroll month is locked."}"#, status: 400),
        ])

        let outcome = try await recalculate.release(month: 3, year: 2026, personIDs: ["g-1"], workforce: .employees)

        #expect(outcome == .recalculationRequired)
        await #expect(throws: APIError.http(HTTPFailure(status: 400, message: "Payroll month is locked."))) {
            _ = try await failing.release(month: 3, year: 2026, personIDs: ["g-1"], workforce: .employees)
        }
    }

    @Test("emailing payslips sends the same people and tab")
    func email() async throws {
        let (repository, transport) = try makeRepository(["/api/payroll/send-payslip-email": try Fixture.encrypted(ok)])

        try await repository.emailPayslips(month: 2, year: 2026, personIDs: ["g-3"], workforce: .siteSupervisors)

        #expect(try Fixture.decryptedBody(of: transport.onlyRequest()) == [
            "year": 2026, "month": 2, "guardIds": ["g-3"], "assigneeUserType": 8,
        ])
    }

    @Test("the month's people send the search and read their bank, salary and release")
    func people() async throws {
        let rows = """
        {"data":[{"_id":"g-1","name":"Ali","email":"ali@example.com","userType":5,"payslipReleased":true,
          "bankDetails":{"accountNumber":"1234"},"salaryData":{"bonus":"10.5","bonusNote":"Extra","presentDaysWage":276,
          "overtimeAmount":12,"leaveDeductions":1,"absentDeductions":2,"penaltyDeductions":3,"taxAmount":0}},{"name":"x"}],
         "meta":{"total":2}}
        """
        let (repository, transport) = try makeRepository(["/api/payroll/guard-list": try Fixture.encrypted(rows)])

        let page = try await repository.people(month: 3, year: 2026, search: "ali", workforce: .employees, page: 1, limit: 10)

        #expect(try transport.onlyRequest().payrollQuery == [
            "month": "3", "year": "2026", "page": "1", "limit": "10", "assigneeUserType": "5", "search": "ali",
        ])
        #expect(page.total == 2)
        let person = try #require(page.people.first)
        #expect(page.people.count == 1)
        #expect(person.isPayslipReleased)
        #expect(person.bank?.accountNumber == "1234")
        #expect(person.salary?.bonus == 10.5)
        #expect(person.salary?.penaltyDeductions == 3)
    }

    @Test("bank details are put and bonuses posted for the month, one entry per person")
    func monthEditors() async throws {
        let (repository, transport) = try makeRepository([
            "/api/payroll/payroll-setting/update-multiple-bank-details": try Fixture.encrypted(ok),
            "/api/payroll/update-overtime-bonus": try Fixture.encrypted(ok),
        ])

        try await repository.updateBankDetails(month: 3, year: 2026, [
            PayrollBankUpdate(personID: "g-1", accountNumber: "1234567890123456", accountHolderName: "Ali", bankName: "NBK", swiftCode: "NBOKKWKW"),
        ])
        try await repository.updateBonuses(month: 3, year: 2026, [
            PayrollBonusUpdate(personID: "g-1", bonus: 10.5, bonusNote: "Extra", penaltyDeductions: 3),
        ])

        #expect(transport.requests.map(\.httpMethod) == ["PUT", "POST"])
        let bodies = try transport.requests.map { try Fixture.decryptedBody(of: $0) }
        #expect(bodies == [
            ["month": 3, "year": 2026, "guards": [
                ["guardId": "g-1", "accountNumber": "1234567890123456", "accountHolderName": "Ali", "bankName": "NBK", "swiftCode": "NBOKKWKW"],
            ]],
            ["month": 3, "year": 2026, "guards": [
                ["id": "g-1", "bonus": 10.5, "bonusNote": "Extra", "penaltyDeductions": 3],
            ]],
        ])
    }
}
