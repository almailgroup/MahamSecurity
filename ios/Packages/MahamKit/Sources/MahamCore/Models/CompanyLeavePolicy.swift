import Foundation

/// A leave policy's year (`CompanyLeaveYearType`).
public enum LeaveYearType: Int, Sendable, Hashable, CaseIterable {
    case calendar = 1
    case financial = 2
    case anniversary = 3

    /// The number the server writes, or the older names `calendar`, `financial` and
    /// `anniversary`.
    init?(serverValue: String) {
        let text = serverValue.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        if let number = Int(text) {
            self.init(rawValue: number)
            return
        }
        switch text {
        case "calendar": self = .calendar
        case "financial": self = .financial
        case "anniversary": self = .anniversary
        default: return nil
        }
    }
}

/// Who a leave policy is for (`LeavePolicyApplicableFor`): employees, site supervisors or
/// both.
public enum LeavePolicyAudience: Int, Sendable, Hashable, CaseIterable {
    case employee = 1
    case site = 2
    case both = 3
}

/// One leave type of a company policy (`GET /company-leave-policy/company-get-leave-types`).
public struct CompanyLeaveType: Sendable, Hashable, Identifiable, Decodable {
    public var id: String
    public var name: String
    public var code: String
    /// The server's `status`: 1 active.
    public var isActive: Bool
    public var isPaid: Bool
    public var eligibleAfterDays: Int
    public var daysPerYear: Int
    public var carryForwardDays: Int
    public var medicalDocumentRequired: Bool
    public var advanceNoticeRequired: Bool
    public var noticeRules: [LeaveNoticeRule]

    public init(
        id: String,
        name: String,
        code: String = "",
        isActive: Bool = true,
        isPaid: Bool = true,
        eligibleAfterDays: Int = 0,
        daysPerYear: Int,
        carryForwardDays: Int = 0,
        medicalDocumentRequired: Bool = false,
        advanceNoticeRequired: Bool = false,
        noticeRules: [LeaveNoticeRule] = []
    ) {
        self.id = id
        self.name = name
        self.code = code
        self.isActive = isActive
        self.isPaid = isPaid
        self.eligibleAfterDays = eligibleAfterDays
        self.daysPerYear = daysPerYear
        self.carryForwardDays = carryForwardDays
        self.medicalDocumentRequired = medicalDocumentRequired
        self.advanceNoticeRequired = advanceNoticeRequired
        self.noticeRules = noticeRules
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case leaveName, leaveCode, leaveType, status, eligibleAfterDays, numberOfDaysPerYear, daysPerYear
        case carryForwardDays, medicalDocumentRequired, advanceNoticeRequired, advanceNoticeDays
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = container.lenientID(.id) ?? ""
        name = container.lenientString(.leaveName) ?? ""
        code = container.lenientString(.leaveCode) ?? ""
        isActive = container.lenientInt(.status) == 1
        isPaid = container.lenientInt(.leaveType) == 1
        eligibleAfterDays = container.lenientInt(.eligibleAfterDays) ?? 0
        daysPerYear = container.lenientInt(.numberOfDaysPerYear) ?? container.lenientInt(.daysPerYear) ?? 0
        carryForwardDays = container.lenientInt(.carryForwardDays) ?? 0
        medicalDocumentRequired = container.lenientBool(.medicalDocumentRequired) ?? false
        advanceNoticeRequired = container.lenientBool(.advanceNoticeRequired) ?? false
        noticeRules = container.lenientList(of: LeaveNoticeRule.self, .advanceNoticeDays)
    }
}

/// A company's leave policy as the list reads it
/// (`GET /company-leave-policy/company-get-leave-policies`).
public struct CompanyLeavePolicy: Sendable, Hashable, Identifiable, Decodable {
    public var id: String
    public var policyName: String
    public var yearType: LeaveYearType?
    /// Older policies have none and belong to employees.
    public var audience: LeavePolicyAudience
    /// The first day of a financial year.
    public var financialYearStart: Date?
    /// The days of all the policy's leave types, as the server adds them up.
    public var totalLeaves: Int?
    public var totalDaysPerYear: Int?
    public var leaveTypes: [CompanyLeaveType]

    public init(
        id: String,
        policyName: String,
        yearType: LeaveYearType? = .calendar,
        audience: LeavePolicyAudience = .employee,
        financialYearStart: Date? = nil,
        totalLeaves: Int? = nil,
        totalDaysPerYear: Int? = nil,
        leaveTypes: [CompanyLeaveType] = []
    ) {
        self.id = id
        self.policyName = policyName
        self.yearType = yearType
        self.audience = audience
        self.financialYearStart = financialYearStart
        self.totalLeaves = totalLeaves
        self.totalDaysPerYear = totalDaysPerYear
        self.leaveTypes = leaveTypes
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case policyName, leaveYearType, applicableFor, financialYearStart, totalLeaves, totalDaysPerYear, leaveTypes
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = container.lenientID(.id) ?? ""
        policyName = container.lenientString(.policyName) ?? ""
        yearType = container.lenientString(.leaveYearType).flatMap(LeaveYearType.init(serverValue:))
        audience = container.lenientInt(.applicableFor).flatMap(LeavePolicyAudience.init(rawValue:)) ?? .employee
        financialYearStart = container.lenientDate(.financialYearStart)
        totalLeaves = container.lenientInt(.totalLeaves)
        totalDaysPerYear = container.lenientInt(.totalDaysPerYear)
        leaveTypes = container.lenientList(of: CompanyLeaveType.self, .leaveTypes)
    }

    /// The days the policy gives in a year: the server's total, else the types' days.
    public var totalDays: Int {
        if let totalLeaves, totalLeaves > 0 { return totalLeaves }
        if let totalDaysPerYear, totalDaysPerYear > 0 { return totalDaysPerYear }
        return leaveTypes.reduce(0) { $0 + $1.daysPerYear }
    }
}

/// One page of the policy list.
public struct CompanyLeavePolicyPage: Sendable, Hashable {
    public var policies: [CompanyLeavePolicy]
    public var total: Int?

    public init(policies: [CompanyLeavePolicy] = [], total: Int? = nil) {
        self.policies = policies
        self.total = total
    }
}

/// What the policy list asks for.
public struct CompanyLeavePolicyQuery: Sendable, Hashable {
    public var search: String?
    public var yearType: LeaveYearType?

    public init(search: String? = nil, yearType: LeaveYearType? = nil) {
        self.search = search
        self.yearType = yearType
    }
}

/// A leave type as "Add Type" and "Save Type" send it (Flutter `LeaveTypeRequest`).
public struct CompanyLeaveTypeDraft: Sendable, Hashable {
    /// The stored type's id, when an existing type is saved.
    public var id: String?
    public var name: String
    public var code: String
    public var isPaid: Bool
    public var eligibleAfterDays: Int
    public var daysPerYear: Int
    public var carryForwardDays: Int
    public var medicalDocumentRequired: Bool
    public var advanceNoticeRequired: Bool
    public var noticeRules: [LeaveNoticeRule]

    public init(
        id: String? = nil,
        name: String,
        code: String,
        isPaid: Bool,
        eligibleAfterDays: Int,
        daysPerYear: Int,
        carryForwardDays: Int,
        medicalDocumentRequired: Bool,
        advanceNoticeRequired: Bool,
        noticeRules: [LeaveNoticeRule]
    ) {
        self.id = id
        self.name = name
        self.code = code
        self.isPaid = isPaid
        self.eligibleAfterDays = eligibleAfterDays
        self.daysPerYear = daysPerYear
        self.carryForwardDays = carryForwardDays
        self.medicalDocumentRequired = medicalDocumentRequired
        self.advanceNoticeRequired = advanceNoticeRequired
        self.noticeRules = noticeRules
    }

    public var body: JSONValue {
        var object: [String: JSONValue] = [
            "leaveName": .string(name),
            "leaveCode": .string(code),
            "leaveType": .int(isPaid ? 1 : 0),
            "eligibleAfterDays": .int(eligibleAfterDays),
            "numberOfDaysPerYear": .int(daysPerYear),
            "carryForwardDays": .int(carryForwardDays),
            "medicalDocumentRequired": .bool(medicalDocumentRequired),
            "advanceNoticeRequired": .bool(advanceNoticeRequired),
            "advanceNoticeDays": .array(noticeRules.map { rule in
                .object(["leaveDays": Self.number(rule.leaveDays), "applyBeforeDays": .int(rule.applyBeforeDays)])
            }),
        ]
        object["_id"] = id.map(JSONValue.string)
        return .object(object)
    }

    private static func number(_ value: Double) -> JSONValue {
        value == value.rounded() && abs(value) < 1e15 ? .int(Int(value)) : .double(value)
    }
}

/// A new policy as "Add Leave Policy" sends it (Flutter `AddLeavePolicyRequest`).
public struct CompanyLeavePolicyDraft: Sendable, Hashable {
    public var policyName: String
    public var yearType: LeaveYearType
    public var audience: LeavePolicyAudience
    /// The financial year's first day, as the Flutter form writes it:
    /// `2026-04-01T00:00:00.000`.
    public var financialYearStart: String?
    public var leaveTypes: [CompanyLeaveTypeDraft]

    public init(
        policyName: String,
        yearType: LeaveYearType,
        audience: LeavePolicyAudience,
        financialYearStart: String? = nil,
        leaveTypes: [CompanyLeaveTypeDraft]
    ) {
        self.policyName = policyName
        self.yearType = yearType
        self.audience = audience
        self.financialYearStart = financialYearStart
        self.leaveTypes = leaveTypes
    }

    public var body: JSONValue {
        var object: [String: JSONValue] = [
            "policyName": .string(policyName),
            "leaveYearType": .int(yearType.rawValue),
            "applicableFor": .int(audience.rawValue),
            "leaveTypes": .array(leaveTypes.map(\.body)),
        ]
        object["financialYearStart"] = financialYearStart.map(JSONValue.string)
        return .object(object)
    }
}
