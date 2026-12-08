import Foundation
import MahamCore

/// Who may do what with site supervisors. The server checks the same keys
/// (`siteSupervisorRouter`): every call needs `site_supervisor_list`, and each action its
/// own key. The form's field rules are the employee form's, which the server shares
/// (`siteSupervisorValidator` uses the employee validators).
public enum SiteSupervisorRules {
    public static let list = AccessRule.company(.key(.siteSupervisorList))
    /// A supervisor's record: the server takes `site_supervisor_view` or
    /// `site_supervisor_update`, on top of the list key.
    public static let viewKeys = AccessRule.company(.any([.siteSupervisorView, .siteSupervisorUpdate]))
    public static let add = AccessRule.company(.all([.siteSupervisorList, .siteSupervisorAdd]))
    /// Changing a supervisor and switching them on or off.
    public static let update = AccessRule.company(.all([.siteSupervisorList, .siteSupervisorUpdate]))
    public static let delete = AccessRule.company(.all([.siteSupervisorList, .siteSupervisorDelete]))
    public static let changePassword = AccessRule.company(.key(.siteSupervisorChangesPassword))

    /// Whether the record can be opened.
    public static func canView(_ access: AccessControl) -> Bool {
        access.allows(list) && access.allows(viewKeys)
    }

    /// Whether the form can be used, to add or to change.
    public static func canUseForm(_ access: AccessControl, isEditing: Bool) -> Bool {
        access.allows(isEditing ? update : add)
    }

    // MARK: Sites

    /// The sites the form offers: every active site, and the inactive sites the supervisor
    /// already has. A switched-off site stays with its supervisor; the server accepts it
    /// again on a change but never as a new site (`areAssignableCompanySites`), so a new
    /// supervisor is offered active sites only.
    ///
    /// Only sites on the company's site list are offered, and so sent. A site the
    /// supervisor's record names that the list leaves out has been deleted, and the server
    /// refuses it on save; it is dropped, as the Android app drops it.
    ///
    /// - Parameter sites: the company's site list.
    /// - Parameter assigned: the sites the supervisor had when the form opened.
    public static func offeredSites(
        _ sites: [EmployeeSiteOption],
        assigned: Set<String>
    ) -> [EmployeeSiteOption] {
        sites.filter { $0.isActiveSite || assigned.contains($0.id) }
    }

    /// Whether a tap may tick or untick the site. An inactive site can only be let go:
    /// once unticked it cannot be ticked again while it is off, because the server would
    /// take it as a new site after the supervisor is saved without it.
    public static func canToggleSite(
        _ site: EmployeeSiteOption,
        isChosen: Bool,
        assigned: Set<String>
    ) -> Bool {
        if site.isActiveSite { return true }
        return isChosen && assigned.contains(site.id)
    }

    /// The ids sent on save: the chosen sites among those offered, in the list's order,
    /// inactive ones the supervisor keeps included.
    public static func sentSiteIDs(
        _ offered: [EmployeeSiteOption],
        chosen: Set<String>
    ) -> [String] {
        offered.filter { chosen.contains($0.id) }.map(\.id)
    }
}
