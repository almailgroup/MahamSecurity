import Foundation

/// A wage sent the way the server reads it: a whole amount as an integer, a fraction as a
/// decimal.
enum PayrollAmount {
    static func json(_ value: Double) -> JSONValue {
        if value.isFinite, value == value.rounded(), let whole = Int(exactly: value) {
            return .int(whole)
        }
        return .double(value)
    }
}

/// A change to a person's wage and bank settings (`PUT /payroll/payroll-setting/update`).
/// Every text is sent trimmed.
public struct PayrollSettingUpdate: Sendable, Hashable {
    public var settingID: String
    public var personID: String
    public var basicWage: Double
    public var grossWage: Double
    public var netWage: Double
    /// `yyyy-MM`.
    public var effectiveMonth: String
    public var accountNumber: String
    public var accountHolderName: String
    public var bankName: String
    public var swiftCode: String

    public init(
        settingID: String,
        personID: String,
        basicWage: Double,
        grossWage: Double,
        netWage: Double,
        effectiveMonth: String,
        accountNumber: String,
        accountHolderName: String,
        bankName: String,
        swiftCode: String
    ) {
        self.settingID = settingID
        self.personID = personID
        self.basicWage = basicWage
        self.grossWage = grossWage
        self.netWage = netWage
        self.effectiveMonth = effectiveMonth
        self.accountNumber = accountNumber
        self.accountHolderName = accountHolderName
        self.bankName = bankName
        self.swiftCode = swiftCode
    }

    var body: JSONValue {
        [
            "payrollSettingId": .string(settingID),
            "guardId": .string(personID),
            "basicWage": PayrollAmount.json(basicWage),
            "grossWage": PayrollAmount.json(grossWage),
            "netWage": PayrollAmount.json(netWage),
            "effectedDate": .string(effectiveMonth),
            "accountNumber": .string(accountNumber),
            "accountHolderName": .string(accountHolderName),
            "bankName": .string(bankName),
            "swiftCode": .string(swiftCode),
        ]
    }
}

/// New bank details for one person of a month.
public struct PayrollBankUpdate: Sendable, Hashable {
    public var personID: String
    public var accountNumber: String
    public var accountHolderName: String
    public var bankName: String
    public var swiftCode: String

    public init(personID: String, accountNumber: String, accountHolderName: String, bankName: String, swiftCode: String) {
        self.personID = personID
        self.accountNumber = accountNumber
        self.accountHolderName = accountHolderName
        self.bankName = bankName
        self.swiftCode = swiftCode
    }

    var body: JSONValue {
        [
            "guardId": .string(personID),
            "accountNumber": .string(accountNumber),
            "accountHolderName": .string(accountHolderName),
            "bankName": .string(bankName),
            "swiftCode": .string(swiftCode),
        ]
    }
}

/// A new bonus for one person of a month. The penalty deduction is sent back unchanged,
/// as the Flutter editor does.
public struct PayrollBonusUpdate: Sendable, Hashable {
    public var personID: String
    public var bonus: Double
    public var bonusNote: String
    public var penaltyDeductions: Double

    public init(personID: String, bonus: Double, bonusNote: String, penaltyDeductions: Double) {
        self.personID = personID
        self.bonus = bonus
        self.bonusNote = bonusNote
        self.penaltyDeductions = penaltyDeductions
    }

    var body: JSONValue {
        [
            "id": .string(personID),
            "bonus": PayrollAmount.json(bonus),
            "bonusNote": .string(bonusNote),
            "penaltyDeductions": PayrollAmount.json(penaltyDeductions),
        ]
    }
}

/// Whether an incomplete task costs its employee a penalty.
public struct IncompleteTaskDecision: Sendable, Hashable {
    public var scheduledTaskID: String
    public var appliesPenalty: Bool
    /// Only with a penalty.
    public var penaltyAmount: Double?
    /// Only with a penalty.
    public var comments: String?

    public init(scheduledTaskID: String, appliesPenalty: Bool, penaltyAmount: Double? = nil, comments: String? = nil) {
        self.scheduledTaskID = scheduledTaskID
        self.appliesPenalty = appliesPenalty
        self.penaltyAmount = penaltyAmount
        self.comments = comments
    }

    var body: JSONValue {
        var object: [String: JSONValue] = [
            "scheduledTaskId": .string(scheduledTaskID),
            "applyPenalty": .bool(appliesPenalty),
        ]
        if appliesPenalty {
            if let penaltyAmount { object["penaltyAmount"] = PayrollAmount.json(penaltyAmount) }
            if let comments { object["comments"] = .string(comments) }
        }
        return .object(object)
    }
}

/// One person whose salary the server would not release, with its reason.
public struct PayrollReleaseFailure: Sendable, Hashable {
    public var name: String
    public var reason: String

    public init(name: String, reason: String) {
        self.name = name
        self.reason = reason
    }
}

/// What releasing payslips came to.
public enum PayrollReleaseOutcome: Sendable, Hashable {
    case released
    /// The month's salaries changed since they were worked out; they must be worked out
    /// again first.
    case recalculationRequired
    /// Some salaries were released, these were not.
    case partiallyReleased([PayrollReleaseFailure])
}

/// A row of a release or calculation answer.
struct PayrollResultRow: Decodable, Sendable {
    let name: String?
    let error: String?
    let code: String?

    private enum CodingKeys: String, CodingKey {
        case name, error, code
    }

    init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        name = container.lenientString(.name)
        error = container.lenientString(.error)
        code = container.lenientString(.code)
    }
}
