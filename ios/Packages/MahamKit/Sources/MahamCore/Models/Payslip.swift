import Foundation

/// The bank account a salary is paid into, as the salary record keeps it.
public struct PayslipBankDetails: Sendable, Hashable, Decodable {
    public var accountNumber: String?
    public var accountHolderName: String?
    public var bankName: String?
    public var swiftCode: String?

    public init(
        accountNumber: String? = nil,
        accountHolderName: String? = nil,
        bankName: String? = nil,
        swiftCode: String? = nil
    ) {
        self.accountNumber = accountNumber
        self.accountHolderName = accountHolderName
        self.bankName = bankName
        self.swiftCode = swiftCode
    }

    private enum CodingKeys: String, CodingKey {
        case accountNumber, accountHolderName, bankName, swiftCode
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        accountNumber = container.lenientString(.accountNumber)
        accountHolderName = container.lenientString(.accountHolderName)
        bankName = container.lenientString(.bankName)
        swiftCode = container.lenientString(.swiftCode)
    }
}

/// The signed-in employee's salary record for one month (`GET /payroll`). Amounts are in
/// Kuwaiti dinars.
public struct Payslip: Sendable, Hashable, Decodable {
    public var id: String?
    /// The employee, populated with name, email and mobile.
    public var assignee: ContactPerson?
    public var month: Int?
    public var year: Int?
    public var basicWage: Double?
    public var grossWage: Double?
    public var netWage: Double?
    public var totalWorkingDays: Int?
    public var totalAttendanceDays: Int?
    public var totalPresentDays: Int?
    public var totalHolidays: Int?
    public var presentDaysWage: Double?
    public var overtimeAmount: Double?
    public var leaveDeductions: Double?
    public var penaltyDeductions: Double?
    /// Days of unpaid leave in the month (`leaves.unpaid`).
    public var unpaidLeaveDays: Int?
    public var bank: PayslipBankDetails?
    public var bonus: Double?
    public var bonusNote: String?
    public var finalSalary: Double?
    public var status: Int?

    public init(
        id: String? = nil,
        assignee: ContactPerson? = nil,
        month: Int? = nil,
        year: Int? = nil,
        basicWage: Double? = nil,
        grossWage: Double? = nil,
        netWage: Double? = nil,
        totalWorkingDays: Int? = nil,
        totalAttendanceDays: Int? = nil,
        totalPresentDays: Int? = nil,
        totalHolidays: Int? = nil,
        presentDaysWage: Double? = nil,
        overtimeAmount: Double? = nil,
        leaveDeductions: Double? = nil,
        penaltyDeductions: Double? = nil,
        unpaidLeaveDays: Int? = nil,
        bank: PayslipBankDetails? = nil,
        bonus: Double? = nil,
        bonusNote: String? = nil,
        finalSalary: Double? = nil,
        status: Int? = nil
    ) {
        self.id = id
        self.assignee = assignee
        self.month = month
        self.year = year
        self.basicWage = basicWage
        self.grossWage = grossWage
        self.netWage = netWage
        self.totalWorkingDays = totalWorkingDays
        self.totalAttendanceDays = totalAttendanceDays
        self.totalPresentDays = totalPresentDays
        self.totalHolidays = totalHolidays
        self.presentDaysWage = presentDaysWage
        self.overtimeAmount = overtimeAmount
        self.leaveDeductions = leaveDeductions
        self.penaltyDeductions = penaltyDeductions
        self.unpaidLeaveDays = unpaidLeaveDays
        self.bank = bank
        self.bonus = bonus
        self.bonusNote = bonusNote
        self.finalSalary = finalSalary
        self.status = status
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case assigneeId, month, year, basicWage, grossWage, netWage
        case totalWorkingDays, totalAttendanceDays, totalPresentDays, totalHolidays
        case presentDaysWage, overtimeAmount, leaveDeductions, penaltyDeductions, leaves
        case bankDetails, bonus, bonusNote, finalSalary, status
    }

    private struct Leaves: Decodable {
        let unpaid: Int?

        private enum CodingKeys: String, CodingKey {
            case unpaid
        }

        init(from decoder: any Decoder) throws {
            let container = try decoder.container(keyedBy: CodingKeys.self)
            unpaid = container.lenientInt(.unpaid)
        }
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = container.lenientID(.id)
        assignee = container.lenient(ContactPerson.self, .assigneeId)
        month = container.lenientInt(.month)
        year = container.lenientInt(.year)
        basicWage = container.lenientDouble(.basicWage)
        grossWage = container.lenientDouble(.grossWage)
        netWage = container.lenientDouble(.netWage)
        totalWorkingDays = container.lenientInt(.totalWorkingDays)
        totalAttendanceDays = container.lenientInt(.totalAttendanceDays)
        totalPresentDays = container.lenientInt(.totalPresentDays)
        totalHolidays = container.lenientInt(.totalHolidays)
        presentDaysWage = container.lenientDouble(.presentDaysWage)
        overtimeAmount = container.lenientDouble(.overtimeAmount)
        leaveDeductions = container.lenientDouble(.leaveDeductions)
        penaltyDeductions = container.lenientDouble(.penaltyDeductions)
        unpaidLeaveDays = container.lenient(Leaves.self, .leaves)?.unpaid
        bank = container.lenient(PayslipBankDetails.self, .bankDetails)
        bonus = container.lenientDouble(.bonus)
        bonusNote = container.lenientString(.bonusNote)
        finalSalary = container.lenientDouble(.finalSalary)
        status = container.lenientInt(.status)
    }
}
