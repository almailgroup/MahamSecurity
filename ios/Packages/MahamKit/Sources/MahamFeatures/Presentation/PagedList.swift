import Foundation
import Observation
import MahamCore

/// One page of a server list.
public struct Page<Item: Sendable>: Sendable {
    public var items: [Item]
    /// The size of the whole list (`meta.total`), when the endpoint reports it.
    public var total: Int?

    public init(items: [Item], total: Int? = nil) {
        self.items = items
        self.total = total
    }
}

/// A list that is loaded page by page: first load, pull to refresh, and more rows as the
/// user reaches the end. A list view model owns one and gives it the repository call; the
/// screen draws it with the shared paginated list view.
///
/// ```swift
/// let employees = PagedList<Employee> { page, limit in
///     try await repository.employees(page: page, limit: limit, search: search)
/// }
/// ```
///
/// When a filter or the search text changes, call `reload()`. Answers that arrive for an
/// earlier load are dropped, so a slow first request can never overwrite a newer one.
@MainActor
@Observable
public final class PagedList<Item: Identifiable & Sendable> where Item.ID: Sendable {
    public typealias Fetch = @Sendable (_ page: Int, _ limit: Int) async throws -> Page<Item>

    /// The Flutter app's page size and first page number.
    public nonisolated static var defaultPageSize: Int { 10 }
    public nonisolated static var firstPageNumber: Int { 1 }

    public private(set) var items: [Item] = []
    /// The state of the first page. A failure here replaces the list; a failure while
    /// loading more rows is in `loadMoreFailure` and keeps the rows.
    public private(set) var phase: LoadPhase = .idle
    public private(set) var isLoadingMore = false
    public private(set) var loadMoreFailure: DisplayText?
    public private(set) var hasMore = false
    /// The size of the whole list as the server last reported it.
    public private(set) var total: Int?

    public let pageSize: Int

    @ObservationIgnored private let fetch: Fetch
    @ObservationIgnored private var nextPage = PagedList.firstPageNumber
    /// Raised by every load that starts from the first page; an answer carrying an older
    /// value is stale.
    @ObservationIgnored private var generation = 0

    public init(pageSize: Int = PagedList.defaultPageSize, fetch: @escaping Fetch) {
        self.pageSize = max(1, pageSize)
        self.fetch = fetch
    }

    /// Loaded, with no rows: show the empty state.
    public var isEmpty: Bool { phase == .loaded && items.isEmpty }

    /// Loads the first page unless that was already done or is under way. For `.task`.
    public func loadIfNeeded() async {
        guard phase == .idle else { return }
        await reload()
    }

    /// Starts again from the first page and shows the loading state meanwhile. For the
    /// first load, the retry button, and a changed filter.
    public func reload() async {
        items = []
        total = nil
        hasMore = false
        phase = .loading
        await loadFirstPage()
    }

    /// Starts again from the first page and keeps the rows on screen until the answer is
    /// there. For pull to refresh. A failure leaves the rows as they were.
    public func refresh() async {
        guard phase == .loaded else {
            await reload()
            return
        }
        await loadFirstPage()
    }

    /// Call when a row comes on screen; loads the next page once the last rows are reached.
    public func rowAppeared(_ item: Item) async {
        guard let index = items.lastIndex(where: { $0.id == item.id }) else { return }
        if index >= items.count - Self.prefetchDistance {
            await loadMore()
        }
    }

    /// Loads the next page. Also the retry action after `loadMoreFailure`.
    public func loadMore() async {
        guard phase == .loaded, hasMore, !isLoadingMore else { return }
        let startedIn = generation
        isLoadingMore = true
        loadMoreFailure = nil
        do {
            let page = try await fetch(nextPage, pageSize)
            guard startedIn == generation else { return }
            append(page)
        } catch {
            guard startedIn == generation else { return }
            if let failure = Self.reportable(error) {
                loadMoreFailure = failure.displayText
            }
        }
        isLoadingMore = false
    }

    /// Replaces a row after it was edited, without loading the list again.
    public func update(_ item: Item) {
        guard let index = items.firstIndex(where: { $0.id == item.id }) else { return }
        items[index] = item
    }

    /// Removes a row after it was deleted on the server.
    public func remove(id: Item.ID) {
        guard let index = items.firstIndex(where: { $0.id == id }) else { return }
        items.remove(at: index)
        if let total { self.total = max(0, total - 1) }
    }

    /// Empties the list after everything in it was deleted on the server.
    public func removeAll() {
        // An answer that is still on its way belongs to the list that was deleted.
        generation += 1
        isLoadingMore = false
        loadMoreFailure = nil
        items = []
        total = 0
        hasMore = false
        nextPage = Self.firstPageNumber
        phase = .loaded
    }

    private static var prefetchDistance: Int { 3 }

    private func loadFirstPage() async {
        generation += 1
        let startedIn = generation
        // A load of further rows that is still running belongs to the list being replaced.
        isLoadingMore = false
        loadMoreFailure = nil
        do {
            let page = try await fetch(Self.firstPageNumber, pageSize)
            guard startedIn == generation else { return }
            items = []
            nextPage = Self.firstPageNumber
            append(page)
            phase = .loaded
        } catch {
            guard startedIn == generation else { return }
            guard let failure = Self.reportable(error) else {
                // Cancelled, for example by the pull-to-refresh gesture ending or the
                // screen closing: a list that has rows keeps them, an empty one may load
                // again when the screen returns.
                if phase != .loaded { phase = .idle }
                return
            }
            if phase != .loaded {
                phase = .failed(failure.summary)
            }
        }
    }

    private func append(_ page: Page<Item>) {
        // The server list can shift between two requests, so a row may arrive twice.
        var known = Set(items.map(\.id))
        let fresh = page.items.filter { known.insert($0.id).inserted }
        items.append(contentsOf: fresh)
        nextPage += 1
        total = page.total ?? total

        if page.items.isEmpty {
            hasMore = false
        } else if let total = page.total {
            hasMore = items.count < total
        } else {
            hasMore = page.items.count >= pageSize
        }
    }

    /// The failure to show, or nil for a cancellation.
    private static func reportable(_ error: any Error) -> APIError? {
        if error is CancellationError { return nil }
        guard let failure = error as? APIError else { return .transport(String(describing: type(of: error))) }
        return failure == .cancelled ? nil : failure
    }
}
