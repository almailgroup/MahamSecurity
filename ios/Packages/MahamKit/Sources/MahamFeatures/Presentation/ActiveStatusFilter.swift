import Foundation

/// "All", "Active" or "Inactive": the status filter of a catalogue that can be switched on
/// and off, such as delivery types, asset categories and penalty options (Flutter
/// `ActiveStatus` and `commonFilterStatusDialog`).
public enum ActiveStatusFilter: Sendable, Hashable, CaseIterable {
    case all
    case active
    case inactive

    public var title: LKey {
        switch self {
        case .all: return .all
        case .active: return .active
        case .inactive: return .inactive
        }
    }

    /// The server's `isActive`; nil lists both.
    var activeStatus: Int? {
        switch self {
        case .all: return nil
        case .active: return 1
        case .inactive: return 2
        }
    }
}
