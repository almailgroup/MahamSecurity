import Foundation

/// A site a supervisor is assigned to, with its status where the server sends it.
public struct SiteSupervisorSite: Sendable, Hashable, Identifiable, Decodable {
    public var id: String
    public var name: String?
    /// 1 active, 2 inactive; the list leaves it out.
    public var isActive: Int?

    public init(id: String, name: String? = nil, isActive: Int? = nil) {
        self.id = id
        self.name = name
        self.isActive = isActive
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case name, isActive
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        guard let id = container.lenientID(.id) else {
            throw DecodingError.dataCorruptedError(forKey: .id, in: container, debugDescription: "A site needs an id.")
        }
        self.id = id
        name = container.lenientString(.name)
        isActive = container.lenientInt(.isActive)
    }

    public var isActiveSite: Bool { isActive == 1 }
}

/// One row of the site supervisor list (`GET /site-supervisor/list`).
public struct SiteSupervisor: Sendable, Hashable, Identifiable, Decodable {
    public var id: String
    public var name: String?
    public var email: String?
    public var mobile: String?
    public var profileImage: String?
    /// 1 active, 2 inactive.
    public var isActive: Int?
    public var supervisorNumber: String?
    public var joinDate: Date?
    public var createdAt: Date?
    public var sites: [SiteSupervisorSite]

    public init(
        id: String,
        name: String? = nil,
        email: String? = nil,
        mobile: String? = nil,
        profileImage: String? = nil,
        isActive: Int? = nil,
        supervisorNumber: String? = nil,
        joinDate: Date? = nil,
        createdAt: Date? = nil,
        sites: [SiteSupervisorSite] = []
    ) {
        self.id = id
        self.name = name
        self.email = email
        self.mobile = mobile
        self.profileImage = profileImage
        self.isActive = isActive
        self.supervisorNumber = supervisorNumber
        self.joinDate = joinDate
        self.createdAt = createdAt
        self.sites = sites
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case name, email, mobile, profileImage, isActive, supervisorNumber, joinDate, createdAt, sites
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        guard let id = container.lenientID(.id) else {
            throw DecodingError.dataCorruptedError(forKey: .id, in: container, debugDescription: "A site supervisor needs an id.")
        }
        self.id = id
        name = container.lenientString(.name)
        email = container.lenientString(.email)
        mobile = container.lenientString(.mobile)
        profileImage = container.lenientString(.profileImage)
        isActive = container.lenientInt(.isActive)
        supervisorNumber = container.lenientString(.supervisorNumber)
        joinDate = container.lenientDate(.joinDate)
        createdAt = container.lenientDate(.createdAt)
        sites = container.lenientList(of: SiteSupervisorSite.self, .sites)
    }

    public var isActiveStatus: Bool { isActive == 1 }
}

/// One page of site supervisors.
public struct SiteSupervisorPage: Sendable, Hashable {
    public var supervisors: [SiteSupervisor]
    public var total: Int?

    public init(supervisors: [SiteSupervisor] = [], total: Int? = nil) {
        self.supervisors = supervisors
        self.total = total
    }
}

/// Which site supervisors to list (`GET /site-supervisor/list`).
public struct SiteSupervisorQuery: Sendable, Hashable {
    public var search: String?
    /// 1 active, 2 inactive; nil lists both.
    public var activeStatus: Int?
    /// Sends `isPermission=true`, which lets a Company role without the site supervisor
    /// list key read the list where another screen needs it, as the Flutter pickers do.
    public var skipsPermissionCheck: Bool

    public init(search: String? = nil, activeStatus: Int? = nil, skipsPermissionCheck: Bool = false) {
        self.search = search
        self.activeStatus = activeStatus
        self.skipsPermissionCheck = skipsPermissionCheck
    }

    func parameters(page: Int, limit: Int) -> QueryParameters {
        var parameters: QueryParameters = ["page": page, "limit": limit]
        if let search, !search.isEmpty {
            parameters.set("search", search)
        }
        parameters.set("isActive", activeStatus)
        if skipsPermissionCheck {
            parameters.set("isPermission", true)
        }
        return parameters
    }
}

/// The supervisor's own part of the record (`supervisor` in `GET /site-supervisor/get`).
public struct SiteSupervisorProfile: Sendable, Hashable, Decodable {
    public var supervisorNumber: String?
    public var gender: Gender
    public var dateOfBirth: Date?
    public var height: String?
    public var weight: String?
    public var joinDate: Date?
    public var notes: String?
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
    /// Whole years.
    public var experience: Double?
    public var leavePolicyID: String?
    /// 0 Sunday to 6 Saturday.
    public var weekOffDays: [Int]
    /// The sites the supervisor looks after.
    public var siteIDs: [String]

    public init(
        supervisorNumber: String? = nil,
        gender: Gender = .unknown,
        dateOfBirth: Date? = nil,
        height: String? = nil,
        weight: String? = nil,
        joinDate: Date? = nil,
        notes: String? = nil,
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
        leavePolicyID: String? = nil,
        weekOffDays: [Int] = [],
        siteIDs: [String] = []
    ) {
        self.supervisorNumber = supervisorNumber
        self.gender = gender
        self.dateOfBirth = dateOfBirth
        self.height = height
        self.weight = weight
        self.joinDate = joinDate
        self.notes = notes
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
        self.leavePolicyID = leavePolicyID
        self.weekOffDays = weekOffDays
        self.siteIDs = siteIDs
    }

    private enum CodingKeys: String, CodingKey {
        case supervisorNumber, gender, dateOfBirth, height, weight, joinDate, notes
        case nationalityID = "nationality"
        case civilID = "civilId"
        case civilIDExpiryDate = "civilIdExpiryDate"
        case passportNumber, passportExpiryDate, drivingLicence, drivingLicenceExpiryDate, presentAddress
        case presentAddressCountryID = "presentAddressCountryId"
        case presentAddressStateID = "presentAddressStateId"
        case presentAddressCityID = "presentAddressCityId"
        case isPresentSameAsPermanent, qualification, experience
        case leavePolicyID = "leavePolicyId"
        case weekOffDays
        case siteIDs = "siteManagementIds"
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        supervisorNumber = container.lenientString(.supervisorNumber)
        gender = container.lenient(Gender.self, .gender) ?? .unknown
        dateOfBirth = container.lenientDate(.dateOfBirth)
        height = container.lenientString(.height)
        weight = container.lenientString(.weight)
        joinDate = container.lenientDate(.joinDate)
        notes = container.lenientString(.notes)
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
        leavePolicyID = container.lenientID(.leavePolicyID)
        weekOffDays = container.lenientList(of: FlexibleInt.self, .weekOffDays).map(\.value)
        siteIDs = container.lenientList(of: FlexibleID.self, .siteIDs).map(\.value).filter { !$0.isEmpty }
    }
}

/// A site supervisor's whole record (`GET /site-supervisor/get`).
public struct SiteSupervisorRecord: Sendable, Hashable, Identifiable, Decodable {
    public var id: String
    public var name: String?
    public var email: String?
    public var mobile: String?
    public var profileImage: String?
    /// 1 active, 2 inactive.
    public var isActive: Int?
    /// The permanent address as stored on the account.
    public var address: Address?
    public var countryID: String?
    public var stateID: String?
    public var cityID: String?
    /// The names of the permanent address's country, state and city.
    public var permanentLocation: Address?
    /// The names of the present address's country, state and city.
    public var presentLocation: Address?
    /// The nationality's demonym, or the country's name.
    public var nationalityDisplay: String?
    public var profile: SiteSupervisorProfile?
    public var sites: [SiteSupervisorSite]
    public var leavePolicy: LeavePolicyOption?
    public var documents: [TaskDocument]
    public var createdAt: Date?

    public init(
        id: String,
        name: String? = nil,
        email: String? = nil,
        mobile: String? = nil,
        profileImage: String? = nil,
        isActive: Int? = nil,
        address: Address? = nil,
        countryID: String? = nil,
        stateID: String? = nil,
        cityID: String? = nil,
        permanentLocation: Address? = nil,
        presentLocation: Address? = nil,
        nationalityDisplay: String? = nil,
        profile: SiteSupervisorProfile? = nil,
        sites: [SiteSupervisorSite] = [],
        leavePolicy: LeavePolicyOption? = nil,
        documents: [TaskDocument] = [],
        createdAt: Date? = nil
    ) {
        self.id = id
        self.name = name
        self.email = email
        self.mobile = mobile
        self.profileImage = profileImage
        self.isActive = isActive
        self.address = address
        self.countryID = countryID
        self.stateID = stateID
        self.cityID = cityID
        self.permanentLocation = permanentLocation
        self.presentLocation = presentLocation
        self.nationalityDisplay = nationalityDisplay
        self.profile = profile
        self.sites = sites
        self.leavePolicy = leavePolicy
        self.documents = documents
        self.createdAt = createdAt
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case name, email, mobile, profileImage, isActive, address
        case countryID = "countryId"
        case stateID = "stateId"
        case cityID = "cityId"
        case permanentLocation = "permanentAddressLocation"
        case presentLocation = "presentAddressLocation"
        case nationalityDisplay
        case profile = "supervisor"
        case sites, leavePolicy, documents, createdAt
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        guard let id = container.lenientID(.id) else {
            throw DecodingError.dataCorruptedError(forKey: .id, in: container, debugDescription: "A site supervisor needs an id.")
        }
        self.id = id
        name = container.lenientString(.name)
        email = container.lenientString(.email)
        mobile = container.lenientString(.mobile)
        profileImage = container.lenientString(.profileImage)
        isActive = container.lenientInt(.isActive)
        address = container.lenient(Address.self, .address)
        countryID = container.lenientID(.countryID)
        stateID = container.lenientID(.stateID)
        cityID = container.lenientID(.cityID)
        permanentLocation = container.lenient(Address.self, .permanentLocation)
        presentLocation = container.lenient(Address.self, .presentLocation)
        nationalityDisplay = container.lenientString(.nationalityDisplay)
        profile = container.lenient(SiteSupervisorProfile.self, .profile)
        sites = container.lenientList(of: SiteSupervisorSite.self, .sites)
        leavePolicy = container.lenient(LeavePolicyOption.self, .leavePolicy).flatMap { $0.id.isEmpty ? nil : $0 }
        documents = container.lenientList(of: TaskDocument.self, .documents)
        createdAt = container.lenientDate(.createdAt)
    }

    public var isActiveStatus: Bool { isActive == 1 }

    /// The policy the supervisor is on: the profile's reference, or the populated policy.
    public var leavePolicyID: String? {
        profile?.leavePolicyID ?? leavePolicy?.id
    }

    /// The sites the supervisor looks after: the populated sites, else the profile's ids.
    public var siteIDs: [String] {
        sites.isEmpty ? (profile?.siteIDs ?? []) : sites.map(\.id)
    }

    /// The permanent address, its names completed from the location's where the stored
    /// address lacks them (Flutter `permanentCountry` and the like).
    public var permanentAddress: Address? {
        Self.merge(address, permanentLocation)
    }

    /// The present address, completed the same way.
    public var presentAddress: Address? {
        Self.merge(profile?.presentAddress, presentLocation)
    }

    /// The location's names win, as in the Flutter record; the line comes from the address.
    static func merge(_ stored: Address?, _ location: Address?) -> Address? {
        guard stored != nil || location != nil else { return nil }
        var merged = stored ?? Address()
        merged.country = filled(location?.country) ?? filled(stored?.country)
        merged.state = filled(location?.state) ?? filled(stored?.state)
        merged.city = filled(location?.city) ?? filled(stored?.city)
        return merged
    }

    static func filled(_ text: String?) -> String? {
        guard let trimmed = text?.trimmingCharacters(in: .whitespacesAndNewlines), !trimmed.isEmpty else { return nil }
        return trimmed
    }
}

/// What the site supervisor form sends (`POST /site-supervisor/add`,
/// `PUT /site-supervisor/update`), in the keys of the Flutter `buildSiteSupervisorPayload`.
/// Dates are `yyyy-MM-dd` in the company's zone.
public struct SiteSupervisorDraft: Sendable, Hashable {
    public var name: String
    /// Empty when the supervisor signs in with a mobile number only.
    public var email: String
    /// `+965 55512345`, or empty.
    public var mobile: String
    /// Sent on create only.
    public var password: String?
    /// Left out, the server makes one (or keeps the current one on a change).
    public var supervisorNumber: String?
    public var gender: Gender
    public var dateOfBirth: String
    public var height: String?
    public var weight: String?
    public var joinDate: String
    public var address: String
    public var country: String
    /// Sent only when it is one of the country's states.
    public var state: String?
    public var city: String?
    public var countryID: String
    public var stateID: String?
    public var cityID: String?
    public var notes: String?
    /// The stored path of a new picture; nil keeps the picture as it is.
    public var profileImage: String?
    public var nationalityID: String
    public var civilID: String?
    public var civilIDExpiry: String?
    public var passportNumber: String?
    public var passportExpiry: String?
    public var drivingLicence: String?
    public var drivingLicenceExpiry: String?
    public var presentAddress: EmployeePresentAddress
    public var isPresentSameAsPermanent: Bool
    public var qualification: String?
    public var experience: Int?
    public var siteIDs: [String]
    public var leavePolicyID: String
    /// 0 Sunday to 6 Saturday.
    public var weekOffDays: [Int]
    public var newDocuments: [TaskFileUpload]
    /// The ids of stored documents to delete, on an update.
    public var removedDocumentIDs: [String]

    public init(
        name: String = "",
        email: String = "",
        mobile: String = "",
        password: String? = nil,
        supervisorNumber: String? = nil,
        gender: Gender = .male,
        dateOfBirth: String = "",
        height: String? = nil,
        weight: String? = nil,
        joinDate: String = "",
        address: String = "",
        country: String = "",
        state: String? = nil,
        city: String? = nil,
        countryID: String = "",
        stateID: String? = nil,
        cityID: String? = nil,
        notes: String? = nil,
        profileImage: String? = nil,
        nationalityID: String = "",
        civilID: String? = nil,
        civilIDExpiry: String? = nil,
        passportNumber: String? = nil,
        passportExpiry: String? = nil,
        drivingLicence: String? = nil,
        drivingLicenceExpiry: String? = nil,
        presentAddress: EmployeePresentAddress = EmployeePresentAddress(),
        isPresentSameAsPermanent: Bool = false,
        qualification: String? = nil,
        experience: Int? = nil,
        siteIDs: [String] = [],
        leavePolicyID: String = "",
        weekOffDays: [Int] = [],
        newDocuments: [TaskFileUpload] = [],
        removedDocumentIDs: [String] = []
    ) {
        self.name = name
        self.email = email
        self.mobile = mobile
        self.password = password
        self.supervisorNumber = supervisorNumber
        self.gender = gender
        self.dateOfBirth = dateOfBirth
        self.height = height
        self.weight = weight
        self.joinDate = joinDate
        self.address = address
        self.country = country
        self.state = state
        self.city = city
        self.countryID = countryID
        self.stateID = stateID
        self.cityID = cityID
        self.notes = notes
        self.profileImage = profileImage
        self.nationalityID = nationalityID
        self.civilID = civilID
        self.civilIDExpiry = civilIDExpiry
        self.passportNumber = passportNumber
        self.passportExpiry = passportExpiry
        self.drivingLicence = drivingLicence
        self.drivingLicenceExpiry = drivingLicenceExpiry
        self.presentAddress = presentAddress
        self.isPresentSameAsPermanent = isPresentSameAsPermanent
        self.qualification = qualification
        self.experience = experience
        self.siteIDs = siteIDs
        self.leavePolicyID = leavePolicyID
        self.weekOffDays = weekOffDays
        self.newDocuments = newDocuments
        self.removedDocumentIDs = removedDocumentIDs
    }

    /// The request body. Identity numbers that were taken out are sent as null, with their
    /// expiry dates, which is how the server clears them; so are an empty qualification,
    /// experience and the present address's ids, as the Flutter payload does.
    func body(supervisorID: String?) -> JSONValue {
        var object: [String: JSONValue] = [
            "name": .string(name),
            "email": .string(email),
            "mobile": .string(mobile),
            "gender": .string(gender.rawValue),
            "dateOfBirth": .string(dateOfBirth),
            "joinDate": .string(joinDate),
            "address": .string(address),
            "country": .string(country),
            "countryId": .string(countryID),
            "nationality": .string(nationalityID),
            "presentAddress": .object([
                "fullAddress": .string(presentAddress.fullAddress),
                "country": .string(presentAddress.country),
                "state": .string(presentAddress.state),
                "city": .string(presentAddress.city),
            ]),
            "presentAddressCountryId": Self.idOrNull(presentAddress.countryID),
            "presentAddressStateId": Self.idOrNull(presentAddress.stateID),
            "presentAddressCityId": Self.idOrNull(presentAddress.cityID),
            "isPresentSameAsPermanent": .bool(isPresentSameAsPermanent),
            "qualification": Self.textOrNull(qualification),
            "experience": experience.map { JSONValue.int($0) } ?? .null,
            "siteManagementIds": .array(siteIDs.map { JSONValue.string($0) }),
            "leavePolicyId": .string(leavePolicyID),
            "weekOffDays": .array(weekOffDays.map { JSONValue.int($0) }),
            "siteSupervisorDocument": .array(newDocuments.map(\.json)),
        ]
        if let supervisorID {
            object["siteSupervisorId"] = .string(supervisorID)
            object["removeDocument"] = .array(removedDocumentIDs.map { JSONValue.string($0) })
        } else if let password {
            object["password"] = .string(password)
        }
        Self.set(&object, "supervisorNumber", supervisorNumber)
        Self.set(&object, "height", height)
        Self.set(&object, "weight", weight)
        Self.set(&object, "state", state)
        Self.set(&object, "city", city)
        Self.set(&object, "stateId", stateID)
        Self.set(&object, "cityId", cityID)
        Self.set(&object, "notes", notes)
        Self.set(&object, "profileImage", profileImage)
        Self.setIdentity(&object, number: ("civilId", civilID), expiry: ("civilIdExpiryDate", civilIDExpiry))
        Self.setIdentity(&object, number: ("passportNumber", passportNumber), expiry: ("passportExpiryDate", passportExpiry))
        Self.setIdentity(
            &object,
            number: ("drivingLicence", drivingLicence),
            expiry: ("drivingLicenceExpiryDate", drivingLicenceExpiry)
        )
        return .object(object)
    }

    private static func set(_ object: inout [String: JSONValue], _ key: String, _ value: String?) {
        guard let value, !value.isEmpty else { return }
        object[key] = .string(value)
    }

    private static func idOrNull(_ value: String?) -> JSONValue {
        guard let value, !value.isEmpty else { return .null }
        return .string(value)
    }

    private static func textOrNull(_ value: String?) -> JSONValue {
        guard let value, !value.isEmpty else { return .null }
        return .string(value)
    }

    /// A number goes with its expiry; without the number both are null.
    private static func setIdentity(
        _ object: inout [String: JSONValue],
        number: (key: String, value: String?),
        expiry: (key: String, value: String?)
    ) {
        guard let value = number.value, !value.isEmpty else {
            object[number.key] = .null
            object[expiry.key] = .null
            return
        }
        object[number.key] = .string(value)
        if let date = expiry.value, !date.isEmpty {
            object[expiry.key] = .string(date)
        } else {
            object[expiry.key] = .null
        }
    }
}
