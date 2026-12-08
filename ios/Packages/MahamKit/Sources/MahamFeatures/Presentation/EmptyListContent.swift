import Foundation
import MahamCore

/// What an empty list says, and the next step it offers instead of a dead end.
///
/// A list with nothing in it yet shows its own words. Its main action ("Add Complaint",
/// "Apply Leave") stays where it always is, in the full-width button at the bottom of the
/// screen: one button in one fixed place is clearer than the same action twice. Only a list
/// without a bottom button offers its next step (such as "Retry") inside the empty state.
/// A list that a filter or a search empties says so and offers "Clear", which empties both,
/// on every list.
public enum EmptyListContent: Sendable, Hashable {
    /// Nothing yet: the list's own title, and the empty state's own action when the list
    /// has no bottom button.
    case nothingYet
    /// A filter or a search hides every row.
    case noMatches

    /// - Parameters:
    ///   - isFilterApplied: the list's filters hide something.
    ///   - searchText: what the search field holds; spaces alone search nothing.
    public nonisolated static func resolve(isFilterApplied: Bool, searchText: String = "") -> EmptyListContent {
        isFilterApplied || isSearching(searchText) ? .noMatches : .nothingYet
    }

    /// Whether the search field narrows the list.
    public nonisolated static func isSearching(_ text: String) -> Bool {
        !text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
    }

    /// The title of a list that a filter or search empties.
    public nonisolated static let noMatchesTitle: LKey = .noDataFound
    public nonisolated static let noMatchesMessage: LKey = .emptyListNoMatches
    /// The button that empties the filters and the search.
    public nonisolated static let clearTitle: LKey = .clear

    /// The one button the empty state shows.
    ///
    /// - Parameter emptyStateAction: the list has an action of its own for its empty state.
    ///   A list with a bottom button has none: its bottom button stays the one way to add.
    public nonisolated func button(emptyStateAction: Bool) -> EmptyListButton {
        switch self {
        case .noMatches: return .clear
        case .nothingYet: return emptyStateAction ? .action : .nothing
        }
    }
}

/// The button inside an empty list's state.
public enum EmptyListButton: Sendable, Hashable {
    /// No button: the list's main action, if any, is its bottom button.
    case nothing
    /// The empty state's own next step, on a list without a bottom button.
    case action
    /// "Clear", which empties the filters and the search.
    case clear
}
