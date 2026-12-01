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

/// An SOS alert as the socket delivers it (`getActiveSosAlerts`, `sosAlert`).
public struct SOSAlert: Sendable, Hashable, Decodable, Identifiable {
    public var id: String
    public var message: String?
    public var address: Address?
    public var alertTime: Date?
    public var createdAt: Date?
    public var sender: PersonSummary?

    public init(
        id: String,
        message: String? = nil,
        address: Address? = nil,
        alertTime: Date? = nil,
        createdAt: Date? = nil,
        sender: PersonSummary? = nil
    ) {
        self.id = id
        self.message = message
        self.address = address
        self.alertTime = alertTime
        self.createdAt = createdAt
        self.sender = sender
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case message, address, alertTime, createdAt, sender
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
    }

    /// When the alert was raised, for its age and its place in the list.
    public var raisedAt: Date? { createdAt ?? alertTime }
}
