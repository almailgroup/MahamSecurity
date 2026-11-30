import Foundation

/// The permission keys of the signed-in user's role, as `GET /role/permission-list` returns
/// them. Keys are kept as the server spells them, including ones this app version has no
/// `PermissionKey` for.
public struct PermissionSet: Sendable, Hashable, Codable {
    public let keys: Set<String>

    public static let empty = PermissionSet(keys: [])

    /// Entries are trimmed and empty ones dropped, as the Flutter app does before storing them.
    public init<Keys: Sequence>(keys: Keys) where Keys.Element == String {
        self.keys = Set(keys.map(TextRules.trim).filter { !$0.isEmpty })
    }

    public init(_ keys: [PermissionKey]) {
        self.init(keys: keys.map(\.rawValue))
    }

    public var isEmpty: Bool { keys.isEmpty }

    public func contains(_ key: PermissionKey) -> Bool {
        keys.contains(key.rawValue)
    }

    public func contains(rawKey: String) -> Bool {
        keys.contains(rawKey)
    }

    /// Reads a list of keys. Anything in it that is not text or a number is skipped, and a
    /// value that is not a list reads as no permissions.
    public init(from decoder: any Decoder) throws {
        let list = try LossyList<FlexibleString>(from: decoder)
        self.init(keys: list.elements.map(\.value))
    }

    /// Written as a sorted list, so that a cached copy is stable.
    public func encode(to encoder: any Encoder) throws {
        var container = encoder.singleValueContainer()
        try container.encode(keys.sorted())
    }
}

/// The one rule every permission check in the app reduces to: only a Company role is limited
/// by its role's keys; every other account type is allowed by type alone.
public struct AccessControl: Sendable, Hashable {
    public let accountType: AccountType
    public let permissions: PermissionSet

    public init(accountType: AccountType, permissions: PermissionSet = .empty) {
        self.accountType = accountType
        self.permissions = permissions
    }

    public func allows(_ key: PermissionKey) -> Bool {
        !accountType.isLimitedByPermissions || permissions.contains(key)
    }

    /// True when at least one of the keys is allowed. An empty list allows nothing for a
    /// Company role.
    public func allowsAny(of keys: [PermissionKey]) -> Bool {
        !accountType.isLimitedByPermissions || keys.contains { permissions.contains($0) }
    }

    public func allowsAll(of keys: [PermissionKey]) -> Bool {
        !accountType.isLimitedByPermissions || keys.allSatisfy { permissions.contains($0) }
    }
}
