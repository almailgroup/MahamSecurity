import Foundation

/// The company's name, address, time zone and logo (`GET /company/get-company-settings`).
/// A company that never saved them comes back with every member nil.
public struct CompanySettings: Sendable, Hashable, Decodable {
    public var companyName: String?
    public var address: Address?
    public var countryID: String?
    public var stateID: String?
    public var cityID: String?
    /// An IANA time zone name, for example `Asia/Kuwait`.
    public var attendanceTimezone: String?
    /// The stored logo's key or address.
    public var logo: String?

    public init(
        companyName: String? = nil,
        address: Address? = nil,
        countryID: String? = nil,
        stateID: String? = nil,
        cityID: String? = nil,
        attendanceTimezone: String? = nil,
        logo: String? = nil
    ) {
        self.companyName = companyName
        self.address = address
        self.countryID = countryID
        self.stateID = stateID
        self.cityID = cityID
        self.attendanceTimezone = attendanceTimezone
        self.logo = logo
    }

    private enum CodingKeys: String, CodingKey {
        case companyName, address, attendanceTimezone, logo
        case countryID = "countryId"
        case stateID = "stateId"
        case cityID = "cityId"
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        companyName = container.lenientString(.companyName)
        address = container.lenient(Address.self, .address)
        countryID = container.lenientID(.countryID)
        stateID = container.lenientID(.stateID)
        cityID = container.lenientID(.cityID)
        attendanceTimezone = container.lenientString(.attendanceTimezone)
        logo = container.lenientString(.logo)
    }
}

/// What "Update" posts to `/company/create-company-settings` (Flutter
/// `AddCompanyProfileRequest`, which leaves out what is nil).
public struct CompanySettingsDraft: Sendable, Hashable {
    public var companyName: String
    public var address: String
    public var country: String
    public var countryID: String
    public var state: String?
    public var stateID: String?
    public var city: String?
    public var cityID: String?
    public var zipCode: String
    public var attendanceTimezone: String?
    /// The logo to keep or the one stored just now; empty when there is none.
    public var logo: String

    public init(
        companyName: String,
        address: String,
        country: String,
        countryID: String,
        state: String? = nil,
        stateID: String? = nil,
        city: String? = nil,
        cityID: String? = nil,
        zipCode: String,
        attendanceTimezone: String? = nil,
        logo: String = ""
    ) {
        self.companyName = companyName
        self.address = address
        self.country = country
        self.countryID = countryID
        self.state = state
        self.stateID = stateID
        self.city = city
        self.cityID = cityID
        self.zipCode = zipCode
        self.attendanceTimezone = attendanceTimezone
        self.logo = logo
    }

    public var body: JSONValue {
        var object: [String: JSONValue] = [
            "companyName": .string(companyName),
            "address": .string(address),
            "country": .string(country),
            "countryId": .string(countryID),
            "zipcode": .string(zipCode),
            "logo": .string(logo),
        ]
        object["state"] = state.map(JSONValue.string)
        object["stateId"] = stateID.map(JSONValue.string)
        object["city"] = city.map(JSONValue.string)
        object["cityId"] = cityID.map(JSONValue.string)
        object["attendanceTimezone"] = attendanceTimezone.map(JSONValue.string)
        return .object(object)
    }
}

/// The company's common settings (`GET /setting/v2/get-setting`): allowances, thresholds
/// and reminder intervals in minutes, and two switches for employees.
public struct CommonSettings: Sendable, Hashable, Decodable {
    public var days: Int?
    public var applyTo: Int?
    public var lateCheckInTime: Int?
    public var earlyCheckInTime: Int?
    public var earlyCheckOutTime: Int?
    public var profileUpdateThreshold: Int?
    public var accountDeleteThreshold: Int?
    public var leaveEscalationThreshold: Int?
    public var attendanceApprovalEscalationThreshold: Int?
    public var supportTicketReminderInterval: Int?
    public var supportTicketEscalationInterval: Int?
    public var complaintReminderMinutes: Int?
    public var complaintEscalationMinutes: Int?
    public var leavePendingReminderIntervalMinutes: Int?
    public var incidentReminderMinutes: Int?
    public var incidentAutoUnassignMinutes: Int?
    public var guardOneTimeTaskReminderMinutes: Int?
    public var guardDailyTaskReminderMinutes: Int?
    public var guardWeeklyTaskReminderMinutes: Int?
    public var siteOneTimeTaskReminderMinutes: Int?
    public var siteDailyTaskReminderMinutes: Int?
    public var siteWeeklyTaskReminderMinutes: Int?
    public var guardAssetReturnEnabled: Bool?
    public var guardLeavePolicyVisible: Bool?

    public init() {}

    private enum CodingKeys: String, CodingKey {
        case days, applyTo, lateCheckInTime, earlyCheckInTime, earlyCheckOutTime
        case profileUpdateThreshold, accountDeleteThreshold, leaveEscalationThreshold, attendanceApprovalEscalationThreshold
        case supportTicketReminderInterval, supportTicketEscalationInterval
        case complaintReminderMinutes, complaintEscalationMinutes, leavePendingReminderIntervalMinutes
        case incidentReminderMinutes, incidentAutoUnassignMinutes
        case guardOneTimeTaskReminderMinutes, guardDailyTaskReminderMinutes, guardWeeklyTaskReminderMinutes
        case siteOneTimeTaskReminderMinutes, siteDailyTaskReminderMinutes, siteWeeklyTaskReminderMinutes
        case guardAssetReturnEnabled, guardLeavePolicyVisible
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        days = container.lenientInt(.days)
        applyTo = container.lenientInt(.applyTo)
        lateCheckInTime = container.lenientInt(.lateCheckInTime)
        earlyCheckInTime = container.lenientInt(.earlyCheckInTime)
        earlyCheckOutTime = container.lenientInt(.earlyCheckOutTime)
        profileUpdateThreshold = container.lenientInt(.profileUpdateThreshold)
        accountDeleteThreshold = container.lenientInt(.accountDeleteThreshold)
        leaveEscalationThreshold = container.lenientInt(.leaveEscalationThreshold)
        attendanceApprovalEscalationThreshold = container.lenientInt(.attendanceApprovalEscalationThreshold)
        supportTicketReminderInterval = container.lenientInt(.supportTicketReminderInterval)
        supportTicketEscalationInterval = container.lenientInt(.supportTicketEscalationInterval)
        complaintReminderMinutes = container.lenientInt(.complaintReminderMinutes)
        complaintEscalationMinutes = container.lenientInt(.complaintEscalationMinutes)
        leavePendingReminderIntervalMinutes = container.lenientInt(.leavePendingReminderIntervalMinutes)
        incidentReminderMinutes = container.lenientInt(.incidentReminderMinutes)
        incidentAutoUnassignMinutes = container.lenientInt(.incidentAutoUnassignMinutes)
        guardOneTimeTaskReminderMinutes = container.lenientInt(.guardOneTimeTaskReminderMinutes)
        guardDailyTaskReminderMinutes = container.lenientInt(.guardDailyTaskReminderMinutes)
        guardWeeklyTaskReminderMinutes = container.lenientInt(.guardWeeklyTaskReminderMinutes)
        siteOneTimeTaskReminderMinutes = container.lenientInt(.siteOneTimeTaskReminderMinutes)
        siteDailyTaskReminderMinutes = container.lenientInt(.siteDailyTaskReminderMinutes)
        siteWeeklyTaskReminderMinutes = container.lenientInt(.siteWeeklyTaskReminderMinutes)
        guardAssetReturnEnabled = container.lenientBool(.guardAssetReturnEnabled)
        guardLeavePolicyVisible = container.lenientBool(.guardLeavePolicyVisible)
    }
}

/// What "Save" posts to `/setting/add-update-setting` (Flutter
/// `UpdateAttendanceSettingRequest`): every number, a zero where the form holds none.
public struct CommonSettingsDraft: Sendable, Hashable {
    /// The minute values by their request key.
    public var minutes: [String: Int]
    public var days: Int
    /// 1 applies a changed asset return switch to every employee, 0 to new ones only.
    public var applyTo: Int
    public var guardAssetReturnEnabled: Bool
    public var guardLeavePolicyVisible: Bool

    public init(minutes: [String: Int], days: Int, applyTo: Int, guardAssetReturnEnabled: Bool, guardLeavePolicyVisible: Bool) {
        self.minutes = minutes
        self.days = days
        self.applyTo = applyTo
        self.guardAssetReturnEnabled = guardAssetReturnEnabled
        self.guardLeavePolicyVisible = guardLeavePolicyVisible
    }

    public var body: JSONValue {
        var object: [String: JSONValue] = [
            "type": .int(1),
            "days": .int(days),
            "applyTo": .int(applyTo),
            "guardAssetReturnEnabled": .bool(guardAssetReturnEnabled),
            "guardLeavePolicyVisible": .bool(guardLeavePolicyVisible),
        ]
        for (key, value) in minutes {
            object[key] = .int(value)
        }
        return .object(object)
    }
}

/// The selfie reminder numbers of the company, or of one site that overrides them.
public struct SelfieReminderValues: Sendable, Hashable {
    public var isEnabled: Bool
    public var reminderCount: Int?
    public var actionTimeoutMinutes: Int?
    public var warningUploadMinutes: Int?
    public var resendCooldownMinutes: Int?

    public init(
        isEnabled: Bool = false,
        reminderCount: Int? = nil,
        actionTimeoutMinutes: Int? = nil,
        warningUploadMinutes: Int? = nil,
        resendCooldownMinutes: Int? = nil
    ) {
        self.isEnabled = isEnabled
        self.reminderCount = reminderCount
        self.actionTimeoutMinutes = actionTimeoutMinutes
        self.warningUploadMinutes = warningUploadMinutes
        self.resendCooldownMinutes = resendCooldownMinutes
    }

    enum CodingKeys: String, CodingKey {
        case siteID = "siteId"
        case isEnabled = "selfieReminderEnabled"
        case reminderCount = "selfieReminderCount"
        case actionTimeoutMinutes = "selfieActionTimeoutMinutes"
        case warningUploadMinutes = "selfieWarningUploadMinutes"
        case resendCooldownMinutes = "selfieReminderResendCooldownMinutes"
    }

    init(container: KeyedDecodingContainer<CodingKeys>) {
        isEnabled = container.lenientBool(.isEnabled) ?? false
        reminderCount = container.lenientInt(.reminderCount)
        actionTimeoutMinutes = container.lenientInt(.actionTimeoutMinutes)
        warningUploadMinutes = container.lenientInt(.warningUploadMinutes)
        resendCooldownMinutes = container.lenientInt(.resendCooldownMinutes)
    }

    /// The members as the request names them; a number the form does not hold is left
    /// out.
    var fields: [String: JSONValue] {
        var object: [String: JSONValue] = [CodingKeys.isEnabled.rawValue: .bool(isEnabled)]
        object[CodingKeys.reminderCount.rawValue] = reminderCount.map(JSONValue.int)
        object[CodingKeys.actionTimeoutMinutes.rawValue] = actionTimeoutMinutes.map(JSONValue.int)
        object[CodingKeys.warningUploadMinutes.rawValue] = warningUploadMinutes.map(JSONValue.int)
        object[CodingKeys.resendCooldownMinutes.rawValue] = resendCooldownMinutes.map(JSONValue.int)
        return object
    }
}

/// One site's own selfie reminder numbers.
public struct SelfieReminderSiteOverride: Sendable, Hashable, Identifiable, Decodable {
    public var siteID: String
    public var values: SelfieReminderValues

    public var id: String { siteID }

    public init(siteID: String, values: SelfieReminderValues) {
        self.siteID = siteID
        self.values = values
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: SelfieReminderValues.CodingKeys.self)
        siteID = container.lenientID(.siteID) ?? ""
        values = SelfieReminderValues(container: container)
    }
}

/// The company's selfie reminder settings and the sites that override them
/// (`GET /setting/selfie-reminder`).
public struct SelfieReminderConfiguration: Sendable, Hashable, Decodable {
    public var company: SelfieReminderValues
    public var siteOverrides: [SelfieReminderSiteOverride]

    public init(company: SelfieReminderValues = SelfieReminderValues(), siteOverrides: [SelfieReminderSiteOverride] = []) {
        self.company = company
        self.siteOverrides = siteOverrides
    }

    private enum CodingKeys: String, CodingKey {
        case companyDefaults, siteOverrides
    }

    private struct Defaults: Decodable {
        let values: SelfieReminderValues

        init(from decoder: any Decoder) throws {
            values = SelfieReminderValues(container: try decoder.container(keyedBy: SelfieReminderValues.CodingKeys.self))
        }
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        company = container.lenient(Defaults.self, .companyDefaults)?.values ?? SelfieReminderValues()
        siteOverrides = container.lenientList(of: SelfieReminderSiteOverride.self, .siteOverrides).filter { !$0.siteID.isEmpty }
    }

    /// What "Save" puts to `/setting/selfie-reminder`: the company's numbers at the top
    /// level and the overrides beside them, left out when there are none.
    public var body: JSONValue {
        var object = company.fields
        if !siteOverrides.isEmpty {
            object["siteOverrides"] = .array(siteOverrides.map { override in
                var fields = override.values.fields
                fields[SelfieReminderValues.CodingKeys.siteID.rawValue] = .string(override.siteID)
                return .object(fields)
            })
        }
        return .object(object)
    }
}
