import Foundation

/// The four tabs of the selfie request list. The raw value is the server's `listType`.
public enum SelfieRequestListType: String, Sendable, Hashable, CaseIterable {
    case sent
    /// "On time": the guard answered.
    case responded
    case missed
    case resolved
}

/// Where a requested selfie stands (`SelfieReminderRequestStatus`). The server also has
/// pending 1, which the app never shows.
public enum SelfieRequestStatus: Int, Sendable, Hashable {
    case sent = 2
    case responded = 3
    case missed = 4
    case warning = 5
    case reasonSubmitted = 6
    case resolved = 7
}

/// A reviewer's decision on a missed selfie.
public enum SelfieReviewDecision: Int, Sendable, Hashable {
    case accepted = 1
    case rejected = 2
}

/// What a rejection does to the guard's day.
public enum SelfieReviewAction: Int, Sendable, Hashable, CaseIterable {
    case absent = 1
    case halfDay = 2
    case penalty = 3
}

/// The site supervisor's step and the company's step (`AttendanceApprovalStatus`).
public enum SelfieStepStatus: Int, Sendable, Hashable {
    case pending = 1
    case approved = 2
    case rejected = 3
    /// The site step ran out of time, or the site has no supervisor.
    case escalated = 4
}

/// How the attendance of the day is left when a final action is revoked.
public enum SelfieRevokeAttendance: String, Sendable, Hashable {
    case approve
    case keepPrevious = "keep_previous"
}

/// The person, site and shift a request names.
public struct SelfieRequestParty: Sendable, Hashable, Decodable {
    public var id: String?
    public var name: String?
    public var profileImage: String?
    public var accountType: AccountType?

    public init(id: String? = nil, name: String? = nil, profileImage: String? = nil, accountType: AccountType? = nil) {
        self.id = id
        self.name = name
        self.profileImage = profileImage
        self.accountType = accountType
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case name, profileImage, userType
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = container.lenientID(.id)
        name = container.lenientString(.name)
        profileImage = container.lenientString(.profileImage)
        accountType = container.lenientInt(.userType).map { AccountType(serverValue: $0) }
    }
}

/// The shift a selfie was asked in.
public struct SelfieRequestShift: Sendable, Hashable, Decodable {
    public var name: String?
    public var startTime: String?
    public var endTime: String?

    public init(name: String? = nil, startTime: String? = nil, endTime: String? = nil) {
        self.name = name
        self.startTime = startTime
        self.endTime = endTime
    }

    private enum CodingKeys: String, CodingKey {
        case shiftName, startTime, endTime
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        name = container.lenientString(.shiftName)
        startTime = container.lenientString(.startTime)
        endTime = container.lenientString(.endTime)
    }
}

/// One requested selfie, as the reviewers' list shows it (Flutter `MissedSelfieActionModel`).
/// Statuses are kept as the server's numbers, so a value the app does not know is not
/// mistaken for another.
public struct SelfieRequest: Sendable, Hashable, Decodable, Identifiable {
    public var id: String
    public var sentAt: Date?
    public var deadlineAt: Date?
    /// The deadline after the grace period, which the list shows when there is one.
    public var graceDeadlineAt: Date?
    public var guardReason: String?
    public var selfiePath: String?
    public var reviewNotes: String?
    public var siteReviewNotes: String?
    public var reviewedAt: Date?
    /// 1 for a scheduled reminder, 2 for one sent by hand.
    public var source: Int?
    public var sitePenaltyAmount: Double?
    public var companyPenaltyAmount: Double?
    public var siteReviewedBy: String?
    public var companyReviewedBy: String?
    public var reviewDecision: Int?
    public var reviewAction: Int?
    public var siteReviewDecision: Int?
    public var siteReviewAction: Int?
    public var siteStatus: Int?
    public var companyStatus: Int?
    /// 1 pending, 2 resolved.
    public var actionStatus: Int?
    public var status: Int?
    public var employee: SelfieRequestParty?
    public var site: SelfieRequestParty?
    public var shift: SelfieRequestShift?
    public var requestedBy: SelfieRequestParty?
    public var isDayFinalAttendanceAction: Bool?
    public var dayFinalRevoked: Bool?
    public var hasPreviousDayFinalAction: Bool?
    public var previousDayFinalActionLabel: String?
    public var previousDayFinalRejectionActionType: Int?
    public var previousDayFinalPenaltyAmount: Double?

    public init(
        id: String,
        sentAt: Date? = nil,
        deadlineAt: Date? = nil,
        graceDeadlineAt: Date? = nil,
        guardReason: String? = nil,
        selfiePath: String? = nil,
        reviewNotes: String? = nil,
        siteReviewNotes: String? = nil,
        reviewedAt: Date? = nil,
        source: Int? = nil,
        sitePenaltyAmount: Double? = nil,
        companyPenaltyAmount: Double? = nil,
        siteReviewedBy: String? = nil,
        companyReviewedBy: String? = nil,
        reviewDecision: Int? = nil,
        reviewAction: Int? = nil,
        siteReviewDecision: Int? = nil,
        siteReviewAction: Int? = nil,
        siteStatus: Int? = nil,
        companyStatus: Int? = nil,
        actionStatus: Int? = nil,
        status: Int? = nil,
        employee: SelfieRequestParty? = nil,
        site: SelfieRequestParty? = nil,
        shift: SelfieRequestShift? = nil,
        requestedBy: SelfieRequestParty? = nil,
        isDayFinalAttendanceAction: Bool? = nil,
        dayFinalRevoked: Bool? = nil,
        hasPreviousDayFinalAction: Bool? = nil,
        previousDayFinalActionLabel: String? = nil,
        previousDayFinalRejectionActionType: Int? = nil,
        previousDayFinalPenaltyAmount: Double? = nil
    ) {
        self.id = id
        self.sentAt = sentAt
        self.deadlineAt = deadlineAt
        self.graceDeadlineAt = graceDeadlineAt
        self.guardReason = guardReason
        self.selfiePath = selfiePath
        self.reviewNotes = reviewNotes
        self.siteReviewNotes = siteReviewNotes
        self.reviewedAt = reviewedAt
        self.source = source
        self.sitePenaltyAmount = sitePenaltyAmount
        self.companyPenaltyAmount = companyPenaltyAmount
        self.siteReviewedBy = siteReviewedBy
        self.companyReviewedBy = companyReviewedBy
        self.reviewDecision = reviewDecision
        self.reviewAction = reviewAction
        self.siteReviewDecision = siteReviewDecision
        self.siteReviewAction = siteReviewAction
        self.siteStatus = siteStatus
        self.companyStatus = companyStatus
        self.actionStatus = actionStatus
        self.status = status
        self.employee = employee
        self.site = site
        self.shift = shift
        self.requestedBy = requestedBy
        self.isDayFinalAttendanceAction = isDayFinalAttendanceAction
        self.dayFinalRevoked = dayFinalRevoked
        self.hasPreviousDayFinalAction = hasPreviousDayFinalAction
        self.previousDayFinalActionLabel = previousDayFinalActionLabel
        self.previousDayFinalRejectionActionType = previousDayFinalRejectionActionType
        self.previousDayFinalPenaltyAmount = previousDayFinalPenaltyAmount
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case sentAt, deadlineAt, graceDeadlineAt, guardReason, selfieImageUrl, reviewNotes, siteReviewNotes
        case reviewedAt, source, penalty, siteReviewedBy, companyReviewedBy, reviewDecision, reviewAction
        case siteReviewDecision, siteReviewAction, siteStatus, companyStatus, actionStatus, status
        case guardPerson = "guard"
        case site, shift, requestedByUser, isDayFinalAttendanceAction, dayFinalRevoked
        case hasPreviousDayFinalAction, previousDayFinalActionLabel, previousDayFinalRejectionActionType
        case previousDayFinalPenaltyAmount
    }

    private enum PenaltyKeys: String, CodingKey {
        case sitePenaltyAmount, companyPenaltyAmount
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        guard let id = container.lenientID(.id)?.trimmingCharacters(in: .whitespacesAndNewlines), !id.isEmpty else {
            throw DecodingError.dataCorruptedError(forKey: .id, in: container, debugDescription: "A request needs an id.")
        }
        self.id = id
        sentAt = container.lenientDate(.sentAt)
        deadlineAt = container.lenientDate(.deadlineAt)
        graceDeadlineAt = container.lenientDate(.graceDeadlineAt)
        guardReason = container.lenientString(.guardReason)
        selfiePath = container.lenientString(.selfieImageUrl)
        reviewNotes = container.lenientString(.reviewNotes)
        siteReviewNotes = container.lenientString(.siteReviewNotes)
        reviewedAt = container.lenientDate(.reviewedAt)
        source = container.lenientInt(.source)
        let penalty = try? container.nestedContainer(keyedBy: PenaltyKeys.self, forKey: .penalty)
        sitePenaltyAmount = penalty?.lenientDouble(.sitePenaltyAmount)
        companyPenaltyAmount = penalty?.lenientDouble(.companyPenaltyAmount)
        siteReviewedBy = container.lenientID(.siteReviewedBy)
        companyReviewedBy = container.lenientID(.companyReviewedBy)
        reviewDecision = container.lenientInt(.reviewDecision)
        reviewAction = container.lenientInt(.reviewAction)
        siteReviewDecision = container.lenientInt(.siteReviewDecision)
        siteReviewAction = container.lenientInt(.siteReviewAction)
        siteStatus = container.lenientInt(.siteStatus)
        companyStatus = container.lenientInt(.companyStatus)
        actionStatus = container.lenientInt(.actionStatus)
        status = container.lenientInt(.status)
        employee = container.lenient(SelfieRequestParty.self, .guardPerson)
        site = container.lenient(SelfieRequestParty.self, .site)
        shift = container.lenient(SelfieRequestShift.self, .shift)
        requestedBy = container.lenient(SelfieRequestParty.self, .requestedByUser)
        isDayFinalAttendanceAction = container.lenientBool(.isDayFinalAttendanceAction)
        dayFinalRevoked = container.lenientBool(.dayFinalRevoked)
        hasPreviousDayFinalAction = container.lenientBool(.hasPreviousDayFinalAction)
        previousDayFinalActionLabel = container.lenientString(.previousDayFinalActionLabel)
        previousDayFinalRejectionActionType = container.lenientInt(.previousDayFinalRejectionActionType)
        previousDayFinalPenaltyAmount = container.lenientDouble(.previousDayFinalPenaltyAmount)
    }
}

/// One change in a request's review (`SelfieReminderHistoryEntry`).
public struct SelfieHistoryEntry: Sendable, Hashable, Decodable {
    public var id: String?
    /// 1 approved, 2 rejected, 3 action updated, 4 superseded, 5 escalated, 6 revoked.
    public var eventType: Int?
    public var newReviewAction: Int?
    public var newPenaltyAmount: Double?
    public var remark: String?
    public var performedByName: String?
    public var performedAt: Date?

    public init(
        id: String? = nil,
        eventType: Int? = nil,
        newReviewAction: Int? = nil,
        newPenaltyAmount: Double? = nil,
        remark: String? = nil,
        performedByName: String? = nil,
        performedAt: Date? = nil
    ) {
        self.id = id
        self.eventType = eventType
        self.newReviewAction = newReviewAction
        self.newPenaltyAmount = newPenaltyAmount
        self.remark = remark
        self.performedByName = performedByName
        self.performedAt = performedAt
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case eventType, newReviewAction, newPenaltyAmount, remark, performedByName, performedAt
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = container.lenientID(.id)
        eventType = container.lenientInt(.eventType)
        newReviewAction = container.lenientInt(.newReviewAction)
        newPenaltyAmount = container.lenientDouble(.newPenaltyAmount)
        remark = container.lenientString(.remark)
        performedByName = container.lenientString(.performedByName)
        performedAt = container.lenientDate(.performedAt)
    }
}

/// Another request of the same shift that already has an action (`SelfieExistingAction`).
public struct SelfieExistingAction: Sendable, Hashable, Decodable {
    public var requestNumber: Int?
    public var requestLabel: String?
    /// 1 late check-in, 2 early check-out, 3 missed selfie.
    public var type: Int?
    public var scheduledTime: Date?
    public var actualTime: Date?
    public var actionLabel: String?
    public var rejectionActionType: Int?
    public var penaltyAmount: Double?
    public var status: Int?
    public var companyStatus: Int?
    public var siteStatus: Int?
    public var performedByName: String?
    public var performedByType: AccountType?
    public var performedAt: Date?
    public var siteApprovedAt: Date?

    public init(
        requestNumber: Int? = nil,
        requestLabel: String? = nil,
        type: Int? = nil,
        scheduledTime: Date? = nil,
        actualTime: Date? = nil,
        actionLabel: String? = nil,
        rejectionActionType: Int? = nil,
        penaltyAmount: Double? = nil,
        status: Int? = nil,
        companyStatus: Int? = nil,
        siteStatus: Int? = nil,
        performedByName: String? = nil,
        performedByType: AccountType? = nil,
        performedAt: Date? = nil,
        siteApprovedAt: Date? = nil
    ) {
        self.requestNumber = requestNumber
        self.requestLabel = requestLabel
        self.type = type
        self.scheduledTime = scheduledTime
        self.actualTime = actualTime
        self.actionLabel = actionLabel
        self.rejectionActionType = rejectionActionType
        self.penaltyAmount = penaltyAmount
        self.status = status
        self.companyStatus = companyStatus
        self.siteStatus = siteStatus
        self.performedByName = performedByName
        self.performedByType = performedByType
        self.performedAt = performedAt
        self.siteApprovedAt = siteApprovedAt
    }

    private enum CodingKeys: String, CodingKey {
        case requestNumber, requestLabel, type, scheduledTime, actualTime, actionLabel, rejectionActionType
        case penaltyAmount, status, companyStatus, siteStatus, performedByName, performedByUserType
        case performedAt, siteApprovedAt
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        requestNumber = container.lenientInt(.requestNumber)
        requestLabel = container.lenientString(.requestLabel)
        type = container.lenientInt(.type)
        scheduledTime = container.lenientDate(.scheduledTime)
        actualTime = container.lenientDate(.actualTime)
        actionLabel = container.lenientString(.actionLabel)
        rejectionActionType = container.lenientInt(.rejectionActionType)
        penaltyAmount = container.lenientDouble(.penaltyAmount)
        status = container.lenientInt(.status)
        companyStatus = container.lenientInt(.companyStatus)
        siteStatus = container.lenientInt(.siteStatus)
        performedByName = container.lenientString(.performedByName)
        performedByType = container.lenientInt(.performedByUserType).map { AccountType(serverValue: $0) }
        performedAt = container.lenientDate(.performedAt)
        siteApprovedAt = container.lenientDate(.siteApprovedAt)
    }
}

/// What `GET /selfie-reminders/{id}/action-history` answers: the request's own history and
/// the other actions of its shift.
public struct SelfieRequestHistory: Sendable, Hashable, Decodable {
    public var history: [SelfieHistoryEntry]
    /// In the order of their request numbers.
    public var existingActions: [SelfieExistingAction]
    public var warningMessageKey: String?

    public init(history: [SelfieHistoryEntry] = [], existingActions: [SelfieExistingAction] = [], warningMessageKey: String? = nil) {
        self.history = history
        self.existingActions = existingActions
        self.warningMessageKey = warningMessageKey
    }

    private enum CodingKeys: String, CodingKey {
        case history, shiftContext
    }

    private enum ShiftKeys: String, CodingKey {
        case displayableExistingActions, warningMessageKey
    }

    public init(from decoder: any Decoder) throws {
        guard let container = try? decoder.container(keyedBy: CodingKeys.self) else {
            self.init()
            return
        }
        let shift = try? container.nestedContainer(keyedBy: ShiftKeys.self, forKey: .shiftContext)
        let actions = (shift?.lenientList(of: SelfieExistingAction.self, .displayableExistingActions) ?? [])
            .enumerated()
            .sorted { left, right in
                let leftNumber = left.element.requestNumber ?? 0
                let rightNumber = right.element.requestNumber ?? 0
                return leftNumber == rightNumber ? left.offset < right.offset : leftNumber < rightNumber
            }
            .map(\.element)
        self.init(
            history: container.lenientList(of: SelfieHistoryEntry.self, .history),
            existingActions: actions,
            warningMessageKey: shift?.lenientString(.warningMessageKey)
        )
    }
}

/// The filters of the selfie request list.
public struct SelfieRequestQuery: Sendable, Hashable {
    public var listType: SelfieRequestListType
    public var search: String?
    public var siteID: String?
    /// Calendar days, `yyyy-MM-dd`.
    public var fromDate: String?
    public var toDate: String?
    /// Whose requests: employees' or site supervisors' (`assigneeUserType`). Nil lists both.
    public var workforce: Workforce?

    public init(
        listType: SelfieRequestListType = .missed,
        search: String? = nil,
        siteID: String? = nil,
        fromDate: String? = nil,
        toDate: String? = nil,
        workforce: Workforce? = nil
    ) {
        self.listType = listType
        self.search = search
        self.siteID = siteID
        self.fromDate = fromDate
        self.toDate = toDate
        self.workforce = workforce
    }

    /// The Flutter list sends the range under both of the names the server has used.
    var filterParameters: QueryParameters {
        var query = QueryParameters()
        query.set("search", Self.filled(search))
        query.set("siteId", Self.filled(siteID))
        query.set("startDate", Self.filled(fromDate))
        query.set("endDate", Self.filled(toDate))
        query.set("fromDate", Self.filled(fromDate))
        query.set("toDate", Self.filled(toDate))
        query.set("listType", listType.rawValue)
        query.set("assigneeUserType", workforce?.rawValue)
        return query
    }

    func parameters(page: Int, limit: Int) -> QueryParameters {
        var query: QueryParameters = ["page": page, "limit": limit]
        for item in filterParameters.items {
            query.set(item.name, item.value)
        }
        return query
    }

    private static func filled(_ text: String?) -> String? {
        guard let text, !text.isEmpty else { return nil }
        return text
    }
}

/// One page of the selfie request list.
public struct SelfieRequestPage: Sendable, Hashable {
    public var requests: [SelfieRequest]
    /// The size of the whole list (`meta.total`).
    public var total: Int?

    public init(requests: [SelfieRequest] = [], total: Int? = nil) {
        self.requests = requests
        self.total = total
    }
}

/// A reviewer's decision as sent (`POST /selfie-reminders/{id}/review`).
public struct SelfieReviewDraft: Sendable, Hashable {
    public var decision: SelfieReviewDecision
    public var action: SelfieReviewAction?
    public var notes: String
    public var penaltyOptionID: String?
    public var penaltyAmount: Double?

    public init(
        decision: SelfieReviewDecision,
        action: SelfieReviewAction? = nil,
        notes: String,
        penaltyOptionID: String? = nil,
        penaltyAmount: Double? = nil
    ) {
        self.decision = decision
        self.action = action
        self.notes = notes
        self.penaltyOptionID = penaltyOptionID
        self.penaltyAmount = penaltyAmount
    }

    var body: JSONValue {
        var object: [String: JSONValue] = ["decision": .int(decision.rawValue)]
        if let action {
            object["reviewAction"] = .int(action.rawValue)
        }
        let trimmed = notes.trimmingCharacters(in: .whitespacesAndNewlines)
        if !trimmed.isEmpty {
            object["reviewNotes"] = .string(trimmed)
        }
        if let penaltyOptionID, !penaltyOptionID.isEmpty {
            object["penaltyOptionId"] = .string(penaltyOptionID)
        }
        if let penaltyAmount {
            object["penaltyAmount"] = .double(penaltyAmount)
        }
        return .object(object)
    }
}

/// Whom a selfie reminder is sent to (`POST /selfie-reminders/send`).
public enum SelfieReminderTarget: Sendable, Hashable {
    /// `targetType` 1 with one id.
    case employee(String)
    /// `targetType` 1 with several ids, as the web sends a hand-picked group.
    case employees([String])
    /// `targetType` 3.
    case site(String)
    /// `targetType` 4.
    case sites([String])

    var body: JSONValue {
        switch self {
        case .employee(let id):
            return ["targetType": 1, "targetId": .string(id)]
        case .employees(let ids):
            var object: [String: JSONValue] = ["targetType": 1, "guardIds": .array(ids.map(JSONValue.string))]
            if ids.count == 1, let only = ids.first {
                object["targetId"] = .string(only)
            }
            return .object(object)
        case .site(let id):
            return ["targetType": 3, "targetId": .string(id)]
        case .sites(let ids):
            return ["targetType": 4, "siteIds": .array(ids.map(JSONValue.string))]
        }
    }
}
