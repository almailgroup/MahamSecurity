import Foundation
import Observation
import MahamCore

/// Who may do what with shifts. The server checks the same keys (`shiftingRouter`): every
/// call needs `shifting_list`, and each action its own key. A site supervisor sees the
/// shifts of their sites and changes nothing.
public enum ShiftingRules {
    public static let list = AccessRule.managers(.key(.shiftingList))
    /// The add button needs the list key as well, as in the Flutter list.
    public static let add = AccessRule.company(.all([.shiftingList, .shiftingAdd]))
    /// The form itself (Flutter `PermissionGuard`).
    public static let addForm = AccessRule.company(.key(.shiftingAdd))
    /// Changing a shift and switching it on or off: the server asks `shifting_update` for
    /// both.
    public static let update = AccessRule.company(.key(.shiftingUpdate))
    public static let delete = AccessRule.company(.key(.shiftingDelete))
}

/// Tells the shift lists that a shift was saved on the form above them.
@MainActor
@Observable
public final class ShiftingChangeLog {
    public private(set) var revision = 0

    public init() {}

    public func recordChange() {
        revision += 1
    }
}

/// What the shift form is opened for.
public enum ShiftingFormArguments: Sendable, Hashable {
    case add
    case edit(Shifting)

    public var isEditing: Bool {
        if case .edit = self { return true }
        return false
    }
}
