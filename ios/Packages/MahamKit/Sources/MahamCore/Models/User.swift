import Foundation

/// The signed-in user.
///
/// Two calls produce it. Sign-in returns a short form: `_id`, `name`, `email`, `mobile`,
/// `profileImage`, `userType`, `roleId`, `google2faStatus`, and `attendanceTimezone` for a
/// Company or a Site supervisor. `GET /user/get-profile` returns the whole user record
/// (without the password and the two-factor secret) plus members that depend on the account
/// type. Whatever a response leaves out keeps its default here.
public struct User: Sendable, Equatable, Codable {
    public var id: String
    public var name: String
    public var email: String
    /// Stored as `+<country code> <number>` with one space.
    public var mobile: String?
    public var profileImage: String?
    public var accountType: AccountType
    public var status: AccountStatus
    public var twoFactorStatus: TwoFactorStatus
    /// Whether an authenticator secret is stored. The secret itself is never returned here.
    public var hasTwoFactorSecret: Bool
    /// Two-factor is on but the secret is gone; the user cannot pass the challenge.
    public var isTwoFactorInconsistent: Bool
    /// The role of a Company role account. Its permission keys come from `GET /role/permission-list`.
    public var roleID: String?
    /// The user account of the company this account belongs to. Nil for the company itself.
    public var companyID: String?
    public var packageID: String?
    public var guardLimit: Int?
    public var siteLimit: Int?
    public var expiryDate: Date?
    public var lastLogin: Date?
    public var walletBalance: Double?
    public var location: GeoPoint?
    public var address: Address?
    public var countryID: String?
    public var stateID: String?
    public var cityID: String?
    /// Geofence radius around a site, in kilometres.
    public var allowedRadius: Double?
    public var selfieReminderEnabled: Bool?
    public var selfieReminderCount: Int?
    public var selfieActionTimeoutMinutes: Int?
    public var selfieWarningUploadMinutes: Int?
    public var selfieReminderResendCooldownMinutes: Int?
    public var qrKey: String?
    public var qrGeneratedAt: Date?
    public var qrGeneratedBy: String?
    /// The language the server uses for this user's notifications: `en`, `ar`, `hi` or `ur`.
    public var language: String?
    public var createdAt: Date?
    /// The company's IANA time zone for attendance. Not sent for a Company role.
    public var attendanceTimezone: String?
    /// Unread notifications at the time of the profile call.
    public var notificationCount: Int
    public var companyDetails: CompanyDetails?
    /// Guards only.
    public var guardDetails: GuardDetails?
    /// Guards only: whether the company lets employees see the leave policy.
    public var guardLeavePolicyVisible: Bool?
    /// Company role only (`startDate`): when the owning company's account was created.
    public var companyStartDate: Date?
    /// Guards only.
    public var lastSalary: SalaryPeriod?

    public init(
        id: String = "",
        name: String = "",
        email: String = "",
        mobile: String? = nil,
        profileImage: String? = nil,
        accountType: AccountType = .unknown,
        status: AccountStatus = .unknown,
        twoFactorStatus: TwoFactorStatus = .unknown,
        hasTwoFactorSecret: Bool = false,
        isTwoFactorInconsistent: Bool = false,
        roleID: String? = nil,
        companyID: String? = nil,
        packageID: String? = nil,
        guardLimit: Int? = nil,
        siteLimit: Int? = nil,
        expiryDate: Date? = nil,
        lastLogin: Date? = nil,
        walletBalance: Double? = nil,
        location: GeoPoint? = nil,
        address: Address? = nil,
        countryID: String? = nil,
        stateID: String? = nil,
        cityID: String? = nil,
        allowedRadius: Double? = nil,
        selfieReminderEnabled: Bool? = nil,
        selfieReminderCount: Int? = nil,
        selfieActionTimeoutMinutes: Int? = nil,
        selfieWarningUploadMinutes: Int? = nil,
        selfieReminderResendCooldownMinutes: Int? = nil,
        qrKey: String? = nil,
        qrGeneratedAt: Date? = nil,
        qrGeneratedBy: String? = nil,
        language: String? = nil,
        createdAt: Date? = nil,
        attendanceTimezone: String? = nil,
        notificationCount: Int = 0,
        companyDetails: CompanyDetails? = nil,
        guardDetails: GuardDetails? = nil,
        guardLeavePolicyVisible: Bool? = nil,
        companyStartDate: Date? = nil,
        lastSalary: SalaryPeriod? = nil
    ) {
        self.id = id
        self.name = name
        self.email = email
        self.mobile = mobile
        self.profileImage = profileImage
        self.accountType = accountType
        self.status = status
        self.twoFactorStatus = twoFactorStatus
        self.hasTwoFactorSecret = hasTwoFactorSecret
        self.isTwoFactorInconsistent = isTwoFactorInconsistent
        self.roleID = roleID
        self.companyID = companyID
        self.packageID = packageID
        self.guardLimit = guardLimit
        self.siteLimit = siteLimit
        self.expiryDate = expiryDate
        self.lastLogin = lastLogin
        self.walletBalance = walletBalance
        self.location = location
        self.address = address
        self.countryID = countryID
        self.stateID = stateID
        self.cityID = cityID
        self.allowedRadius = allowedRadius
        self.selfieReminderEnabled = selfieReminderEnabled
        self.selfieReminderCount = selfieReminderCount
        self.selfieActionTimeoutMinutes = selfieActionTimeoutMinutes
        self.selfieWarningUploadMinutes = selfieWarningUploadMinutes
        self.selfieReminderResendCooldownMinutes = selfieReminderResendCooldownMinutes
        self.qrKey = qrKey
        self.qrGeneratedAt = qrGeneratedAt
        self.qrGeneratedBy = qrGeneratedBy
        self.language = language
        self.createdAt = createdAt
        self.attendanceTimezone = attendanceTimezone
        self.notificationCount = notificationCount
        self.companyDetails = companyDetails
        self.guardDetails = guardDetails
        self.guardLeavePolicyVisible = guardLeavePolicyVisible
        self.companyStartDate = companyStartDate
        self.lastSalary = lastSalary
    }

    public var isTwoFactorEnabled: Bool { twoFactorStatus == .enabled }

    /// Guards only: whether the employee may hand back assigned assets from the app.
    public var canReturnAssignedAssets: Bool { guardDetails?.assetReturnEnabled == true }

    /// The full profile fetched right after sign-in, keeping the account type of the sign-in
    /// answer when the profile carries none.
    public func keepingAccountType(of signedIn: User) -> User {
        guard accountType == .unknown else { return self }
        var merged = self
        merged.accountType = signedIn.accountType
        return merged
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case name, email, mobile, profileImage
        case accountType = "userType"
        case status = "isActive"
        case twoFactorStatus = "google2faStatus"
        case hasTwoFactorSecret = "has2faSecret"
        case isTwoFactorInconsistent = "is2faInconsistent"
        case roleID = "roleId"
        case companyID = "companyId"
        case packageID = "packageId"
        case guardLimit, siteLimit, expiryDate, lastLogin, walletBalance, location, address
        case countryID = "countryId"
        case stateID = "stateId"
        case cityID = "cityId"
        case allowedRadius, selfieReminderEnabled, selfieReminderCount
        case selfieActionTimeoutMinutes, selfieWarningUploadMinutes
        case selfieReminderResendCooldownMinutes
        case qrKey, qrGeneratedAt, qrGeneratedBy, language, createdAt, attendanceTimezone
        case notificationCount, companyDetails, guardDetails, guardLeavePolicyVisible
        case companyStartDate = "startDate"
        case lastSalary
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = container.lenientID(.id) ?? ""
        name = container.lenientString(.name) ?? ""
        email = container.lenientString(.email) ?? ""
        mobile = container.lenientString(.mobile)
        profileImage = container.lenientString(.profileImage)
        accountType = AccountType(serverValue: container.lenientInt(.accountType))
        status = AccountStatus(serverValue: container.lenientInt(.status))
        twoFactorStatus = TwoFactorStatus(serverValue: container.lenientInt(.twoFactorStatus))
        hasTwoFactorSecret = container.lenientBool(.hasTwoFactorSecret) ?? false
        isTwoFactorInconsistent = container.lenientBool(.isTwoFactorInconsistent) ?? false
        roleID = container.lenientID(.roleID)
        companyID = container.lenientID(.companyID)
        packageID = container.lenientID(.packageID)
        guardLimit = container.lenientInt(.guardLimit)
        siteLimit = container.lenientInt(.siteLimit)
        expiryDate = container.lenientDate(.expiryDate)
        lastLogin = container.lenientDate(.lastLogin)
        walletBalance = container.lenientDouble(.walletBalance)
        location = container.lenient(GeoPoint.self, .location)
        address = container.lenient(Address.self, .address)
        countryID = container.lenientID(.countryID)
        stateID = container.lenientID(.stateID)
        cityID = container.lenientID(.cityID)
        allowedRadius = container.lenientDouble(.allowedRadius)
        selfieReminderEnabled = container.lenientBool(.selfieReminderEnabled)
        selfieReminderCount = container.lenientInt(.selfieReminderCount)
        selfieActionTimeoutMinutes = container.lenientInt(.selfieActionTimeoutMinutes)
        selfieWarningUploadMinutes = container.lenientInt(.selfieWarningUploadMinutes)
        selfieReminderResendCooldownMinutes = container.lenientInt(.selfieReminderResendCooldownMinutes)
        qrKey = container.lenientString(.qrKey)
        qrGeneratedAt = container.lenientDate(.qrGeneratedAt)
        qrGeneratedBy = container.lenientID(.qrGeneratedBy)
        language = container.lenientString(.language)
        createdAt = container.lenientDate(.createdAt)
        attendanceTimezone = container.lenientString(.attendanceTimezone)
        notificationCount = container.lenientInt(.notificationCount) ?? 0
        companyDetails = container.lenient(CompanyDetails.self, .companyDetails)
        guardDetails = container.lenient(GuardDetails.self, .guardDetails)
        guardLeavePolicyVisible = container.lenientBool(.guardLeavePolicyVisible)
        companyStartDate = container.lenientDate(.companyStartDate)
        lastSalary = container.lenient(SalaryPeriod.self, .lastSalary)
    }

    public func encode(to encoder: any Encoder) throws {
        var container = encoder.container(keyedBy: CodingKeys.self)
        try container.encode(id, forKey: .id)
        try container.encode(name, forKey: .name)
        try container.encode(email, forKey: .email)
        try container.encodeIfPresent(mobile, forKey: .mobile)
        try container.encodeIfPresent(profileImage, forKey: .profileImage)
        try container.encodeIfPresent(accountType.serverValue, forKey: .accountType)
        try container.encodeIfPresent(status.serverValue, forKey: .status)
        try container.encodeIfPresent(twoFactorStatus.serverValue, forKey: .twoFactorStatus)
        try container.encode(hasTwoFactorSecret, forKey: .hasTwoFactorSecret)
        try container.encode(isTwoFactorInconsistent, forKey: .isTwoFactorInconsistent)
        try container.encodeIfPresent(roleID, forKey: .roleID)
        try container.encodeIfPresent(companyID, forKey: .companyID)
        try container.encodeIfPresent(packageID, forKey: .packageID)
        try container.encodeIfPresent(guardLimit, forKey: .guardLimit)
        try container.encodeIfPresent(siteLimit, forKey: .siteLimit)
        try container.encodeServerDate(expiryDate, forKey: .expiryDate)
        try container.encodeServerDate(lastLogin, forKey: .lastLogin)
        try container.encodeIfPresent(walletBalance, forKey: .walletBalance)
        try container.encodeIfPresent(location, forKey: .location)
        try container.encodeIfPresent(address, forKey: .address)
        try container.encodeIfPresent(countryID, forKey: .countryID)
        try container.encodeIfPresent(stateID, forKey: .stateID)
        try container.encodeIfPresent(cityID, forKey: .cityID)
        try container.encodeIfPresent(allowedRadius, forKey: .allowedRadius)
        try container.encodeIfPresent(selfieReminderEnabled, forKey: .selfieReminderEnabled)
        try container.encodeIfPresent(selfieReminderCount, forKey: .selfieReminderCount)
        try container.encodeIfPresent(selfieActionTimeoutMinutes, forKey: .selfieActionTimeoutMinutes)
        try container.encodeIfPresent(selfieWarningUploadMinutes, forKey: .selfieWarningUploadMinutes)
        try container.encodeIfPresent(
            selfieReminderResendCooldownMinutes,
            forKey: .selfieReminderResendCooldownMinutes
        )
        try container.encodeIfPresent(qrKey, forKey: .qrKey)
        try container.encodeServerDate(qrGeneratedAt, forKey: .qrGeneratedAt)
        try container.encodeIfPresent(qrGeneratedBy, forKey: .qrGeneratedBy)
        try container.encodeIfPresent(language, forKey: .language)
        try container.encodeServerDate(createdAt, forKey: .createdAt)
        try container.encodeIfPresent(attendanceTimezone, forKey: .attendanceTimezone)
        try container.encode(notificationCount, forKey: .notificationCount)
        try container.encodeIfPresent(companyDetails, forKey: .companyDetails)
        try container.encodeIfPresent(guardDetails, forKey: .guardDetails)
        try container.encodeIfPresent(guardLeavePolicyVisible, forKey: .guardLeavePolicyVisible)
        try container.encodeServerDate(companyStartDate, forKey: .companyStartDate)
        try container.encodeIfPresent(lastSalary, forKey: .lastSalary)
    }
}
