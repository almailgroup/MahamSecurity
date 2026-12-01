import Foundation

/// What a day of attendance counts as. The raw value is the server's number, used for both
/// `status` (what was decided for the day) and `autoAttendanceStatus` (what the punches
/// say).
public enum AttendanceDayStatus: Int, Sendable, Hashable, CaseIterable {
    case present = 1
    case absent = 2
    case leave = 3
    case holiday = 4
    case weekOff = 5
    case scheduled = 6
}

/// Where a late check-in or an early check-out stands with one of its two approvers. The
/// raw value is the server's number.
public enum AttendanceApprovalStatus: Int, Sendable, Hashable, CaseIterable {
    case pending = 1
    case approved = 2
    case rejected = 3
    case escalated = 4
}

/// One day of a person's attendance, as the attendance lists and
/// `GET /attendance/daily-attendance/get-one` give it. The user's own list
/// (`/user-list`) leaves out the person and everything about approvals and manual entries.
public struct DailyAttendance: Sendable, Hashable, Decodable {
    public var id: String?
    public var date: Date?
    /// The visits of the day, in the server's order. A day can hold several: a person may
    /// check out and in again.
    public var periods: [AttendancePeriod]
    /// What was decided for the day. Nil for a number the app does not know.
    public var status: AttendanceDayStatus?
    /// What the punches say; the server turns it into a week off on the person's day off.
    public var autoStatus: AttendanceDayStatus?
    public var grossMinutes: Int?
    public var effectiveMinutes: Int?
    /// Whose day it is (`guard`): an employee or a site supervisor.
    public var person: PersonSummary?
    public var site: ScheduleSite?
    public var shift: ShiftTiming?
    /// The schedule the day belongs to. A manual entry can only be added to a day that
    /// has one.
    public var scheduleID: String?
    public var pendingManualEntries: [PendingManualEntry]
    /// The selfies taken on request during the day, oldest first. Only the ones that were
    /// uploaded are listed.
    public var selfieReminders: [SelfieReminder]

    /// Who made the day's manual entry: 2 is the company itself.
    public var manualEntrySource: Int?
    public var manualEntryRequestedByName: String?
    public var manualEntryAppliedByName: String?
    public var hasManualEntryAction: Bool
    /// 1 penalty, 2 half day, 3 absent.
    public var manualEntryActionType: Int?
    public var manualEntryPenaltyAmount: Double?
    public var hasApprovalRejection: Bool
    /// 1 absent, 2 half day, 3 penalty deduction.
    public var approvalRejectionActionType: Int?
    /// 1 an approval request, 2 a missed selfie.
    public var dayFinalActionSource: Int?
    /// 1 absent, 2 half day, 3 penalty deduction.
    public var dayFinalActionType: Int?
    public var dayFinalActionPenaltyAmount: Double?
    /// 2 an early check-out; anything else a late check-in.
    public var dayFinalActionApprovalType: Int?

    public init(
        id: String? = nil,
        date: Date? = nil,
        periods: [AttendancePeriod] = [],
        status: AttendanceDayStatus? = nil,
        autoStatus: AttendanceDayStatus? = nil,
        grossMinutes: Int? = nil,
        effectiveMinutes: Int? = nil,
        person: PersonSummary? = nil,
        site: ScheduleSite? = nil,
        shift: ShiftTiming? = nil,
        scheduleID: String? = nil,
        pendingManualEntries: [PendingManualEntry] = [],
        selfieReminders: [SelfieReminder] = [],
        manualEntrySource: Int? = nil,
        manualEntryRequestedByName: String? = nil,
        manualEntryAppliedByName: String? = nil,
        hasManualEntryAction: Bool = false,
        manualEntryActionType: Int? = nil,
        manualEntryPenaltyAmount: Double? = nil,
        hasApprovalRejection: Bool = false,
        approvalRejectionActionType: Int? = nil,
        dayFinalActionSource: Int? = nil,
        dayFinalActionType: Int? = nil,
        dayFinalActionPenaltyAmount: Double? = nil,
        dayFinalActionApprovalType: Int? = nil
    ) {
        self.id = id
        self.date = date
        self.periods = periods
        self.status = status
        self.autoStatus = autoStatus
        self.grossMinutes = grossMinutes
        self.effectiveMinutes = effectiveMinutes
        self.person = person
        self.site = site
        self.shift = shift
        self.scheduleID = scheduleID
        self.pendingManualEntries = pendingManualEntries
        self.selfieReminders = selfieReminders
        self.manualEntrySource = manualEntrySource
        self.manualEntryRequestedByName = manualEntryRequestedByName
        self.manualEntryAppliedByName = manualEntryAppliedByName
        self.hasManualEntryAction = hasManualEntryAction
        self.manualEntryActionType = manualEntryActionType
        self.manualEntryPenaltyAmount = manualEntryPenaltyAmount
        self.hasApprovalRejection = hasApprovalRejection
        self.approvalRejectionActionType = approvalRejectionActionType
        self.dayFinalActionSource = dayFinalActionSource
        self.dayFinalActionType = dayFinalActionType
        self.dayFinalActionPenaltyAmount = dayFinalActionPenaltyAmount
        self.dayFinalActionApprovalType = dayFinalActionApprovalType
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case date, attendances, status, autoAttendanceStatus, grossMinutes, effectiveMinutes
        case person = "guard"
        case site, shifting, schedule, pendingManualEntryRequests, selfieReminders
        case manualEntrySource, manualEntryRequestedByName, manualEntryAppliedByName
        case hasManualEntryAction, manualEntryActionType, manualEntryPenaltyAmount
        case hasApprovalRejection, approvalRejectionActionType
        case dayFinalActionSource, dayFinalActionType, dayFinalActionPenaltyAmount, dayFinalActionApprovalType
    }

    private struct ScheduleReference: Decodable, Sendable {
        let id: String?

        private enum CodingKeys: String, CodingKey {
            case id = "_id"
        }

        init(from decoder: any Decoder) throws {
            id = try decoder.container(keyedBy: CodingKeys.self).lenientID(.id)
        }
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = container.lenientID(.id)
        date = container.lenientDate(.date)
        periods = container.lenientList(of: AttendancePeriod.self, .attendances)
        status = container.lenientInt(.status).flatMap(AttendanceDayStatus.init(rawValue:))
        autoStatus = container.lenientInt(.autoAttendanceStatus).flatMap(AttendanceDayStatus.init(rawValue:))
        grossMinutes = container.lenientInt(.grossMinutes)
        effectiveMinutes = container.lenientInt(.effectiveMinutes)
        person = container.lenient(PersonSummary.self, .person)
        site = container.lenient(ScheduleSite.self, .site)
        shift = container.lenient(ShiftTiming.self, .shifting)
        scheduleID = container.lenient(ScheduleReference.self, .schedule)?.id
        pendingManualEntries = container.lenientList(of: PendingManualEntry.self, .pendingManualEntryRequests)
        selfieReminders = container.lenientList(of: SelfieReminder.self, .selfieReminders)
        manualEntrySource = container.lenientInt(.manualEntrySource)
        manualEntryRequestedByName = container.lenientString(.manualEntryRequestedByName)
        manualEntryAppliedByName = container.lenientString(.manualEntryAppliedByName)
        hasManualEntryAction = container.lenientBool(.hasManualEntryAction) ?? false
        manualEntryActionType = container.lenientInt(.manualEntryActionType)
        manualEntryPenaltyAmount = container.lenientDouble(.manualEntryPenaltyAmount)
        hasApprovalRejection = container.lenientBool(.hasApprovalRejection) ?? false
        approvalRejectionActionType = container.lenientInt(.approvalRejectionActionType)
        dayFinalActionSource = container.lenientInt(.dayFinalActionSource)
        dayFinalActionType = container.lenientInt(.dayFinalActionType)
        dayFinalActionPenaltyAmount = container.lenientDouble(.dayFinalActionPenaltyAmount)
        dayFinalActionApprovalType = container.lenientInt(.dayFinalActionApprovalType)
    }

    /// The visit that was started and not ended yet.
    public var openPeriod: AttendancePeriod? {
        periods.first { $0.isOpen }
    }
}

/// One check-in with its check-out, if there was one yet.
public struct AttendancePeriod: Sendable, Hashable, Decodable {
    public var id: String?
    public var checkIn: Date?
    public var checkOut: Date?
    /// The server ended the visit itself because nobody checked out.
    public var isAutoCheckedOut: Bool
    /// The time was entered by a manager and not punched by the person.
    public var isManualCheckIn: Bool
    public var isManualCheckOut: Bool
    public var checkInPlace: AttendancePlace?
    public var checkOutPlace: AttendancePlace?
    /// The outcome on the visit itself, once a request about it was closed.
    public var checkInApprovalStatus: AttendanceApprovalStatus?
    public var checkOutApprovalStatus: AttendanceApprovalStatus?
    /// The request a late check-in raised.
    public var checkInApproval: AttendanceApprovalRequest?
    /// The request an early check-out raised.
    public var checkOutApproval: AttendanceApprovalRequest?
    /// The stored path of the selfie taken at check-in (`selfieVerifications.imageUrl`).
    public var checkInSelfiePath: String?
    public var checkOutSelfiePath: String?
    public var manualCheckInByName: String?
    public var manualCheckOutByName: String?
    public var checkInPenaltyAmount: Double?
    public var checkOutPenaltyAmount: Double?

    public init(
        id: String? = nil,
        checkIn: Date? = nil,
        checkOut: Date? = nil,
        isAutoCheckedOut: Bool = false,
        isManualCheckIn: Bool = false,
        isManualCheckOut: Bool = false,
        checkInPlace: AttendancePlace? = nil,
        checkOutPlace: AttendancePlace? = nil,
        checkInApprovalStatus: AttendanceApprovalStatus? = nil,
        checkOutApprovalStatus: AttendanceApprovalStatus? = nil,
        checkInApproval: AttendanceApprovalRequest? = nil,
        checkOutApproval: AttendanceApprovalRequest? = nil,
        checkInSelfiePath: String? = nil,
        checkOutSelfiePath: String? = nil,
        manualCheckInByName: String? = nil,
        manualCheckOutByName: String? = nil,
        checkInPenaltyAmount: Double? = nil,
        checkOutPenaltyAmount: Double? = nil
    ) {
        self.id = id
        self.checkIn = checkIn
        self.checkOut = checkOut
        self.isAutoCheckedOut = isAutoCheckedOut
        self.isManualCheckIn = isManualCheckIn
        self.isManualCheckOut = isManualCheckOut
        self.checkInPlace = checkInPlace
        self.checkOutPlace = checkOutPlace
        self.checkInApprovalStatus = checkInApprovalStatus
        self.checkOutApprovalStatus = checkOutApprovalStatus
        self.checkInApproval = checkInApproval
        self.checkOutApproval = checkOutApproval
        self.checkInSelfiePath = checkInSelfiePath
        self.checkOutSelfiePath = checkOutSelfiePath
        self.manualCheckInByName = manualCheckInByName
        self.manualCheckOutByName = manualCheckOutByName
        self.checkInPenaltyAmount = checkInPenaltyAmount
        self.checkOutPenaltyAmount = checkOutPenaltyAmount
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case checkIn, checkOut, autoCheckedOut, manualCheckIn, manualCheckOut
        case checkInLocation, checkOutLocation
        case checkInApprovalStatus, checkOutApprovalStatus, checkInApprovalRequest, checkOutApprovalRequest
        case selfieVerifications, checkOutSelfieVerifications
        case manualCheckInByName, manualCheckOutByName, checkInPenaltyAmount, checkOutPenaltyAmount
    }

    private struct Selfie: Decodable, Sendable {
        let path: String?

        private enum CodingKeys: String, CodingKey {
            case imageUrl
        }

        init(from decoder: any Decoder) throws {
            path = try decoder.container(keyedBy: CodingKeys.self).lenientString(.imageUrl)
        }
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = container.lenientID(.id)
        checkIn = container.lenientDate(.checkIn)
        checkOut = container.lenientDate(.checkOut)
        isAutoCheckedOut = container.lenientBool(.autoCheckedOut) ?? false
        isManualCheckIn = container.lenientBool(.manualCheckIn) ?? false
        isManualCheckOut = container.lenientBool(.manualCheckOut) ?? false
        checkInPlace = container.lenient(AttendancePlace.self, .checkInLocation)
        checkOutPlace = container.lenient(AttendancePlace.self, .checkOutLocation)
        checkInApprovalStatus = container.lenientInt(.checkInApprovalStatus)
            .flatMap(AttendanceApprovalStatus.init(rawValue:))
        checkOutApprovalStatus = container.lenientInt(.checkOutApprovalStatus)
            .flatMap(AttendanceApprovalStatus.init(rawValue:))
        checkInApproval = container.lenient(AttendanceApprovalRequest.self, .checkInApprovalRequest)
        checkOutApproval = container.lenient(AttendanceApprovalRequest.self, .checkOutApprovalRequest)
        checkInSelfiePath = container.lenient(Selfie.self, .selfieVerifications)?.path
        checkOutSelfiePath = container.lenient(Selfie.self, .checkOutSelfieVerifications)?.path
        manualCheckInByName = container.lenientString(.manualCheckInByName)
        manualCheckOutByName = container.lenientString(.manualCheckOutByName)
        checkInPenaltyAmount = container.lenientDouble(.checkInPenaltyAmount)
        checkOutPenaltyAmount = container.lenientDouble(.checkOutPenaltyAmount)
    }

    /// Checked in and not out.
    public var isOpen: Bool { checkIn != nil && checkOut == nil }

    public var isManual: Bool { isManualCheckIn || isManualCheckOut }
}

/// Where a punch was made: the address the device found and the position it measured.
public struct AttendancePlace: Sendable, Hashable, Decodable {
    public var address: Address?
    /// Nil when the record carries no usable pair of coordinates.
    public var point: GeoPoint?

    public init(address: Address? = nil, point: GeoPoint? = nil) {
        self.address = address
        self.point = point
    }

    private enum CodingKeys: String, CodingKey {
        case address, location
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        address = container.lenient(Address.self, .address)
        point = container.lenient(GeoPoint.self, .location)
    }
}

/// The approval request a late check-in or an early check-out raised. The site supervisor
/// answers first, then the company.
public struct AttendanceApprovalRequest: Sendable, Hashable, Decodable {
    public var id: String?
    public var siteStatus: AttendanceApprovalStatus?
    public var companyStatus: AttendanceApprovalStatus?

    public init(
        id: String? = nil,
        siteStatus: AttendanceApprovalStatus? = nil,
        companyStatus: AttendanceApprovalStatus? = nil
    ) {
        self.id = id
        self.siteStatus = siteStatus
        self.companyStatus = companyStatus
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case siteStatus, companyStatus
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = container.lenientID(.id)
        siteStatus = container.lenientInt(.siteStatus).flatMap(AttendanceApprovalStatus.init(rawValue:))
        companyStatus = container.lenientInt(.companyStatus).flatMap(AttendanceApprovalStatus.init(rawValue:))
    }

    public var isFullyApproved: Bool { siteStatus == .approved && companyStatus == .approved }
}

/// A manual change to a day that waits for the company's answer.
public struct PendingManualEntry: Sendable, Hashable, Decodable {
    public var id: String?
    /// 1 penalty, 2 half day, 3 absent, 4 delete, 5 edit.
    public var actionType: Int?
    /// The requested times, as the server words them.
    public var checkInTime: String?
    public var checkOutTime: String?
    public var requestedByName: String?

    public init(
        id: String? = nil,
        actionType: Int? = nil,
        checkInTime: String? = nil,
        checkOutTime: String? = nil,
        requestedByName: String? = nil
    ) {
        self.id = id
        self.actionType = actionType
        self.checkInTime = checkInTime
        self.checkOutTime = checkOutTime
        self.requestedByName = requestedByName
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case actionType, checkInTime, checkOutTime, requestedByName
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = container.lenientID(.id)
        actionType = container.lenientInt(.actionType)
        checkInTime = container.lenientString(.checkInTime)
        checkOutTime = container.lenientString(.checkOutTime)
        requestedByName = container.lenientString(.requestedByName)
    }
}

/// A selfie the person was asked for during the shift, and uploaded.
public struct SelfieReminder: Sendable, Hashable, Decodable {
    public var id: String?
    public var sentAt: Date?
    /// 1 sent on schedule, 2 sent by a manager.
    public var source: Int?
    public var imagePath: String?
    public var uploadedAt: Date?

    public init(
        id: String? = nil,
        sentAt: Date? = nil,
        source: Int? = nil,
        imagePath: String? = nil,
        uploadedAt: Date? = nil
    ) {
        self.id = id
        self.sentAt = sentAt
        self.source = source
        self.imagePath = imagePath
        self.uploadedAt = uploadedAt
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case sentAt, source, selfieImageUrl, selfieUploadedAt
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = container.lenientID(.id)
        sentAt = container.lenientDate(.sentAt)
        source = container.lenientInt(.source)
        imagePath = container.lenientString(.selfieImageUrl)
        uploadedAt = container.lenientDate(.selfieUploadedAt)
    }
}

public extension Array where Element == DailyAttendance {
    /// The visit the person is in right now: the first open one, looking through the days
    /// in the order the server lists them.
    var openPeriod: AttendancePeriod? {
        for day in self {
            if let open = day.openPeriod { return open }
        }
        return nil
    }
}

// MARK: The employee attendance list

/// The status choices of the employee attendance filter, with what each one sends.
public enum AttendanceListFilter: Sendable, Hashable, CaseIterable {
    case onTime
    case late
    case absent
    case leave

    /// The `status` query value.
    public var status: Int? {
        switch self {
        case .absent: return AttendanceDayStatus.absent.rawValue
        case .leave: return AttendanceDayStatus.leave.rawValue
        case .onTime, .late: return nil
        }
    }

    /// The `checkInTiming` query value.
    public var checkInTiming: String? {
        switch self {
        case .onTime: return "onTime"
        case .late: return "late"
        case .absent, .leave: return nil
        }
    }
}

/// What `GET /attendance/daily-attendance/list` and its export are narrowed by. A member
/// that is nil is not sent.
public struct AttendanceListQuery: Sendable, Hashable {
    public var siteID: String?
    /// `guardId`: the employee or site supervisor whose days are wanted.
    public var personID: String?
    /// Calendar days, `yyyy-MM-dd`. Without them the server lists the last thirty days.
    public var fromDate: String?
    public var toDate: String?
    public var filter: AttendanceListFilter?
    /// `assigneeUserType`: employees only or site supervisors only. Nil lists both.
    public var workforce: Workforce?

    public init(
        siteID: String? = nil,
        personID: String? = nil,
        fromDate: String? = nil,
        toDate: String? = nil,
        filter: AttendanceListFilter? = nil,
        workforce: Workforce? = nil
    ) {
        self.siteID = siteID
        self.personID = personID
        self.fromDate = fromDate
        self.toDate = toDate
        self.filter = filter
        self.workforce = workforce
    }

    var parameters: QueryParameters {
        var query = QueryParameters()
        query.set("siteId", siteID)
        query.set("fromDate", fromDate)
        query.set("toDate", toDate)
        query.set("guardId", personID)
        query.set("status", filter?.status)
        query.set("checkInTiming", filter?.checkInTiming)
        query.set("assigneeUserType", workforce?.rawValue)
        return query
    }
}

/// One page of the employee attendance list.
public struct AttendancePage: Sendable, Hashable {
    public var days: [DailyAttendance]
    /// The size of the whole list (`meta.total`).
    public var total: Int?

    public init(days: [DailyAttendance] = [], total: Int? = nil) {
        self.days = days
        self.total = total
    }
}

/// The file formats the attendance list can be exported in. The raw value is the server's
/// `exportType`.
public enum AttendanceExportFormat: Int, Sendable, Hashable, CaseIterable {
    case excel = 1
    case pdf = 2

    public var fileExtension: String {
        switch self {
        case .excel: return "xlsx"
        case .pdf: return "pdf"
        }
    }
}
