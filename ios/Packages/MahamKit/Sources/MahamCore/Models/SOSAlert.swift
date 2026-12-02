import Foundation

/// A person as other records name them: who sent a notification, raised an alert or
/// approved a leave.
public struct PersonSummary: Sendable, Hashable, Decodable {
    public var id: String?
    public var name: String?
    public var profileImage: String?
    /// Nil when the record does not say; `.unknown` for a number the app does not know.
    public var accountType: AccountType?
    /// The employee type's name ("Supervisor", "Bodyguard"), where the server adds it.
    public var employeeTypeTitle: String?

    public init(
        id: String? = nil,
        name: String? = nil,
        profileImage: String? = nil,
        accountType: AccountType? = nil,
        employeeTypeTitle: String? = nil
    ) {
        self.id = id
        self.name = name
        self.profileImage = profileImage
        self.accountType = accountType
        self.employeeTypeTitle = employeeTypeTitle
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case name, profileImage, userType, guardTypeTitle
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = container.lenientID(.id)
        name = container.lenientString(.name)
        profileImage = container.lenientString(.profileImage)
        accountType = container.lenientInt(.userType).map { AccountType(serverValue: $0) }
        employeeTypeTitle = container.lenientString(.guardTypeTitle)
    }
}

/// Where an SOS alert was raised. The server stores `location.coordinates` as
/// `[latitude, longitude]`, the reverse of every other position it keeps.
public struct SOSPosition: Sendable, Hashable {
    public var latitude: Double
    public var longitude: Double

    public init(latitude: Double, longitude: Double) {
        self.latitude = latitude
        self.longitude = longitude
    }

    /// `29.37590, 47.97740`, as the Flutter app writes a position that has no address.
    public var text: String {
        String(format: "%.5f, %.5f", latitude, longitude)
    }
}

/// One answer to an SOS alert.
public struct SOSReply: Sendable, Hashable, Decodable {
    public var id: String?
    public var userID: String?
    public var message: String?
    public var createdAt: Date?
    public var user: PersonSummary?

    public init(
        id: String? = nil,
        userID: String? = nil,
        message: String? = nil,
        createdAt: Date? = nil,
        user: PersonSummary? = nil
    ) {
        self.id = id
        self.userID = userID
        self.message = message
        self.createdAt = createdAt
        self.user = user
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case userId, message, createdAt, user
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = container.lenientID(.id)
        userID = container.lenientID(.userId)
        message = container.lenientString(.message)
        createdAt = container.lenientDate(.createdAt)
        user = container.lenient(PersonSummary.self, .user)
    }
}

/// An SOS alert: as the socket delivers it (`getActiveSosAlerts`, `sosAlert`), as a row of
/// the history (`GET /sos/history`) and in full (`GET /sos/details/{id}`), with its answers.
public struct SOSAlert: Sendable, Hashable, Decodable, Identifiable {
    public var id: String
    public var message: String?
    public var address: Address?
    public var alertTime: Date?
    public var createdAt: Date?
    public var sender: PersonSummary?
    /// Nil when the alert carries no position, or the `[0, 0]` the server stores for none.
    public var position: SOSPosition?
    /// Oldest first, as the server keeps them.
    public var replies: [SOSReply]

    public init(
        id: String,
        message: String? = nil,
        address: Address? = nil,
        alertTime: Date? = nil,
        createdAt: Date? = nil,
        sender: PersonSummary? = nil,
        position: SOSPosition? = nil,
        replies: [SOSReply] = []
    ) {
        self.id = id
        self.message = message
        self.address = address
        self.alertTime = alertTime
        self.createdAt = createdAt
        self.sender = sender
        self.position = position
        self.replies = replies
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case message, address, alertTime, createdAt, sender, location, responses
    }

    private enum LocationKeys: String, CodingKey {
        case coordinates
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        guard let id = container.lenientID(.id)?.trimmingCharacters(in: .whitespacesAndNewlines), !id.isEmpty else {
            throw DecodingError.dataCorruptedError(
                forKey: .id,
                in: container,
                debugDescription: "An alert needs an id."
            )
        }
        self.id = id
        message = container.lenientString(.message)
        address = container.lenient(Address.self, .address)
        alertTime = container.lenientDate(.alertTime)
        createdAt = container.lenientDate(.createdAt)
        sender = container.lenient(PersonSummary.self, .sender)
        replies = container.lenientList(of: SOSReply.self, .responses)
        position = Self.position(in: container)
    }

    private static func position(in container: KeyedDecodingContainer<CodingKeys>) -> SOSPosition? {
        guard let location = try? container.nestedContainer(keyedBy: LocationKeys.self, forKey: .location) else {
            return nil
        }
        let coordinates = location.lenientList(of: FlexibleDouble.self, .coordinates).map(\.value)
        guard coordinates.count >= 2, coordinates[0] != 0 || coordinates[1] != 0 else { return nil }
        return SOSPosition(latitude: coordinates[0], longitude: coordinates[1])
    }

    /// When the alert was raised, for its age and its place in the list. The server's
    /// `alertTime` holds only the day, so the creation time comes first.
    public var raisedAt: Date? { createdAt ?? alertTime }
}

/// What a guard or a site supervisor sends with an SOS (`POST /sos/send-alert`): where they
/// are and an optional note. Parts of the address that are unknown are left out.
public struct SOSAlertDraft: Sendable, Hashable {
    public var position: SOSPosition
    public var fullAddress: String
    public var street: String
    public var city: String
    public var state: String
    public var country: String
    public var zipCode: String
    public var message: String

    public init(
        position: SOSPosition,
        fullAddress: String = "",
        street: String = "",
        city: String = "",
        state: String = "",
        country: String = "",
        zipCode: String = "",
        message: String = ""
    ) {
        self.position = position
        self.fullAddress = fullAddress
        self.street = street
        self.city = city
        self.state = state
        self.country = country
        self.zipCode = zipCode
        self.message = message
    }

    /// The Flutter request leaves out every unknown part and an empty message; the
    /// address itself is always sent, so the server can say it is missing.
    var body: JSONValue {
        var object: [String: JSONValue] = [
            "address": .string(fullAddress),
            "coordinates": .array([.double(position.latitude), .double(position.longitude)]),
        ]
        let optional: [(String, String)] = [
            ("street", street), ("city", city), ("state", state), ("country", country),
            ("zipcode", zipCode), ("message", message),
        ]
        for (key, value) in optional where !value.isEmpty {
            object[key] = .string(value)
        }
        return .object(object)
    }
}

/// One page of the SOS history.
public struct SOSHistoryPage: Sendable, Hashable {
    public var alerts: [SOSAlert]
    /// The size of the whole list (`meta.total`).
    public var total: Int?

    public init(alerts: [SOSAlert] = [], total: Int? = nil) {
        self.alerts = alerts
        self.total = total
    }
}
