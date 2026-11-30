import Foundation
import MahamCore

/// Which permission keys a Company role needs for a screen or an action. Every other
/// account type passes any requirement: the owner, site supervisors and guards are never
/// checked against permissions, on the client or on the server.
public enum PermissionRequirement: Sendable, Hashable {
    /// Nothing is required.
    case none
    case key(PermissionKey)
    /// One of the keys is enough. An empty list requires nothing, as in the Flutter guard.
    case any([PermissionKey])
    /// Every key is needed, for example the list key and the add key for an add button.
    case all([PermissionKey])
}

/// Who a screen, a menu row or an action exists for: the account types that get it at all,
/// and what a Company role among them needs on top.
public struct AccessRule: Sendable, Hashable {
    public let accountTypes: Set<AccountType>
    public let requirement: PermissionRequirement

    public init(accountTypes: Set<AccountType>, requirement: PermissionRequirement = .none) {
        self.accountTypes = accountTypes
        self.requirement = requirement
    }

    /// The four account types that can sign in to the app.
    public static let everyone = AccessRule(accountTypes: [.company, .companyRole, .guard, .siteSupervisor])

    /// The owner and the company's staff.
    public static func company(_ requirement: PermissionRequirement = .none) -> AccessRule {
        AccessRule(accountTypes: [.company, .companyRole], requirement: requirement)
    }

    /// The owner, the company's staff and site supervisors.
    public static func managers(_ requirement: PermissionRequirement = .none) -> AccessRule {
        AccessRule(accountTypes: [.company, .companyRole, .siteSupervisor], requirement: requirement)
    }

    public static let siteSupervisors = AccessRule(accountTypes: [.siteSupervisor])

    public static let guards = AccessRule(accountTypes: [.guard])

    /// Site supervisors and guards: the accounts that work on a site.
    public static let fieldStaff = AccessRule(accountTypes: [.siteSupervisor, .guard])
}

public extension AccessControl {
    func allows(_ requirement: PermissionRequirement) -> Bool {
        guard accountType.isLimitedByPermissions else { return true }
        switch requirement {
        case .none:
            return true
        case .key(let key):
            return permissions.contains(key)
        case .any(let keys):
            return keys.isEmpty || keys.contains { permissions.contains($0) }
        case .all(let keys):
            return keys.allSatisfy { permissions.contains($0) }
        }
    }

    func allows(_ rule: AccessRule) -> Bool {
        rule.accountTypes.contains(accountType) && allows(rule.requirement)
    }
}
