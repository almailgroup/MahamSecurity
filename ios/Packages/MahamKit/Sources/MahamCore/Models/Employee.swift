import Foundation

/// An employee (a guard account) as the company's employee screens read it: a row of
/// `GET /gaurd/guard-list`, or the whole record of `GET /gaurd/get-guard`. The list leaves
/// out the documents, the nationality and the leave policy; the record has everything.
public struct Employee: Sendable, Hashable, Identifiable, Decodable {
    public var id: String
    public var name: String?
    public var email: String?
    /// `+965 55512345`.
    public var mobile: String?
    public var profileImage: String?
    /// 1 active, 2 inactive.
    public var isActive: Int?
    /// The permanent address, with the names of its country, state and city.
    public var address: Address?
    public var countryID: String?
    public var stateID: String?
    public var cityID: String?
    /// The employee record (`guard`): personal details, documents, site and policy.
    public var details: GuardDetails?
    public var employeeType: EmployeeType?
    /// The site the employee belongs to (`siteDetails`).
    public var site: SiteOption?
    /// True when a civil ID, passport or licence expired by the end of today. List only.
    public var isDocumentExpired: Bool
    /// The nationality's name as the record shows it (`nationalityDisplay`).
    public var nationalityText: String?
    public var nationalityCountry: NationalityOption?
    /// The names of the permanent address's country, state and city
    /// (`permanentAddressLocation`).
    public var permanentLocation: Address?
    /// The names of the present address's country, state and city
    /// (`presentAddressLocation`).
    public var presentLocation: Address?
    public var documents: [TaskDocument]
    public var leavePolicy: LeavePolicyOption?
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
        details: GuardDetails? = nil,
        employeeType: EmployeeType? = nil,
        site: SiteOption? = nil,
        isDocumentExpired: Bool = false,
        nationalityText: String? = nil,
        nationalityCountry: NationalityOption? = nil,
        permanentLocation: Address? = nil,
        presentLocation: Address? = nil,
        documents: [TaskDocument] = [],
        leavePolicy: LeavePolicyOption? = nil,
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
        self.details = details
        self.employeeType = employeeType
        self.site = site
        self.isDocumentExpired = isDocumentExpired
        self.nationalityText = nationalityText
        self.nationalityCountry = nationalityCountry
        self.permanentLocation = permanentLocation
        self.presentLocation = presentLocation
        self.documents = documents
        self.leavePolicy = leavePolicy
        self.createdAt = createdAt
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case name, email, mobile, profileImage, isActive, address
        case countryID = "countryId"
        case stateID = "stateId"
        case cityID = "cityId"
        case details = "guard"
        case employeeType = "guardType"
        case site = "siteDetails"
        case isDocumentExpired
        case nationalityText = "nationalityDisplay"
        case nationalityCountry
        case permanentLocation = "permanentAddressLocation"
        case presentLocation = "presentAddressLocation"
        case documents = "guardDocuments"
        case leavePolicy = "leavePolicyDetails"
        case createdAt
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        guard let id = container.lenientID(.id) else {
            throw DecodingError.dataCorruptedError(forKey: .id, in: container, debugDescription: "An employee needs an id.")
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
        details = container.lenient(GuardDetails.self, .details)
        // A missing type or site arrives as an empty object, which reads as none.
        employeeType = container.lenient(EmployeeType.self, .employeeType)
        site = container.lenient(SiteOption.self, .site)
        isDocumentExpired = container.lenientBool(.isDocumentExpired) ?? false
        nationalityText = container.lenientString(.nationalityText)
        nationalityCountry = container.lenient(NationalityOption.self, .nationalityCountry).flatMap { $0.id.isEmpty ? nil : $0 }
        permanentLocation = container.lenient(Address.self, .permanentLocation)
        presentLocation = container.lenient(Address.self, .presentLocation)
        documents = container.lenientList(of: TaskDocument.self, .documents)
        leavePolicy = container.lenient(LeavePolicyOption.self, .leavePolicy)
        createdAt = container.lenientDate(.createdAt)
    }

    public var isActiveStatus: Bool { isActive == 1 }

    /// The site the employee belongs to: the record's own reference, or the populated site.
    public var siteID: String? {
        details?.siteManagementID ?? site?.id
    }

    /// The policy the employee is on: the record's own reference, or the populated policy.
    public var leavePolicyID: String? {
        details?.leavePolicyID ?? leavePolicy?.id
    }

    /// The nationality as the details screen shows it (Flutter `effectiveNationality`).
    public var nationalityName: String? {
        Self.filled(nationalityText)
            ?? Self.filled(nationalityCountry?.nationality)
            ?? Self.filled(nationalityCountry?.name)
    }

    /// The permanent address: the stored one, or the names of its location.
    public var permanentAddress: Address? {
        address ?? permanentLocation
    }

    /// The present address: the stored one, or the names of its location.
    public var presentAddress: Address? {
        details?.presentAddress ?? presentLocation
    }

    static func filled(_ text: String?) -> String? {
        guard let trimmed = text?.trimmingCharacters(in: .whitespacesAndNewlines), !trimmed.isEmpty else { return nil }
        return trimmed
    }
}

/// One page of employees.
public struct EmployeePage: Sendable, Hashable {
    public var employees: [Employee]
    public var total: Int?

    public init(employees: [Employee] = [], total: Int? = nil) {
        self.employees = employees
        self.total = total
    }
}

/// A category of employees, such as "Security Guard" (`guardType`).
public struct EmployeeType: Sendable, Hashable, Identifiable, Decodable {
    public var id: String
    public var title: String?
    /// 1 active, 2 inactive.
    public var isActive: Int?

    public init(id: String, title: String? = nil, isActive: Int? = nil) {
        self.id = id
        self.title = title
        self.isActive = isActive
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case title, isActive
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        guard let id = container.lenientID(.id) else {
            throw DecodingError.dataCorruptedError(forKey: .id, in: container, debugDescription: "A type needs an id.")
        }
        self.id = id
        title = container.lenientString(.title)
        isActive = container.lenientInt(.isActive)
    }

    public var isActiveStatus: Bool { isActive == 1 }

    /// The title without surrounding spaces; empty when there is none.
    public var displayTitle: String {
        title?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
    }
}

/// One page of employee types.
public struct EmployeeTypePage: Sendable, Hashable {
    public var types: [EmployeeType]
    public var total: Int?

    public init(types: [EmployeeType] = [], total: Int? = nil) {
        self.types = types
        self.total = total
    }
}

/// A site as the employee form offers it: a site that is switched off cannot take new
/// employees (`GET /site/site-list`).
public struct EmployeeSiteOption: Sendable, Hashable, Identifiable, Decodable {
    public var id: String
    public var name: String?
    public var email: String?
    /// 1 active, 2 inactive.
    public var isActive: Int?

    public init(id: String, name: String? = nil, email: String? = nil, isActive: Int? = nil) {
        self.id = id
        self.name = name
        self.email = email
        self.isActive = isActive
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case name, email, isActive
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        guard let id = container.lenientID(.id) else {
            throw DecodingError.dataCorruptedError(forKey: .id, in: container, debugDescription: "A site needs an id.")
        }
        self.id = id
        name = container.lenientString(.name)
        email = container.lenientString(.email)
        isActive = container.lenientInt(.isActive)
    }

    public var isActiveSite: Bool { isActive == 1 }

    /// "Name (email)", as the filter lists it.
    public var label: String { DirectoryLabel.nameWithEmail(name: name, email: email) }

    public var option: SiteOption { SiteOption(id: id, name: name, email: email) }
}

/// A leave policy of the company, as a choice (`GET
/// /company-leave-policy/company-get-leave-policies`).
public struct LeavePolicyOption: Sendable, Hashable, Identifiable, Decodable {
    public var id: String
    public var policyName: String?

    public init(id: String, policyName: String? = nil) {
        self.id = id
        self.policyName = policyName
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case policyName
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        guard let id = container.lenientID(.id) else {
            throw DecodingError.dataCorruptedError(forKey: .id, in: container, debugDescription: "A policy needs an id.")
        }
        self.id = id
        policyName = container.lenientString(.policyName)
    }
}

/// A state or a city of the country lists (`GET /countries/list-states`,
/// `GET /countries/list-cities`).
public struct PlaceOption: Sendable, Hashable, Identifiable, Decodable {
    public var id: String
    public var name: String?

    public init(id: String, name: String? = nil) {
        self.id = id
        self.name = name
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case name
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        guard let id = container.lenientID(.id) else {
            throw DecodingError.dataCorruptedError(forKey: .id, in: container, debugDescription: "A place needs an id.")
        }
        self.id = id
        name = container.lenientString(.name)
    }
}

/// Whether selfie reminders are on: the company's choice, and the sites that decide
/// otherwise (`GET /setting/selfie-reminder`).
public struct SelfieReminderSettings: Sendable, Hashable, Decodable {
    public var isEnabled: Bool
    /// Site id to the site's own choice.
    public var siteOverrides: [String: Bool]

    public init(isEnabled: Bool = false, siteOverrides: [String: Bool] = [:]) {
        self.isEnabled = isEnabled
        self.siteOverrides = siteOverrides
    }

    private enum CodingKeys: String, CodingKey {
        case companyDefaults, siteOverrides
    }

    private struct Defaults: Decodable, Sendable {
        let isEnabled: Bool?

        private enum CodingKeys: String, CodingKey {
            case selfieReminderEnabled
        }

        init(from decoder: any Decoder) throws {
            isEnabled = try decoder.container(keyedBy: CodingKeys.self).lenientBool(.selfieReminderEnabled)
        }
    }

    private struct Override: Decodable, Sendable {
        let siteID: String?
        let isEnabled: Bool?

        private enum CodingKeys: String, CodingKey {
            case siteId, selfieReminderEnabled
        }

        init(from decoder: any Decoder) throws {
            let container = try decoder.container(keyedBy: CodingKeys.self)
            siteID = container.lenientID(.siteId)
            isEnabled = container.lenientBool(.selfieReminderEnabled)
        }
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        isEnabled = container.lenient(Defaults.self, .companyDefaults)?.isEnabled ?? false
        var overrides: [String: Bool] = [:]
        for item in container.lenientList(of: Override.self, .siteOverrides) {
            // A site that leaves the choice to the company has no value of its own.
            if let siteID = item.siteID, let enabled = item.isEnabled {
                overrides[siteID] = enabled
            }
        }
        siteOverrides = overrides
    }

    /// Whether reminders are on at a site: the site's own choice wins over the company's.
    public func isEnabled(atSite siteID: String?) -> Bool {
        if let siteID, let own = siteOverrides[siteID] { return own }
        return isEnabled
    }
}

/// The company's attendance settings, as far as the employee form reads them
/// (`GET /setting/v2/get-setting`, which answers with the bare document).
public struct EmployeeFormDefaults: Sendable, Hashable, Decodable {
    /// Whether new employees may return assets from the app.
    public var assetReturnEnabled: Bool

    public init(assetReturnEnabled: Bool = false) {
        self.assetReturnEnabled = assetReturnEnabled
    }

    private enum CodingKeys: String, CodingKey {
        case guardAssetReturnEnabled
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        assetReturnEnabled = container.lenientBool(.guardAssetReturnEnabled) ?? false
    }
}
