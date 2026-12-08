import Foundation

// Leave requests (Flutter `LeaveResponseData`, the server's `leaveModel`) and what the leave
// screens look up around them: a person's balances, the leave types of a policy, the
// company's holidays, a person's week offs and join date, and the schedules a site
// supervisor checks a guard's leave against.

/// The overall state of a leave (`status`; Flutter `LeaveRequestStatus`).
public enum LeaveStatus: Int, Sendable, Hashable, CaseIterable {
    case pending = 1
    case approved = 2
    case rejected = 3
    case cancelled = 4
}

/// The state of one approval step (`siteStatus`, `companyStatus`; the server's
/// `LeaveApprovalStatus`). The Flutter app reads these with the overall enum, so an
/// escalated site step shows there as cancelled; here it is its own case.
public enum LeaveStepStatus: Int, Sendable, Hashable, CaseIterable {
    case pending = 1
    case approved = 2
    case rejected = 3
    /// The site step was handed to the company: no active site supervisor, or nobody
    /// acted in time.
    case escalated = 4
}

/// The category of a leave (`leaveType` of a leave; Flutter `LeaveRequestType`). The server
/// derives it from the policy's leave type.
public enum LeaveCategory: Int, Sendable, Hashable, CaseIterable {
    case paid = 1
    case unpaid = 2
    case compOff = 3
    case floater = 4
}

/// How much of one day is taken (`durationType`; Flutter `LeaveOptions`).
public enum LeaveDuration: Int, Sendable, Hashable, CaseIterable {
    case firstHalf = 1
    case secondHalf = 2
    case fullDay = 3

    /// A half day counts 0.5.
    public var dayCount: Double {
        self == .fullDay ? 1 : 0.5
    }
}

/// One day of a leave as the server stores it: the moment the company's calendar day
/// starts, and how much of it is taken.
public struct LeaveDay: Sendable, Hashable, Decodable {
    public var date: Date?
    public var duration: LeaveDuration?

    public init(date: Date? = nil, duration: LeaveDuration? = nil) {
        self.date = date
        self.duration = duration
    }

    private enum CodingKeys: String, CodingKey {
        case date, durationType
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        date = container.lenientDate(.date)
        duration = container.lenientInt(.durationType).flatMap(LeaveDuration.init(rawValue:))
    }
}

/// A person a leave names: whose leave it is, who applied, who decided (Flutter
/// `CommonUserData`).
public struct LeavePerson: Sendable, Hashable, Decodable {
    public var id: String?
    public var name: String?
    public var email: String?
    public var profileImage: String?
    /// The server's `userType`, when the answer carries it.
    public var userType: Int?

    public init(id: String? = nil, name: String? = nil, email: String? = nil, profileImage: String? = nil, userType: Int? = nil) {
        self.id = id
        self.name = name
        self.email = email
        self.profileImage = profileImage
        self.userType = userType
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case name, email, profileImage, userType
    }

    public init(from decoder: any Decoder) throws {
        if let reference = try? FlexibleString(from: decoder).value {
            self.init(id: reference.isEmpty ? nil : reference)
            return
        }
        let container = try decoder.container(keyedBy: CodingKeys.self)
        self.init(
            id: container.lenientID(.id),
            name: container.lenientString(.name),
            email: container.lenientString(.email),
            profileImage: container.lenientString(.profileImage),
            userType: container.lenientInt(.userType)
        )
    }

    /// The lists send `{}` for nobody, which still reads as an object.
    public var isSomebody: Bool {
        Self.hasText(id) || Self.hasText(name)
    }

    private static func hasText(_ text: String?) -> Bool {
        guard let text else { return false }
        return !text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
    }
}

/// One leave, as the lists and the details return it.
public struct LeaveRecord: Sendable, Hashable, Decodable {
    public var id: String?
    /// The person the leave is for.
    public var person: LeavePerson?
    public var category: LeaveCategory?
    public var days: [LeaveDay]
    public var totalDays: Double?
    public var reason: String?
    public var status: LeaveStatus?
    public var siteStatus: LeaveStepStatus?
    public var companyStatus: LeaveStepStatus?
    /// The account type of whoever applied, as the server's `userType`.
    public var appliedByType: Int?
    public var appliedBy: LeavePerson?
    public var siteActionBy: LeavePerson?
    public var siteActionAt: Date?
    public var siteRejectionReason: String?
    public var approvedBy: LeavePerson?
    public var approvedAt: Date?
    public var rejectionReason: String?
    public var companyRejectionReason: String?
    public var companyActionBy: LeavePerson?
    public var companyActionAt: Date?
    /// The name of the policy's leave type, for example "Sick Leave".
    public var leaveName: String?
    public var leaveCode: String?
    public var leaveTypeID: String?
    public var isCancelled: Bool?
    /// The person's leave policy changed after the leave was taken.
    public var isPolicyChanged: Bool?
    /// The salary of a month of the leave was already released.
    public var isSalaryReleased: Bool?
    public var createdAt: Date?
    /// The leave's files: the details call them `document`, the lists `documents`.
    public var documents: [TaskDocument]
    /// The site of the person's schedule, or their assigned site.
    public var siteName: String?

    public init(
        id: String? = nil,
        person: LeavePerson? = nil,
        category: LeaveCategory? = nil,
        days: [LeaveDay] = [],
        totalDays: Double? = nil,
        reason: String? = nil,
        status: LeaveStatus? = nil,
        siteStatus: LeaveStepStatus? = nil,
        companyStatus: LeaveStepStatus? = nil,
        appliedByType: Int? = nil,
        appliedBy: LeavePerson? = nil,
        siteActionBy: LeavePerson? = nil,
        siteActionAt: Date? = nil,
        siteRejectionReason: String? = nil,
        approvedBy: LeavePerson? = nil,
        approvedAt: Date? = nil,
        rejectionReason: String? = nil,
        companyRejectionReason: String? = nil,
        companyActionBy: LeavePerson? = nil,
        companyActionAt: Date? = nil,
        leaveName: String? = nil,
        leaveCode: String? = nil,
        leaveTypeID: String? = nil,
        isCancelled: Bool? = nil,
        isPolicyChanged: Bool? = nil,
        isSalaryReleased: Bool? = nil,
        createdAt: Date? = nil,
        documents: [TaskDocument] = [],
        siteName: String? = nil
    ) {
        self.id = id
        self.person = person
        self.category = category
        self.days = days
        self.totalDays = totalDays
        self.reason = reason
        self.status = status
        self.siteStatus = siteStatus
        self.companyStatus = companyStatus
        self.appliedByType = appliedByType
        self.appliedBy = appliedBy
        self.siteActionBy = siteActionBy
        self.siteActionAt = siteActionAt
        self.siteRejectionReason = siteRejectionReason
        self.approvedBy = approvedBy
        self.approvedAt = approvedAt
        self.rejectionReason = rejectionReason
        self.companyRejectionReason = companyRejectionReason
        self.companyActionBy = companyActionBy
        self.companyActionAt = companyActionAt
        self.leaveName = leaveName
        self.leaveCode = leaveCode
        self.leaveTypeID = leaveTypeID
        self.isCancelled = isCancelled
        self.isPolicyChanged = isPolicyChanged
        self.isSalaryReleased = isSalaryReleased
        self.createdAt = createdAt
        self.documents = documents
        self.siteName = siteName
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case userId, leaveType, leaveDate, totalDays, reason, status, siteStatus, companyStatus
        case appliedByType, appliedBy, siteActionBy, siteActionAt, siteRejectionReason
        case approvedBy, approvedAt, rejectionReason, companyRejectionReason, companyActionBy, companyActionAt
        case leaveName, leaveCode, companyLeaveTypeId, isCancelled, isPolicyChanged, isSalaryReleased
        case createdAt, document, documents, siteName
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = container.lenientID(.id)
        person = container.lenient(LeavePerson.self, .userId)
        category = container.lenientInt(.leaveType).flatMap(LeaveCategory.init(rawValue:))
        days = container.lenientList(of: LeaveDay.self, .leaveDate)
        totalDays = container.lenientDouble(.totalDays)
        reason = container.lenientString(.reason)
        status = container.lenientInt(.status).flatMap(LeaveStatus.init(rawValue:))
        siteStatus = container.lenientInt(.siteStatus).flatMap(LeaveStepStatus.init(rawValue:))
        companyStatus = container.lenientInt(.companyStatus).flatMap(LeaveStepStatus.init(rawValue:))
        appliedByType = container.lenientInt(.appliedByType)
        appliedBy = container.lenient(LeavePerson.self, .appliedBy)
        siteActionBy = container.lenient(LeavePerson.self, .siteActionBy)
        siteActionAt = container.lenientDate(.siteActionAt)
        siteRejectionReason = container.lenientString(.siteRejectionReason)
        approvedBy = container.lenient(LeavePerson.self, .approvedBy)
        approvedAt = container.lenientDate(.approvedAt)
        rejectionReason = container.lenientString(.rejectionReason)
        companyRejectionReason = container.lenientString(.companyRejectionReason)
        companyActionBy = container.lenient(LeavePerson.self, .companyActionBy)
        companyActionAt = container.lenientDate(.companyActionAt)
        leaveName = container.lenientString(.leaveName)
        leaveCode = container.lenientString(.leaveCode)
        leaveTypeID = container.lenientID(.companyLeaveTypeId)
        isCancelled = container.lenientBool(.isCancelled)
        isPolicyChanged = container.lenientBool(.isPolicyChanged)
        isSalaryReleased = container.lenientBool(.isSalaryReleased)
        createdAt = container.lenientDate(.createdAt)
        let fromDetails = container.lenientList(of: TaskDocument.self, .document)
        documents = fromDetails.isEmpty ? container.lenientList(of: TaskDocument.self, .documents) : fromDetails
        siteName = container.lenientString(.siteName)
    }

    /// A cancelled leave keeps its overall status and rewrites both steps to rejected.
    public var isCancelledLeave: Bool {
        isCancelled == true || status == .cancelled
    }
}

/// One page of leaves, with the size of the whole list (`meta.total`).
public struct LeavePage: Sendable, Hashable {
    public var records: [LeaveRecord]
    public var total: Int?

    public init(records: [LeaveRecord] = [], total: Int? = nil) {
        self.records = records
        self.total = total
    }
}

/// Which leaves a list asks for (`GET /leave/leave-list`, `GET /leave/get-site-leave-list`
/// and their export).
public struct LeaveListQuery: Sendable, Hashable {
    /// Trimmed and lower-cased by the screen, as the Flutter list sends it.
    public var search: String?
    public var status: LeaveStatus?
    public var category: LeaveCategory?
    /// Calendar days, `yyyy-MM-dd`.
    public var fromDate: String?
    public var toDate: String?
    public var siteID: String?
    /// Whose leaves: employees' or site supervisors' (`assigneeUserType`).
    public var workforce: Workforce?

    public init(
        search: String? = nil,
        status: LeaveStatus? = nil,
        category: LeaveCategory? = nil,
        fromDate: String? = nil,
        toDate: String? = nil,
        siteID: String? = nil,
        workforce: Workforce? = nil
    ) {
        self.search = search
        self.status = status
        self.category = category
        self.fromDate = fromDate
        self.toDate = toDate
        self.siteID = siteID
        self.workforce = workforce
    }

    func parameters(page: Int, limit: Int) -> QueryParameters {
        var parameters: QueryParameters = ["page": page, "limit": limit]
        filters(into: &parameters)
        return parameters
    }

    /// The export runs the list's own query on the server, so it takes the list's filters.
    /// The Flutter app sends the status as both step filters instead, which the server
    /// reads differently (4 is "escalated" there).
    func exportParameters(format: AttendanceExportFormat) -> QueryParameters {
        var parameters = QueryParameters()
        filters(into: &parameters)
        parameters.set("exportType", format.rawValue)
        return parameters
    }

    private func filters(into parameters: inout QueryParameters) {
        parameters.set("startDate", Self.nonEmpty(fromDate))
        parameters.set("endDate", Self.nonEmpty(toDate))
        parameters.set("search", Self.nonEmpty(search))
        parameters.set("siteId", Self.nonEmpty(siteID))
        parameters.set("status", status?.rawValue)
        parameters.set("leaveType", category?.rawValue)
        parameters.set("assigneeUserType", workforce?.rawValue)
    }

    private static func nonEmpty(_ text: String?) -> String? {
        guard let text, !text.isEmpty else { return nil }
        return text
    }
}

/// One leave of a decision on several leaves (`POST /leave/bulk-update-leave-status`).
public struct LeaveBulkDecision: Sendable, Hashable {
    public var leaveID: String
    public var approve: Bool
    /// Sent with a rejection only; the server needs at least two characters.
    public var rejectionReason: String?

    public init(leaveID: String, approve: Bool, rejectionReason: String? = nil) {
        self.leaveID = leaveID
        self.approve = approve
        self.rejectionReason = rejectionReason
    }

    var body: JSONValue {
        var members: [String: JSONValue] = [
            "leaveId": .string(leaveID),
            "status": .int(approve ? LeaveStatus.approved.rawValue : LeaveStatus.rejected.rawValue),
        ]
        let reason = rejectionReason?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        if !approve, !reason.isEmpty {
            members["rejectionReason"] = .string(reason)
        }
        return .object(members)
    }
}

/// One day of a leave as the apply call takes it.
public struct LeaveDayDraft: Sendable, Hashable {
    /// `yyyy-MM-dd`, the company's calendar day.
    public var day: String
    public var duration: LeaveDuration

    public init(day: String, duration: LeaveDuration) {
        self.day = day
        self.duration = duration
    }
}

/// What the leave form sends (`POST /leave/apply-leave`): a new leave without `leaveID`, a
/// change of one with it. `assigneeID` names the person when someone applies on their
/// behalf; the server takes the signed-in user otherwise.
public struct LeaveDraft: Sendable, Hashable {
    public var leaveID: String?
    public var assigneeID: String?
    /// The policy's leave type (`companyLeaveTypeId`), the member the server reads.
    public var leaveTypeID: String
    /// `leaveType`: the Flutter form sends the policy type's own number, which the server
    /// does not read.
    public var leaveTypeNumber: Int
    public var days: [LeaveDayDraft]
    public var reason: String
    public var attachments: [TaskFileUpload]
    /// Ids of the leave's stored files to delete; sent with a change only.
    public var removedDocumentIDs: [String]?

    public init(
        leaveID: String? = nil,
        assigneeID: String? = nil,
        leaveTypeID: String,
        leaveTypeNumber: Int,
        days: [LeaveDayDraft],
        reason: String,
        attachments: [TaskFileUpload] = [],
        removedDocumentIDs: [String]? = nil
    ) {
        self.leaveID = leaveID
        self.assigneeID = assigneeID
        self.leaveTypeID = leaveTypeID
        self.leaveTypeNumber = leaveTypeNumber
        self.days = days
        self.reason = reason
        self.attachments = attachments
        self.removedDocumentIDs = removedDocumentIDs
    }

    var body: JSONValue {
        var object: [String: JSONValue] = [
            "leaveType": .int(leaveTypeNumber),
            "companyLeaveTypeId": .string(leaveTypeID),
            "leaveDate": .array(days.map { (day: LeaveDayDraft) -> JSONValue in
                ["date": .string(day.day), "durationType": .int(day.duration.rawValue)]
            }),
            "reason": .string(reason),
            // The Flutter form marks every leave file as a document.
            "attachments": .array(attachments.map { (file: TaskFileUpload) -> JSONValue in
                [
                    "path": .string(file.path),
                    "fileUrl": .string(file.path),
                    "name": .string(file.name),
                    "size": .int(file.size),
                    "type": "document",
                ]
            }),
        ]
        if let leaveID, !leaveID.isEmpty {
            object["_id"] = .string(leaveID)
        }
        if let assigneeID, !assigneeID.isEmpty {
            object["assigneeId"] = .string(assigneeID)
        }
        if let removedDocumentIDs {
            object["removeAttachments"] = .array(removedDocumentIDs.map { JSONValue.string($0) })
        }
        return .object(object)
    }
}

/// An advance-notice rule of a leave type: a leave of `leaveDays` or more days is applied
/// for at least `applyBeforeDays` days before it starts.
public struct LeaveNoticeRule: Sendable, Hashable, Decodable {
    public var leaveDays: Double
    public var applyBeforeDays: Int

    public init(leaveDays: Double, applyBeforeDays: Int) {
        self.leaveDays = leaveDays
        self.applyBeforeDays = applyBeforeDays
    }

    private enum CodingKeys: String, CodingKey {
        case leaveDays, applyBeforeDays
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        leaveDays = container.lenientDouble(.leaveDays) ?? 0
        applyBeforeDays = container.lenientInt(.applyBeforeDays) ?? 0
    }
}

/// A leave type of a policy (`company-get-leave-types`; Flutter `LeaveTypeData`).
public struct LeaveTypeOption: Sendable, Hashable, Identifiable, Decodable {
    public var id: String
    public var name: String
    public var code: String
    /// The server's `CompanyLeavePaidType`: 1 paid, 0 unpaid.
    public var paidType: Int?
    /// Days a year (`numberOfDaysPerYear`); the allocation of the person's balance for a
    /// type read from the balances.
    public var daysPerYear: Double?
    public var medicalDocumentRequired: Bool
    public var advanceNoticeRequired: Bool
    public var advanceNoticeDays: [LeaveNoticeRule]

    public init(
        id: String,
        name: String,
        code: String = "",
        paidType: Int? = nil,
        daysPerYear: Double? = nil,
        medicalDocumentRequired: Bool = false,
        advanceNoticeRequired: Bool = false,
        advanceNoticeDays: [LeaveNoticeRule] = []
    ) {
        self.id = id
        self.name = name
        self.code = code
        self.paidType = paidType
        self.daysPerYear = daysPerYear
        self.medicalDocumentRequired = medicalDocumentRequired
        self.advanceNoticeRequired = advanceNoticeRequired
        self.advanceNoticeDays = advanceNoticeDays
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case leaveName, leaveCode, leaveType, numberOfDaysPerYear
        case medicalDocumentRequired, advanceNoticeRequired, advanceNoticeDays
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        guard let id = container.lenientID(.id) else {
            throw DecodingError.dataCorruptedError(forKey: .id, in: container, debugDescription: "A leave type needs an id.")
        }
        self.id = id
        name = container.lenientString(.leaveName) ?? ""
        code = container.lenientString(.leaveCode) ?? ""
        paidType = container.lenientInt(.leaveType)
        daysPerYear = container.lenientDouble(.numberOfDaysPerYear)
        medicalDocumentRequired = container.lenientBool(.medicalDocumentRequired) ?? false
        advanceNoticeRequired = container.lenientBool(.advanceNoticeRequired) ?? false
        advanceNoticeDays = container.lenientList(of: LeaveNoticeRule.self, .advanceNoticeDays)
    }
}

/// One leave type of a person's balances (`leaveBalances` of `GET /gaurd/{id}/leave-balances`).
public struct LeaveBalance: Sendable, Hashable, Decodable {
    public var leaveTypeID: String?
    public var leaveName: String?
    public var leaveCode: String?
    /// The server's `CompanyLeavePaidType`: 1 paid, 0 unpaid.
    public var paidType: Int?
    public var allocatedDays: Double?
    public var takenDays: Double?
    public var remainingDays: Double?
    public var medicalDocumentRequired: Bool
    public var advanceNoticeRequired: Bool
    public var advanceNoticeDays: [LeaveNoticeRule]
    /// Days that may be carried into the next leave year.
    public var carryForwardDays: Int?
    /// Days of service before the type can be used.
    public var eligibleAfterDays: Int?

    public init(
        leaveTypeID: String? = nil,
        leaveName: String? = nil,
        leaveCode: String? = nil,
        paidType: Int? = nil,
        allocatedDays: Double? = nil,
        takenDays: Double? = nil,
        remainingDays: Double? = nil,
        medicalDocumentRequired: Bool = false,
        advanceNoticeRequired: Bool = false,
        advanceNoticeDays: [LeaveNoticeRule] = [],
        carryForwardDays: Int? = nil,
        eligibleAfterDays: Int? = nil
    ) {
        self.leaveTypeID = leaveTypeID
        self.leaveName = leaveName
        self.leaveCode = leaveCode
        self.paidType = paidType
        self.allocatedDays = allocatedDays
        self.takenDays = takenDays
        self.remainingDays = remainingDays
        self.medicalDocumentRequired = medicalDocumentRequired
        self.advanceNoticeRequired = advanceNoticeRequired
        self.advanceNoticeDays = advanceNoticeDays
        self.carryForwardDays = carryForwardDays
        self.eligibleAfterDays = eligibleAfterDays
    }

    private enum CodingKeys: String, CodingKey {
        case companyLeaveTypeId, leaveTypeId, mongoID = "_id", companyLeaveType
        case leaveName, leaveCode, leaveType
        case allowed, allocatedDays, consumed, takenDays, remaining, remainingDays
        case medicalDocumentRequired, advanceNoticeRequired, advanceNoticeDays
        case carryForwardDays, eligibleAfterDays
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        // The Flutter reader accepts any of the four names the id has had.
        leaveTypeID = container.lenientID(.companyLeaveTypeId)
            ?? container.lenientID(.leaveTypeId)
            ?? container.lenientID(.mongoID)
            ?? container.lenientID(.companyLeaveType)
        leaveName = container.lenientString(.leaveName)
        leaveCode = container.lenientString(.leaveCode)
        paidType = container.lenientInt(.leaveType)
        allocatedDays = container.lenientDouble(.allowed) ?? container.lenientDouble(.allocatedDays)
        takenDays = container.lenientDouble(.consumed) ?? container.lenientDouble(.takenDays)
        remainingDays = container.lenientDouble(.remaining) ?? container.lenientDouble(.remainingDays)
        medicalDocumentRequired = container.lenientBool(.medicalDocumentRequired) ?? false
        advanceNoticeRequired = container.lenientBool(.advanceNoticeRequired) ?? false
        advanceNoticeDays = container.lenientList(of: LeaveNoticeRule.self, .advanceNoticeDays)
        carryForwardDays = container.lenientInt(.carryForwardDays)
        eligibleAfterDays = container.lenientInt(.eligibleAfterDays)
    }

    /// What is left: the server's figure, or the allocation less what was taken.
    public var remaining: Double {
        remainingDays ?? ((allocatedDays ?? 0) - (takenDays ?? 0))
    }

    /// The balance as a leave type to choose, when it names one (Flutter
    /// `LeaveData.fromBalancesMap`).
    public var leaveTypeOption: LeaveTypeOption? {
        guard let leaveTypeID, let paidType else { return nil }
        return LeaveTypeOption(
            id: leaveTypeID,
            name: leaveName ?? "",
            code: leaveCode ?? "",
            paidType: paidType,
            // The Flutter reader keeps the whole days of the allocation.
            daysPerYear: allocatedDays.map { $0.rounded(.towardZero) },
            medicalDocumentRequired: medicalDocumentRequired,
            advanceNoticeRequired: advanceNoticeRequired,
            advanceNoticeDays: advanceNoticeDays
        )
    }
}

/// A person's leave balances and the policy they come from.
public struct LeaveBalances: Sendable, Hashable, Decodable {
    /// False when no leave policy is assigned to the person.
    public var hasAssignment: Bool
    public var policyID: String?
    public var policyName: String?
    /// The policy's leave year: 1 calendar, 2 financial, 3 anniversary.
    public var leaveYearType: Int?
    /// When the assignment took effect.
    public var effectiveFrom: Date?
    public var balances: [LeaveBalance]
    /// The person's week offs, 0 Sunday to 6 Saturday, when the answer names them.
    public var weekOffDays: [Int]

    public init(
        hasAssignment: Bool = false,
        policyID: String? = nil,
        policyName: String? = nil,
        leaveYearType: Int? = nil,
        effectiveFrom: Date? = nil,
        balances: [LeaveBalance] = [],
        weekOffDays: [Int] = []
    ) {
        self.hasAssignment = hasAssignment
        self.policyID = policyID
        self.policyName = policyName
        self.leaveYearType = leaveYearType
        self.effectiveFrom = effectiveFrom
        self.balances = balances
        self.weekOffDays = weekOffDays
    }

    private enum CodingKeys: String, CodingKey {
        case assignment, leaveBalances, weekOffDays
    }

    private struct Assignment: Decodable, Sendable {
        let policyID: String?
        let policyName: String?
        let leaveYearType: Int?
        let effectiveFrom: Date?

        private enum CodingKeys: String, CodingKey {
            case policyId, policyName, leaveYearType, effectiveFrom
        }

        init(from decoder: any Decoder) throws {
            let container = try decoder.container(keyedBy: CodingKeys.self)
            policyID = container.lenientID(.policyId)
            policyName = container.lenientString(.policyName)
            leaveYearType = container.lenientInt(.leaveYearType)
            effectiveFrom = container.lenientDate(.effectiveFrom)
        }
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        let assignment = container.lenient(Assignment.self, .assignment)
        hasAssignment = assignment != nil
        policyID = assignment?.policyID
        policyName = assignment?.policyName
        leaveYearType = assignment?.leaveYearType
        effectiveFrom = assignment?.effectiveFrom
        balances = container.lenientList(of: LeaveBalance.self, .leaveBalances)
        weekOffDays = container.lenientList(of: FlexibleInt.self, .weekOffDays).map(\.value)
    }

    /// The leave types the balances name, in their order.
    public var leaveTypes: [LeaveTypeOption] {
        balances.compactMap(\.leaveTypeOption)
    }

    public func balance(forType id: String) -> LeaveBalance? {
        balances.first { $0.leaveTypeID == id }
    }
}

/// A company holiday (`GET /holiday-setting/get-holiday-setting`).
public struct Holiday: Sendable, Hashable, Decodable {
    public var id: String?
    public var title: String?
    public var date: Date?

    public init(id: String? = nil, title: String? = nil, date: Date? = nil) {
        self.id = id
        self.title = title
        self.date = date
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case title, date
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = container.lenientID(.id)
        title = container.lenientString(.title)
        date = container.lenientDate(.date)
    }
}

/// What the leave form needs to know about the person a leave is for: the days they do
/// not work, the first day they may take leave, and their leave policy.
public struct LeaveSubjectProfile: Sendable, Hashable {
    /// 0 Sunday to 6 Saturday.
    public var weekOffDays: [Int]
    public var joinDate: Date?
    public var leavePolicyID: String?

    public init(weekOffDays: [Int] = [], joinDate: Date? = nil, leavePolicyID: String? = nil) {
        self.weekOffDays = weekOffDays
        self.joinDate = joinDate
        self.leavePolicyID = leavePolicyID
    }
}

/// An employee as `GET /gaurd/get-guard` returns them: the guard record holds the week
/// offs and the join date.
struct EmployeeLeaveProfileAnswer: Decodable, Sendable {
    let profile: LeaveSubjectProfile

    private enum CodingKeys: String, CodingKey {
        case details = "guard"
        case leavePolicyId
    }

    init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        let details = container.lenient(GuardDetails.self, .details)
        profile = LeaveSubjectProfile(
            weekOffDays: details?.weekOffDays ?? [],
            joinDate: details?.joinDate,
            leavePolicyID: container.lenientID(.leavePolicyId) ?? details?.leavePolicyID
        )
    }
}

/// A site supervisor as `GET /site-supervisor/get` returns them: the supervisor record
/// holds the week offs and the join date.
struct SiteSupervisorLeaveProfileAnswer: Decodable, Sendable {
    let profile: LeaveSubjectProfile

    private enum CodingKeys: String, CodingKey {
        case supervisor, leavePolicy
    }

    private enum SupervisorKeys: String, CodingKey {
        case weekOffDays, joinDate, leavePolicyId
    }

    private enum PolicyKeys: String, CodingKey {
        case id = "_id"
    }

    init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        let supervisor = try? container.nestedContainer(keyedBy: SupervisorKeys.self, forKey: .supervisor)
        let policy = try? container.nestedContainer(keyedBy: PolicyKeys.self, forKey: .leavePolicy)
        profile = LeaveSubjectProfile(
            weekOffDays: supervisor?.lenientList(of: FlexibleInt.self, .weekOffDays).map(\.value) ?? [],
            joinDate: supervisor?.lenientDate(.joinDate),
            leavePolicyID: supervisor?.lenientID(.leavePolicyId) ?? policy?.lenientID(.id)
        )
    }
}

/// A schedule of a guard at the site supervisor's sites, as far as the leave check needs
/// it (`GET /scheduling/assigned-schedules`).
public struct LeaveScheduleWindow: Sendable, Hashable, Decodable {
    public var id: String?
    public var fromDate: Date?
    public var toDate: Date?
    /// 1 active; anything else is a cancelled schedule.
    public var isCancel: Int?

    public init(id: String? = nil, fromDate: Date? = nil, toDate: Date? = nil, isCancel: Int? = nil) {
        self.id = id
        self.fromDate = fromDate
        self.toDate = toDate
        self.isCancel = isCancel
    }

    private enum CodingKeys: String, CodingKey {
        case id, mongoID = "_id", fromDate, toDate, isCancel
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = container.lenientID(.mongoID) ?? container.lenientID(.id)
        fromDate = container.lenientDate(.fromDate)
        toDate = container.lenientDate(.toDate)
        isCancel = container.lenientInt(.isCancel)
    }

    /// A missing flag counts as active, as in the Flutter check.
    public var isActive: Bool { isCancel == nil || isCancel == 1 }
}
