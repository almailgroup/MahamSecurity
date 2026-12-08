import Foundation

/// What a manual entry request does to the day (`ManualEntryActionType`). A request with
/// no action only enters check-in and check-out times.
public enum ManualEntryAction: Int, Sendable, Hashable, CaseIterable {
    case penalty = 1
    case halfDay = 2
    case absent = 3
    /// A site supervisor asked to delete a visit.
    case deleteAttendance = 4
    /// A site supervisor changed a visit's times.
    case editAttendance = 5

    /// The actions a company may apply, and a site supervisor may ask for, on the form.
    public static let dayActions: [ManualEntryAction] = [.penalty, .halfDay, .absent]
}

/// Where a manual entry request stands (`ManualEntryRequestStatus`).
public enum ManualEntryStatus: Int, Sendable, Hashable, CaseIterable {
    case pending = 1
    /// The company approved it and it was applied to the day.
    case applied = 2
    case rejected = 3
    /// The site supervisor withdrew it.
    case cancelled = 4
    /// A newer request of the same day replaced it.
    case superseded = 5
    case revoked = 6
}

/// One manual entry request (`GET /attendance/manual/list` row, and the request itself in
/// its details). Times are the server's `HH:mm` in the company's time zone.
public struct ManualEntryRequest: Sendable, Hashable, Decodable, Identifiable {
    public var id: String
    public var guardID: String?
    public var siteID: String?
    public var schedulingID: String?
    /// The day of the shift.
    public var date: Date?
    public var actionType: Int?
    public var checkInTime: String?
    public var checkOutTime: String?
    public var penaltyAmount: Double?
    /// What the company applied, which may differ from what the site asked for.
    public var appliedActionType: Int?
    public var appliedCheckInTime: String?
    public var appliedCheckOutTime: String?
    public var appliedPenaltyAmount: Double?
    public var reason: String?
    public var status: Int?
    /// 1 a site supervisor asked, 2 the company entered it.
    public var source: Int?
    public var requestedBy: SelfieRequestParty?
    public var appliedBy: SelfieRequestParty?
    public var rejectedBy: SelfieRequestParty?
    public var appliedAt: Date?
    public var rejectedAt: Date?
    public var rejectionReason: String?
    /// The visit a delete or an edit is about.
    public var attendanceID: String?
    public var createdAt: Date?
    public var person: ApprovalPerson?
    public var siteName: String?
    public var shift: SelfieRequestShift?
    /// The visit a delete is about, as it is now; on the list only.
    public var targetCheckIn: Date?
    public var targetCheckOut: Date?
    public var isDayFinalAttendanceAction: Bool?
    public var hasPreviousDayFinalAction: Bool?
    public var previousDayFinalActionLabel: String?
    public var previousDayFinalRejectionActionType: Int?
    public var previousDayFinalPenaltyAmount: Double?

    public init(
        id: String,
        guardID: String? = nil,
        siteID: String? = nil,
        schedulingID: String? = nil,
        date: Date? = nil,
        actionType: Int? = nil,
        checkInTime: String? = nil,
        checkOutTime: String? = nil,
        penaltyAmount: Double? = nil,
        appliedActionType: Int? = nil,
        appliedCheckInTime: String? = nil,
        appliedCheckOutTime: String? = nil,
        appliedPenaltyAmount: Double? = nil,
        reason: String? = nil,
        status: Int? = nil,
        source: Int? = nil,
        requestedBy: SelfieRequestParty? = nil,
        appliedBy: SelfieRequestParty? = nil,
        rejectedBy: SelfieRequestParty? = nil,
        appliedAt: Date? = nil,
        rejectedAt: Date? = nil,
        rejectionReason: String? = nil,
        attendanceID: String? = nil,
        createdAt: Date? = nil,
        person: ApprovalPerson? = nil,
        siteName: String? = nil,
        shift: SelfieRequestShift? = nil,
        targetCheckIn: Date? = nil,
        targetCheckOut: Date? = nil,
        isDayFinalAttendanceAction: Bool? = nil,
        hasPreviousDayFinalAction: Bool? = nil,
        previousDayFinalActionLabel: String? = nil,
        previousDayFinalRejectionActionType: Int? = nil,
        previousDayFinalPenaltyAmount: Double? = nil
    ) {
        self.id = id
        self.guardID = guardID
        self.siteID = siteID
        self.schedulingID = schedulingID
        self.date = date
        self.actionType = actionType
        self.checkInTime = checkInTime
        self.checkOutTime = checkOutTime
        self.penaltyAmount = penaltyAmount
        self.appliedActionType = appliedActionType
        self.appliedCheckInTime = appliedCheckInTime
        self.appliedCheckOutTime = appliedCheckOutTime
        self.appliedPenaltyAmount = appliedPenaltyAmount
        self.reason = reason
        self.status = status
        self.source = source
        self.requestedBy = requestedBy
        self.appliedBy = appliedBy
        self.rejectedBy = rejectedBy
        self.appliedAt = appliedAt
        self.rejectedAt = rejectedAt
        self.rejectionReason = rejectionReason
        self.attendanceID = attendanceID
        self.createdAt = createdAt
        self.person = person
        self.siteName = siteName
        self.shift = shift
        self.targetCheckIn = targetCheckIn
        self.targetCheckOut = targetCheckOut
        self.isDayFinalAttendanceAction = isDayFinalAttendanceAction
        self.hasPreviousDayFinalAction = hasPreviousDayFinalAction
        self.previousDayFinalActionLabel = previousDayFinalActionLabel
        self.previousDayFinalRejectionActionType = previousDayFinalRejectionActionType
        self.previousDayFinalPenaltyAmount = previousDayFinalPenaltyAmount
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case guardId, siteManagementId, schedulingId, date, actionType, checkInTime, checkOutTime, penaltyAmount
        case appliedActionType, appliedCheckInTime, appliedCheckOutTime, appliedPenaltyAmount, reason, status
        case source, requestedByUser, appliedByUser, rejectedByUser, appliedAt, rejectedAt, rejectionReason
        case attendanceId, createdAt, site, shift, targetAttendance, isDayFinalAttendanceAction
        case hasPreviousDayFinalAction, previousDayFinalActionLabel, previousDayFinalRejectionActionType
        case previousDayFinalPenaltyAmount
        case guardPerson = "guard"
    }

    private enum SiteKeys: String, CodingKey {
        case name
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
        guardID = container.lenientID(.guardId)
        siteID = container.lenientID(.siteManagementId)
        schedulingID = container.lenientID(.schedulingId)
        date = container.lenientDate(.date)
        actionType = container.lenientInt(.actionType)
        checkInTime = container.lenientString(.checkInTime)
        checkOutTime = container.lenientString(.checkOutTime)
        penaltyAmount = container.lenientDouble(.penaltyAmount)
        appliedActionType = container.lenientInt(.appliedActionType)
        appliedCheckInTime = container.lenientString(.appliedCheckInTime)
        appliedCheckOutTime = container.lenientString(.appliedCheckOutTime)
        appliedPenaltyAmount = container.lenientDouble(.appliedPenaltyAmount)
        reason = container.lenientString(.reason)
        status = container.lenientInt(.status)
        source = container.lenientInt(.source)
        requestedBy = container.lenient(SelfieRequestParty.self, .requestedByUser)
        appliedBy = container.lenient(SelfieRequestParty.self, .appliedByUser)
        rejectedBy = container.lenient(SelfieRequestParty.self, .rejectedByUser)
        appliedAt = container.lenientDate(.appliedAt)
        rejectedAt = container.lenientDate(.rejectedAt)
        rejectionReason = container.lenientString(.rejectionReason)
        attendanceID = container.lenientID(.attendanceId)
        createdAt = container.lenientDate(.createdAt)
        person = container.lenient(ApprovalPerson.self, .guardPerson)
        let site = try? container.nestedContainer(keyedBy: SiteKeys.self, forKey: .site)
        siteName = site?.lenientString(.name)
        shift = container.lenient(SelfieRequestShift.self, .shift)
        let visit = try? container.nestedContainer(keyedBy: VisitKeys.self, forKey: .targetAttendance)
        targetCheckIn = visit?.lenientDate(.checkIn)
        targetCheckOut = visit?.lenientDate(.checkOut)
        isDayFinalAttendanceAction = container.lenientBool(.isDayFinalAttendanceAction)
        hasPreviousDayFinalAction = container.lenientBool(.hasPreviousDayFinalAction)
        previousDayFinalActionLabel = container.lenientString(.previousDayFinalActionLabel)
        previousDayFinalRejectionActionType = container.lenientInt(.previousDayFinalRejectionActionType)
        previousDayFinalPenaltyAmount = container.lenientDouble(.previousDayFinalPenaltyAmount)
    }

    /// The details carry no visit, day-final flag or earlier final action; the list's row
    /// keeps those.
    public func keepingListFields(of row: ManualEntryRequest) -> ManualEntryRequest {
        var merged = self
        merged.targetCheckIn = targetCheckIn ?? row.targetCheckIn
        merged.targetCheckOut = targetCheckOut ?? row.targetCheckOut
        merged.isDayFinalAttendanceAction = isDayFinalAttendanceAction ?? row.isDayFinalAttendanceAction
        merged.hasPreviousDayFinalAction = hasPreviousDayFinalAction ?? row.hasPreviousDayFinalAction
        merged.previousDayFinalActionLabel = previousDayFinalActionLabel ?? row.previousDayFinalActionLabel
        merged.previousDayFinalRejectionActionType = previousDayFinalRejectionActionType
            ?? row.previousDayFinalRejectionActionType
        merged.previousDayFinalPenaltyAmount = previousDayFinalPenaltyAmount ?? row.previousDayFinalPenaltyAmount
        merged.siteName = siteName ?? row.siteName
        merged.person = ManualEntryRequest.merge(person, row.person)
        return merged
    }

    private static func merge(_ detail: ApprovalPerson?, _ row: ApprovalPerson?) -> ApprovalPerson? {
        guard var detail else { return row }
        detail.profileImage = detail.profileImage ?? row?.profileImage
        detail.accountType = detail.accountType ?? row?.accountType
        return detail
    }
}

/// One manual entry request of the shift's day (`shiftContext.dayRequests`), as it stands
/// now: an applied request shows what the company applied.
public struct ManualDayRequest: Sendable, Hashable, Decodable {
    public var requestID: String?
    public var requestNumber: Int?
    public var actionType: Int?
    /// The status as shown (`displayStatus`, else `status`).
    public var status: Int?
    public var checkInTime: String?
    public var checkOutTime: String?
    public var penaltyAmount: Double?
    public var performedByName: String?
    public var performedByType: AccountType?
    public var performedAt: Date?

    public init(
        requestID: String? = nil,
        requestNumber: Int? = nil,
        actionType: Int? = nil,
        status: Int? = nil,
        checkInTime: String? = nil,
        checkOutTime: String? = nil,
        penaltyAmount: Double? = nil,
        performedByName: String? = nil,
        performedByType: AccountType? = nil,
        performedAt: Date? = nil
    ) {
        self.requestID = requestID
        self.requestNumber = requestNumber
        self.actionType = actionType
        self.status = status
        self.checkInTime = checkInTime
        self.checkOutTime = checkOutTime
        self.penaltyAmount = penaltyAmount
        self.performedByName = performedByName
        self.performedByType = performedByType
        self.performedAt = performedAt
    }

    private enum CodingKeys: String, CodingKey {
        case requestId, requestNumber, actionType, status, displayStatus, checkInTime, checkOutTime, penaltyAmount
        case performedByName, performedByUserType, performedAt
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        requestID = container.lenientID(.requestId)
        requestNumber = container.lenientInt(.requestNumber)
        actionType = container.lenientInt(.actionType)
        status = container.lenientInt(.displayStatus) ?? container.lenientInt(.status)
        checkInTime = container.lenientString(.checkInTime)
        checkOutTime = container.lenientString(.checkOutTime)
        penaltyAmount = container.lenientDouble(.penaltyAmount)
        performedByName = container.lenientString(.performedByName)
        performedByType = container.lenientInt(.performedByUserType).map { AccountType(serverValue: $0) }
        performedAt = container.lenientDate(.performedAt)
    }
}

/// The shift's day and its manual entry requests (`shiftContext` of a manual entry).
public struct ManualShiftContext: Sendable, Hashable, Decodable {
    public var guardName: String?
    public var shiftDate: Date?
    public var shiftName: String?
    /// In the order of their request numbers.
    public var dayRequests: [ManualDayRequest]

    public init(guardName: String? = nil, shiftDate: Date? = nil, shiftName: String? = nil, dayRequests: [ManualDayRequest] = []) {
        self.guardName = guardName
        self.shiftDate = shiftDate
        self.shiftName = shiftName
        self.dayRequests = dayRequests
    }

    private enum CodingKeys: String, CodingKey {
        case guardName, shiftDate, shiftName, dayRequests
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        guardName = container.lenientString(.guardName)
        shiftDate = container.lenientDate(.shiftDate)
        shiftName = container.lenientString(.shiftName)
        dayRequests = container.lenientList(of: ManualDayRequest.self, .dayRequests)
    }
}

/// What `GET /attendance/manual/shift-context` answers.
struct ManualShiftContextAnswer: Decodable, Sendable {
    let shiftContext: ManualShiftContext?

    private enum CodingKeys: String, CodingKey {
        case shiftContext
    }

    init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        shiftContext = container.lenient(ManualShiftContext.self, .shiftContext)
    }
}

/// A manual entry request in full (`GET /attendance/manual/detail`).
public struct ManualEntryDetail: Sendable, Hashable, Decodable {
    public var request: ManualEntryRequest
    public var shiftContext: ManualShiftContext?
    public var requestHistory: [ApprovalHistoryEntry]
    public var historyGroups: [ApprovalHistoryGroup]

    public init(
        request: ManualEntryRequest,
        shiftContext: ManualShiftContext? = nil,
        requestHistory: [ApprovalHistoryEntry] = [],
        historyGroups: [ApprovalHistoryGroup] = []
    ) {
        self.request = request
        self.shiftContext = shiftContext
        self.requestHistory = requestHistory
        self.historyGroups = historyGroups
    }

    private enum CodingKeys: String, CodingKey {
        case shiftContext, requestActionHistory, shiftActionHistoryByRequest
    }

    public init(from decoder: any Decoder) throws {
        request = try ManualEntryRequest(from: decoder)
        let container = try decoder.container(keyedBy: CodingKeys.self)
        shiftContext = container.lenient(ManualShiftContext.self, .shiftContext)
        requestHistory = container.lenientList(of: ApprovalHistoryEntry.self, .requestActionHistory)
        historyGroups = container.lenientList(of: ApprovalHistoryGroup.self, .shiftActionHistoryByRequest)
    }
}

/// The filters of the manual entry list. The days filter when the request was raised.
public struct ManualEntryQuery: Sendable, Hashable {
    /// Whose requests: employees or site supervisors (`assigneeUserType`).
    public var workforce: Workforce?
    /// The employee's name or email, or the site's name.
    public var search: String?
    public var status: ManualEntryStatus?
    /// Several statuses at once, which replace `status` when there are any: the payroll
    /// review lists pending and applied requests together.
    public var statuses: [ManualEntryStatus]
    /// Calendar days, `yyyy-MM-dd`.
    public var fromDate: String?
    public var toDate: String?
    /// Only requests whose action decides the day: a penalty, a half day or an absence.
    public var hasPenalty: Bool

    public init(
        workforce: Workforce? = nil,
        search: String? = nil,
        status: ManualEntryStatus? = nil,
        statuses: [ManualEntryStatus] = [],
        fromDate: String? = nil,
        toDate: String? = nil,
        hasPenalty: Bool = false
    ) {
        self.workforce = workforce
        self.search = search
        self.status = status
        self.statuses = statuses
        self.fromDate = fromDate
        self.toDate = toDate
        self.hasPenalty = hasPenalty
    }

    func parameters(page: Int, limit: Int) -> QueryParameters {
        var query: QueryParameters = ["page": page, "limit": limit]
        query.set("assigneeUserType", workforce?.rawValue)
        query.set("search", ApprovalText.filled(search))
        if statuses.isEmpty {
            query.set("status", status?.rawValue)
        } else {
            query.set("status", statuses.map { String($0.rawValue) }.joined(separator: ","))
        }
        query.set("fromDate", ApprovalText.filled(fromDate))
        query.set("toDate", ApprovalText.filled(toDate))
        if hasPenalty {
            query.set("hasPenalty", "true")
        }
        return query
    }
}

/// One page of the manual entry list.
public struct ManualEntryPage: Sendable, Hashable {
    public var requests: [ManualEntryRequest]
    /// The size of the whole list (`meta.total`).
    public var total: Int?

    public init(requests: [ManualEntryRequest] = [], total: Int? = nil) {
        self.requests = requests
        self.total = total
    }
}

/// The company's approval of a manual entry request (`POST /attendance/manual/approve`).
/// Whatever is left out the server takes from the request: an empty draft applies it as
/// asked, which is the only way a delete or an edit request is approved, and times
/// without an action change the times of a request for times alone.
public struct ManualEntryApprovalDraft: Sendable, Hashable {
    public var action: ManualEntryAction?
    /// `HH:mm`.
    public var checkInTime: String?
    public var checkOutTime: String?
    public var penaltyAmount: Double?

    public init(action: ManualEntryAction? = nil, checkInTime: String? = nil, checkOutTime: String? = nil, penaltyAmount: Double? = nil) {
        self.action = action
        self.checkInTime = checkInTime
        self.checkOutTime = checkOutTime
        self.penaltyAmount = penaltyAmount
    }

    func body(requestID: String) -> JSONValue {
        var object: [String: JSONValue] = ["requestId": .string(requestID)]
        if let action {
            object["appliedActionType"] = .int(action.rawValue)
        }
        if action != .absent {
            if let checkInTime = ApprovalText.filled(checkInTime) {
                object["appliedCheckInTime"] = .string(checkInTime)
            }
            if let checkOutTime = ApprovalText.filled(checkOutTime) {
                object["appliedCheckOutTime"] = .string(checkOutTime)
            }
        }
        if action == .penalty, let penaltyAmount {
            object["appliedPenaltyAmount"] = .double(penaltyAmount)
        }
        return .object(object)
    }
}

/// A manual entry with an action for the day (`POST /attendance/manual/create`). The
/// company's is applied at once; a site supervisor's waits for the company.
public struct ManualEntryCreateDraft: Sendable, Hashable {
    public var guardID: String
    public var schedulingID: String
    /// The day, `yyyy-MM-dd`.
    public var date: String
    public var action: ManualEntryAction
    /// `HH:mm`; not sent for Absent.
    public var checkInTime: String?
    public var checkOutTime: String?
    public var penaltyAmount: Double?
    public var reason: String
    /// The visit the action replaces when the day's times are being changed.
    public var attendanceID: String?

    public init(
        guardID: String,
        schedulingID: String,
        date: String,
        action: ManualEntryAction,
        checkInTime: String? = nil,
        checkOutTime: String? = nil,
        penaltyAmount: Double? = nil,
        reason: String,
        attendanceID: String? = nil
    ) {
        self.guardID = guardID
        self.schedulingID = schedulingID
        self.date = date
        self.action = action
        self.checkInTime = checkInTime
        self.checkOutTime = checkOutTime
        self.penaltyAmount = penaltyAmount
        self.reason = reason
        self.attendanceID = attendanceID
    }

    var body: JSONValue {
        var object: [String: JSONValue] = [
            "guardId": .string(guardID),
            "schedulingId": .string(schedulingID),
            "date": .string(date),
            "actionType": .int(action.rawValue),
            "reason": .string(reason.trimmingCharacters(in: .whitespacesAndNewlines)),
        ]
        if action != .absent {
            if let checkInTime = ApprovalText.filled(checkInTime) {
                object["checkInTime"] = .string(checkInTime)
            }
            if let checkOutTime = ApprovalText.filled(checkOutTime) {
                object["checkOutTime"] = .string(checkOutTime)
            }
        }
        if action == .penalty, let penaltyAmount {
            object["penaltyAmount"] = .double(penaltyAmount)
        }
        if let attendanceID = ApprovalText.filled(attendanceID) {
            object["attendanceId"] = .string(attendanceID)
        }
        return .object(object)
    }
}

/// A new visit with its two times and no action (`POST /attendance/manual/times`).
public struct ManualVisitDraft: Sendable, Hashable {
    public var guardID: String
    public var schedulingID: String
    /// The day, `yyyy-MM-dd`.
    public var date: String
    /// `HH:mm`; a check-out at or before the check-in ends the next day.
    public var checkInTime: String
    public var checkOutTime: String

    public init(guardID: String, schedulingID: String, date: String, checkInTime: String, checkOutTime: String) {
        self.guardID = guardID
        self.schedulingID = schedulingID
        self.date = date
        self.checkInTime = checkInTime
        self.checkOutTime = checkOutTime
    }

    var body: JSONValue {
        [
            "guardId": .string(guardID),
            "schedulingId": .string(schedulingID),
            "date": .string(date),
            "checkInTime": .string(checkInTime),
            "checkOutTime": .string(checkOutTime),
        ]
    }
}

/// Which time of a visit is changed.
public enum ManualTimeSide: Int, Sendable, Hashable {
    case checkIn = 1
    case checkOut = 2
}

/// One time of an existing visit (`POST /attendance/manual/update`). The company's change
/// is applied at once; a site supervisor's becomes an edit request.
public struct ManualTimeChange: Sendable, Hashable {
    public var attendanceID: String
    public var side: ManualTimeSide
    /// The day, `yyyy-MM-dd`.
    public var date: String
    /// `HH:mm`.
    public var time: String

    public init(attendanceID: String, side: ManualTimeSide, date: String, time: String) {
        self.attendanceID = attendanceID
        self.side = side
        self.date = date
        self.time = time
    }

    var body: JSONValue {
        [
            "attendanceId": .string(attendanceID),
            "type": .int(side.rawValue),
            "date": .string(date),
            "time": .string(time),
        ]
    }
}
