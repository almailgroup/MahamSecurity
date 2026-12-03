import Foundation

/// Which employees to list (`GET /gaurd/guard-list`).
public struct EmployeeQuery: Sendable, Hashable {
    public var search: String?
    /// 1 active, 2 inactive; nil lists both.
    public var activeStatus: Int?
    /// A site supervisor never sends one: the server keeps them to their own sites.
    public var siteID: String?
    public var employeeTypeID: String?
    /// Only employees with a civil ID, passport or licence that has expired.
    public var expiredOnly: Bool

    public init(
        search: String? = nil,
        activeStatus: Int? = nil,
        siteID: String? = nil,
        employeeTypeID: String? = nil,
        expiredOnly: Bool = false
    ) {
        self.search = search
        self.activeStatus = activeStatus
        self.siteID = siteID
        self.employeeTypeID = employeeTypeID
        self.expiredOnly = expiredOnly
    }

    func parameters(page: Int, limit: Int) -> QueryParameters {
        var parameters: QueryParameters = ["isPermission": true, "page": page, "limit": limit]
        if let search, !search.isEmpty {
            parameters.set("search", search)
        }
        parameters.set("isActive", activeStatus)
        parameters.set("siteId", siteID)
        parameters.set("guardTypeId", employeeTypeID)
        if expiredOnly {
            parameters.set("isExpire", 1)
        }
        return parameters
    }
}

/// Which employee types to list (`GET /gaurd/get-guard-types`).
public struct EmployeeTypeQuery: Sendable, Hashable {
    public var search: String?
    /// 1 active, 2 inactive; nil lists both.
    public var activeStatus: Int?

    public init(search: String? = nil, activeStatus: Int? = nil) {
        self.search = search
        self.activeStatus = activeStatus
    }

    /// Page and limit 0 ask for every matching type, as the Flutter app does for its
    /// pickers.
    func parameters(page: Int, limit: Int) -> QueryParameters {
        var parameters: QueryParameters = ["isPermission": true, "page": page, "limit": limit]
        if let search, !search.isEmpty {
            parameters.set("search", search)
        }
        parameters.set("isActive", activeStatus)
        return parameters
    }
}

/// An address that is not the permanent one (`presentAddress`).
public struct EmployeePresentAddress: Sendable, Hashable {
    public var fullAddress: String
    public var country: String
    public var state: String
    public var city: String
    /// The ids of the names, empty when the name is not one of the lists'.
    public var countryID: String
    public var stateID: String?
    public var cityID: String?

    public init(
        fullAddress: String = "",
        country: String = "",
        state: String = "",
        city: String = "",
        countryID: String = "",
        stateID: String? = nil,
        cityID: String? = nil
    ) {
        self.fullAddress = fullAddress
        self.country = country
        self.state = state
        self.city = city
        self.countryID = countryID
        self.stateID = stateID
        self.cityID = cityID
    }
}

/// What the employee form sends (`POST /gaurd/add-guard`, `PUT /gaurd/update-guard`), in
/// the keys of the Flutter `GuardData`. Dates are `yyyy-MM-dd` in the company's zone.
public struct EmployeeDraft: Sendable, Hashable {
    public var name: String
    /// Empty when the employee signs in with a mobile number only.
    public var email: String
    /// `+965 55512345`, or empty.
    public var mobile: String
    /// Sent on create only.
    public var password: String?
    public var gender: Gender
    public var dateOfBirth: String
    public var height: String
    public var weight: String
    public var employeeTypeID: String
    public var joinDate: String
    /// The employee number (`guardNumber`). Left out, the server makes one.
    public var employeeNumber: String?
    public var address: String
    public var country: String
    /// Sent only when it is one of the country's states.
    public var state: String?
    public var city: String?
    public var countryID: String
    public var stateID: String?
    public var cityID: String?
    public var presentAddress: EmployeePresentAddress
    public var nationalityID: String
    public var civilID: String?
    public var civilIDExpiry: String?
    public var passportNumber: String?
    public var passportExpiry: String?
    public var drivingLicence: String?
    public var drivingLicenceExpiry: String?
    public var qualification: String?
    public var experience: Int?
    public var siteID: String
    public var leavePolicyID: String
    /// 0 Sunday to 6 Saturday.
    public var weekOffDays: [Int]
    public var assetReturnEnabled: Bool
    public var notes: String
    /// The stored path of a new picture; nil keeps the picture as it is.
    public var profileImage: String?
    public var newDocuments: [TaskFileUpload]
    /// The ids of stored documents to delete, on an update.
    public var removedDocumentIDs: [String]

    public init(
        name: String = "",
        email: String = "",
        mobile: String = "",
        password: String? = nil,
        gender: Gender = .male,
        dateOfBirth: String = "",
        height: String = "",
        weight: String = "",
        employeeTypeID: String = "",
        joinDate: String = "",
        employeeNumber: String? = nil,
        address: String = "",
        country: String = "",
        state: String? = nil,
        city: String? = nil,
        countryID: String = "",
        stateID: String? = nil,
        cityID: String? = nil,
        presentAddress: EmployeePresentAddress = EmployeePresentAddress(),
        nationalityID: String = "",
        civilID: String? = nil,
        civilIDExpiry: String? = nil,
        passportNumber: String? = nil,
        passportExpiry: String? = nil,
        drivingLicence: String? = nil,
        drivingLicenceExpiry: String? = nil,
        qualification: String? = nil,
        experience: Int? = nil,
        siteID: String = "",
        leavePolicyID: String = "",
        weekOffDays: [Int] = [],
        assetReturnEnabled: Bool = false,
        notes: String = "",
        profileImage: String? = nil,
        newDocuments: [TaskFileUpload] = [],
        removedDocumentIDs: [String] = []
    ) {
        self.name = name
        self.email = email
        self.mobile = mobile
        self.password = password
        self.gender = gender
        self.dateOfBirth = dateOfBirth
        self.height = height
        self.weight = weight
        self.employeeTypeID = employeeTypeID
        self.joinDate = joinDate
        self.employeeNumber = employeeNumber
        self.address = address
        self.country = country
        self.state = state
        self.city = city
        self.countryID = countryID
        self.stateID = stateID
        self.cityID = cityID
        self.presentAddress = presentAddress
        self.nationalityID = nationalityID
        self.civilID = civilID
        self.civilIDExpiry = civilIDExpiry
        self.passportNumber = passportNumber
        self.passportExpiry = passportExpiry
        self.drivingLicence = drivingLicence
        self.drivingLicenceExpiry = drivingLicenceExpiry
        self.qualification = qualification
        self.experience = experience
        self.siteID = siteID
        self.leavePolicyID = leavePolicyID
        self.weekOffDays = weekOffDays
        self.assetReturnEnabled = assetReturnEnabled
        self.notes = notes
        self.profileImage = profileImage
        self.newDocuments = newDocuments
        self.removedDocumentIDs = removedDocumentIDs
    }

    /// The request body. A change (`employeeID` set) sends null for a civil ID, passport or
    /// licence that was taken out, which is how the server clears one; a new employee
    /// leaves them out.
    func body(employeeID: String?) -> JSONValue {
        let isUpdate = employeeID != nil
        var object: [String: JSONValue] = [
            "name": .string(name),
            "email": .string(email),
            "mobile": .string(mobile),
            "gender": .string(gender.rawValue),
            "dateOfBirth": .string(dateOfBirth),
            "height": .string(height),
            "weight": .string(weight),
            "guardType": .string(employeeTypeID),
            "joinDate": .string(joinDate),
            "address": .string(address),
            "country": .string(country),
            "countryId": .string(countryID),
            "nationality": .string(nationalityID),
            "siteManagementId": .string(siteID),
            "leavePolicyId": .string(leavePolicyID),
            "weekOffDays": .array(weekOffDays.map { JSONValue.int($0) }),
            "assetReturnEnabled": .bool(assetReturnEnabled),
            "notes": .string(notes),
            "presentAddress": .object([
                "fullAddress": .string(presentAddress.fullAddress),
                "country": .string(presentAddress.country),
                "state": .string(presentAddress.state),
                "city": .string(presentAddress.city),
            ]),
            "presentAddressCountryId": .string(presentAddress.countryID),
        ]
        if let employeeID {
            object["guardId"] = .string(employeeID)
        } else if let password {
            object["password"] = .string(password)
        }
        Self.set(&object, "guardNumber", employeeNumber)
        Self.set(&object, "state", state)
        Self.set(&object, "city", city)
        Self.set(&object, "stateId", stateID)
        Self.set(&object, "cityId", cityID)
        Self.set(&object, "presentAddressStateId", presentAddress.stateID)
        Self.set(&object, "presentAddressCityId", presentAddress.cityID)
        Self.set(&object, "qualification", qualification)
        if let experience {
            object["experience"] = .int(experience)
        }
        Self.set(&object, "profileImage", profileImage)
        setIdentity(&object, number: ("civilId", civilID), expiry: ("civilIdExpiryDate", civilIDExpiry), clears: isUpdate)
        setIdentity(&object, number: ("passportNumber", passportNumber), expiry: ("passportExpiryDate", passportExpiry), clears: isUpdate)
        setIdentity(
            &object,
            number: ("drivingLicence", drivingLicence),
            expiry: ("drivingLicenceExpiryDate", drivingLicenceExpiry),
            clears: isUpdate
        )
        if !newDocuments.isEmpty {
            object["guardDocument"] = .array(newDocuments.map(\.json))
        }
        if isUpdate, !removedDocumentIDs.isEmpty {
            object["removeDocument"] = .array(removedDocumentIDs.map { JSONValue.string($0) })
        }
        return .object(object)
    }

    private static func set(_ object: inout [String: JSONValue], _ key: String, _ value: String?) {
        guard let value, !value.isEmpty else { return }
        object[key] = .string(value)
    }

    /// A number goes with its expiry; without the number the expiry is not sent.
    private func setIdentity(
        _ object: inout [String: JSONValue],
        number: (key: String, value: String?),
        expiry: (key: String, value: String?),
        clears: Bool
    ) {
        if let value = number.value, !value.isEmpty {
            object[number.key] = .string(value)
            if let date = expiry.value, !date.isEmpty {
                object[expiry.key] = .string(date)
            }
        } else if clears {
            object[number.key] = .null
            object[expiry.key] = .null
        }
    }
}

/// Whether an employee's leave policy may be changed now
/// (`GET /gaurd/{id}/leave-policy/can-change`). It may not while a leave waits for a
/// decision.
public struct LeavePolicyChangeCheck: Sendable, Hashable, Decodable {
    public var canChange: Bool
    /// The server's reason, a message key it does not translate.
    public var reason: String?

    public init(canChange: Bool, reason: String? = nil) {
        self.canChange = canChange
        self.reason = reason
    }

    private enum CodingKeys: String, CodingKey {
        case canChange, reason
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        canChange = container.lenientBool(.canChange) ?? false
        reason = container.lenientString(.reason)
    }
}

/// One leave type of a balance summary: what was given, taken and is left.
public struct LeaveSummaryItem: Sendable, Hashable, Decodable {
    public var leaveCode: String?
    public var leaveName: String?
    public var allocated: Double?
    public var taken: Double?
    public var remaining: Double?

    public init(leaveCode: String? = nil, leaveName: String? = nil, allocated: Double? = nil, taken: Double? = nil, remaining: Double? = nil) {
        self.leaveCode = leaveCode
        self.leaveName = leaveName
        self.allocated = allocated
        self.taken = taken
        self.remaining = remaining
    }

    private enum CodingKeys: String, CodingKey {
        case leaveCode, leaveName, allocated, taken, remaining
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        leaveCode = container.lenientString(.leaveCode)
        leaveName = container.lenientString(.leaveName)
        allocated = container.lenientDouble(.allocated)
        taken = container.lenientDouble(.taken)
        remaining = container.lenientDouble(.remaining)
    }
}

/// One leave type of the new policy, with the days it would give.
public struct LeavePolicyNewBalance: Sendable, Hashable, Decodable {
    public var leaveCode: String?
    public var leaveName: String?
    /// 1 paid, 0 or 2 unpaid.
    public var leaveType: Int?
    public var allocatedDays: Double?

    public init(leaveCode: String? = nil, leaveName: String? = nil, leaveType: Int? = nil, allocatedDays: Double? = nil) {
        self.leaveCode = leaveCode
        self.leaveName = leaveName
        self.leaveType = leaveType
        self.allocatedDays = allocatedDays
    }

    private enum CodingKeys: String, CodingKey {
        case leaveCode, leaveName, leaveType, allocatedDays
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        leaveCode = container.lenientString(.leaveCode)
        leaveName = container.lenientString(.leaveName)
        leaveType = container.lenientInt(.leaveType)
        allocatedDays = container.lenientDouble(.allocatedDays)
    }
}

/// What a change of leave policy would do (`PUT /gaurd/{id}/leave-policy/change`): the
/// current balances, and the allocations of the new policy.
public struct LeavePolicyChangePreview: Sendable, Hashable, Decodable {
    public var currentPolicyID: String?
    public var newPolicyID: String?
    public var newPolicyName: String?
    public var currentSummary: [LeaveSummaryItem]
    public var newSummary: [LeaveSummaryItem]
    public var newBalances: [LeavePolicyNewBalance]

    public init(
        currentPolicyID: String? = nil,
        newPolicyID: String? = nil,
        newPolicyName: String? = nil,
        currentSummary: [LeaveSummaryItem] = [],
        newSummary: [LeaveSummaryItem] = [],
        newBalances: [LeavePolicyNewBalance] = []
    ) {
        self.currentPolicyID = currentPolicyID
        self.newPolicyID = newPolicyID
        self.newPolicyName = newPolicyName
        self.currentSummary = currentSummary
        self.newSummary = newSummary
        self.newBalances = newBalances
    }

    private enum CodingKeys: String, CodingKey {
        case currentPolicyId, newPolicyId, newPolicyName, oldLeaveSummary, newLeaveSummary, newLeaveBalances
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        currentPolicyID = container.lenientID(.currentPolicyId)
        newPolicyID = container.lenientID(.newPolicyId)
        newPolicyName = container.lenientString(.newPolicyName)
        currentSummary = container.lenientList(of: LeaveSummaryItem.self, .oldLeaveSummary)
        newSummary = container.lenientList(of: LeaveSummaryItem.self, .newLeaveSummary)
        newBalances = container.lenientList(of: LeavePolicyNewBalance.self, .newLeaveBalances)
    }
}

/// The days the company gives a leave type of the new policy, as confirmed.
public struct LeaveBalanceOverride: Sendable, Hashable {
    public var leaveCode: String
    public var allocatedDays: Double

    public init(leaveCode: String, allocatedDays: Double) {
        self.leaveCode = leaveCode
        self.allocatedDays = allocatedDays
    }

    var json: JSONValue {
        let days: JSONValue = Int(exactly: allocatedDays).map { JSONValue.int($0) } ?? .double(allocatedDays)
        return ["leaveCode": .string(leaveCode), "allocatedDays": days]
    }
}
