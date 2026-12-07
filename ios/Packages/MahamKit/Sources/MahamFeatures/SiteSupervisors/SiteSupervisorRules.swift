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
}
