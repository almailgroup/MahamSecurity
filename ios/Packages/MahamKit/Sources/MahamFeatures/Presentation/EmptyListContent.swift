import Foundation
import MahamCore

/// What an empty list says, and the next step it offers instead of a dead end.
///
/// A list with nothing in it yet shows its own words and its main action ("Add Complaint",
/// "Apply Leave") when the person may take it. A list that a filter or a search empties says
/// so and offers "Clear", which empties both.
public enum EmptyListContent: Sendable, Hashable {
    /// Nothing yet: the list's own title, and its main action when there is one.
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
}
