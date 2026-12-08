import Foundation

/// The last reasons the signed-in person typed to reject a request (an attendance request,
/// a leave, a missed selfie), newest first. They are kept on the device in the
/// preferences, which sign-out empties, so they go with the session. The reject sheets
/// offer them as one-tap choices; typing stays possible.
public final class RecentReasons: Sendable {
    /// How many reasons are kept and offered.
    public static let limit = 3

    private let preferences: any PreferencesStore

    public init(preferences: any PreferencesStore) {
        self.preferences = preferences
    }

    /// The kept reasons, newest first; empty when there are none or they cannot be read.
    public var all: [String] {
        guard let data = preferences.data(forKey: PreferenceKey.recentRejectReasons),
              let reasons = try? JSONDecoder().decode([String].self, from: data) else { return [] }
        return Array(reasons.prefix(Self.limit))
    }

    /// Puts the reason first, once, after a rejection was sent with it.
    public func remember(_ reason: String) {
        let before = all
        let after = Self.adding(reason, to: before)
        guard after != before, let data = try? JSONEncoder().encode(after) else { return }
        preferences.set(data, forKey: PreferenceKey.recentRejectReasons)
    }

    /// The reasons with `reason` first: trimmed, once in any letter case, at most `limit`.
    static func adding(_ reason: String, to reasons: [String]) -> [String] {
        let text = reason.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty else { return reasons }
        let others = reasons.filter { $0.caseInsensitiveCompare(text) != .orderedSame }
        return Array(([text] + others).prefix(limit))
    }
}
