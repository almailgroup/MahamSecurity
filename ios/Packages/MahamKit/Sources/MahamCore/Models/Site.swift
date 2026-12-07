import Foundation

/// A site of the company: a site management account, as the site list
/// (`GET /site/site-list`) and `GET /site/get-site` send it.
public struct Site: Sendable, Hashable, Identifiable, Decodable {
    public var id: String
    public var name: String?
    public var email: String?
    /// `+965 55512345`.
    public var mobile: String?
    public var profileImage: String?
    /// 1 active, 2 inactive.
    public var isActive: Int?
    public var address: Address?
    /// Where the site is. The server keeps `[0, 0]` for a site that never had a position.
    public var location: GeoPoint?
    /// How far from the site a check-in is accepted, in kilometres.
    public var allowedRadius: Double?
    /// `get-site` only: the list leaves the ids out.
    public var countryID: String?
    public var stateID: String?
    public var cityID: String?
    /// The secret the site's check-in QR code carries. Only `get-site` sends it, and only to
    /// the owner and to staff with `site_qr`.
    public var qrKey: String?
    public var qrGeneratedAt: Date?
    public var createdAt: Date?
    public var updatedAt: Date?

    public init(
        id: String,
        name: String? = nil,
        email: String? = nil,
        mobile: String? = nil,
        profileImage: String? = nil,
        isActive: Int? = nil,
        address: Address? = nil,
        location: GeoPoint? = nil,
        allowedRadius: Double? = nil,
        countryID: String? = nil,
        stateID: String? = nil,
        cityID: String? = nil,
        qrKey: String? = nil,
        qrGeneratedAt: Date? = nil,
        createdAt: Date? = nil,
        updatedAt: Date? = nil
    ) {
        self.id = id
        self.name = name
        self.email = email
        self.mobile = mobile
        self.profileImage = profileImage
        self.isActive = isActive
        self.address = address
        self.location = location
        self.allowedRadius = allowedRadius
        self.countryID = countryID
        self.stateID = stateID
        self.cityID = cityID
        self.qrKey = qrKey
        self.qrGeneratedAt = qrGeneratedAt
        self.createdAt = createdAt
        self.updatedAt = updatedAt
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case name, email, mobile, profileImage, isActive, address, location, allowedRadius
        case countryID = "countryId"
        case stateID = "stateId"
        case cityID = "cityId"
        case qrKey, qrGeneratedAt, createdAt, updatedAt
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        guard let id = container.lenientID(.id) else {
            throw DecodingError.dataCorruptedError(forKey: .id, in: container, debugDescription: "A site needs an id.")
        }
        self.id = id
        name = container.lenientString(.name)
        email = container.lenientString(.email)
        mobile = container.lenientString(.mobile)
        profileImage = container.lenientString(.profileImage)
        isActive = container.lenientInt(.isActive)
        address = container.lenient(Address.self, .address)
        location = container.lenient(GeoPoint.self, .location)
        allowedRadius = container.lenientDouble(.allowedRadius)
        countryID = container.lenientID(.countryID)
        stateID = container.lenientID(.stateID)
        cityID = container.lenientID(.cityID)
        qrKey = container.lenientString(.qrKey)
        qrGeneratedAt = container.lenientDate(.qrGeneratedAt)
        createdAt = container.lenientDate(.createdAt)
        updatedAt = container.lenientDate(.updatedAt)
    }

    public var isActiveStatus: Bool { isActive == 1 }

    /// The site as the lists of other features take it.
    public var option: SiteOption { SiteOption(id: id, name: name, email: email) }

    /// The position, unless the record holds the server's empty `[0, 0]`.
    public var position: GeoPoint? {
        guard let location, location.isSet else { return nil }
        return location
    }
}

/// One page of sites.
public struct SitePage: Sendable, Hashable {
    public var sites: [Site]
    public var total: Int?

    public init(sites: [Site] = [], total: Int? = nil) {
        self.sites = sites
        self.total = total
    }
}

/// Which sites to list (`GET /site/site-list?isPermission=true`).
public struct SiteQuery: Sendable, Hashable {
    public var search: String?
    /// 1 active, 2 inactive; nil lists both.
    public var activeStatus: Int?

    public init(search: String? = nil, activeStatus: Int? = nil) {
        self.search = search
        self.activeStatus = activeStatus
    }

    func parameters(page: Int, limit: Int) -> QueryParameters {
        var parameters: QueryParameters = ["isPermission": true, "page": page, "limit": limit]
        if let search, !search.isEmpty {
            parameters.set("search", search)
        }
        parameters.set("isActive", activeStatus)
        return parameters
    }
}

/// What the site form sends (`POST /site/add-site`, `PUT /site/update-site`), in the keys
/// of the Flutter `AddSiteRequest`.
public struct SiteDraft: Sendable, Hashable {
    public var name: String
    public var email: String
    /// `+965 55512345`.
    public var mobile: String
    /// Sent on create only.
    public var password: String?
    /// The address line typed on the form.
    public var address: String
    public var country: String
    /// Sent only when it is one of the country's states.
    public var state: String?
    public var city: String?
    public var countryID: String
    public var stateID: String?
    public var cityID: String?
    public var latitude: Double
    public var longitude: Double
    /// The address of the chosen position, as the map found it.
    public var displayAddress: String
    /// Kilometres.
    public var allowedRadius: Double

    public init(
        name: String = "",
        email: String = "",
        mobile: String = "",
        password: String? = nil,
        address: String = "",
        country: String = "",
        state: String? = nil,
        city: String? = nil,
        countryID: String = "",
        stateID: String? = nil,
        cityID: String? = nil,
        latitude: Double = 0,
        longitude: Double = 0,
        displayAddress: String = "",
        allowedRadius: Double = 0
    ) {
        self.name = name
        self.email = email
        self.mobile = mobile
        self.password = password
        self.address = address
        self.country = country
        self.state = state
        self.city = city
        self.countryID = countryID
        self.stateID = stateID
        self.cityID = cityID
        self.latitude = latitude
        self.longitude = longitude
        self.displayAddress = displayAddress
        self.allowedRadius = allowedRadius
    }

    /// The request body. A change names the site and never sends a password.
    func body(siteID: String?) -> JSONValue {
        var object: [String: JSONValue] = [
            "name": .string(name),
            "email": .string(email),
            "mobile": .string(mobile),
            "address": .string(address),
            "country": .string(country),
            "countryId": .string(countryID),
            "latitude": .double(latitude),
            "longitude": .double(longitude),
            "displayAddress": .string(displayAddress),
            "allowedRadius": .double(allowedRadius),
        ]
        if let siteID {
            object["siteId"] = .string(siteID)
        } else if let password {
            object["password"] = .string(password)
        }
        Self.set(&object, "state", state)
        Self.set(&object, "city", city)
        Self.set(&object, "stateId", stateID)
        Self.set(&object, "cityId", cityID)
        return .object(object)
    }

    private static func set(_ object: inout [String: JSONValue], _ key: String, _ value: String?) {
        guard let value, !value.isEmpty else { return }
        object[key] = .string(value)
    }
}

/// A site's check-in QR code (`POST /site/regenerate-qr`, or the QR fields of
/// `GET /site/get-site`).
public struct SiteQRCode: Sendable, Hashable, Decodable {
    public var key: String?
    public var generatedAt: Date?

    public init(key: String? = nil, generatedAt: Date? = nil) {
        self.key = key
        self.generatedAt = generatedAt
    }

    private enum CodingKeys: String, CodingKey {
        case qrKey, generatedAt
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        key = container.lenientString(.qrKey)
        generatedAt = container.lenientDate(.generatedAt)
    }

    /// A check-in code is `<site part>.<signature>`; anything else, such as a bare site id,
    /// is refused at check-in and is not drawn (Flutter `_isScannableQrKey`).
    public var isScannable: Bool {
        guard let key else { return false }
        let parts = key.split(separator: ".", omittingEmptySubsequences: false)
        return parts.count == 2 && !parts[0].isEmpty && !parts[1].isEmpty
    }
}
