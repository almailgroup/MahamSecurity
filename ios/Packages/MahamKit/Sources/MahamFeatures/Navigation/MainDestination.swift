import Foundation
import MahamCore

/// A destination of the bottom bar. The raw value is the Flutter `MainNavDestination` name.
public enum MainDestination: String, Sendable, Hashable, CaseIterable, Identifiable {
    case home
    /// Assigned tasks and logs, for guards and site supervisors.
    case tasks
    /// The user's own shifts, for guards and site supervisors.
    case shift
    /// The company's shift definitions.
    case shifting
    case instruction
    case setting

    public var id: String { rawValue }

    public var title: LKey {
        switch self {
        case .home: return .home
        case .tasks: return .taskslogs
        case .shift: return .shift
        case .shifting: return .shifting
        case .instruction: return .instruction
        case .setting: return .setting
        }
    }

    /// What a Company role needs to see the destination's content. The bar item is shown
    /// either way; without the permission the destination shows the access-denied view.
    public var requirement: PermissionRequirement {
        switch self {
        case .home: return .key(.companyDashboard)
        case .shifting: return .key(.shiftingList)
        case .instruction: return .key(.instructionList)
        case .tasks, .shift, .setting: return .none
        }
    }

    /// The bottom bar of an account type, in leading-to-trailing order. An account type
    /// that cannot use the app, or no account at all, gets Home and Setting only.
    public static func destinations(for accountType: AccountType) -> [MainDestination] {
        switch accountType {
        case .company, .companyRole:
            return [.home, .shifting, .instruction, .setting]
        case .guard, .siteSupervisor:
            return [.home, .tasks, .shift, .setting]
        case .admin, .subAdmin, .siteManagement, .unknown:
            return [.home, .setting]
        }
    }
}
