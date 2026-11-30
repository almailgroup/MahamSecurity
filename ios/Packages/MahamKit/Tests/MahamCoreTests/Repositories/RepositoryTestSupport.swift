import Foundation
import Testing
@testable import MahamCore

#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

/// Plays the device: a fixed id, and a push token that can be missing or fail to arrive.
final class StubDevice: DeviceIdentityProvider, @unchecked Sendable {
    enum PushOutcome {
        case token(String?)
        case failure
    }

    struct PushUnavailable: Error {}

    static let id = "6F1E5C0A-2B7D-4E5F-9A1B-0C2D3E4F5A6B"

    private let lock = NSLock()
    private var outcomes: [PushOutcome]
    private var fetches = 0
    private var deletions = 0

    /// The outcomes are used in order; the last one repeats.
    init(push outcomes: PushOutcome...) {
        self.outcomes = outcomes.isEmpty ? [.token("fcm-token-1")] : outcomes
    }

    var pushTokenFetches: Int { lock.withLock { fetches } }
    var pushTokenDeletions: Int { lock.withLock { deletions } }

    func deviceID() async -> String { Self.id }

    func pushToken() async throws -> String? {
        let outcome = lock.withLock {
            fetches += 1
            return outcomes.count > 1 ? outcomes.removeFirst() : outcomes[0]
        }
        switch outcome {
        case .token(let token): return token
        case .failure: throw PushUnavailable()
        }
    }

    func deletePushToken() async {
        lock.withLock { deletions += 1 }
    }
}

enum RepositoryFixture {
    static let tokens = TokenPair(accessToken: "access-1", refreshToken: "refresh-1")

    /// A server that answers by path and refuses everything else.
    static func server(_ routes: [String: HTTPResponse]) -> StubTransport.Handler {
        { request in
            guard let path = request.url?.path, let response = routes[path] else {
                return Fixture.plain(#"{"error":"No such route in this test."}"#, status: 500)
            }
            return response
        }
    }

    static func authRepository(
        tokens: TokenPair? = nil,
        device: StubDevice = StubDevice(),
        routes: [String: HTTPResponse]
    ) throws -> (repository: LiveAuthRepository, transport: StubTransport, store: InMemoryTokenStore, device: StubDevice) {
        let (client, transport, store) = try Fixture.client(tokens: tokens, handler: server(routes))
        let repository = LiveAuthRepository(client: client, tokenStore: store, device: device, pushTokenRetryDelays: [0, 0])
        return (repository, transport, store, device)
    }

    static func userRepository(
        routes: [String: HTTPResponse]
    ) throws -> (repository: LiveUserRepository, transport: StubTransport) {
        let (client, transport, _) = try Fixture.client(tokens: tokens, handler: server(routes))
        return (LiveUserRepository(client: client), transport)
    }

    /// The sign-in answer of `authController.loginUser` for the given account type.
    static func signInResponse(userType: Int, extraUserMembers: String = "") throws -> HTTPResponse {
        try Fixture.encrypted("""
        {
          "message": "Login successfully.",
          "data": {
            "accessToken": "access-1",
            "refreshToken": "refresh-1",
            "user": {
              "_id": "665f1c2ab7e4a1d2c3b4a596",
              "name": "Fahad Al-Mutairi",
              "email": "fahad@example.com",
              "mobile": "+965 55512345",
              "profileImage": null,
              "userType": \(userType),
              "roleId": null,
              "google2faStatus": 2\(extraUserMembers)
            }
          }
        }
        """)
    }
}

extension StubTransport {
    /// The single request the test expects to have been sent.
    func onlyRequest(sourceLocation: SourceLocation = #_sourceLocation) throws -> URLRequest {
        let all = requests
        try #require(all.count == 1, "Expected one request, found \(all.count).", sourceLocation: sourceLocation)
        return all[0]
    }
}
