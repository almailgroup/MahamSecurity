import Foundation

/// The employee record attached to a guard's own profile as `guardDetails`. References are
/// plain ids here; the profile call does not populate them.
public struct GuardDetails: Sendable, Equatable, Codable {
    public var id: String?
    public var userID: String?
    public var addedBy: String?
    public var gender: Gender
    public var dateOfBirth: Date?
    public var height: String?
    public var weight: String?
    public var language: String?
    public var guardTypeID: String?
    public var joinDate: Date?
    public var notes: String?
    public var guardNumber: String?
    public var nationalityID: String?
    public var civilID: String?
    public var civilIDExpiryDate: Date?
    public var passportNumber: String?
    public var passportExpiryDate: Date?
    public var drivingLicence: String?
    public var drivingLicenceExpiryDate: Date?
    public var presentAddress: Address?
    public var presentAddressCountryID: String?
    public var presentAddressStateID: String?
    public var presentAddressCityID: String?
    public var isPresentSameAsPermanent: Bool
    public var qualification: String?
    /// Years of experience.
    public var experience: Double?
    /// The site the employee belongs to.
    public var siteManagementID: String?
    public var companyID: String?
    public var leavePolicyID: String?
    public var activeLeaveAssignmentID: String?
    /// Days of the week, 0 for Sunday to 6 for Saturday.
    public var weekOffDays: [Int]
    public var assetReturnEnabled: Bool
    public var createdAt: Date?

    public init(
        id: String? = nil,
        userID: String? = nil,
        addedBy: String? = nil,
        gender: Gender = .unknown,
        dateOfBirth: Date? = nil,
        height: String? = nil,
        weight: String? = nil,
        language: String? = nil,
        guardTypeID: String? = nil,
        joinDate: Date? = nil,
        notes: String? = nil,
        guardNumber: String? = nil,
        nationalityID: String? = nil,
        civilID: String? = nil,
        civilIDExpiryDate: Date? = nil,
        passportNumber: String? = nil,
        passportExpiryDate: Date? = nil,
        drivingLicence: String? = nil,
        drivingLicenceExpiryDate: Date? = nil,
        presentAddress: Address? = nil,
        presentAddressCountryID: String? = nil,
        presentAddressStateID: String? = nil,
        presentAddressCityID: String? = nil,
        isPresentSameAsPermanent: Bool = false,
        qualification: String? = nil,
        experience: Double? = nil,
        siteManagementID: String? = nil,
        companyID: String? = nil,
        leavePolicyID: String? = nil,
        activeLeaveAssignmentID: String? = nil,
        weekOffDays: [Int] = [],
        assetReturnEnabled: Bool = false,
        createdAt: Date? = nil
    ) {
        self.id = id
        self.userID = userID
        self.addedBy = addedBy
        self.gender = gender
        self.dateOfBirth = dateOfBirth
        self.height = height
        self.weight = weight
        self.language = language
        self.guardTypeID = guardTypeID
        self.joinDate = joinDate
        self.notes = notes
        self.guardNumber = guardNumber
        self.nationalityID = nationalityID
        self.civilID = civilID
        self.civilIDExpiryDate = civilIDExpiryDate
        self.passportNumber = passportNumber
        self.passportExpiryDate = passportExpiryDate
        self.drivingLicence = drivingLicence
        self.drivingLicenceExpiryDate = drivingLicenceExpiryDate
        self.presentAddress = presentAddress
        self.presentAddressCountryID = presentAddressCountryID
        self.presentAddressStateID = presentAddressStateID
        self.presentAddressCityID = presentAddressCityID
        self.isPresentSameAsPermanent = isPresentSameAsPermanent
        self.qualification = qualification
        self.experience = experience
        self.siteManagementID = siteManagementID
        self.companyID = companyID
        self.leavePolicyID = leavePolicyID
        self.activeLeaveAssignmentID = activeLeaveAssignmentID
        self.weekOffDays = weekOffDays
        self.assetReturnEnabled = assetReturnEnabled
        self.createdAt = createdAt
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case userID = "user"
        case addedBy, gender, dateOfBirth, height, weight, language
        case guardTypeID = "guardType"
        case joinDate, notes, guardNumber
        case nationalityID = "nationality"
        case civilID = "civilId"
        case civilIDExpiryDate = "civilIdExpiryDate"
        case passportNumber, passportExpiryDate, drivingLicence, drivingLicenceExpiryDate
        case presentAddress
        case presentAddressCountryID = "presentAddressCountryId"
        case presentAddressStateID = "presentAddressStateId"
        case presentAddressCityID = "presentAddressCityId"
        case isPresentSameAsPermanent, qualification, experience
        case siteManagementID = "siteManagementId"
        case companyID = "companyId"
        case leavePolicyID = "leavePolicyId"
        case activeLeaveAssignmentID = "activeLeaveAssignmentId"
        case weekOffDays, assetReturnEnabled, createdAt
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = container.lenientID(.id)
        userID = container.lenientID(.userID)
        addedBy = container.lenientID(.addedBy)
        gender = container.lenient(Gender.self, .gender) ?? .unknown
        dateOfBirth = container.lenientDate(.dateOfBirth)
        height = container.lenientString(.height)
        weight = container.lenientString(.weight)
        language = container.lenientString(.language)
        guardTypeID = container.lenientID(.guardTypeID)
        joinDate = container.lenientDate(.joinDate)
        notes = container.lenientString(.notes)
        guardNumber = container.lenientString(.guardNumber)
        nationalityID = container.lenientID(.nationalityID)
        civilID = container.lenientString(.civilID)
        civilIDExpiryDate = container.lenientDate(.civilIDExpiryDate)
        passportNumber = container.lenientString(.passportNumber)
        passportExpiryDate = container.lenientDate(.passportExpiryDate)
        drivingLicence = container.lenientString(.drivingLicence)
        drivingLicenceExpiryDate = container.lenientDate(.drivingLicenceExpiryDate)
        presentAddress = container.lenient(Address.self, .presentAddress)
        presentAddressCountryID = container.lenientID(.presentAddressCountryID)
        presentAddressStateID = container.lenientID(.presentAddressStateID)
        presentAddressCityID = container.lenientID(.presentAddressCityID)
        isPresentSameAsPermanent = container.lenientBool(.isPresentSameAsPermanent) ?? false
        qualification = container.lenientString(.qualification)
        experience = container.lenientDouble(.experience)
        siteManagementID = container.lenientID(.siteManagementID)
        companyID = container.lenientID(.companyID)
        leavePolicyID = container.lenientID(.leavePolicyID)
        activeLeaveAssignmentID = container.lenientID(.activeLeaveAssignmentID)
        weekOffDays = container.lenientList(of: FlexibleInt.self, .weekOffDays).map(\.value)
        assetReturnEnabled = container.lenientBool(.assetReturnEnabled) ?? false
        createdAt = container.lenientDate(.createdAt)
    }

    public func encode(to encoder: any Encoder) throws {
        var container = encoder.container(keyedBy: CodingKeys.self)
        try container.encodeIfPresent(id, forKey: .id)
        try container.encodeIfPresent(userID, forKey: .userID)
        try container.encodeIfPresent(addedBy, forKey: .addedBy)
        try container.encode(gender, forKey: .gender)
        try container.encodeServerDate(dateOfBirth, forKey: .dateOfBirth)
        try container.encodeIfPresent(height, forKey: .height)
        try container.encodeIfPresent(weight, forKey: .weight)
        try container.encodeIfPresent(language, forKey: .language)
        try container.encodeIfPresent(guardTypeID, forKey: .guardTypeID)
        try container.encodeServerDate(joinDate, forKey: .joinDate)
        try container.encodeIfPresent(notes, forKey: .notes)
        try container.encodeIfPresent(guardNumber, forKey: .guardNumber)
        try container.encodeIfPresent(nationalityID, forKey: .nationalityID)
        try container.encodeIfPresent(civilID, forKey: .civilID)
        try container.encodeServerDate(civilIDExpiryDate, forKey: .civilIDExpiryDate)
        try container.encodeIfPresent(passportNumber, forKey: .passportNumber)
        try container.encodeServerDate(passportExpiryDate, forKey: .passportExpiryDate)
        try container.encodeIfPresent(drivingLicence, forKey: .drivingLicence)
        try container.encodeServerDate(drivingLicenceExpiryDate, forKey: .drivingLicenceExpiryDate)
        try container.encodeIfPresent(presentAddress, forKey: .presentAddress)
        try container.encodeIfPresent(presentAddressCountryID, forKey: .presentAddressCountryID)
        try container.encodeIfPresent(presentAddressStateID, forKey: .presentAddressStateID)
        try container.encodeIfPresent(presentAddressCityID, forKey: .presentAddressCityID)
        try container.encode(isPresentSameAsPermanent, forKey: .isPresentSameAsPermanent)
        try container.encodeIfPresent(qualification, forKey: .qualification)
        try container.encodeIfPresent(experience, forKey: .experience)
        try container.encodeIfPresent(siteManagementID, forKey: .siteManagementID)
        try container.encodeIfPresent(companyID, forKey: .companyID)
        try container.encodeIfPresent(leavePolicyID, forKey: .leavePolicyID)
        try container.encodeIfPresent(activeLeaveAssignmentID, forKey: .activeLeaveAssignmentID)
        try container.encode(weekOffDays, forKey: .weekOffDays)
        try container.encode(assetReturnEnabled, forKey: .assetReturnEnabled)
        try container.encodeServerDate(createdAt, forKey: .createdAt)
    }
}
