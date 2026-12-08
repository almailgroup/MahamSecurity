import Foundation

/// The filters a person last applied to each list, kept in memory until the session ends,
/// so a list opened again starts on the filter they used last instead of asking again.
///
/// A list opened for one site or on one status (from a site's screen or a count) starts
/// on what it was opened for; it neither reads nor changes what is kept here.
///
/// ```swift
/// filters = session.filterMemory.recall(LeaveFilters.self, in: LeaveListModel.self) ?? LeaveFilters()
/// session.filterMemory.remember(filters, in: LeaveListModel.self)
/// ```
@MainActor
public final class FilterMemory {
    private var values: [String: any Sendable] = [:]

    public init() {}

    /// The filters last applied to the list `owner` draws, or nil when it has none.
    /// - Parameter context: tells apart lists one model draws, such as news and
    ///   announcements.
    public func recall<Value: Sendable, Owner>(_ type: Value.Type, in owner: Owner.Type, context: String = "") -> Value? {
        values[Self.key(type, owner, context)] as? Value
    }

    /// Keeps the filters just applied. Filters that hide nothing are forgotten, so the list
    /// opens unfiltered next time.
    public func remember<Value: Sendable & Equatable, Owner>(
        _ value: Value,
        in owner: Owner.Type,
        context: String = "",
        unfiltered: Value
    ) {
        let key = Self.key(Value.self, owner, context)
        if value == unfiltered {
            values[key] = nil
        } else {
            values[key] = value
        }
    }

    /// Forgets every list's filters: at sign-in and sign-out.
    public func clear() {
        values = [:]
    }

    private static func key<Value, Owner>(_ value: Value.Type, _ owner: Owner.Type, _ context: String) -> String {
        "\(String(reflecting: owner))|\(String(reflecting: value))|\(context)"
    }
}

/// A range of days a list is filtered on, for lists whose only filter it is.
public struct RememberedDays: Sendable, Hashable {
    /// `yyyy-MM-dd`.
    public var fromDay: String?
    public var toDay: String?

    public init(fromDay: String? = nil, toDay: String? = nil) {
        self.fromDay = fromDay
        self.toDay = toDay
    }
}
