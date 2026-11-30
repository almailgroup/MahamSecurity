import Foundation

/// A postal address as stored on a user, a company or an employee record.
public struct Address: Sendable, Equatable, Codable {
    public var fullAddress: String?
    public var displayAddress: String?
    public var country: String?
    public var state: String?
    public var city: String?
    public var street: String?
    public var zipCode: String?

    public init(
        fullAddress: String? = nil,
        displayAddress: String? = nil,
        country: String? = nil,
        state: String? = nil,
        city: String? = nil,
        street: String? = nil,
        zipCode: String? = nil
    ) {
        self.fullAddress = fullAddress
        self.displayAddress = displayAddress
        self.country = country
        self.state = state
        self.city = city
        self.street = street
        self.zipCode = zipCode
    }

    private enum CodingKeys: String, CodingKey {
        case fullAddress, displayAddress, country, state, city, street, zipCode
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        fullAddress = container.lenientString(.fullAddress)
        displayAddress = container.lenientString(.displayAddress)
        country = container.lenientString(.country)
        state = container.lenientString(.state)
        city = container.lenientString(.city)
        street = container.lenientString(.street)
        zipCode = container.lenientString(.zipCode)
    }
}

/// A GeoJSON point: `{ "type": "Point", "coordinates": [longitude, latitude] }`.
/// A record without a position holds `[0, 0]`.
public struct GeoPoint: Sendable, Equatable, Codable {
    public var longitude: Double
    public var latitude: Double

    public init(longitude: Double, latitude: Double) {
        self.longitude = longitude
        self.latitude = latitude
    }

    /// False for the `[0, 0]` the server stores when no position was ever set.
    public var isSet: Bool { longitude != 0 || latitude != 0 }

    private enum CodingKeys: String, CodingKey {
        case type, coordinates
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        let coordinates = container.lenientList(of: FlexibleDouble.self, .coordinates)
        guard coordinates.count >= 2 else {
            throw DecodingError.dataCorruptedError(
                forKey: .coordinates,
                in: container,
                debugDescription: "A point needs a longitude and a latitude."
            )
        }
        longitude = coordinates[0].value
        latitude = coordinates[1].value
    }

    public func encode(to encoder: any Encoder) throws {
        var container = encoder.container(keyedBy: CodingKeys.self)
        try container.encode("Point", forKey: .type)
        try container.encode([longitude, latitude], forKey: .coordinates)
    }
}

/// The month an employee's most recent salary record belongs to (`lastSalary` on a profile).
public struct SalaryPeriod: Sendable, Equatable, Codable {
    public var id: String?
    public var month: Int?
    public var year: Int?

    public init(id: String? = nil, month: Int? = nil, year: Int? = nil) {
        self.id = id
        self.month = month
        self.year = year
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case month, year
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = container.lenientID(.id)
        month = container.lenientInt(.month)
        year = container.lenientInt(.year)
    }
}
