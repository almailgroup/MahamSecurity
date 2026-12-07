import Foundation

/// A person, site or shift a schedule points to, with the flags that decide what can still
/// be done with the schedule.
public struct ScheduleParty: Sendable, Hashable, Decodable {
    public var name: String?
    public var email: String?
    public var mobile: String?
    /// 1 active, 2 inactive.
    public var isActive: Int?
    public var isDeleted: Int?

    public init(name: String? = nil, email: String? = nil, mobile: String? = nil, isActive: Int? = nil, isDeleted: Int? = nil) {
        self.name = name
        self.email = email
        self.mobile = mobile
        self.isActive = isActive
        self.isDeleted = isDeleted
    }

    private enum CodingKeys: String, CodingKey {
        case name, shiftName, email, mobile, isActive, isDeleted
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        name = container.lenientString(.name) ?? container.lenientString(.shiftName)
        email = container.lenientString(.email)
        mobile = container.lenientString(.mobile)
        isActive = container.lenientInt(.isActive)
        isDeleted = container.lenientInt(.isDeleted)
    }

    public var isDeletedRecord: Bool { isDeleted == 1 }
    public var isInactive: Bool { isActive == 2 }
}

/// The shift of a schedule: its name and hours, `HH:mm`.
public struct ScheduleShift: Sendable, Hashable, Decodable {
    public var name: String?
    public var startTime: String?
    public var endTime: String?
    public var isActive: Int?
    public var isDeleted: Int?

    public init(name: String? = nil, startTime: String? = nil, endTime: String? = nil, isActive: Int? = nil, isDeleted: Int? = nil) {
        self.name = name
        self.startTime = startTime
        self.endTime = endTime
        self.isActive = isActive
        self.isDeleted = isDeleted
    }

    private enum CodingKeys: String, CodingKey {
        case name = "shiftName"
        case startTime, endTime, isActive, isDeleted
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        name = container.lenientString(.name)
        startTime = container.lenientString(.startTime)
        endTime = container.lenientString(.endTime)
        isActive = container.lenientInt(.isActive)
        isDeleted = container.lenientInt(.isDeleted)
    }

    public var isDeletedRecord: Bool { isDeleted == 1 }
    public var isInactive: Bool { isActive == 2 }
}

/// One schedule of the company (`GET /scheduling/scheduling-list`): a person at a site in
/// a shift between two days.
public struct CompanySchedule: Sendable, Hashable, Identifiable, Decodable {
    public var id: String
    public var shiftID: String?
    public var assigneeID: String?
    /// The server's `assigneeUserType`; older schedules leave it out, which means an
    /// employee.
    public var workforce: Workforce?
    public var siteID: String?
    public var fromDate: Date?
    public var toDate: Date?
    /// 1 active, 2 cancelled.
    public var isCancel: Int?
    public var instructions: [ShiftInstruction]
    /// The server's `guard`, also for a site supervisor.
    public var assignee: ScheduleParty?
    public var site: ScheduleParty?
    public var shift: ScheduleShift?

    public init(
        id: String,
        shiftID: String? = nil,
        assigneeID: String? = nil,
        workforce: Workforce? = nil,
        siteID: String? = nil,
        fromDate: Date? = nil,
        toDate: Date? = nil,
        isCancel: Int? = nil,
        instructions: [ShiftInstruction] = [],
        assignee: ScheduleParty? = nil,
        site: ScheduleParty? = nil,
        shift: ScheduleShift? = nil
    ) {
        self.id = id
        self.shiftID = shiftID
        self.assigneeID = assigneeID
        self.workforce = workforce
        self.siteID = siteID
        self.fromDate = fromDate
        self.toDate = toDate
        self.isCancel = isCancel
        self.instructions = instructions
        self.assignee = assignee
        self.site = site
        self.shift = shift
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case shiftID = "shiftId"
        case assigneeID = "assigneeId"
        case assigneeUserType
        case siteID = "siteManagementId"
        case siteId
        case fromDate, toDate, isCancel, instructions, site, shift
        case assignee = "guard"
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        guard let id = container.lenientID(.id) else {
            throw DecodingError.dataCorruptedError(forKey: .id, in: container, debugDescription: "A schedule needs an id.")
        }
        self.id = id
        shiftID = container.lenientID(.shiftID)
        assigneeID = container.lenientID(.assigneeID)
        workforce = container.lenientInt(.assigneeUserType).flatMap(Workforce.init(rawValue:))
        siteID = container.lenientID(.siteID) ?? container.lenientID(.siteId)
        fromDate = container.lenientDate(.fromDate)
        toDate = container.lenientDate(.toDate)
        isCancel = container.lenientInt(.isCancel)
        instructions = container.lenientList(of: ShiftInstruction.self, .instructions)
        assignee = container.lenient(ScheduleParty.self, .assignee)
        site = container.lenient(ScheduleParty.self, .site)
        shift = container.lenient(ScheduleShift.self, .shift)
    }

    /// Only 1 is active; every other value is cancelled, as on the web panel.
    public var isActiveSchedule: Bool { isCancel == 1 }

    /// A schedule without a type is an employee's.
    public var assigneeWorkforce: Workforce { workforce ?? .employees }
}

/// One page of the company's schedules.
public struct CompanySchedulePage: Sendable, Hashable {
    public var schedules: [CompanySchedule]
    public var total: Int?

    public init(schedules: [CompanySchedule] = [], total: Int? = nil) {
        self.schedules = schedules
        self.total = total
    }
}

/// Which schedules to list.
public struct CompanyScheduleQuery: Sendable, Hashable {
    /// Matched by the server against the person, the site and the shift.
    public var search: String?
    /// 1 active, 2 cancelled; nil lists both.
    public var cancelStatus: Int?
    public var siteID: String?
    public var assigneeID: String?
    /// The first day of the schedules, `yyyy-MM-dd` in the company's time zone.
    public var fromDate: String?
    public var toDate: String?
    public var workforce: Workforce?

    public init(
        search: String? = nil,
        cancelStatus: Int? = nil,
        siteID: String? = nil,
        assigneeID: String? = nil,
        fromDate: String? = nil,
        toDate: String? = nil,
        workforce: Workforce? = nil
    ) {
        self.search = search
        self.cancelStatus = cancelStatus
        self.siteID = siteID
        self.assigneeID = assigneeID
        self.fromDate = fromDate
        self.toDate = toDate
        self.workforce = workforce
    }

    /// `GET /scheduling/scheduling-list?isPermission=true`.
    func listParameters(page: Int, limit: Int) -> QueryParameters {
        var parameters: QueryParameters = ["isPermission": true, "page": page, "limit": limit]
        parameters.set("search", Self.nonEmpty(search))
        parameters.set("isCancel", cancelStatus)
        parameters.set("siteId", Self.nonEmpty(siteID))
        parameters.set("assigneeId", Self.nonEmpty(assigneeID))
        parameters.set("fromDate", Self.nonEmpty(fromDate))
        parameters.set("toDate", Self.nonEmpty(toDate))
        parameters.set("assigneeUserType", workforce?.rawValue)
        return parameters
    }

    /// `GET /scheduling/assigned-schedules`, the site supervisor's view of the schedules at
    /// their sites. The server reads the search, the person, the days and the type only.
    func supervisedParameters(page: Int, limit: Int) -> QueryParameters {
        var parameters: QueryParameters = ["page": page, "limit": limit]
        parameters.set("search", Self.nonEmpty(search))
        parameters.set("assigneeId", Self.nonEmpty(assigneeID))
        parameters.set("fromDate", Self.nonEmpty(fromDate))
        parameters.set("toDate", Self.nonEmpty(toDate))
        parameters.set("assigneeUserType", workforce?.rawValue)
        return parameters
    }

    private static func nonEmpty(_ text: String?) -> String? {
        guard let text, !text.isEmpty else { return nil }
        return text
    }
}

/// What the schedule form sends (`POST /scheduling/add-scheduling`,
/// `PUT /scheduling/update-scheduling`).
public struct ScheduleDraft: Sendable, Hashable {
    public var siteID: String
    public var shiftID: String
    public var assigneeID: String
    public var workforce: Workforce
    /// `yyyy-MM-dd` in the company's time zone.
    public var fromDate: String
    public var toDate: String
    public var instructionIDs: [String]

    public init(
        siteID: String,
        shiftID: String,
        assigneeID: String,
        workforce: Workforce,
        fromDate: String,
        toDate: String,
        instructionIDs: [String]
    ) {
        self.siteID = siteID
        self.shiftID = shiftID
        self.assigneeID = assigneeID
        self.workforce = workforce
        self.fromDate = fromDate
        self.toDate = toDate
        self.instructionIDs = instructionIDs
    }

    func body(scheduleID: String?) -> JSONValue {
        var body: [String: JSONValue] = [
            "siteId": .string(siteID),
            "shiftId": .string(shiftID),
            "assigneeId": .string(assigneeID),
            "assigneeUserType": .int(workforce.rawValue),
            "fromDate": .string(fromDate),
            "toDate": .string(toDate),
            "instructions": .array(instructionIDs.map(JSONValue.string)),
        ]
        if let scheduleID {
            body["schedulingId"] = .string(scheduleID)
        }
        return .object(body)
    }
}

/// What "Change Period" sends (`POST /scheduling/change-period`): new hours for some days
/// of one schedule, for one or more people.
public struct PeriodChangeDraft: Sendable, Hashable {
    public var assigneeIDs: [String]
    public var scheduleID: String?
    public var siteID: String?
    public var workforce: Workforce
    /// `yyyy-MM-dd` in the company's time zone.
    public var fromDate: String
    public var toDate: String
    /// `HH:mm`.
    public var startTime: String
    public var endTime: String
    /// Morning, Afternoon or Evening; nil lets the server name a shift with hours of its own.
    public var shiftName: String?

    public init(
        assigneeIDs: [String],
        scheduleID: String?,
        siteID: String?,
        workforce: Workforce,
        fromDate: String,
        toDate: String,
        startTime: String,
        endTime: String,
        shiftName: String?
    ) {
        self.assigneeIDs = assigneeIDs
        self.scheduleID = scheduleID
        self.siteID = siteID
        self.workforce = workforce
        self.fromDate = fromDate
        self.toDate = toDate
        self.startTime = startTime
        self.endTime = endTime
        self.shiftName = shiftName
    }

    var body: JSONValue {
        var body: [String: JSONValue] = [
            "assigneeIds": .array(assigneeIDs.map(JSONValue.string)),
            "assigneeUserType": .int(workforce.rawValue),
            "fromDate": .string(fromDate),
            "toDate": .string(toDate),
            "startTime": .string(startTime),
            "endTime": .string(endTime),
        ]
        if let scheduleID, !scheduleID.isEmpty {
            body["schedulingId"] = .string(scheduleID)
        }
        if let siteID, !siteID.isEmpty {
            body["siteId"] = .string(siteID)
        }
        if let shiftName, !shiftName.isEmpty {
            body["shiftName"] = .string(shiftName)
        }
        return .object(body)
    }
}

/// How a change of period went. The server changes what it can and says how much.
public struct PeriodChangeOutcome: Sendable, Hashable, Decodable {
    public var successCount: Int?
    public var total: Int?
    /// The server's own sentence, in the user's language.
    public var message: String?

    public init(successCount: Int? = nil, total: Int? = nil, message: String? = nil) {
        self.successCount = successCount
        self.total = total
        self.message = message
    }

    private enum CodingKeys: String, CodingKey {
        case successCount, total
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        successCount = container.lenientInt(.successCount)
        total = container.lenientInt(.total)
        message = nil
    }

    /// Some of the people kept their old hours.
    public var isPartial: Bool {
        guard let successCount, let total else { return false }
        return successCount < total
    }
}

/// A site without anyone of one kind on it (`GET /dashboard/sites-without-assigned-guard`,
/// `GET /dashboard/unassigned-site-managements`).
public struct UnstaffedSite: Sendable, Hashable, Identifiable, Decodable {
    public var id: String
    public var name: String?
    public var email: String?

    public init(id: String, name: String? = nil, email: String? = nil) {
        self.id = id
        self.name = name
        self.email = email
    }

    private enum CodingKeys: String, CodingKey {
        case siteManagementId, siteName, email
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        guard let id = container.lenientID(.siteManagementId) else {
            throw DecodingError.dataCorruptedError(
                forKey: .siteManagementId, in: container, debugDescription: "A site needs an id."
            )
        }
        self.id = id
        name = container.lenientString(.siteName)
        email = container.lenientString(.email)
    }
}

/// One page of the availability overview.
public struct EmployeeAvailabilityPage: Sendable, Hashable {
    public var people: [EmployeeAvailability]
    public var total: Int?

    public init(people: [EmployeeAvailability] = [], total: Int? = nil) {
        self.people = people
        self.total = total
    }
}

/// One page of sites without staff.
public struct UnstaffedSitePage: Sendable, Hashable {
    public var sites: [UnstaffedSite]
    public var total: Int?

    public init(sites: [UnstaffedSite] = [], total: Int? = nil) {
        self.sites = sites
        self.total = total
    }
}
