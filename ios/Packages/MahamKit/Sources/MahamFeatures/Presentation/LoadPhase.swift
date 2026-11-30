import Foundation
import MahamCore

/// Where a screen is with the data it shows. View models expose one of these and the
/// screen draws the matching shared state view.
public enum LoadPhase: Hashable, Sendable {
    /// Nothing was requested yet.
    case idle
    case loading
    case loaded
    case failed(ErrorSummary)

    public var isLoading: Bool { self == .loading }

    public var failure: ErrorSummary? {
        if case .failed(let summary) = self { return summary }
        return nil
    }
}
