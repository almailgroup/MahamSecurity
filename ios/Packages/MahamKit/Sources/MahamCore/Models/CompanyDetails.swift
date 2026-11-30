import Foundation

/// The company record attached to a profile as `companyDetails`.
///
/// A Company account receives its whole record. An employee receives only `_id`, `company`
/// and `companyName` of the company it works for; every other member is then nil.
public struct CompanyDetails: Sendable, Equatable, Codable {
    public var id: String?
    /// The id of the company's own user account.
    public var companyUserID: String?
    public var companyName: String?
    public var address: Address?
    public var countryID: String?
    public var stateID: String?
    public var cityID: String?
    public var clientNumberPrefix: String?
    public var appName: String?
    public var logo: String?
    public var lightLogo: String?
    public var favicon: String?
    public var salaryUpdateAt: Date?
    /// An IANA time zone name, for example `Asia/Kuwait`.
    public var attendanceTimezone: String?
    public var lastScheduleTransferDate: String?
    public var lastTaskScheduleDate: String?
    public var taskSkipBackfillDone: Bool?
    public var createdAt: Date?

    public init(
        id: String? = nil,
        companyUserID: String? = nil,
        companyName: String? = nil,
        address: Address? = nil,
        countryID: String? = nil,
        stateID: String? = nil,
        cityID: String? = nil,
        clientNumberPrefix: String? = nil,
        appName: String? = nil,
        logo: String? = nil,
        lightLogo: String? = nil,
        favicon: String? = nil,
        salaryUpdateAt: Date? = nil,
        attendanceTimezone: String? = nil,
        lastScheduleTransferDate: String? = nil,
        lastTaskScheduleDate: String? = nil,
        taskSkipBackfillDone: Bool? = nil,
        createdAt: Date? = nil
    ) {
        self.id = id
        self.companyUserID = companyUserID
        self.companyName = companyName
        self.address = address
        self.countryID = countryID
        self.stateID = stateID
        self.cityID = cityID
        self.clientNumberPrefix = clientNumberPrefix
        self.appName = appName
        self.logo = logo
        self.lightLogo = lightLogo
        self.favicon = favicon
        self.salaryUpdateAt = salaryUpdateAt
        self.attendanceTimezone = attendanceTimezone
        self.lastScheduleTransferDate = lastScheduleTransferDate
        self.lastTaskScheduleDate = lastTaskScheduleDate
        self.taskSkipBackfillDone = taskSkipBackfillDone
        self.createdAt = createdAt
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case companyUserID = "company"
        case companyName, address
        case countryID = "countryId"
        case stateID = "stateId"
        case cityID = "cityId"
        case clientNumberPrefix, appName, logo, lightLogo, favicon, salaryUpdateAt
        case attendanceTimezone, lastScheduleTransferDate, lastTaskScheduleDate
        case taskSkipBackfillDone, createdAt
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = container.lenientID(.id)
        companyUserID = container.lenientID(.companyUserID)
        companyName = container.lenientString(.companyName)
        address = container.lenient(Address.self, .address)
        countryID = container.lenientID(.countryID)
        stateID = container.lenientID(.stateID)
        cityID = container.lenientID(.cityID)
        clientNumberPrefix = container.lenientString(.clientNumberPrefix)
        appName = container.lenientString(.appName)
        logo = container.lenientString(.logo)
        lightLogo = container.lenientString(.lightLogo)
        favicon = container.lenientString(.favicon)
        salaryUpdateAt = container.lenientDate(.salaryUpdateAt)
        attendanceTimezone = container.lenientString(.attendanceTimezone)
        lastScheduleTransferDate = container.lenientString(.lastScheduleTransferDate)
        lastTaskScheduleDate = container.lenientString(.lastTaskScheduleDate)
        taskSkipBackfillDone = container.lenientBool(.taskSkipBackfillDone)
        createdAt = container.lenientDate(.createdAt)
    }

    public func encode(to encoder: any Encoder) throws {
        var container = encoder.container(keyedBy: CodingKeys.self)
        try container.encodeIfPresent(id, forKey: .id)
        try container.encodeIfPresent(companyUserID, forKey: .companyUserID)
        try container.encodeIfPresent(companyName, forKey: .companyName)
        try container.encodeIfPresent(address, forKey: .address)
        try container.encodeIfPresent(countryID, forKey: .countryID)
        try container.encodeIfPresent(stateID, forKey: .stateID)
        try container.encodeIfPresent(cityID, forKey: .cityID)
        try container.encodeIfPresent(clientNumberPrefix, forKey: .clientNumberPrefix)
        try container.encodeIfPresent(appName, forKey: .appName)
        try container.encodeIfPresent(logo, forKey: .logo)
        try container.encodeIfPresent(lightLogo, forKey: .lightLogo)
        try container.encodeIfPresent(favicon, forKey: .favicon)
        try container.encodeServerDate(salaryUpdateAt, forKey: .salaryUpdateAt)
        try container.encodeIfPresent(attendanceTimezone, forKey: .attendanceTimezone)
        try container.encodeIfPresent(lastScheduleTransferDate, forKey: .lastScheduleTransferDate)
        try container.encodeIfPresent(lastTaskScheduleDate, forKey: .lastTaskScheduleDate)
        try container.encodeIfPresent(taskSkipBackfillDone, forKey: .taskSkipBackfillDone)
        try container.encodeServerDate(createdAt, forKey: .createdAt)
    }
}
