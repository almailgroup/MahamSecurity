import Foundation
import MahamCore
@testable import MahamFeatures

/// Plays the payroll calls: each answer is set by the test, each request kept.
final class StubPayrollRepository: PayrollRepository, @unchecked Sendable {
    struct Batch: Sendable, Equatable {
        let month: Int
        let year: Int
        let personIDs: [String]
        let workforce: Workforce
    }

    let settingQueries = Locked<[(search: String?, workforce: Workforce, page: Int)]>([])
    let settingPages = Locked<Result<PayrollSettingPage, APIError>>(.success(PayrollSettingPage()))
    let settingUpdates = Locked<[PayrollSettingUpdate]>([])
    let historyReads = Locked<[String]>([])
    let historyAnswer = Locked<Result<PayrollHistory, APIError>>(.success(PayrollHistory()))
    let statusReads = Locked<[(year: Int, workforce: Workforce)]>([])
    let statuses = Locked<Result<[PayrollMonthStatus], APIError>>(.success([]))
    let summaryReads = Locked<[(month: Int, year: Int, workforce: Workforce)]>([])
    let dashboard = Locked<Result<PayrollDashboardSummary, APIError>>(.success(PayrollDashboardSummary()))
    let monthlyQueries = Locked<[MonthlyPayrollQuery]>([])
    let monthlyPage = Locked<Result<MonthlyPayrollPage, APIError>>(.success(MonthlyPayrollPage()))
    let personMonthReads = Locked<[(month: Int, year: Int)]>([])
    let personMonths = Locked<[Int: MonthlyPayrollSummary]>([:])
    let profileReads = Locked<[(personID: String, workforce: Workforce)]>([])
    let profileAnswer = Locked<Result<PayrollProfile, APIError>>(.success(PayrollProfile()))
    let calculations = Locked<[Batch]>([])
    let calculationAnswer = Locked<Result<[String], APIError>>(.success([]))
    let taskReads = Locked<[[String]]>([])
    let tasks = Locked<Result<[IncompleteTaskPenalty], APIError>>(.success([]))
    let decisions = Locked<[[IncompleteTaskDecision]]>([])
    let decisionOutcome = Locked<Result<Void, APIError>>(.success(()))
    let releases = Locked<[Batch]>([])
    let releaseOutcomes = Locked<[Result<PayrollReleaseOutcome, APIError>]>([.success(.released)])
    let emails = Locked<[Batch]>([])
    let emailOutcome = Locked<Result<Void, APIError>>(.success(()))
    let peopleQueries = Locked<[String?]>([])
    let peoplePage = Locked<Result<PayrollPersonPage, APIError>>(.success(PayrollPersonPage()))
    let bankUpdates = Locked<[[PayrollBankUpdate]]>([])
    let bonusUpdates = Locked<[[PayrollBonusUpdate]]>([])
    let saveOutcome = Locked<Result<Void, APIError>>(.success(()))

    func settings(search: String?, workforce: Workforce, page: Int, limit: Int) async throws -> PayrollSettingPage {
        settingQueries.update { $0.append((search, workforce, page)) }
        return try settingPages.get().get()
    }

    func updateSetting(_ update: PayrollSettingUpdate) async throws {
        settingUpdates.update { $0.append(update) }
        try saveOutcome.get().get()
    }

    func history(personID: String) async throws -> PayrollHistory {
        historyReads.update { $0.append(personID) }
        return try historyAnswer.get().get()
    }

    func monthStatuses(year: Int, workforce: Workforce) async throws -> [PayrollMonthStatus] {
        statusReads.update { $0.append((year, workforce)) }
        return try statuses.get().get()
    }

    func dashboardSummary(month: Int, year: Int, workforce: Workforce) async throws -> PayrollDashboardSummary {
        summaryReads.update { $0.append((month, year, workforce)) }
        return try dashboard.get().get()
    }

    func monthlySummaries(_ query: MonthlyPayrollQuery, page: Int, limit: Int) async throws -> MonthlyPayrollPage {
        monthlyQueries.update { $0.append(query) }
        return try monthlyPage.get().get()
    }

    func monthlySummary(personID: String, month: Int, year: Int) async throws -> MonthlyPayrollSummary? {
        personMonthReads.update { $0.append((month, year)) }
        return personMonths.get()[month]
    }

    func profile(personID: String, workforce: Workforce) async throws -> PayrollProfile {
        profileReads.update { $0.append((personID, workforce)) }
        return try profileAnswer.get().get()
    }

    func calculateSalaries(month: Int, year: Int, workforce: Workforce) async throws -> [String] {
        calculations.update { $0.append(Batch(month: month, year: year, personIDs: [], workforce: workforce)) }
        return try calculationAnswer.get().get()
    }

    func incompleteTaskPenalties(month: Int, year: Int, personIDs: [String]) async throws -> [IncompleteTaskPenalty] {
        taskReads.update { $0.append(personIDs) }
        return try tasks.get().get()
    }

    func decideIncompleteTaskPenalties(month: Int, year: Int, decisions: [IncompleteTaskDecision]) async throws {
        self.decisions.update { $0.append(decisions) }
        try decisionOutcome.get().get()
    }

    /// The outcomes are used in order; the last one repeats.
    func release(month: Int, year: Int, personIDs: [String], workforce: Workforce) async throws -> PayrollReleaseOutcome {
        releases.update { $0.append(Batch(month: month, year: year, personIDs: personIDs, workforce: workforce)) }
        let outcome = releaseOutcomes.update { (outcomes: inout [Result<PayrollReleaseOutcome, APIError>]) in
            outcomes.count > 1 ? outcomes.removeFirst() : outcomes[0]
        }
        return try outcome.get()
    }

    func emailPayslips(month: Int, year: Int, personIDs: [String], workforce: Workforce) async throws {
        emails.update { $0.append(Batch(month: month, year: year, personIDs: personIDs, workforce: workforce)) }
        try emailOutcome.get().get()
    }

    func people(month: Int, year: Int, search: String?, workforce: Workforce, page: Int, limit: Int) async throws -> PayrollPersonPage {
        peopleQueries.update { $0.append(search) }
        return try peoplePage.get().get()
    }

    func updateBankDetails(month: Int, year: Int, _ updates: [PayrollBankUpdate]) async throws {
        bankUpdates.update { $0.append(updates) }
        try saveOutcome.get().get()
    }

    func updateBonuses(month: Int, year: Int, _ updates: [PayrollBonusUpdate]) async throws {
        bonusUpdates.update { $0.append(updates) }
        try saveOutcome.get().get()
    }
}

/// A company account in Kuwait, its payroll calls, and a clock that stands still.
@MainActor
struct PayrollHarness {
    let menu: MenuHarness
    let payroll = StubPayrollRepository()
    let changes = PayrollChangeLog()
    let time: Timekeeper

    /// - Parameter now: An ISO 8601 moment; the company's zone is Asia/Kuwait.
    init(
        _ accountType: AccountType = .company,
        permissions: [PermissionKey] = [],
        now: String = "2026-03-15T09:00:00Z",
        createdAt: String? = nil
    ) async {
        var user = HomeSample.user(accountType)
        user.createdAt = createdAt.map(PayrollSample.date)
        menu = await MenuHarness(user: user, permissions: PermissionSet(permissions))
        let moment = PayrollSample.date(now)
        // Pauses pass at once, so a search settles without waiting.
        time = Timekeeper(now: { moment }, sleep: { _ in })
    }

    var session: SessionStore { menu.session }
    var navigation: NavigationState { menu.navigation }
    var messages: MessageCenter { menu.messages }
    var pushed: [Route] { menu.pushed }

    var period: PayrollMonth { PayrollMonth(month: 2, year: 2026, workforce: .employees) }
}

enum PayrollSample {
    static func date(_ text: String) -> Date {
        ISO8601DateFormatter().date(from: text) ?? Date(timeIntervalSince1970: 0)
    }

    static let bank = PayrollBankDetails(
        id: "b-1",
        accountNumber: "1234567890123456",
        accountHolderName: "Ali Hassan",
        bankName: "NBK",
        swiftCode: "NBOKKWKW"
    )

    static func setting(
        id: String = "ps-1",
        personID: String? = "g-1",
        bank: PayrollBankDetails? = PayrollSample.bank,
        isDeleted: Int? = 0,
        isFullyPaid: Bool? = false,
        hasValidWorkPeriod: Bool? = true,
        employeeUserType: Int? = 5
    ) -> PayrollSetting {
        PayrollSetting(
            id: id,
            personID: personID,
            basicWage: 200,
            grossWage: 250.5,
            netWage: 300,
            effectiveMonth: "2026-03",
            bank: bank,
            person: PayrollPersonSummary(id: personID, name: "Ali Hassan", email: "ali@example.com", isDeleted: isDeleted),
            isReleasedAllMonthSalary: isFullyPaid,
            hasValidWorkPeriod: hasValidWorkPeriod,
            employeeUserType: employeeUserType
        )
    }

    static func summary(
        id: String = "g-1",
        name: String = "Ali Hassan",
        isSalaryGiven: Bool = false,
        isEmailSent: Bool = false,
        wages: PayrollWages? = PayrollWages(basicWage: 200, grossWage: 250, netWage: 300, bank: PayrollSample.bank),
        joinDate: String? = "2025-01-10T00:00:00Z"
    ) -> MonthlyPayrollSummary {
        MonthlyPayrollSummary(
            id: id,
            name: name,
            email: "\(id)@example.com",
            mobile: "+96550000000",
            personNumber: "EMP-7",
            joinDate: joinDate.map(date),
            employeeTypeTitle: "Guard",
            companyName: "Maham",
            salaryUpdatedAt: date("2026-03-01T10:30:00Z"),
            wages: wages,
            attendance: PayrollAttendanceSummary(totalWorkingDays: 26, totalPresentDays: 24, totalHolidays: 4, unpaidLeaves: 1),
            salary: PayrollSalaryFigures(
                perDayWage: 11.5,
                presentDaysWage: 276,
                overtimeAmount: 12.25,
                unpaidLeaveCut: 11.5,
                leaveDeductions: 0,
                absentDeductions: 5,
                penaltyDeductions: 2,
                taxAmount: 0,
                netSalary: 281.25
            ),
            isSalaryGiven: isSalaryGiven,
            isEmailSent: isEmailSent,
            bonus: 10,
            bonusNote: "Extra shifts"
        )
    }

    static func person(
        id: String,
        name: String = "Ali Hassan",
        email: String = "ali@example.com",
        isReleased: Bool = false,
        bank: PayrollBankDetails? = PayrollSample.bank,
        bonus: Double? = nil,
        bonusNote: String? = nil
    ) -> PayrollPerson {
        PayrollPerson(
            id: id,
            name: name,
            email: email,
            userType: 5,
            bank: bank,
            isPayslipReleased: isReleased,
            salary: PayrollSalaryData(
                bonus: bonus,
                bonusNote: bonusNote,
                presentDaysWage: 276,
                overtimeAmount: 12,
                leaveDeductions: 1,
                absentDeductions: 2,
                penaltyDeductions: 3,
                taxAmount: 0
            )
        )
    }
}
