import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

private struct Row: Identifiable, Equatable, Sendable {
    let id: Int
    var name: String

    init(_ id: Int, name: String = "") {
        self.id = id
        self.name = name
    }
}

/// A list on a stub server: 1-based pages cut from `rows`, with scripted failures and an
/// optional gate per call.
private final class ListServer: Sendable {
    struct Call: Equatable {
        let page: Int
        let limit: Int
    }

    let rows: Locked<[Row]>
    let reportsTotal: Bool
    let calls = Locked<[Call]>([])
    /// Failures used up one per call, before any page is served.
    let failures = Locked<[any Error]>([])
    /// Gates used up one per call; a call without a gate answers at once.
    let gates = Locked<[Gate]>([])

    init(count: Int, reportsTotal: Bool = true) {
        self.rows = Locked((1...max(count, 1)).prefix(count).map { Row($0) })
        self.reportsTotal = reportsTotal
    }

    var fetch: PagedList<Row>.Fetch {
        { [self] page, limit in
            calls.update { $0.append(Call(page: page, limit: limit)) }
            let gate = gates.update { $0.isEmpty ? nil : $0.removeFirst() }
            let failure = failures.update { $0.isEmpty ? nil : $0.removeFirst() }
            let snapshot = rows.get()
            await gate?.pass()
            if let failure { throw failure }
            let start = min((page - 1) * limit, snapshot.count)
            let end = min(start + limit, snapshot.count)
            return Page(items: Array(snapshot[start..<end]), total: reportsTotal ? snapshot.count : nil)
        }
    }
}

@MainActor
@Suite("Paginated list")
struct PagedListTests {
    @Test("the Flutter app's paging: ten rows a page, pages counted from one")
    func defaults() async {
        let server = ListServer(count: 3)
        let list = PagedList(fetch: server.fetch)

        #expect(list.phase == .idle)
        #expect(list.pageSize == 10)
        await list.loadIfNeeded()

        #expect(server.calls.get() == [.init(page: 1, limit: 10)])
    }

    @Test("the first page is loaded once")
    func firstLoad() async {
        let server = ListServer(count: 25)
        let list = PagedList(pageSize: 10, fetch: server.fetch)

        await list.loadIfNeeded()
        await list.loadIfNeeded()

        #expect(list.phase == .loaded)
        #expect(list.items.map(\.id) == Array(1...10))
        #expect(list.total == 25)
        #expect(list.hasMore)
        #expect(!list.isEmpty)
        #expect(server.calls.get().count == 1)
    }

    @Test("more pages are loaded until the reported total is reached")
    func loadMoreWithTotal() async {
        let server = ListServer(count: 25)
        let list = PagedList(pageSize: 10, fetch: server.fetch)
        await list.reload()

        await list.loadMore()
        #expect(list.items.count == 20)
        #expect(list.hasMore)

        await list.loadMore()
        #expect(list.items.map(\.id) == Array(1...25))
        #expect(!list.hasMore)

        await list.loadMore()
        #expect(server.calls.get().map(\.page) == [1, 2, 3])
    }

    @Test("a list of exactly full pages ends by its total, without an extra request")
    func exactPages() async {
        let server = ListServer(count: 20)
        let list = PagedList(pageSize: 10, fetch: server.fetch)
        await list.reload()
        await list.loadMore()

        #expect(!list.hasMore)
        #expect(server.calls.get().count == 2)
    }

    @Test("without a total, a short or empty page ends the list")
    func loadMoreWithoutTotal() async {
        let short = ListServer(count: 14, reportsTotal: false)
        let list = PagedList(pageSize: 10, fetch: short.fetch)
        await list.reload()
        #expect(list.hasMore)
        await list.loadMore()
        #expect(list.items.count == 14)
        #expect(!list.hasMore)
        #expect(list.total == nil)

        let exact = ListServer(count: 10, reportsTotal: false)
        let second = PagedList(pageSize: 10, fetch: exact.fetch)
        await second.reload()
        #expect(second.hasMore)
        await second.loadMore()
        #expect(second.items.count == 10)
        #expect(!second.hasMore)
    }

    @Test("an empty list is loaded and empty")
    func empty() async {
        let server = ListServer(count: 0)
        let list = PagedList(fetch: server.fetch)
        await list.reload()

        #expect(list.phase == .loaded)
        #expect(list.isEmpty)
        #expect(!list.hasMore)
    }

    @Test("rows near the end ask for the next page, earlier rows do not")
    func rowAppeared() async throws {
        let server = ListServer(count: 30)
        let list = PagedList(pageSize: 10, fetch: server.fetch)
        await list.reload()

        await list.rowAppeared(try #require(list.items.first))
        await list.rowAppeared(list.items[5])
        #expect(server.calls.get().count == 1)

        await list.rowAppeared(list.items[7])
        #expect(list.items.count == 20)
        await list.rowAppeared(Row(999))
        #expect(server.calls.get().count == 2)
    }

    @Test("a row the server sends twice is listed once")
    func duplicates() async {
        let server = ListServer(count: 15)
        let list = PagedList(pageSize: 10, fetch: server.fetch)
        await list.reload()

        // A new row at the top pushes row 10 onto the second page.
        server.rows.update { $0.insert(Row(100), at: 0) }
        await list.loadMore()

        #expect(list.items.map(\.id) == Array(1...15))
        #expect(list.total == 16)
        #expect(list.hasMore)
    }

    @Test("a failed first load shows the error, and retry loads the list")
    func firstLoadFailure() async {
        let server = ListServer(count: 5)
        server.failures.set([APIError.noConnection])
        let list = PagedList(fetch: server.fetch)

        await list.loadIfNeeded()
        #expect(list.phase == .failed(APIError.noConnection.summary))
        #expect(list.items.isEmpty)
        #expect(!list.isEmpty)

        await list.reload()
        #expect(list.phase == .loaded)
        #expect(list.items.count == 5)
    }

    @Test("an error of another kind is shown as an unknown failure")
    func foreignError() async {
        struct Odd: Error {}
        let server = ListServer(count: 5)
        server.failures.set([Odd()])
        let list = PagedList(fetch: server.fetch)

        await list.reload()

        #expect(list.phase.failure?.title == .key(.unknownErrorTitle))
    }

    @Test("a failure while loading more keeps the rows and can be retried")
    func loadMoreFailure() async {
        let server = ListServer(count: 15)
        let list = PagedList(pageSize: 10, fetch: server.fetch)
        await list.reload()
        server.failures.set([APIError.timeout])

        await list.loadMore()
        #expect(list.phase == .loaded)
        #expect(list.items.count == 10)
        #expect(list.loadMoreFailure == .key(.timeoutErrorMessage))
        #expect(!list.isLoadingMore)
        #expect(list.hasMore)

        await list.loadMore()
        #expect(list.loadMoreFailure == nil)
        #expect(list.items.count == 15)
        #expect(server.calls.get().map(\.page) == [1, 2, 2])
    }

    @Test("pull to refresh keeps the rows while loading and replaces them afterwards")
    func refresh() async {
        let server = ListServer(count: 25)
        let list = PagedList(pageSize: 10, fetch: server.fetch)
        await list.reload()
        await list.loadMore()
        server.rows.set([Row(7, name: "renamed"), Row(8)])

        let gate = Gate()
        server.gates.set([gate])
        let refresh = Task { await list.refresh() }
        #expect(await eventually { await gate.hasArrival })
        #expect(list.phase == .loaded)
        #expect(list.items.count == 20)

        await gate.open()
        await refresh.value
        #expect(list.items == [Row(7, name: "renamed"), Row(8)])
        #expect(!list.hasMore)
        #expect(server.calls.get().last == .init(page: 1, limit: 10))
    }

    @Test("a failed or cancelled refresh leaves the list as it was")
    func refreshFailure() async {
        let server = ListServer(count: 25)
        let list = PagedList(pageSize: 10, fetch: server.fetch)
        await list.reload()

        server.failures.set([APIError.noConnection, CancellationError(), APIError.cancelled])
        await list.refresh()
        await list.refresh()
        await list.refresh()

        #expect(list.phase == .loaded)
        #expect(list.items.count == 10)
        #expect(list.hasMore)

        await list.loadMore()
        #expect(list.items.map(\.id) == Array(1...20))
    }

    @Test("a cancelled first load can start again")
    func cancelledFirstLoad() async {
        let server = ListServer(count: 4)
        server.failures.set([CancellationError()])
        let list = PagedList(fetch: server.fetch)

        await list.loadIfNeeded()
        #expect(list.phase == .idle)

        await list.loadIfNeeded()
        #expect(list.phase == .loaded)
        #expect(list.items.count == 4)
    }

    @Test("refresh before anything is loaded is a first load")
    func refreshWhenIdle() async {
        let server = ListServer(count: 4)
        let list = PagedList(fetch: server.fetch)
        await list.refresh()
        #expect(list.phase == .loaded)
        #expect(list.items.count == 4)
    }

    @Test("an answer for an earlier load cannot overwrite a newer one")
    func staleFirstPage() async {
        let server = ListServer(count: 12)
        let list = PagedList(pageSize: 10, fetch: server.fetch)
        let slow = Gate()
        server.gates.set([slow])

        let first = Task { await list.reload() }
        #expect(await eventually { await slow.hasArrival })
        #expect(list.phase == .loading)

        // The filter changed: the second load sees another list and answers at once.
        server.rows.set([Row(50), Row(51)])
        await list.reload()
        #expect(list.items.map(\.id) == [50, 51])

        await slow.open()
        await first.value
        #expect(list.items.map(\.id) == [50, 51])
        #expect(list.phase == .loaded)
        #expect(!list.hasMore)
    }

    @Test("rows that arrive for a replaced list are dropped")
    func staleNextPage() async {
        let server = ListServer(count: 30)
        let list = PagedList(pageSize: 10, fetch: server.fetch)
        await list.reload()
        let slow = Gate()
        server.gates.set([slow])

        let more = Task { await list.loadMore() }
        #expect(await eventually { await slow.hasArrival })
        #expect(list.isLoadingMore)

        server.rows.set([Row(50)])
        await list.reload()
        #expect(!list.isLoadingMore)

        await slow.open()
        await more.value
        #expect(list.items.map(\.id) == [50])
        #expect(!list.isLoadingMore)
        #expect(!list.hasMore)
    }

    @Test("a second request for more rows is not sent while one is running")
    func singleLoadMore() async {
        let server = ListServer(count: 30)
        let list = PagedList(pageSize: 10, fetch: server.fetch)
        await list.reload()
        let slow = Gate()
        server.gates.set([slow])

        let more = Task { await list.loadMore() }
        #expect(await eventually { await slow.hasArrival })
        await list.loadMore()
        #expect(server.calls.get().count == 2)

        await slow.open()
        await more.value
        #expect(list.items.count == 20)
    }

    @Test("an edited row is replaced and a deleted row removed without a request")
    func localChanges() async {
        let server = ListServer(count: 12)
        let list = PagedList(pageSize: 10, fetch: server.fetch)
        await list.reload()

        list.update(Row(3, name: "edited"))
        list.update(Row(999, name: "not listed"))
        #expect(list.items[2] == Row(3, name: "edited"))
        #expect(list.items.count == 10)

        list.remove(id: 4)
        list.remove(id: 999)
        #expect(list.items.map(\.id) == [1, 2, 3, 5, 6, 7, 8, 9, 10])
        #expect(list.total == 11)
        #expect(server.calls.get().count == 1)
    }
}
