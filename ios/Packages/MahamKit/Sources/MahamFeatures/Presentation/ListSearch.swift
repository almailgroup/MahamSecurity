import Foundation
import MahamCore

/// The search field of a list. The text is applied once the user has stopped typing for
/// half a second, as the Flutter lists do; a pause that a newer keystroke overtakes is
/// dropped.
///
/// ```swift
/// public func search(_ text: String) async {
///     guard let query = await searchField.settle(text) else { return }
///     criteria.current.search = query
///     await list.reload()
/// }
/// ```
@MainActor
public final class ListSearch {
    /// The Flutter app's debounce.
    public static let pause: Duration = .milliseconds(500)

    /// The text the list was last loaded with, after `normalize`.
    public private(set) var applied: String = ""

    private let sleep: @Sendable (Duration) async throws -> Void
    private let normalize: @Sendable (String) -> String
    private var generation = 0

    /// - Parameter normalize: How the typed text becomes the query: the Flutter lists trim
    ///   it, and some lower-case it as well.
    public init(
        sleep: @escaping @Sendable (Duration) async throws -> Void,
        normalize: @escaping @Sendable (String) -> String = { $0.trimmingCharacters(in: .whitespacesAndNewlines) }
    ) {
        self.sleep = sleep
        self.normalize = normalize
    }

    /// Waits out the pause and returns the query to load, or nil when the wait was
    /// cancelled, overtaken by newer text, or ends on the query already applied.
    public func settle(_ text: String) async -> String? {
        generation += 1
        let mine = generation
        do {
            try await sleep(Self.pause)
        } catch {
            return nil
        }
        guard mine == generation else { return nil }
        let query = normalize(text)
        guard query != applied else { return nil }
        applied = query
        return query
    }

    /// Forgets the applied text at once, for a "Clear" that also empties the search: a
    /// pause still under way is dropped, and the empty field that follows loads nothing.
    public func reset() {
        generation += 1
        applied = ""
    }
}

/// A value the fetch closure of a `PagedList` reads while the view model changes it. The
/// fetch runs outside the main actor's isolation, so the value is kept behind a lock.
public final class SharedValue<Value: Sendable>: @unchecked Sendable {
    private let lock = NSLock()
    private var value: Value

    public init(_ value: Value) {
        self.value = value
    }

    public var current: Value {
        get { lock.withLock { value } }
        set { lock.withLock { value = newValue } }
    }
}
