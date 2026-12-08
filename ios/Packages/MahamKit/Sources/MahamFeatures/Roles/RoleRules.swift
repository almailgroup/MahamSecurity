import Foundation
import Observation
import MahamCore

/// Who may do what with roles and staff accounts. The keys are the Flutter app's
/// (`role_permission_view.dart`, `role_list_view.dart`, `supervisor_list_view.dart`); the
/// server (`roleRoutes.ts`) asks the list key on top of each action's key.
public enum RoleRules {
    /// "Role & Permission" itself: either list is enough.
    public static let hub = AccessRule.company(.any([.supervisorRoleList, .supervisorList]))

    public static let roleList = AccessRule.company(.key(.supervisorRoleList))
    /// The add button: the list key and the add key.
    public static let roleAdd = AccessRule.company(.all([.supervisorRoleList, .supervisorRoleAdd]))
    /// The add form itself (Flutter `PermissionGuard`).
    public static let roleAddForm = AccessRule.company(.key(.supervisorRoleAdd))
    /// Edit, the edit form and the status switch.
    public static let roleUpdate = AccessRule.company(.key(.supervisorRoleUpdate))
    public static let roleDelete = AccessRule.company(.key(.supervisorRoleDelete))

    public static let staffList = AccessRule.company(.key(.supervisorList))
    /// The add button: the add key and the list key.
    public static let staffAdd = AccessRule.company(.all([.supervisorList, .supervisorAdd]))
    public static let staffAddForm = AccessRule.company(.key(.supervisorAdd))
    /// Edit, the edit form, and the status switch, which the server refuses without it.
    public static let staffUpdate = AccessRule.company(.key(.supervisorUpdate))
    public static let staffDelete = AccessRule.company(.key(.supervisorDelete))
    public static let staffChangePassword = AccessRule.company(.key(.supervisorSupervisorChangesPassword))

    /// The role name as the Flutter form checks it once typed (`ExtraInput.dirty`).
    public nonisolated static let roleNameRule = ExtraInputRule()
}

/// What the role form is opened for (Flutter `AddRoleArgs`).
public enum RoleFormArguments: Sendable, Hashable {
    case add
    case edit(CompanyRole)

    public var isEditing: Bool {
        if case .edit = self { return true }
        return false
    }
}

/// What the staff form is opened for. A change starts from the list's row, as the Flutter
/// form does.
public enum StaffFormArguments: Sendable, Hashable {
    case add
    case edit(StaffMember)

    public var isEditing: Bool {
        if case .edit = self { return true }
        return false
    }
}

/// One row of "Role & Permission".
public struct RoleHubEntry: Sendable, Hashable, Identifiable {
    public let id: String
    public let title: LKey
    public let route: Route
}

/// "Role & Permission" (Flutter `RolePermissionView`): the staff list and the role list,
/// each shown to whoever may open it.
public enum RolePermissionHub {
    public static func entries(for access: AccessControl) -> [RoleHubEntry] {
        var entries: [RoleHubEntry] = []
        if access.allows(RoleRules.staffList) {
            entries.append(RoleHubEntry(id: "supervisor-list", title: .supervisorList, route: .staffList))
        }
        if access.allows(RoleRules.roleList) {
            entries.append(RoleHubEntry(id: "role-list", title: .roleList, route: .roleList))
        }
        return entries
    }
}

/// Tells the role and staff lists that a role or an account was saved above them.
@MainActor
@Observable
public final class RoleChangeLog {
    public private(set) var revision = 0

    public init() {}

    public func recordChange() {
        revision += 1
    }
}
