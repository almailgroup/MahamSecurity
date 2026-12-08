import Foundation

/// What an attendance approval request is about (`AttendanceApprovalType`).
public enum AttendanceApprovalType: Int, Sendable, Hashable, CaseIterable {
    case lateCheckIn = 1
    case earlyCheckOut = 2
}

/// What a rejected request does to the employee's day (`AttendanceRejectionActionType`).
public enum AttendanceRejectionAction: Int, Sendable, Hashable, CaseIterable {
    case fullDayAbsent = 1
    case halfDayLeave = 2
    case penalty = 3
}

/// The employee a request is about, as the approval and manual entry lists embed them.
public struct ApprovalPerson: Sendable, Hashable, Decodable {
    public var id: String?
    public var name: String?
    public var email: String?
    public var profileImage: String?
    public var accountType: AccountType?

    public init(
        id: String? = nil,
        name: String? = nil,
        email: String? = nil,
        profileImage: String? = nil,
        accountType: AccountType? = nil
    ) {
        self.id = id
        self.name = name
        self.email = email
        self.profileImage = profileImage
        self.accountType = accountType
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case name, email, profileImage, userType
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = container.lenientID(.id)
        name = container.lenientString(.name)
        email = container.lenientString(.email)
        profileImage = container.lenientString(.profileImage)
        accountType = container.lenientInt(.userType).map { AccountType(serverValue: $0) }
    }
}

/// One late check-in or early check-out request (`GET /attendance/approval/list` row, and
/// the request itself in its details). Statuses stay the server's numbers so that a value
/// the app does not know is not mistaken for another.
public struct AttendanceApproval: Sendable, Hashable, Decodable, Identifiable {
    public var id: String
    public var attendanceID: String?
    public var guardID: String?
    public var schedulingID: String?
    /// 1 late check-in, 2 early check-out.
    public var type: Int?
    public var siteStatus: Int?
    public var companyStatus: Int?
    public var scheduledTime: Date?
    public var actualTime: Date?
    public var graceMinutes: Int?
    public var minutesDeviation: Int?
    public var rejectionReason: String?
    public var rejectionActionType: Int?
    public var penaltyAmount: Double?
    public var penaltyRevoked: Bool?
    public var rejectedAt: Date?
    public var createdAt: Date?
    public var person: ApprovalPerson?
    /// The visit the request belongs to.
    public var checkIn: Date?
    public var checkOut: Date?
    public var isRepeatCheckIn: Bool?
    public var isRepeatCheckOut: Bool?
    public var isDayFinalAttendanceAction: Bool?
    public var hasPreviousDayFinalAction: Bool?
    public var previousDayFinalActionLabel: String?
    public var previousDayFinalRejectionActionType: Int?
    public var previousDayFinalPenaltyAmount: Double?

    public init(
        id: String,
        attendanceID: String? = nil,
        guardID: String? = nil,
        schedulingID: String? = nil,
        type: Int? = nil,
        siteStatus: Int? = nil,
        companyStatus: Int? = nil,
        scheduledTime: Date? = nil,
        actualTime: Date? = nil,
        graceMinutes: Int? = nil,
        minutesDeviation: Int? = nil,
        rejectionReason: String? = nil,
        rejectionActionType: Int? = nil,
        penaltyAmount: Double? = nil,
        penaltyRevoked: Bool? = nil,
        rejectedAt: Date? = nil,
        createdAt: Date? = nil,
        person: ApprovalPerson? = nil,
        checkIn: Date? = nil,
        checkOut: Date? = nil,
        isRepeatCheckIn: Bool? = nil,
        isRepeatCheckOut: Bool? = nil,
        isDayFinalAttendanceAction: Bool? = nil,
        hasPreviousDayFinalAction: Bool? = nil,
        previousDayFinalActionLabel: String? = nil,
        previousDayFinalRejectionActionType: Int? = nil,
        previousDayFinalPenaltyAmount: Double? = nil
    ) {
        self.id = id
        self.attendanceID = attendanceID
        self.guardID = guardID
        self.schedulingID = schedulingID
        self.type = type
        self.siteStatus = siteStatus
        self.companyStatus = companyStatus
        self.scheduledTime = scheduledTime
        self.actualTime = actualTime
        self.graceMinutes = graceMinutes
        self.minutesDeviation = minutesDeviation
        self.rejectionReason = rejectionReason
        self.rejectionActionType = rejectionActionType
        self.penaltyAmount = penaltyAmount
        self.penaltyRevoked = penaltyRevoked
        self.rejectedAt = rejectedAt
        self.createdAt = createdAt
        self.person = person
        self.checkIn = checkIn
        self.checkOut = checkOut
        self.isRepeatCheckIn = isRepeatCheckIn
        self.isRepeatCheckOut = isRepeatCheckOut
        self.isDayFinalAttendanceAction = isDayFinalAttendanceAction
        self.hasPreviousDayFinalAction = hasPreviousDayFinalAction
        self.previousDayFinalActionLabel = previousDayFinalActionLabel
        self.previousDayFinalRejectionActionType = previousDayFinalRejectionActionType
        self.previousDayFinalPenaltyAmount = previousDayFinalPenaltyAmount
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case attendanceId, guardId, schedulingId, type, siteStatus, companyStatus, scheduledTime, actualTime
        case graceMinutes, minutesDeviation, rejectionReason, rejectionActionType, penaltyAmount, penaltyRevoked
        case rejectedAt, createdAt, attendance, isRepeatCheckIn, isRepeatCheckOut, isDayFinalAttendanceAction
        case hasPreviousDayFinalAction, previousDayFinalActionLabel, previousDayFinalRejectionActionType
        case previousDayFinalPenaltyAmount
        case guardPerson = "guard"
    }

    private enum VisitKeys: String, CodingKey {
        case checkIn, checkOut
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        guard let id = container.lenientID(.id)?.trimmingCharacters(in: .whitespacesAndNewlines), !id.isEmpty else {
            throw DecodingError.dataCorruptedError(forKey: .id, in: container, debugDescription: "A request needs an id.")
        }
        self.id = id
        attendanceID = container.lenientID(.attendanceId)
        guardID = container.lenientID(.guardId)
        schedulingID = container.lenientID(.schedulingId)
        type = container.lenientInt(.type)
        siteStatus = container.lenientInt(.siteStatus)
        companyStatus = container.lenientInt(.companyStatus)
        scheduledTime = container.lenientDate(.scheduledTime)
        actualTime = container.lenientDate(.actualTime)
        graceMinutes = container.lenientInt(.graceMinutes)
        minutesDeviation = container.lenientInt(.minutesDeviation)
        rejectionReason = container.lenientString(.rejectionReason)
        rejectionActionType = container.lenientInt(.rejectionActionType)
        penaltyAmount = container.lenientDouble(.penaltyAmount)
        penaltyRevoked = container.lenientBool(.penaltyRevoked)
        rejectedAt = container.lenientDate(.rejectedAt)
        createdAt = container.lenientDate(.createdAt)
        person = container.lenient(ApprovalPerson.self, .guardPerson)
        let visit = try? container.nestedContainer(keyedBy: VisitKeys.self, forKey: .attendance)
        checkIn = visit?.lenientDate(.checkIn)
        checkOut = visit?.lenientDate(.checkOut)
        isRepeatCheckIn = container.lenientBool(.isRepeatCheckIn)
        isRepeatCheckOut = container.lenientBool(.isRepeatCheckOut)
        isDayFinalAttendanceAction = container.lenientBool(.isDayFinalAttendanceAction)
        hasPreviousDayFinalAction = container.lenientBool(.hasPreviousDayFinalAction)
        previousDayFinalActionLabel = container.lenientString(.previousDayFinalActionLabel)
        previousDayFinalRejectionActionType = container.lenientInt(.previousDayFinalRejectionActionType)
        previousDayFinalPenaltyAmount = container.lenientDouble(.previousDayFinalPenaltyAmount)
    }
}

/// The shift a request belongs to, and the other actions already taken on it
/// (`shiftContext` of an approval request).
public struct ApprovalShiftContext: Sendable, Hashable, Decodable {
    public var guardName: String?
    public var shiftDate: Date?
    public var shiftName: String?
    /// The other late check-in, early check-out and selfie requests of the shift that
    /// somebody acted on, in the order of their request numbers.
    public var existingActions: [SelfieExistingAction]
    public var warningMessageKey: String?

    public init(
        guardName: String? = nil,
        shiftDate: Date? = nil,
        shiftName: String? = nil,
        existingActions: [SelfieExistingAction] = [],
        warningMessageKey: String? = nil
    ) {
        self.guardName = guardName
        self.shiftDate = shiftDate
        self.shiftName = shiftName
        self.existingActions = existingActions
        self.warningMessageKey = warningMessageKey
    }

    private enum CodingKeys: String, CodingKey {
        case guardName, shiftDate, shiftName, displayableExistingActions, warningMessageKey
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        guardName = container.lenientString(.guardName)
        shiftDate = container.lenientDate(.shiftDate)
        shiftName = container.lenientString(.shiftName)
        existingActions = container.lenientList(of: SelfieExistingAction.self, .displayableExistingActions)
            .enumerated()
            .sorted { left, right in
                let leftNumber = left.element.requestNumber ?? 0
                let rightNumber = right.element.requestNumber ?? 0
                return leftNumber == rightNumber ? left.offset < right.offset : leftNumber < rightNumber
            }
            .map(\.element)
        warningMessageKey = container.lenientString(.warningMessageKey)
    }
}

/// One change in the history of an approval or a manual entry request. Approval entries
/// carry the statuses and actions as numbers; manual entry entries only the server's
/// English labels.
public struct ApprovalHistoryEntry: Sendable, Hashable, Decodable {
    public var id: String?
    /// 4 is a revoke.
    public var eventType: Int?
    public var previousStatus: Int?
    public var newStatus: Int?
    public var previousActionLabel: String?
    public var newActionLabel: String?
    public var previousRejectionActionType: Int?
    public var newRejectionActionType: Int?
    public var previousPenaltyAmount: Double?
    public var newPenaltyAmount: Double?
    public var remark: String?
    public var performedByName: String?
    public var performedByType: AccountType?
    public var performedAt: Date?

    public init(
        id: String? = nil,
        eventType: Int? = nil,
        previousStatus: Int? = nil,
        newStatus: Int? = nil,
        previousActionLabel: String? = nil,
        newActionLabel: String? = nil,
        previousRejectionActionType: Int? = nil,
        newRejectionActionType: Int? = nil,
        previousPenaltyAmount: Double? = nil,
        newPenaltyAmount: Double? = nil,
        remark: String? = nil,
        performedByName: String? = nil,
        performedByType: AccountType? = nil,
        performedAt: Date? = nil
    ) {
        self.id = id
        self.eventType = eventType
        self.previousStatus = previousStatus
        self.newStatus = newStatus
        self.previousActionLabel = previousActionLabel
        self.newActionLabel = newActionLabel
        self.previousRejectionActionType = previousRejectionActionType
        self.newRejectionActionType = newRejectionActionType
        self.previousPenaltyAmount = previousPenaltyAmount
        self.newPenaltyAmount = newPenaltyAmount
        self.remark = remark
        self.performedByName = performedByName
        self.performedByType = performedByType
        self.performedAt = performedAt
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case eventType, previousStatus, newStatus, previousActionLabel, newActionLabel
        case previousRejectionActionType, newRejectionActionType, previousPenaltyAmount, newPenaltyAmount
        case remark, performedByName, performedByUserType, performedAt
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = container.lenientID(.id)
        eventType = container.lenientInt(.eventType)
        previousStatus = container.lenientInt(.previousStatus)
        newStatus = container.lenientInt(.newStatus)
        previousActionLabel = container.lenientString(.previousActionLabel)
        newActionLabel = container.lenientString(.newActionLabel)
        previousRejectionActionType = container.lenientInt(.previousRejectionActionType)
        newRejectionActionType = container.lenientInt(.newRejectionActionType)
        previousPenaltyAmount = container.lenientDouble(.previousPenaltyAmount)
        newPenaltyAmount = container.lenientDouble(.newPenaltyAmount)
        remark = container.lenientString(.remark)
        performedByName = container.lenientString(.performedByName)
        performedByType = container.lenientInt(.performedByUserType).map { AccountType(serverValue: $0) }
        performedAt = container.lenientDate(.performedAt)
    }
}

/// The history of one request of the shift (`shiftActionHistoryByRequest`).
public struct ApprovalHistoryGroup: Sendable, Hashable, Decodable {
    /// The approval request or the manual entry request.
    public var requestID: String?
    /// The group is a manual entry request rather than an approval request.
    public var isManualEntry: Bool
    public var requestNumber: Int?
    /// The approval request's type: 1 late check-in, 2 early check-out.
    public var requestType: Int?
    /// The manual entry request's action; nil for times only.
    public var actionType: Int?
    /// The manual entry request's status as shown (`displayStatus`, else `status`).
    public var status: Int?
    /// A newer request that replaced this one.
    public var supersededByRequestNumber: Int?
    public var entries: [ApprovalHistoryEntry]

    public init(
        requestID: String? = nil,
        isManualEntry: Bool = false,
        requestNumber: Int? = nil,
        requestType: Int? = nil,
        actionType: Int? = nil,
        status: Int? = nil,
        supersededByRequestNumber: Int? = nil,
        entries: [ApprovalHistoryEntry] = []
    ) {
        self.requestID = requestID
        self.isManualEntry = isManualEntry
        self.requestNumber = requestNumber
        self.requestType = requestType
        self.actionType = actionType
        self.status = status
        self.supersededByRequestNumber = supersededByRequestNumber
        self.entries = entries
    }

    private enum CodingKeys: String, CodingKey {
        case approvalRequestId, manualEntryRequestId, requestNumber, requestType, actionType, status, displayStatus
        case supersededByRequestNumber, entries
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        let manualID = container.lenientID(.manualEntryRequestId)
        requestID = container.lenientID(.approvalRequestId) ?? manualID
        isManualEntry = manualID != nil
        requestNumber = container.lenientInt(.requestNumber)
        requestType = container.lenientInt(.requestType)
        actionType = container.lenientInt(.actionType)
        status = container.lenientInt(.displayStatus) ?? container.lenientInt(.status)
        supersededByRequestNumber = container.lenientInt(.supersededByRequestNumber)
        entries = container.lenientList(of: ApprovalHistoryEntry.self, .entries)
    }
}

/// An approval request in full (`GET /attendance/approval/detail`): the request, its shift
/// with the other actions taken on it, its own history and the shift's history.
public struct AttendanceApprovalDetail: Sendable, Hashable, Decodable {
    public var approval: AttendanceApproval
    public var shiftContext: ApprovalShiftContext?
    public var requestHistory: [ApprovalHistoryEntry]
    public var historyGroups: [ApprovalHistoryGroup]

    public init(
        approval: AttendanceApproval,
        shiftContext: ApprovalShiftContext? = nil,
        requestHistory: [ApprovalHistoryEntry] = [],
        historyGroups: [ApprovalHistoryGroup] = []
    ) {
        self.approval = approval
        self.shiftContext = shiftContext
        self.requestHistory = requestHistory
        self.historyGroups = historyGroups
    }

    private enum CodingKeys: String, CodingKey {
        case shiftContext, requestActionHistory, shiftActionHistoryByRequest
    }

    public init(from decoder: any Decoder) throws {
        approval = try AttendanceApproval(from: decoder)
        let container = try decoder.container(keyedBy: CodingKeys.self)
        shiftContext = container.lenient(ApprovalShiftContext.self, .shiftContext)
        requestHistory = container.lenientList(of: ApprovalHistoryEntry.self, .requestActionHistory)
        historyGroups = container.lenientList(of: ApprovalHistoryGroup.self, .shiftActionHistoryByRequest)
    }
}

/// The filters of the approval list. The days filter when the request was raised.
public struct AttendanceApprovalQuery: Sendable, Hashable {
    /// Whose requests: employees or site supervisors (`assigneeUserType`).
    public var workforce: Workforce?
    public var search: String?
    public var type: AttendanceApprovalType?
    public var siteStatus: AttendanceApprovalStatus?
    public var companyStatus: AttendanceApprovalStatus?
    /// Several company statuses at once, which replace `companyStatus` when there are any:
    /// the payroll review lists pending and rejected requests together.
    public var companyStatuses: [AttendanceApprovalStatus]
    /// Calendar days, `yyyy-MM-dd`.
    public var fromDate: String?
    public var toDate: String?
    /// A site supervisor's list rather than the company's: the server reads the status
    /// filters differently for each.
    public var isSiteSide: Bool

    public init(
        workforce: Workforce? = nil,
        search: String? = nil,
        type: AttendanceApprovalType? = nil,
        siteStatus: AttendanceApprovalStatus? = nil,
        companyStatus: AttendanceApprovalStatus? = nil,
        companyStatuses: [AttendanceApprovalStatus] = [],
        fromDate: String? = nil,
        toDate: String? = nil,
        isSiteSide: Bool = false
    ) {
        self.workforce = workforce
        self.search = search
        self.type = type
        self.siteStatus = siteStatus
        self.companyStatus = companyStatus
        self.companyStatuses = companyStatuses
        self.fromDate = fromDate
        self.toDate = toDate
        self.isSiteSide = isSiteSide
    }

    /// `status` filters the viewer's own step. The company's list reads the site's step
    /// from `siteStatus`; a site supervisor's reads the company's from `companyStatus`.
    func parameters(page: Int, limit: Int) -> QueryParameters {
        var query: QueryParameters = ["page": page, "limit": limit]
        query.set("assigneeUserType", workforce?.rawValue)
        query.set("search", ApprovalText.filled(search))
        query.set("type", type?.rawValue)
        if isSiteSide {
            query.set("status", siteStatus?.rawValue)
            query.set("companyStatus", companyStatusValue)
        } else {
            query.set("status", companyStatusValue)
            query.set("siteStatus", siteStatus?.rawValue)
        }
        query.set("fromDate", ApprovalText.filled(fromDate))
        query.set("toDate", ApprovalText.filled(toDate))
        return query
    }

    /// One status, or a comma list of several, which the server also reads.
    private var companyStatusValue: (any QueryValue)? {
        guard !companyStatuses.isEmpty else { return companyStatus?.rawValue }
        return companyStatuses.map { String($0.rawValue) }.joined(separator: ",")
    }
}

/// One page of the approval list.
public struct AttendanceApprovalPage: Sendable, Hashable {
    public var approvals: [AttendanceApproval]
    /// The size of the whole list (`meta.total`).
    public var total: Int?

    public init(approvals: [AttendanceApproval] = [], total: Int? = nil) {
        self.approvals = approvals
        self.total = total
    }
}

/// A rejection as sent (`POST /attendance/approval/reject`).
public struct ApprovalRejectionDraft: Sendable, Hashable {
    public var action: AttendanceRejectionAction
    public var reason: String
    /// Required with a penalty.
    public var penaltyOptionID: String?
    public var penaltyAmount: Double?

    public init(action: AttendanceRejectionAction, reason: String, penaltyOptionID: String? = nil, penaltyAmount: Double? = nil) {
        self.action = action
        self.reason = reason
        self.penaltyOptionID = penaltyOptionID
        self.penaltyAmount = penaltyAmount
    }

    func body(requestID: String) -> JSONValue {
        var object: [String: JSONValue] = [
            "approvalRequestId": .string(requestID),
            "rejectionReason": .string(reason.trimmingCharacters(in: .whitespacesAndNewlines)),
            "rejectionActionType": .int(action.rawValue),
        ]
        // The server reads a penalty's option and amount only with a penalty.
        if action == .penalty {
            if let penaltyOptionID = ApprovalText.filled(penaltyOptionID) {
                object["penaltyOptionId"] = .string(penaltyOptionID)
            }
            if let penaltyAmount {
                object["penaltyAmount"] = .double(penaltyAmount)
            }
        }
        return .object(object)
    }
}

enum ApprovalText {
    static func filled(_ text: String?) -> String? {
        guard let trimmed = text?.trimmingCharacters(in: .whitespacesAndNewlines), !trimmed.isEmpty else { return nil }
        return trimmed
    }
}
