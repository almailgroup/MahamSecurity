import Foundation
import Observation
import MahamCore

/// Who may do what with assets (Flutter `asset_list_view.dart`, `asset_details_view.dart`
/// and `canOpenAssetDetails`). Only company staff are checked against permissions.
public enum AssetRules {
    /// The list: staff need `asset_list`; a guard sees the assets they hold.
    public static let list = AccessRule(accountTypes: [.company, .companyRole, .siteSupervisor, .guard], requirement: .key(.assetList))
    /// Opening one asset: staff need `asset_view`, which the details call asks for; a
    /// guard may not load an asset by id.
    public static let details = AccessRule.managers(.key(.assetView))
    /// Adding, changing, switching on or off: the owner and staff only.
    public static let add = AccessRule.company(.key(.assetAdd))
    public static let update = AccessRule.company(.key(.assetUpdate))
    public static let delete = AccessRule.company(.key(.assetDelete))
    /// Giving assets out and taking them back: the owner, staff and site supervisors.
    public static let assign = AccessRule.managers(.key(.assetAssign))
    /// Moving an asset to someone else: everyone; staff need `asset_assign`.
    public static let reassign = AccessRule(accountTypes: [.company, .companyRole, .siteSupervisor, .guard], requirement: .key(.assetAssign))
    /// The history: the owner, and staff with `asset_view`.
    public static let history = AccessRule.company(.key(.assetView))
    /// The categories.
    public static let categoryList = AccessRule.company(.key(.assetCategoryList))
    public static let categoryAdd = AccessRule.company(.key(.assetCategoryAdd))
    public static let categoryUpdate = AccessRule.company(.key(.assetCategoryUpdate))
}

/// The words and colours of the asset screens (Flutter `AssetStatusHelper`).
public enum AssetText {
    public static let dash = "\u{2014}"

    /// Where an asset is: available in green, with a site in amber, with an employee in
    /// the accent colour.
    public static func holding(_ status: Int?) -> (title: LKey?, tint: TaskTint) {
        switch status.flatMap(AssetHolding.init(rawValue:)) {
        case .available?: return (.assetStatusAvailable, .hex(TaskColors.green))
        case .withSite?: return (.assetStatusWithSite, .hex(TaskColors.yellow))
        case .withEmployee?: return (.assetStatusWithEmployee, .brand)
        case nil: return (nil, .muted)
        }
    }

    public static func condition(_ condition: Int?) -> LKey? {
        condition.flatMap(AssetCondition.init(rawValue:))?.title
    }

    public static func level(_ level: Int?) -> LKey? {
        switch level.flatMap(AssetAssignmentLevel.init(rawValue:)) {
        case .companyToSite?: return .assetLevelCompanyToSite
        case .siteToEmployee?: return .assetLevelSiteToEmployee
        case nil: return nil
        }
    }

    /// The event of a history entry; an action the app does not know shows as the server
    /// wrote it.
    public static func action(_ action: String?) -> DisplayText {
        switch (action ?? "").uppercased() {
        case "CREATED": return .key(.assetActionCreated)
        case "UPDATED": return .key(.assetActionUpdated)
        case "DEACTIVATED": return .key(.assetActionDeactivated)
        case "ACTIVATED": return .key(.assetActionActivated)
        case "DELETED": return .key(.assetActionDeleted)
        case "ASSIGN": return .key(.assetActionAssign)
        case "HANDOVER": return .key(.assetActionHandover)
        case "RETURN": return .key(.assetActionReturn)
        case "CANCEL": return .key(.assetActionCancel)
        case "REASSIGN": return .key(.assetActionReassign)
        default:
            let trimmed = action?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
            return .verbatim(trimmed.isEmpty ? dash : trimmed)
        }
    }

    public static func actionTint(_ action: String?) -> TaskTint {
        switch (action ?? "").uppercased() {
        case "CREATED", "ACTIVATED": return .hex(TaskColors.green)
        case "ASSIGN", "HANDOVER", "REASSIGN": return .brand
        case "RETURN", "UPDATED": return .hex(TaskColors.yellow)
        case "DEACTIVATED", "DELETED", "CANCEL": return .danger
        default: return .muted
        }
    }

    /// The SF Symbol of a history event.
    public static func actionSymbol(_ action: String?) -> String {
        switch (action ?? "").uppercased() {
        case "CREATED": return "plus.square.fill"
        case "UPDATED": return "pencil"
        case "DEACTIVATED": return "pause.circle.fill"
        case "ACTIVATED": return "play.circle.fill"
        case "DELETED": return "trash.fill"
        case "ASSIGN": return "person.badge.plus"
        case "HANDOVER": return "person.2.fill"
        case "RETURN": return "arrow.uturn.backward"
        case "CANCEL": return "xmark.circle.fill"
        case "REASSIGN": return "arrow.left.arrow.right"
        default: return "clock.arrow.circlepath"
        }
    }

    /// Who holds the asset: the employee, else the supervisor, else the site; nil for the
    /// company pool.
    public static func holder(_ asset: Asset) -> String? {
        filled(asset.currentGuardName) ?? filled(asset.currentSupervisorName) ?? filled(asset.currentSiteName)
    }

    public static func text(_ value: String?, dash: String = AssetText.dash) -> String {
        filled(value) ?? dash
    }

    /// `05 Dec 2026, 02:30 PM` in the company's time, or a dash.
    public static func moment(_ date: Date?, clock: CompanyClock) -> String {
        guard let date else { return dash }
        return clock.text(date, pattern: "dd MMM yyyy, hh:mm a")
    }

    /// "Serial Name", as the assignment lists an asset.
    public static func pickLabel(_ asset: Asset) -> String {
        "\(text(asset.serialNumber)) \(text(asset.name))".trimmingCharacters(in: .whitespaces)
    }

    static func filled(_ text: String?) -> String? {
        guard let trimmed = text?.trimmingCharacters(in: .whitespacesAndNewlines), !trimmed.isEmpty else { return nil }
        return trimmed
    }
}

public extension AssetCondition {
    var title: LKey {
        switch self {
        case .good: return .assetConditionGood
        case .fair: return .assetConditionFair
        case .damaged: return .assetConditionDamaged
        case .lost: return .assetConditionLost
        }
    }
}

public extension AssetHolding {
    var title: LKey {
        switch self {
        case .available: return .assetStatusAvailable
        case .withSite: return .assetStatusWithSite
        case .withEmployee: return .assetStatusWithEmployee
        }
    }
}

/// One action of an asset's card or details.
public enum AssetAction: String, Sendable, Hashable, Identifiable {
    case viewDetails
    case history
    case edit
    case assign
    case returnAsset
    case reassign
    case toggleActive
    case delete

    public var id: String { rawValue }

    public var isDestructive: Bool { self == .delete }
}

/// What the account may do with assets, worked out once from the session.
struct AssetPermissions {
    let accountType: AccountType
    let canOpenDetails: Bool
    let canUpdate: Bool
    let canAssign: Bool
    let canDelete: Bool
    let canReassign: Bool
    let canViewHistory: Bool
    /// A guard the company lets return the assets they hold.
    let canGuardReturn: Bool

    @MainActor
    init(session: SessionStore) {
        let access = session.access
        accountType = session.accountType
        canOpenDetails = access.allows(AssetRules.details)
        canUpdate = access.allows(AssetRules.update)
        canAssign = access.allows(AssetRules.assign)
        canDelete = access.allows(AssetRules.delete)
        canReassign = access.allows(AssetRules.reassign)
        canViewHistory = access.allows(AssetRules.history)
        canGuardReturn = session.accountType == .guard && (session.user?.canReturnAssignedAssets ?? false)
    }

    var isGuard: Bool { accountType == .guard }

    var isSiteSupervisor: Bool { accountType == .siteSupervisor }

    var isCompanySide: Bool { accountType == .company || accountType == .companyRole }

    /// Assign: an active asset that is available, or for a site supervisor one held at
    /// the site.
    func mayAssign(_ asset: Asset) -> Bool {
        canAssign && asset.isActiveStatus && (isSiteSupervisor ? asset.isWithSite : asset.isAvailable)
    }

    func mayReassign(_ asset: Asset) -> Bool {
        canReassign && asset.showsReassign(isSiteActor: isSiteSupervisor, isCompanyActor: isCompanySide)
    }

    /// Switching on and off, and deleting, only while the asset is in the pool.
    func mayToggle(_ asset: Asset) -> Bool { canUpdate && asset.isAvailable }

    func mayDelete(_ asset: Asset) -> Bool { canDelete && asset.isAvailable }

    /// The status badge is hidden from a guard, and from a site supervisor for an asset
    /// held at the site.
    func showsHolding(_ asset: Asset) -> Bool {
        !isGuard && !(isSiteSupervisor && asset.isWithSite)
    }
}

/// What one asset's card shows (Flutter `AssetListItem`).
public struct AssetCard: Sendable, Hashable, Identifiable {
    public let id: String
    public let name: String
    public let serial: String
    /// Nil when the badge is hidden.
    public let holdingTitle: LKey?
    public let holdingTint: TaskTint
    public let category: String
    public let condition: LKey?
    /// Nil for the company pool.
    public let holder: String?
    /// Nil for a site supervisor, whose list is the site's.
    public let siteName: String?
    /// Nil for a guard.
    public let isActive: Bool?
    public let canToggleActive: Bool
    public let actions: [AssetAction]
}

/// Lets the asset list know that an asset changed on its own screen.
@MainActor
@Observable
public final class AssetChangeLog {
    public private(set) var revision = 0

    public init() {}

    public func recordChange() {
        revision += 1
    }
}

/// What an asset sheet is opened for.
public enum AssetSheetRequest: Sendable, Hashable, Identifiable {
    /// The add form (nil), or the edit form.
    case form(Asset?)
    /// Assigning, or moving an asset to someone else by the company or a site supervisor.
    case assign(Asset?, isReassignment: Bool)
    /// A guard hands an asset to another employee.
    case handover(Asset)
    case returnAsset(Asset)
    case history(Asset)

    public var id: String {
        switch self {
        case .form(let asset): return "form-" + (asset?.id ?? "new")
        case .assign(let asset, let isReassignment): return "assign-\(isReassignment)-" + (asset?.id ?? "new")
        case .handover(let asset): return "handover-" + asset.id
        case .returnAsset(let asset): return "return-" + asset.id
        case .history(let asset): return "history-" + asset.id
        }
    }
}
