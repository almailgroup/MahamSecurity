import Foundation

/// The kind of account, sent as the number `userType`. The value 7 is not used.
public enum AccountType: IntegerCodedEnum, CaseIterable {
    case admin
    case subAdmin
    case company
    case companyRole
    case `guard`
    case siteManagement
    case siteSupervisor
    /// A number this app version does not know, or no number at all.
    case unknown

    public init(serverValue: Int?) {
        switch serverValue {
        case 1: self = .admin
        case 2: self = .subAdmin
        case 3: self = .company
        case 4: self = .companyRole
        case 5: self = .guard
        case 6: self = .siteManagement
        case 8: self = .siteSupervisor
        default: self = .unknown
        }
    }

    public var serverValue: Int? {
        switch self {
        case .admin: return 1
        case .subAdmin: return 2
        case .company: return 3
        case .companyRole: return 4
        case .guard: return 5
        case .siteManagement: return 6
        case .siteSupervisor: return 8
        case .unknown: return nil
        }
    }

    /// The Flutter localization key of the account type's name.
    public var localizationKey: String? {
        switch self {
        case .admin: return "admin"
        case .subAdmin: return "subAdmin"
        case .company: return "companyManagement"
        case .companyRole: return "companyRole"
        case .guard: return "securityEmployee"
        case .siteManagement: return "sitesManagement"
        case .siteSupervisor: return "siteSupervisor"
        case .unknown: return nil
        }
    }

    /// Only these four may use the mobile app. The server accepts a Site Management sign-in
    /// and, from an iOS client, an Admin one, so this check is the only gate.
    public var allowsMobileSignIn: Bool {
        switch self {
        case .company, .companyRole, .guard, .siteSupervisor: return true
        case .admin, .subAdmin, .siteManagement, .unknown: return false
        }
    }

    /// The one account type whose screens and actions are limited by role permissions.
    public var isLimitedByPermissions: Bool { self == .companyRole }

    public var showsSiteFilterInLists: Bool {
        self == .company || self == .companyRole
    }

    public var showsTaskAssigneeTypeFilter: Bool { isCompanySide }

    public var showsIncidentReportTypeTabs: Bool { isCompanySide }

    public var showsComplaintTypeTabs: Bool { isCompanySide }

    public var showsSelfieReminderSettings: Bool { self != .siteSupervisor }

    public var appliesLeaveOnBehalfOfEmployee: Bool { isCompanySide }

    private var isCompanySide: Bool {
        self == .company || self == .companyRole || self == .siteSupervisor
    }
}

/// How an account is addressed: the `type` member of the sign-in and one-time-code calls.
public enum LoginType: Int, Sendable, Hashable, CaseIterable, Codable {
    case mobile = 1
    case email = 2
}

/// `isActive` on a user record.
public enum AccountStatus: IntegerCodedEnum, CaseIterable {
    case active
    case inactive
    case unknown

    public init(serverValue: Int?) {
        switch serverValue {
        case 1: self = .active
        case 2: self = .inactive
        default: self = .unknown
        }
    }

    public var serverValue: Int? {
        switch self {
        case .active: return 1
        case .inactive: return 2
        case .unknown: return nil
        }
    }
}

/// `google2faStatus` on a user record.
public enum TwoFactorStatus: IntegerCodedEnum, CaseIterable {
    case enabled
    case disabled
    case unknown

    public init(serverValue: Int?) {
        switch serverValue {
        case 1: self = .enabled
        case 2: self = .disabled
        default: self = .unknown
        }
    }

    public var serverValue: Int? {
        switch self {
        case .enabled: return 1
        case .disabled: return 2
        case .unknown: return nil
        }
    }
}

/// `gender` on an employee record.
public enum Gender: String, Sendable, Hashable, CaseIterable, Codable {
    case male
    case female
    case other
    case unknown

    public init(from decoder: any Decoder) throws {
        let text = (try? FlexibleString(from: decoder))?.value ?? ""
        self = Gender(rawValue: text.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()) ?? .unknown
    }
}
