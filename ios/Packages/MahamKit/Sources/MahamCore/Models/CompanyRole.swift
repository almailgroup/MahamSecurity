import Foundation

/// A named set of permissions of the company (`GET /role/list`), given to its staff
/// accounts. Its status is `status`, not `isActive` as elsewhere.
public struct CompanyRole: Sendable, Hashable, Identifiable, Decodable {
    public var id: String
    public var roleName: String?
    /// 1 active, 2 inactive.
    public var status: Int?

    public init(id: String, roleName: String? = nil, status: Int? = nil) {
        self.id = id
        self.roleName = roleName
        self.status = status
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case roleName, status
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        guard let id = container.lenientID(.id) else {
            throw DecodingError.dataCorruptedError(forKey: .id, in: container, debugDescription: "A role needs an id.")
        }
        self.id = id
        roleName = container.lenientString(.roleName)
        status = container.lenientInt(.status)
    }

    public var isActiveStatus: Bool { status == 1 }
}

/// One page of roles.
public struct CompanyRolePage: Sendable, Hashable {
    public var roles: [CompanyRole]
    public var total: Int?

    public init(roles: [CompanyRole] = [], total: Int? = nil) {
        self.roles = roles
        self.total = total
    }
}

/// Which roles to list (`GET /role/list`).
public struct CompanyRoleQuery: Sendable, Hashable {
    public var search: String?
    /// 1 active, 2 inactive; nil lists both. Sent as `status`.
    public var status: Int?

    public init(search: String? = nil, status: Int? = nil) {
        self.search = search
        self.status = status
    }

    func parameters(page: Int, limit: Int) -> QueryParameters {
        // `isPermission` is always sent, as the Flutter client does.
        var parameters: QueryParameters = ["isPermission": true, "page": page, "limit": limit]
        if let search, !search.isEmpty {
            parameters.set("search", search)
        }
        parameters.set("status", status)
        return parameters
    }
}

/// A role with the ids of its permissions (`allPermission` of `GET /role/details`). A role
/// the server cannot find comes back with an empty list in its place, read as no permissions.
public struct CompanyRoleDetails: Sendable, Hashable, Decodable {
    public var roleName: String?
    public var status: Int?
    public var permissionIDs: [String]

    public init(roleName: String? = nil, status: Int? = nil, permissionIDs: [String] = []) {
        self.roleName = roleName
        self.status = status
        self.permissionIDs = permissionIDs
    }

    private enum CodingKeys: String, CodingKey {
        case allPermission
    }

    private enum RoleKeys: String, CodingKey {
        case roleName, status, permissions
    }

    private struct PermissionReference: Decodable, Sendable {
        let id: String

        private enum CodingKeys: String, CodingKey {
            case id = "_id"
        }

        init(from decoder: any Decoder) throws {
            let container = try decoder.container(keyedBy: CodingKeys.self)
            guard let id = container.lenientID(.id) else {
                throw DecodingError.dataCorruptedError(forKey: .id, in: container, debugDescription: "A permission needs an id.")
            }
            self.id = id
        }
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        guard let role = try? container.nestedContainer(keyedBy: RoleKeys.self, forKey: .allPermission) else {
            self.init()
            return
        }
        self.init(
            roleName: role.lenientString(.roleName),
            status: role.lenientInt(.status),
            permissionIDs: role.lenientList(of: PermissionReference.self, .permissions).map(\.id)
        )
    }
}

/// One permission a role can hold, as `GET /permission/list` offers it.
public struct PermissionChoice: Sendable, Hashable, Identifiable, Decodable {
    public var id: String
    /// The name shown on the form, in the language of the request.
    public var showName: String
    /// The key the app checks, such as `employee_list`.
    public var permissionName: String?

    public init(id: String, showName: String, permissionName: String? = nil) {
        self.id = id
        self.showName = showName
        self.permissionName = permissionName
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case showName, permissionName
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        guard let id = container.lenientID(.id) else {
            throw DecodingError.dataCorruptedError(forKey: .id, in: container, debugDescription: "A permission needs an id.")
        }
        self.id = id
        permissionName = container.lenientString(.permissionName)
        showName = container.lenientString(.showName) ?? permissionName ?? ""
    }
}

/// The permissions of one module, under the module's name in the request's language.
public struct PermissionGroup: Sendable, Hashable, Identifiable {
    public var name: String
    public var permissions: [PermissionChoice]

    public init(name: String, permissions: [PermissionChoice]) {
        self.name = name
        self.permissions = permissions
    }

    public var id: String { name }
}

/// Everything a role can hold (`GET /permission/list`): an object with one member per
/// module name, each a list of permissions.
///
/// The server builds the object in the order the permissions are stored, which a JSON
/// decoder does not keep. The permissions are stored in the order they were created, which
/// their ids record, so the modules are put back in the order of their oldest permission.
public struct PermissionCatalog: Sendable, Hashable, Decodable {
    public var groups: [PermissionGroup]

    public init(groups: [PermissionGroup] = []) {
        self.groups = groups
    }

    public init(from decoder: any Decoder) throws {
        guard let container = try? decoder.container(keyedBy: AnyKey.self) else {
            groups = []
            return
        }
        let groups = container.allKeys.compactMap { (key: AnyKey) -> PermissionGroup? in
            let permissions = container.lenientList(of: PermissionChoice.self, key)
            guard !permissions.isEmpty else { return nil }
            return PermissionGroup(name: key.stringValue, permissions: permissions)
        }
        self.groups = Self.inCreationOrder(groups)
    }

    /// Sorts modules by their oldest permission. A Mongo id starts with its creation time in
    /// hexadecimal, so ids of equal length compare in creation order as text.
    static func inCreationOrder(_ groups: [PermissionGroup]) -> [PermissionGroup] {
        func oldest(_ group: PermissionGroup) -> String {
            group.permissions.map(\.id).min { Self.precedes($0, $1) } ?? ""
        }
        return groups.sorted { (first: PermissionGroup, second: PermissionGroup) -> Bool in
            let left = oldest(first)
            let right = oldest(second)
            if left == right { return first.name < second.name }
            return Self.precedes(left, right)
        }
    }

    private static func precedes(_ first: String, _ second: String) -> Bool {
        if first.count != second.count { return first.count < second.count }
        return first.lowercased() < second.lowercased()
    }

    /// Every permission id, module by module.
    public var allIDs: [String] {
        groups.flatMap { $0.permissions.map(\.id) }
    }
}

/// A staff account of the company (`GET /role/get-sub-admin`). The Flutter app and the
/// server call these "supervisors" or "sub admins"; they are not site supervisors.
public struct StaffMember: Sendable, Hashable, Identifiable, Decodable {
    public var id: String
    public var name: String?
    public var email: String?
    /// `+<dial code> <number>`.
    public var mobile: String?
    public var profileImage: String?
    /// 1 active, 2 inactive.
    public var isActive: Int?
    public var roleID: String?
    public var roleName: String?

    public init(
        id: String,
        name: String? = nil,
        email: String? = nil,
        mobile: String? = nil,
        profileImage: String? = nil,
        isActive: Int? = nil,
        roleID: String? = nil,
        roleName: String? = nil
    ) {
        self.id = id
        self.name = name
        self.email = email
        self.mobile = mobile
        self.profileImage = profileImage
        self.isActive = isActive
        self.roleID = roleID
        self.roleName = roleName
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case name, email, mobile, profileImage, isActive, roleId
    }

    private enum RoleKeys: String, CodingKey {
        case id = "_id"
        case roleName
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        guard let id = container.lenientID(.id) else {
            throw DecodingError.dataCorruptedError(forKey: .id, in: container, debugDescription: "A staff account needs an id.")
        }
        self.id = id
        name = container.lenientString(.name)
        email = container.lenientString(.email)
        mobile = container.lenientString(.mobile)
        profileImage = container.lenientString(.profileImage)
        isActive = container.lenientInt(.isActive)
        // The role arrives populated with its name, or as its id alone.
        if let role = try? container.nestedContainer(keyedBy: RoleKeys.self, forKey: .roleId) {
            roleID = role.lenientID(.id)
            roleName = role.lenientString(.roleName)
        } else {
            roleID = container.lenientID(.roleId)
            roleName = nil
        }
    }

    public var isActiveStatus: Bool { isActive == 1 }
}

/// One page of staff accounts.
public struct StaffPage: Sendable, Hashable {
    public var members: [StaffMember]
    public var total: Int?

    public init(members: [StaffMember] = [], total: Int? = nil) {
        self.members = members
        self.total = total
    }
}

/// Which staff accounts to list (`GET /role/get-sub-admin`).
public struct StaffQuery: Sendable, Hashable {
    public var search: String?
    /// 1 active, 2 inactive; nil lists both.
    public var activeStatus: Int?

    public init(search: String? = nil, activeStatus: Int? = nil) {
        self.search = search
        self.activeStatus = activeStatus
    }

    func parameters(page: Int, limit: Int) -> QueryParameters {
        var parameters: QueryParameters = ["page": page, "limit": limit]
        if let search, !search.isEmpty {
            parameters.set("search", search)
        }
        parameters.set("isActive", activeStatus)
        return parameters
    }
}

/// What the staff form sends (Flutter `SupervisorRequest`).
public struct StaffDraft: Sendable, Hashable {
    public var name: String
    public var email: String
    /// `+<dial code> <number>`.
    public var mobile: String
    /// Only for a new account.
    public var password: String?
    public var roleID: String

    public init(name: String, email: String, mobile: String, password: String? = nil, roleID: String) {
        self.name = name
        self.email = email
        self.mobile = mobile
        self.password = password
        self.roleID = roleID
    }

    func body(staffID: String?) -> JSONValue {
        var body: [String: JSONValue] = [
            "name": .string(name),
            "email": .string(email),
            "mobile": .string(mobile),
            "roleId": .string(roleID),
        ]
        if let staffID { body["id"] = .string(staffID) }
        if let password { body["password"] = .string(password) }
        return .object(body)
    }
}
