import Foundation

/// The site of a schedule, as far as the schedule cards and the check-in need it.
public struct ScheduleSite: Sendable, Hashable, Decodable {
    public var id: String?
    public var name: String?
    public var address: Address?
    public var location: GeoPoint?
    /// How far from the site a check-in is accepted, in kilometres.
    public var allowedRadius: Double?

    public init(
        id: String? = nil,
        name: String? = nil,
        address: Address? = nil,
        location: GeoPoint? = nil,
        allowedRadius: Double? = nil
    ) {
        self.id = id
        self.name = name
        self.address = address
        self.location = location
        self.allowedRadius = allowedRadius
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case name, address, location, allowedRadius
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = container.lenientID(.id)
        name = container.lenientString(.name)
        address = container.lenient(Address.self, .address)
        location = container.lenient(GeoPoint.self, .location)
        allowedRadius = container.lenientDouble(.allowedRadius)
    }
}

/// The schedule the user can check in to right now (`GET /scheduling/running-schedule`).
public struct RunningSchedule: Sendable, Hashable, Decodable {
    public var id: String?
    public var site: ScheduleSite?
    public var fromDate: Date?
    public var toDate: Date?

    public init(id: String? = nil, site: ScheduleSite? = nil, fromDate: Date? = nil, toDate: Date? = nil) {
        self.id = id
        self.site = site
        self.fromDate = fromDate
        self.toDate = toDate
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case site, fromDate, toDate
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = container.lenientID(.id)
        site = container.lenient(ScheduleSite.self, .site)
        fromDate = container.lenientDate(.fromDate)
        toDate = container.lenientDate(.toDate)
    }
}

/// The working hours of a shift definition. The times are `HH:mm` text in the company's
/// time zone.
public struct ShiftTiming: Sendable, Hashable, Decodable {
    public var id: String?
    public var name: String?
    public var startTime: String?
    public var endTime: String?

    public init(id: String? = nil, name: String? = nil, startTime: String? = nil, endTime: String? = nil) {
        self.id = id
        self.name = name
        self.startTime = startTime
        self.endTime = endTime
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case shiftName, startTime, endTime
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = container.lenientID(.id)
        name = container.lenientString(.shiftName)
        startTime = container.lenientString(.startTime)
        endTime = container.lenientString(.endTime)
    }
}

/// An instruction attached to an assignment.
public struct ShiftInstruction: Sendable, Hashable, Decodable {
    public var id: String?
    public var title: String?
    public var details: String?

    private enum CodingKeys: String, CodingKey {
        case id, mongoID = "_id", title, description
    }

    public init(id: String? = nil, title: String? = nil, details: String? = nil) {
        self.id = id
        self.title = title
        self.details = details
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = container.lenientID(.mongoID) ?? container.lenientID(.id)
        title = container.lenientString(.title)
        details = container.lenientString(.description)
    }
}

/// One assignment of the user to a site and a shift
/// (`GET /scheduling/assigned-schedules`).
public struct AssignedShift: Sendable, Hashable, Decodable {
    public var id: String?
    public var siteID: String?
    public var fromDate: Date?
    public var toDate: Date?
    public var site: ScheduleSite?
    public var shift: ShiftTiming?
    public var instructions: [ShiftInstruction]

    public init(
        id: String? = nil,
        siteID: String? = nil,
        fromDate: Date? = nil,
        toDate: Date? = nil,
        site: ScheduleSite? = nil,
        shift: ShiftTiming? = nil,
        instructions: [ShiftInstruction] = []
    ) {
        self.id = id
        self.siteID = siteID
        self.fromDate = fromDate
        self.toDate = toDate
        self.site = site
        self.shift = shift
        self.instructions = instructions
    }

    private enum CodingKeys: String, CodingKey {
        case id, mongoID = "_id", siteId, fromDate, toDate, site, shift, instructions
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        // The Flutter model reads `id`; the server's documents carry `_id`. Either is taken.
        id = container.lenientID(.mongoID) ?? container.lenientID(.id)
        siteID = container.lenientID(.siteId)
        fromDate = container.lenientDate(.fromDate)
        toDate = container.lenientDate(.toDate)
        site = container.lenient(ScheduleSite.self, .site)
        shift = container.lenient(ShiftTiming.self, .shift)
        instructions = container.lenientList(of: ShiftInstruction.self, .instructions)
    }
}

/// Whose availability is asked for. The raw value is the server's `assigneeUserType`.
public enum Workforce: Int, Sendable, Hashable, CaseIterable {
    case employees = 5
    case siteSupervisors = 8
}

/// One person in the availability overview (`GET /scheduling/employee-availability`):
/// free now, or the number of days until their schedule ends.
public struct EmployeeAvailability: Sendable, Hashable, Decodable {
    public var personID: String?
    public var name: String?
    public var siteID: String?
    public var siteName: String?
    public var scheduleFrom: Date?
    public var scheduleTo: Date?
    public var daysLeft: Int?
    /// `free` for a person without a schedule; anything else means "still scheduled".
    public var status: String?
    public var hasUpcomingScheduleGap: Bool?
    /// Free days between this schedule and the next one.
    public var gapFreeDays: Int?

    public init(
        personID: String? = nil,
        name: String? = nil,
        siteID: String? = nil,
        siteName: String? = nil,
        scheduleFrom: Date? = nil,
        scheduleTo: Date? = nil,
        daysLeft: Int? = nil,
        status: String? = nil,
        hasUpcomingScheduleGap: Bool? = nil,
        gapFreeDays: Int? = nil
    ) {
        self.personID = personID
        self.name = name
        self.siteID = siteID
        self.siteName = siteName
        self.scheduleFrom = scheduleFrom
        self.scheduleTo = scheduleTo
        self.daysLeft = daysLeft
        self.status = status
        self.hasUpcomingScheduleGap = hasUpcomingScheduleGap
        self.gapFreeDays = gapFreeDays
    }

    private enum CodingKeys: String, CodingKey {
        case guardId, guardName, siteId, siteName, scheduleFrom, scheduleTo, daysLeft, status
        case hasUpcomingScheduleGap, gapFreeDays
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        personID = container.lenientID(.guardId)
        name = container.lenientString(.guardName)
        siteID = container.lenientID(.siteId)
        siteName = container.lenientString(.siteName)
        scheduleFrom = container.lenientDate(.scheduleFrom)
        scheduleTo = container.lenientDate(.scheduleTo)
        daysLeft = container.lenientInt(.daysLeft)
        status = container.lenientString(.status)
        hasUpcomingScheduleGap = container.lenientBool(.hasUpcomingScheduleGap)
        gapFreeDays = container.lenientInt(.gapFreeDays)
    }

    public var isFree: Bool { status?.lowercased() == "free" }
}
