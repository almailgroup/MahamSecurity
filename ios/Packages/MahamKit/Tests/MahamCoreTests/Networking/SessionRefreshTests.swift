import Foundation
import Testing
@testable import MahamCore

#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

@Suite("Session refresh")
struct SessionRefreshTests {
    static let oldTokens = TokenPair(accessToken: "access-old", refreshToken: "refresh-old")
    static let newTokens = TokenPair(accessToken: "access-new", refreshToken: "refresh-new")
    static let marker = SessionEvent.ended(.refreshTokenMissing)

    /// A server whose only valid access token is `access-new`, and whose refresh token
    /// `refresh-old` works exactly once, as on the real server.
    /// The refresh is answered only after `refusedBeforeRefresh` requests have been refused.
    static func rotatingServer(refusedBeforeRefresh: Int = 1) -> StubTransport.Handler {
        let refreshes = Counter()
        let refused = Counter()
        return { request in
            if request.url?.path.hasSuffix(Fixture.refreshPath) == true {
                try await refused.waitUntil(atLeast: refusedBeforeRefresh)
                guard request.bearer == oldTokens.refreshToken, refreshes.increment() == 1 else {
                    return Fixture.plain(#"{"error":"Token not found."}"#, status: 401)
                }
                return try Fixture.tokenResponse(access: newTokens.accessToken, refresh: newTokens.refreshToken)
            }
            guard request.bearer == newTokens.accessToken else {
                refused.increment()
                return Fixture.plain(Fixture.expiredToken, status: 401)
            }
            return try Fixture.encrypted(#"{"data":{"_id":"\#(request.url?.lastPathComponent ?? "")"}}"#)
        }
    }

    /// The next event on the stream after `marker` has been emitted. If it is the marker
    /// itself, nothing was emitted before.
    static func nextEvent(_ iterator: inout AsyncStream<SessionEvent>.Iterator, in events: SessionEvents) async -> SessionEvent? {
        events.emit(marker)
        return await iterator.next()
    }

    @Test("a 401 triggers one refresh and one retry with the new token")
    func refreshAndRetry() async throws {
        let (client, transport, store) = try Fixture.client(tokens: Self.oldTokens, handler: Self.rotatingServer())
        var events = client.sessionEvents.stream().makeAsyncIterator()

        let response = try await client.send(
            APIRequest(.post, "/task/item-1", query: ["isPermission": true], body: .json(["title": "Patrol"])),
            as: Record.self
        )

        #expect(response.data == Record(id: "item-1"))
        let sent = transport.requests
        #expect(sent.count == 3)
        #expect(sent.map(\.bearer) == ["access-old", "refresh-old", "access-new"])

        let refresh = sent[1]
        #expect(refresh.httpMethod == "GET")
        #expect(refresh.url?.absoluteString == "https://api.example.test/api/user/auth/refresh-token")
        #expect(refresh.httpBody == nil)
        #expect(refresh.value(forHTTPHeaderField: "lang") == "ar")
        #expect(refresh.value(forHTTPHeaderField: "Accept") == "application/json")
        #expect(refresh.value(forHTTPHeaderField: "Content-Type") == "application/json")

        // The repeat is the same request, only the token differs.
        #expect(sent[2].url == sent[0].url)
        #expect(sent[2].httpMethod == "POST")
        #expect(try Fixture.decryptedBody(of: sent[2]) == ["title": "Patrol"])

        #expect(await store.tokens() == Self.newTokens)
        #expect(await Self.nextEvent(&events, in: client.sessionEvents) == Self.marker)
    }

    @Test("ten simultaneous 401s trigger a single refresh and all ten succeed")
    func singleFlight() async throws {
        let (client, transport, store) = try Fixture.client(
            tokens: Self.oldTokens,
            handler: Self.rotatingServer(refusedBeforeRefresh: 10)
        )
        var events = client.sessionEvents.stream().makeAsyncIterator()

        let ids = try await withThrowingTaskGroup(of: String.self) { group in
            for index in 0..<10 {
                group.addTask {
                    try await client.send(.get("/items/item-\(index)"), as: Record.self).data.id
                }
            }
            var collected: [String] = []
            for try await id in group {
                collected.append(id)
            }
            return collected
        }

        #expect(ids.sorted() == (0..<10).map { "item-\($0)" }.sorted())
        #expect(transport.requests(to: Fixture.refreshPath).count == 1)
        #expect(transport.requests.filter { $0.bearer == "access-new" }.count == 10)
        #expect(await store.tokens() == Self.newTokens)
        #expect(await Self.nextEvent(&events, in: client.sessionEvents) == Self.marker)
    }

    @Test("a request refused after someone else refreshed repeats with the stored token, without refreshing")
    func staleTokenSkipsRefresh() async throws {
        let store = InMemoryTokenStore(tokens: Self.oldTokens)
        let server = Self.rotatingServer()
        let transport = StubTransport { request in
            // The session is renewed elsewhere while this request is on its way.
            if request.bearer == Self.oldTokens.accessToken {
                await store.save(Self.newTokens)
            }
            return try await server(request)
        }
        let client = try APIClient(configuration: try Fixture.configuration(), transport: transport, tokenStore: store)

        let response = try await client.send(.get("/items/item-1"), as: Record.self)

        #expect(response.data.id == "item-1")
        #expect(transport.requests.map(\.bearer) == ["access-old", "access-new"])
    }

    @Test("a refused refresh clears the tokens and signals the end of the session", arguments: [401, 404, 409])
    func refusedRefresh(status: Int) async throws {
        let refused = Counter()
        let (client, transport, store) = try Fixture.client(tokens: Self.oldTokens) { request in
            if request.url?.path.hasSuffix(Fixture.refreshPath) == true {
                try await refused.waitUntil(atLeast: 3)
                return Fixture.plain(#"{"error":"Refresh token expired."}"#, status: status)
            }
            refused.increment()
            return Fixture.plain(Fixture.expiredToken, status: 401)
        }
        var events = client.sessionEvents.stream().makeAsyncIterator()

        let failures = await withTaskGroup(of: APIError?.self) { group in
            for index in 0..<3 {
                group.addTask {
                    do {
                        try await client.perform(.get("/items/item-\(index)"))
                        return nil
                    } catch {
                        return error as? APIError
                    }
                }
            }
            var collected: [APIError?] = []
            for await failure in group {
                collected.append(failure)
            }
            return collected
        }

        #expect(failures == [.sessionEnded, .sessionEnded, .sessionEnded])
        #expect(await store.tokens() == nil)
        #expect(transport.requests(to: Fixture.refreshPath).count == 1)
        #expect(await events.next() == .ended(.refreshRejected(status: status)))

        // With the tokens gone, a later 401 is an ordinary failure and not a second signal.
        await #expect(throws: APIError.http(HTTPFailure(status: 401, message: "Token expired or invalidated"))) {
            try await client.perform(.get("/items/after"))
        }
        // Exactly one signal, however many requests were waiting.
        #expect(await Self.nextEvent(&events, in: client.sessionEvents) == Self.marker)
    }

    @Test("a refresh response without tokens ends the session")
    func unreadableRefresh() async throws {
        let (client, _, store) = try Fixture.client(tokens: Self.oldTokens) { request in
            request.url?.path.hasSuffix(Fixture.refreshPath) == true
                ? try Fixture.encrypted(#"{"message":"ok","data":{"accessToken":"only-one"}}"#)
                : Fixture.plain(Fixture.expiredToken, status: 401)
        }
        var events = client.sessionEvents.stream().makeAsyncIterator()

        await #expect(throws: APIError.sessionEnded) {
            try await client.perform(.get("/items/item-1"))
        }
        #expect(await store.tokens() == nil)
        #expect(await events.next() == .ended(.refreshResponseUnreadable))
    }

    @Test("a 401 with no refresh token stored ends the session without calling refresh")
    func missingRefreshToken() async throws {
        let (client, transport, store) = try Fixture.client(
            tokens: TokenPair(accessToken: "access-old", refreshToken: "")
        ) { _ in Fixture.plain(Fixture.expiredToken, status: 401) }
        var events = client.sessionEvents.stream().makeAsyncIterator()

        await #expect(throws: APIError.sessionEnded) {
            try await client.perform(.get("/items/item-1"))
        }
        #expect(await store.tokens() == nil)
        #expect(transport.requests.count == 1)
        #expect(await events.next() == .ended(.refreshTokenMissing))
    }

    @Test("a refresh that fails for another reason keeps the tokens and fails the request")
    func refreshServerFault() async throws {
        let (client, transport, store) = try Fixture.client(tokens: Self.oldTokens) { request in
            request.url?.path.hasSuffix(Fixture.refreshPath) == true
                ? Fixture.plain(#"{"error":"Internal error"}"#, status: 500)
                : Fixture.plain(Fixture.expiredToken, status: 401)
        }
        var events = client.sessionEvents.stream().makeAsyncIterator()

        await #expect(throws: APIError.http(HTTPFailure(status: 500, message: "Internal error"))) {
            try await client.perform(APIRequest(.post, "/items", body: .json(["a": 1])))
        }
        #expect(await store.tokens() == Self.oldTokens)
        #expect(transport.requests.count == 2)
        #expect(await Self.nextEvent(&events, in: client.sessionEvents) == Self.marker)
    }

    @Test("a refresh that cannot reach the server keeps the tokens")
    func refreshOffline() async throws {
        let (client, _, store) = try Fixture.client(tokens: Self.oldTokens) { request in
            if request.url?.path.hasSuffix(Fixture.refreshPath) == true {
                throw URLError(.notConnectedToInternet)
            }
            return Fixture.plain(Fixture.expiredToken, status: 401)
        }

        await #expect(throws: APIError.noConnection) {
            try await client.perform(APIRequest(.post, "/items", body: .json(["a": 1])))
        }
        #expect(await store.tokens() == Self.oldTokens)
    }

    @Test("a second 401 on the repeated request is final")
    func secondUnauthorizedIsFinal() async throws {
        let (client, transport, store) = try Fixture.client(tokens: Self.oldTokens) { request in
            request.url?.path.hasSuffix(Fixture.refreshPath) == true
                ? try Fixture.tokenResponse(access: "access-new", refresh: "refresh-new")
                : Fixture.plain(#"{"error":"Your account is inactive"}"#, status: 401)
        }
        var events = client.sessionEvents.stream().makeAsyncIterator()

        await #expect(throws: APIError.http(HTTPFailure(status: 401, message: "Your account is inactive"))) {
            try await client.perform(.get("/items/item-1"))
        }
        #expect(transport.requests.map(\.bearer) == ["access-old", "refresh-old", "access-new"])
        #expect(await store.tokens() == Self.newTokens)
        #expect(await Self.nextEvent(&events, in: client.sessionEvents) == Self.marker)
    }

    @Test("a 401 on a call made without a session is an ordinary failure with the server message")
    func unauthorizedWithoutSession() async throws {
        let (client, transport, store) = try Fixture.client { _ in
            Fixture.plain(#"{"error":"Your account is inactive"}"#, status: 401)
        }
        var events = client.sessionEvents.stream().makeAsyncIterator()

        await #expect(throws: APIError.http(HTTPFailure(status: 401, message: "Your account is inactive"))) {
            try await client.perform(APIRequest(.post, "/user/auth/login", body: .json(["type": 2])))
        }
        #expect(transport.requests.count == 1)
        #expect(await store.tokens() == nil)
        #expect(await Self.nextEvent(&events, in: client.sessionEvents) == Self.marker)
    }

    @Test("a sign-out during the refresh is not undone by the refreshed tokens")
    func signOutDuringRefresh() async throws {
        let store = InMemoryTokenStore(tokens: Self.oldTokens)
        let transport = StubTransport { request in
            if request.url?.path.hasSuffix(Fixture.refreshPath) == true {
                await store.clear()
                return try Fixture.tokenResponse(access: "access-new", refresh: "refresh-new")
            }
            return Fixture.plain(Fixture.expiredToken, status: 401)
        }
        let client = try APIClient(configuration: try Fixture.configuration(), transport: transport, tokenStore: store)
        var events = client.sessionEvents.stream().makeAsyncIterator()

        await #expect(throws: APIError.sessionEnded) {
            try await client.perform(.get("/items/item-1"))
        }
        #expect(await store.tokens() == nil)
        #expect(await Self.nextEvent(&events, in: client.sessionEvents) == Self.marker)
    }

    @Test("every observer receives the session signal")
    func eventsAreBroadcast() async {
        let events = SessionEvents()
        var first = events.stream().makeAsyncIterator()
        var second = events.stream().makeAsyncIterator()

        events.emit(.ended(.refreshRejected(status: 401)))

        #expect(await first.next() == .ended(.refreshRejected(status: 401)))
        #expect(await second.next() == .ended(.refreshRejected(status: 401)))
    }
}
