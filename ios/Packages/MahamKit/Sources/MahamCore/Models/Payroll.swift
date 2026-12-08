import Foundation

/// The bank account a salary is paid into, as a payroll setting keeps it. The record has
/// an `_id` of its own once bank details were saved.
public struct PayrollBankDetails: Sendable, Hashable, Decodable {
    public var id: String?
    public var accountNumber: String?
    public var accountHolderName: String?
    public var bankName: String?
    public var swiftCode: String?

    public init(
        id: String? = nil,
        accountNumber: String? = nil,
        accountHolderName: String? = nil,
        bankName: String? = nil,
        swiftCode: String? = nil
    ) {
        self.id = id
        self.accountNumber = accountNumber
        self.accountHolderName = accountHolderName
        self.bankName = bankName
        self.swiftCode = swiftCode
    }

    /// Whether bank details were ever saved (Flutter checks `bankDetails._id`).
    public var isRecorded: Bool { !(id ?? "").isEmpty }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case accountNumber, accountHolderName, bankName, swiftCode
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = container.lenientID(.id)
        accountNumber = container.lenientString(.accountNumber)
        accountHolderName = container.lenientString(.accountHolderName)
        bankName = container.lenientString(.bankName)
        swiftCode = container.lenientString(.swiftCode)
    }
}

/// The person a payroll setting belongs to (`guardDetails` of the list).
public struct PayrollPersonSummary: Sendable, Hashable, Decodable {
    public var id: String?
    public var name: String?
    public var email: String?
    public var profileImage: String?
    public var isDeleted: Int?
    public var deletedAt: Date?
    public var userType: Int?

    public init(
        id: String? = nil,
        name: String? = nil,
        email: String? = nil,
        profileImage: String? = nil,
        isDeleted: Int? = nil,
        deletedAt: Date? = nil,
        userType: Int? = nil
    ) {
        self.id = id
        self.name = name
        self.email = email
        self.profileImage = profileImage
        self.isDeleted = isDeleted
        self.deletedAt = deletedAt
        self.userType = userType
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case name, email, profileImage, isDeleted, deletedAt, userType
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = container.lenientID(.id)
        name = container.lenientString(.name)
        email = container.lenientString(.email)
        profileImage = container.lenientString(.profileImage)
        isDeleted = container.lenientInt(.isDeleted)
        deletedAt = container.lenientDate(.deletedAt)
        userType = container.lenientInt(.userType)
    }
}

/// One person's wage and bank settings (`GET /payroll/payroll-setting/list`). Amounts are
/// in Kuwaiti dinars.
public struct PayrollSetting: Sendable, Hashable, Identifiable, Decodable {
    public var id: String
    /// The person's user id (`guard`), which the history, the payslips and the update name.
    public var personID: String?
    public var basicWage: Double?
    public var grossWage: Double?
    public var netWage: Double?
    /// The month the wages take effect, `yyyy-MM`.
    public var effectiveMonth: String?
    public var bank: PayrollBankDetails?
    public var person: PayrollPersonSummary?
    /// True when every month of a deleted person's employment was paid.
    public var isReleasedAllMonthSalary: Bool?
    /// False when the person left before the day they joined.
    public var hasValidWorkPeriod: Bool?
    /// 5 for an employee, 8 for a site supervisor.
    public var employeeUserType: Int?
    public var joinDate: Date?

    public init(
        id: String,
        personID: String? = nil,
        basicWage: Double? = nil,
        grossWage: Double? = nil,
        netWage: Double? = nil,
        effectiveMonth: String? = nil,
        bank: PayrollBankDetails? = nil,
        person: PayrollPersonSummary? = nil,
        isReleasedAllMonthSalary: Bool? = nil,
        hasValidWorkPeriod: Bool? = nil,
        employeeUserType: Int? = nil,
        joinDate: Date? = nil
    ) {
        self.id = id
        self.personID = personID
        self.basicWage = basicWage
        self.grossWage = grossWage
        self.netWage = netWage
        self.effectiveMonth = effectiveMonth
        self.bank = bank
        self.person = person
        self.isReleasedAllMonthSalary = isReleasedAllMonthSalary
        self.hasValidWorkPeriod = hasValidWorkPeriod
        self.employeeUserType = employeeUserType
        self.joinDate = joinDate
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case personID = "guard"
        case basicWage, grossWage, netWage
        case effectiveMonth = "effectedDate"
        case bank = "bankDetails"
        case person = "guardDetails"
        case isReleasedAllMonthSalary, hasValidWorkPeriod, employeeUserType, joinDate
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        guard let id = container.lenientID(.id) else {
            throw DecodingError.keyNotFound(CodingKeys.id, .init(codingPath: decoder.codingPath, debugDescription: "A payroll setting needs an id."))
        }
        self.id = id
        personID = container.lenientID(.personID)
        basicWage = container.lenientDouble(.basicWage)
        grossWage = container.lenientDouble(.grossWage)
        netWage = container.lenientDouble(.netWage)
        effectiveMonth = container.lenientString(.effectiveMonth)
        bank = container.lenient(PayrollBankDetails.self, .bank)
        person = container.lenient(PayrollPersonSummary.self, .person)
        isReleasedAllMonthSalary = container.lenientBool(.isReleasedAllMonthSalary)
        hasValidWorkPeriod = container.lenientBool(.hasValidWorkPeriod)
        employeeUserType = container.lenientInt(.employeeUserType)
        joinDate = container.lenientDate(.joinDate)
    }
}

public struct PayrollSettingPage: Sendable, Hashable {
    public var settings: [PayrollSetting]
    public var total: Int?

    public init(settings: [PayrollSetting] = [], total: Int? = nil) {
        self.settings = settings
        self.total = total
    }
}

/// One revision of a person's wages (`records` of `GET /payroll/payroll-setting/history`).
public struct PayrollRevision: Sendable, Hashable, Identifiable, Decodable {
    public var id: String
    public var basicWage: Double?
    public var grossWage: Double?
    public var netWage: Double?
    public var effectiveDate: Date?
    public var createdAt: Date?
    public var isCurrent: Bool?

    public init(
        id: String,
        basicWage: Double? = nil,
        grossWage: Double? = nil,
        netWage: Double? = nil,
        effectiveDate: Date? = nil,
        createdAt: Date? = nil,
        isCurrent: Bool? = nil
    ) {
        self.id = id
        self.basicWage = basicWage
        self.grossWage = grossWage
        self.netWage = netWage
        self.effectiveDate = effectiveDate
        self.createdAt = createdAt
        self.isCurrent = isCurrent
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case basicWage, grossWage, netWage
        case effectiveDate = "effectedDate"
        case createdAt, isCurrent
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        guard let id = container.lenientID(.id) else {
            throw DecodingError.keyNotFound(CodingKeys.id, .init(codingPath: decoder.codingPath, debugDescription: "A revision needs an id."))
        }
        self.id = id
        basicWage = container.lenientDouble(.basicWage)
        grossWage = container.lenientDouble(.grossWage)
        netWage = container.lenientDouble(.netWage)
        effectiveDate = container.lenientDate(.effectiveDate)
        createdAt = container.lenientDate(.createdAt)
        isCurrent = container.lenientBool(.isCurrent)
    }
}

/// A person's wage history, newest revision first.
public struct PayrollHistory: Sendable, Hashable, Decodable {
    public var person: ContactPerson?
    public var revisions: [PayrollRevision]

    public init(person: ContactPerson? = nil, revisions: [PayrollRevision] = []) {
        self.person = person
        self.revisions = revisions
    }

    private enum CodingKeys: String, CodingKey {
        case person = "employee"
        case revisions = "records"
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        person = container.lenient(ContactPerson.self, .person)
        revisions = container.lenientList(of: PayrollRevision.self, .revisions)
    }
}

/// How far a month's payroll got, as `GET /payroll/monthly-status` reports it.
public enum PayrollMonthState: String, Sendable, Hashable, CaseIterable {
    case noEmployees = "NO_EMPLOYEES"
    case pending = "PENDING"
    case partial = "PARTIAL"
    case completed = "COMPLETED"
}

/// One month of the payroll year.
public struct PayrollMonthStatus: Sendable, Hashable, Decodable {
    public var month: Int
    public var year: Int?
    public var totalPeople: Int?
    public var paid: Int?
    /// The server's word; nil when it is one the app does not know.
    public var state: PayrollMonthState?

    public init(month: Int, year: Int? = nil, totalPeople: Int? = nil, paid: Int? = nil, state: PayrollMonthState? = nil) {
        self.month = month
        self.year = year
        self.totalPeople = totalPeople
        self.paid = paid
        self.state = state
    }

    private enum CodingKeys: String, CodingKey {
        case month, year
        case totalPeople = "totalGuards"
        case paid, status
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        guard let month = container.lenientInt(.month) else {
            throw DecodingError.keyNotFound(CodingKeys.month, .init(codingPath: decoder.codingPath, debugDescription: "A month status needs its month."))
        }
        self.month = month
        year = container.lenientInt(.year)
        totalPeople = container.lenientInt(.totalPeople)
        paid = container.lenientInt(.paid)
        state = container.lenientString(.status).flatMap(PayrollMonthState.init(rawValue:))
    }
}

/// The totals of a payroll month (`GET /payroll/dashboard-summary`).
public struct PayrollDashboardSummary: Sendable, Hashable, Decodable {
    public var totalPeople: Int?
    public var peopleToBePaid: Int?
    public var totalBankTransfer: Double?

    public init(totalPeople: Int? = nil, peopleToBePaid: Int? = nil, totalBankTransfer: Double? = nil) {
        self.totalPeople = totalPeople
        self.peopleToBePaid = peopleToBePaid
        self.totalBankTransfer = totalBankTransfer
    }

    private enum CodingKeys: String, CodingKey {
        case totalPeople = "totalGuards"
        case peopleToBePaid = "guardToBePaid"
        case totalBankTransfer
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        totalPeople = container.lenientInt(.totalPeople)
        peopleToBePaid = container.lenientInt(.peopleToBePaid)
        totalBankTransfer = container.lenientDouble(.totalBankTransfer)
    }
}

/// The wages a month's salary is worked out from (`payrollSetting` of a month summary).
public struct PayrollWages: Sendable, Hashable, Decodable {
    public var basicWage: Double?
    public var grossWage: Double?
    public var netWage: Double?
    public var bank: PayrollBankDetails?

    public init(basicWage: Double? = nil, grossWage: Double? = nil, netWage: Double? = nil, bank: PayrollBankDetails? = nil) {
        self.basicWage = basicWage
        self.grossWage = grossWage
        self.netWage = netWage
        self.bank = bank
    }

    private enum CodingKeys: String, CodingKey {
        case basicWage, grossWage, netWage
        case bank = "bankDetails"
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        basicWage = container.lenientDouble(.basicWage)
        grossWage = container.lenientDouble(.grossWage)
        netWage = container.lenientDouble(.netWage)
        bank = container.lenient(PayrollBankDetails.self, .bank)
    }
}

/// The days of a payroll month (`summary` of a month summary).
public struct PayrollAttendanceSummary: Sendable, Hashable, Decodable {
    public var totalWorkingDays: Int?
    public var totalPresentDays: Int?
    public var totalLeaves: Int?
    public var totalHolidays: Int?
    public var overtimeMinutes: Int?
    public var paidLeaves: Int?
    public var unpaidLeaves: Int?

    public init(
        totalWorkingDays: Int? = nil,
        totalPresentDays: Int? = nil,
        totalLeaves: Int? = nil,
        totalHolidays: Int? = nil,
        overtimeMinutes: Int? = nil,
        paidLeaves: Int? = nil,
        unpaidLeaves: Int? = nil
    ) {
        self.totalWorkingDays = totalWorkingDays
        self.totalPresentDays = totalPresentDays
        self.totalLeaves = totalLeaves
        self.totalHolidays = totalHolidays
        self.overtimeMinutes = overtimeMinutes
        self.paidLeaves = paidLeaves
        self.unpaidLeaves = unpaidLeaves
    }

    private enum CodingKeys: String, CodingKey {
        case totalWorkingDays, totalPresentDays, totalLeaves, totalHolidays, overtimeMinutes, leaves
    }

    private struct Leaves: Decodable {
        let paid: Int?
        let unpaid: Int?

        private enum CodingKeys: String, CodingKey {
            case paid, unpaid
        }

        init(from decoder: any Decoder) throws {
            let container = try decoder.container(keyedBy: CodingKeys.self)
            paid = container.lenientInt(.paid)
            unpaid = container.lenientInt(.unpaid)
        }
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        totalWorkingDays = container.lenientInt(.totalWorkingDays)
        totalPresentDays = container.lenientInt(.totalPresentDays)
        totalLeaves = container.lenientInt(.totalLeaves)
        totalHolidays = container.lenientInt(.totalHolidays)
        overtimeMinutes = container.lenientInt(.overtimeMinutes)
        let leaves = container.lenient(Leaves.self, .leaves)
        paidLeaves = leaves?.paid
        unpaidLeaves = leaves?.unpaid
    }
}

/// The salary of a payroll month (`payrollSummary` of a month summary).
public struct PayrollSalaryFigures: Sendable, Hashable, Decodable {
    public var perDayWage: Double?
    public var presentDaysWage: Double?
    public var overtimeAmount: Double?
    public var unpaidLeaveCut: Double?
    public var leaveDeductions: Double?
    public var absentDeductions: Double?
    public var penaltyDeductions: Double?
    public var taxAmount: Double?
    public var finalPay: Double?
    public var netSalary: Double?

    public init(
        perDayWage: Double? = nil,
        presentDaysWage: Double? = nil,
        overtimeAmount: Double? = nil,
        unpaidLeaveCut: Double? = nil,
        leaveDeductions: Double? = nil,
        absentDeductions: Double? = nil,
        penaltyDeductions: Double? = nil,
        taxAmount: Double? = nil,
        finalPay: Double? = nil,
        netSalary: Double? = nil
    ) {
        self.perDayWage = perDayWage
        self.presentDaysWage = presentDaysWage
        self.overtimeAmount = overtimeAmount
        self.unpaidLeaveCut = unpaidLeaveCut
        self.leaveDeductions = leaveDeductions
        self.absentDeductions = absentDeductions
        self.penaltyDeductions = penaltyDeductions
        self.taxAmount = taxAmount
        self.finalPay = finalPay
        self.netSalary = netSalary
    }

    private enum CodingKeys: String, CodingKey {
        case perDayWage, presentDaysWage
        case overtimeAmount = "overTimeAmount"
        case unpaidLeaveCut, leaveDeductions, absentDeductions, penaltyDeductions, taxAmount, finalPay, netSalary
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        perDayWage = container.lenientDouble(.perDayWage)
        presentDaysWage = container.lenientDouble(.presentDaysWage)
        overtimeAmount = container.lenientDouble(.overtimeAmount)
        unpaidLeaveCut = container.lenientDouble(.unpaidLeaveCut)
        leaveDeductions = container.lenientDouble(.leaveDeductions)
        absentDeductions = container.lenientDouble(.absentDeductions)
        penaltyDeductions = container.lenientDouble(.penaltyDeductions)
        taxAmount = container.lenientDouble(.taxAmount)
        finalPay = container.lenientDouble(.finalPay)
        netSalary = container.lenientDouble(.netSalary)
    }
}

/// One person's payroll month: who they are, their wages, their days and their salary
/// (`GET /payroll/monthly-summary` and the rows of `/payroll/bulk-monthly-summary`).
public struct MonthlyPayrollSummary: Sendable, Hashable, Identifiable, Decodable {
    /// The person's user id (`guard._id`).
    public var id: String
    public var name: String?
    public var email: String?
    public var mobile: String?
    public var profileImage: String?
    public var personNumber: String?
    public var joinDate: Date?
    public var employeeTypeTitle: String?
    public var companyName: String?
    /// When the company last worked out the month's salaries.
    public var salaryUpdatedAt: Date?
    /// Nil when the person has no payroll setting yet.
    public var wages: PayrollWages?
    public var attendance: PayrollAttendanceSummary?
    public var salary: PayrollSalaryFigures?
    public var isSalaryGiven: Bool
    public var isEmailSent: Bool
    public var bonus: Double?
    public var bonusNote: String?
    public var isDeleted: Int?
    public var deletedAt: Date?
    /// The days the company's salary setting counts a month as.
    public var salarySettingDays: Int?
    public var deletedDayOfMonth: Int?
    public var isEligibleForSalary: Bool?

    public init(
        id: String,
        name: String? = nil,
        email: String? = nil,
        mobile: String? = nil,
        profileImage: String? = nil,
        personNumber: String? = nil,
        joinDate: Date? = nil,
        employeeTypeTitle: String? = nil,
        companyName: String? = nil,
        salaryUpdatedAt: Date? = nil,
        wages: PayrollWages? = nil,
        attendance: PayrollAttendanceSummary? = nil,
        salary: PayrollSalaryFigures? = nil,
        isSalaryGiven: Bool = false,
        isEmailSent: Bool = false,
        bonus: Double? = nil,
        bonusNote: String? = nil,
        isDeleted: Int? = nil,
        deletedAt: Date? = nil,
        salarySettingDays: Int? = nil,
        deletedDayOfMonth: Int? = nil,
        isEligibleForSalary: Bool? = nil
    ) {
        self.id = id
        self.name = name
        self.email = email
        self.mobile = mobile
        self.profileImage = profileImage
        self.personNumber = personNumber
        self.joinDate = joinDate
        self.employeeTypeTitle = employeeTypeTitle
        self.companyName = companyName
        self.salaryUpdatedAt = salaryUpdatedAt
        self.wages = wages
        self.attendance = attendance
        self.salary = salary
        self.isSalaryGiven = isSalaryGiven
        self.isEmailSent = isEmailSent
        self.bonus = bonus
        self.bonusNote = bonusNote
        self.isDeleted = isDeleted
        self.deletedAt = deletedAt
        self.salarySettingDays = salarySettingDays
        self.deletedDayOfMonth = deletedDayOfMonth
        self.isEligibleForSalary = isEligibleForSalary
    }

    private enum CodingKeys: String, CodingKey {
        case person = "guard"
        case company
        case wages = "payrollSetting"
        case attendance = "summary"
        case salary = "payrollSummary"
        case isSalaryGiven, isEmailSent, bonus, bonusNote, isDeleted, deletedAt, salarySetting
        case deletedDayOfMonth, isEligibleForSalary
    }

    private enum PersonKeys: String, CodingKey {
        case id = "_id"
        case name, email, mobile, profileImage, details = "guardDetails"
    }

    private enum DetailsKeys: String, CodingKey {
        case guardNumber, joinDate, guardType
    }

    private enum TypeKeys: String, CodingKey {
        case title
    }

    private enum CompanyKeys: String, CodingKey {
        case name, companyDetails
    }

    private enum CompanyDetailsKeys: String, CodingKey {
        case salaryUpdateAt
    }

    private enum SettingKeys: String, CodingKey {
        case days
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        let person = try? container.nestedContainer(keyedBy: PersonKeys.self, forKey: .person)
        guard let id = person?.lenientID(.id) else {
            throw DecodingError.keyNotFound(CodingKeys.person, .init(codingPath: decoder.codingPath, debugDescription: "A month summary needs its person."))
        }
        self.id = id
        name = person?.lenientString(.name)
        email = person?.lenientString(.email)
        mobile = person?.lenientString(.mobile)
        profileImage = person?.lenientString(.profileImage)
        let details = try? person?.nestedContainer(keyedBy: DetailsKeys.self, forKey: .details)
        personNumber = details?.lenientString(.guardNumber)
        joinDate = details?.lenientDate(.joinDate)
        let type = try? details?.nestedContainer(keyedBy: TypeKeys.self, forKey: .guardType)
        employeeTypeTitle = type?.lenientString(.title)
        let company = try? container.nestedContainer(keyedBy: CompanyKeys.self, forKey: .company)
        companyName = company?.lenientString(.name)
        let companyDetails = try? company?.nestedContainer(keyedBy: CompanyDetailsKeys.self, forKey: .companyDetails)
        salaryUpdatedAt = companyDetails?.lenientDate(.salaryUpdateAt)
        wages = container.lenient(PayrollWages.self, .wages)
        attendance = container.lenient(PayrollAttendanceSummary.self, .attendance)
        salary = container.lenient(PayrollSalaryFigures.self, .salary)
        isSalaryGiven = container.lenientBool(.isSalaryGiven) ?? false
        isEmailSent = container.lenientBool(.isEmailSent) ?? false
        bonus = container.lenientDouble(.bonus)
        bonusNote = container.lenientString(.bonusNote)
        isDeleted = container.lenientInt(.isDeleted)
        deletedAt = container.lenientDate(.deletedAt)
        let setting = try? container.nestedContainer(keyedBy: SettingKeys.self, forKey: .salarySetting)
        salarySettingDays = setting?.lenientInt(.days)
        deletedDayOfMonth = container.lenientInt(.deletedDayOfMonth)
        isEligibleForSalary = container.lenientBool(.isEligibleForSalary)
    }
}

public struct MonthlyPayrollPage: Sendable, Hashable {
    public var summaries: [MonthlyPayrollSummary]
    public var total: Int?

    public init(summaries: [MonthlyPayrollSummary] = [], total: Int? = nil) {
        self.summaries = summaries
        self.total = total
    }
}

/// What a month's people are listed by (`GET /payroll/bulk-monthly-summary`).
public struct MonthlyPayrollQuery: Sendable, Hashable {
    public var month: Int
    public var year: Int
    public var workforce: Workforce
    public var search: String?
    public var employeeTypeID: String?

    public init(month: Int, year: Int, workforce: Workforce, search: String? = nil, employeeTypeID: String? = nil) {
        self.month = month
        self.year = year
        self.workforce = workforce
        self.search = search
        self.employeeTypeID = employeeTypeID
    }

    func parameters(page: Int, limit: Int) -> QueryParameters {
        var query: QueryParameters = [
            "month": month,
            "year": year,
            "page": page,
            "limit": limit,
            "assigneeUserType": workforce.rawValue,
        ]
        query.set("guardTypeId", employeeTypeID)
        query.set("search", search)
        return query
    }
}

/// The salary figures the bonus editor works with (`salaryData` of the people list).
public struct PayrollSalaryData: Sendable, Hashable, Decodable {
    public var bonus: Double?
    public var bonusNote: String?
    public var presentDaysWage: Double?
    public var overtimeAmount: Double?
    public var leaveDeductions: Double?
    public var absentDeductions: Double?
    public var penaltyDeductions: Double?
    public var taxAmount: Double?
    public var isSalaryGiven: Bool?
    public var isEmailSent: Bool?

    public init(
        bonus: Double? = nil,
        bonusNote: String? = nil,
        presentDaysWage: Double? = nil,
        overtimeAmount: Double? = nil,
        leaveDeductions: Double? = nil,
        absentDeductions: Double? = nil,
        penaltyDeductions: Double? = nil,
        taxAmount: Double? = nil,
        isSalaryGiven: Bool? = nil,
        isEmailSent: Bool? = nil
    ) {
        self.bonus = bonus
        self.bonusNote = bonusNote
        self.presentDaysWage = presentDaysWage
        self.overtimeAmount = overtimeAmount
        self.leaveDeductions = leaveDeductions
        self.absentDeductions = absentDeductions
        self.penaltyDeductions = penaltyDeductions
        self.taxAmount = taxAmount
        self.isSalaryGiven = isSalaryGiven
        self.isEmailSent = isEmailSent
    }

    private enum CodingKeys: String, CodingKey {
        case bonus, bonusNote, presentDaysWage, overtimeAmount, leaveDeductions, absentDeductions
        case penaltyDeductions, taxAmount, isSalaryGiven, isEmailSent
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        bonus = container.lenientDouble(.bonus)
        bonusNote = container.lenientString(.bonusNote)
        presentDaysWage = container.lenientDouble(.presentDaysWage)
        overtimeAmount = container.lenientDouble(.overtimeAmount)
        leaveDeductions = container.lenientDouble(.leaveDeductions)
        absentDeductions = container.lenientDouble(.absentDeductions)
        penaltyDeductions = container.lenientDouble(.penaltyDeductions)
        taxAmount = container.lenientDouble(.taxAmount)
        isSalaryGiven = container.lenientBool(.isSalaryGiven)
        isEmailSent = container.lenientBool(.isEmailSent)
    }
}

/// One person of a payroll month, with their bank details and salary figures
/// (`GET /payroll/guard-list`), for the bank details and bonus editors.
public struct PayrollPerson: Sendable, Hashable, Identifiable, Decodable {
    public var id: String
    public var name: String?
    public var email: String?
    /// 5 for an employee, 8 for a site supervisor.
    public var userType: Int?
    public var profileImage: String?
    public var bank: PayrollBankDetails?
    /// True once the month's payslip was released; the row can no longer be changed.
    public var isPayslipReleased: Bool
    public var salary: PayrollSalaryData?

    public init(
        id: String,
        name: String? = nil,
        email: String? = nil,
        userType: Int? = nil,
        profileImage: String? = nil,
        bank: PayrollBankDetails? = nil,
        isPayslipReleased: Bool = false,
        salary: PayrollSalaryData? = nil
    ) {
        self.id = id
        self.name = name
        self.email = email
        self.userType = userType
        self.profileImage = profileImage
        self.bank = bank
        self.isPayslipReleased = isPayslipReleased
        self.salary = salary
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case name, email, userType, profileImage
        case bank = "bankDetails"
        case isPayslipReleased = "payslipReleased"
        case salary = "salaryData"
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        guard let id = container.lenientID(.id) else {
            throw DecodingError.keyNotFound(CodingKeys.id, .init(codingPath: decoder.codingPath, debugDescription: "A payroll person needs an id."))
        }
        self.id = id
        name = container.lenientString(.name)
        email = container.lenientString(.email)
        userType = container.lenientInt(.userType)
        profileImage = container.lenientString(.profileImage)
        bank = container.lenient(PayrollBankDetails.self, .bank)
        isPayslipReleased = container.lenientBool(.isPayslipReleased) ?? false
        salary = container.lenient(PayrollSalaryData.self, .salary)
    }
}

public struct PayrollPersonPage: Sendable, Hashable {
    public var people: [PayrollPerson]
    public var total: Int?

    public init(people: [PayrollPerson] = [], total: Int? = nil) {
        self.people = people
        self.total = total
    }
}

/// The person a payslip viewer is for, read from their employee or site supervisor record:
/// the join date decides which months can have a payslip.
public struct PayrollProfile: Sendable, Hashable, Decodable {
    public var name: String?
    public var email: String?
    public var joinDate: Date?
    public var isDeleted: Int?
    public var deletedAt: Date?

    public init(name: String? = nil, email: String? = nil, joinDate: Date? = nil, isDeleted: Int? = nil, deletedAt: Date? = nil) {
        self.name = name
        self.email = email
        self.joinDate = joinDate
        self.isDeleted = isDeleted
        self.deletedAt = deletedAt
    }

    private enum CodingKeys: String, CodingKey {
        case name, email, isDeleted, deletedAt, joinDate
        case employeeDetails = "guard"
        case supervisorDetails = "supervisor"
    }

    private enum DetailsKeys: String, CodingKey {
        case joinDate
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        name = container.lenientString(.name)
        email = container.lenientString(.email)
        isDeleted = container.lenientInt(.isDeleted)
        deletedAt = container.lenientDate(.deletedAt)
        // An employee keeps the date under `guard`, a site supervisor under `supervisor`.
        let employee = try? container.nestedContainer(keyedBy: DetailsKeys.self, forKey: .employeeDetails)
        let supervisor = try? container.nestedContainer(keyedBy: DetailsKeys.self, forKey: .supervisorDetails)
        joinDate = employee?.lenientDate(.joinDate) ?? supervisor?.lenientDate(.joinDate) ?? container.lenientDate(.joinDate)
    }
}

/// A task left incomplete in the month, which may cost its employee a penalty before the
/// salary is released (`GET /payroll/incomplete-task-penalties`).
public struct IncompleteTaskPenalty: Sendable, Hashable, Identifiable, Decodable {
    /// The scheduled task's id, which the decision names.
    public var id: String
    public var startDate: Date?
    public var endDate: Date?
    public var deadlineAt: Date?
    public var status: String?
    public var personID: String?
    public var personName: String?
    public var taskTitle: String?
    public var taskID: String?

    public init(
        id: String,
        startDate: Date? = nil,
        endDate: Date? = nil,
        deadlineAt: Date? = nil,
        status: String? = nil,
        personID: String? = nil,
        personName: String? = nil,
        taskTitle: String? = nil,
        taskID: String? = nil
    ) {
        self.id = id
        self.startDate = startDate
        self.endDate = endDate
        self.deadlineAt = deadlineAt
        self.status = status
        self.personID = personID
        self.personName = personName
        self.taskTitle = taskTitle
        self.taskID = taskID
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case startDate, endDate, deadlineAt, status
        case personID = "guardId"
        case personName = "guardName"
        case taskTitle
        case taskID = "taskId"
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        guard let id = container.lenientID(.id) else {
            throw DecodingError.keyNotFound(CodingKeys.id, .init(codingPath: decoder.codingPath, debugDescription: "A task penalty needs an id."))
        }
        self.id = id
        startDate = container.lenientDate(.startDate)
        endDate = container.lenientDate(.endDate)
        deadlineAt = container.lenientDate(.deadlineAt)
        status = container.lenientString(.status)
        personID = container.lenientID(.personID)
        personName = container.lenientString(.personName)
        taskTitle = container.lenientString(.taskTitle)
        taskID = container.lenientID(.taskID)
    }
}
