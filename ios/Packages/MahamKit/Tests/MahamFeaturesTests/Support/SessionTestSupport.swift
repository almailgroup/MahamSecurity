import Foundation
import MahamCore
@testable import MahamFeatures

/// A value shared between a test and the stub it drives, which is called off the main actor.
final class Locked<Value>: @unchecked Sendable {
    private let lock = NSLock()
    private var value: Value

    init(_ value: Value) {
        self.value = value
    }

    func get() -> Value {
        lock.withLock { value }
    }

    func set(_ newValue: Value) {
        lock.withLock { value = newValue }
    }

    @discardableResult
    func update<Result>(_ body: (inout Value) -> Result) -> Result {
        lock.withLock { body(&value) }
    }
}

/// Holds a stubbed call until the test lets it go on, to test what happens meanwhile.
actor Gate {
    private var isOpen = false
    private var arrivals = 0
    private var waiters: [CheckedContinuation<Void, Never>] = []

    var hasArrival: Bool { arrivals > 0 }

    func pass() async {
        arrivals += 1
        guard !isOpen else { return }
        await withCheckedContinuation { waiters.append($0) }
    }

    func open() {
        isOpen = true
        for waiter in waiters {
            waiter.resume()
        }
        waiters = []
    }
}

/// Outcomes used in order; the last one repeats.
struct Script<Value: Sendable>: Sendable {
    private var outcomes: [Result<Value, APIError>]

    init(_ outcomes: [Result<Value, APIError>]) {
        precondition(!outcomes.isEmpty)
        self.outcomes = outcomes
    }

    mutating func next() -> Result<Value, APIError> {
        outcomes.count > 1 ? outcomes.removeFirst() : outcomes[0]
    }
}

/// Plays the sign-in and sign-out calls, and treats the token store as the live
/// repository does: tokens are saved by an accepted sign-in and cleared by a sign-out.
final class StubAuthRepository: AuthRepository, @unchecked Sendable {
    struct Calls: Sendable {
        var signIns = 0
        var authenticatorCodes: [String] = []
        var signOuts = 0
        var endedSessions = 0
    }

    static let tokens = TokenPair(accessToken: "access-1", refreshToken: "refresh-1")

    let calls = Locked(Calls())
    let signInOutcome: Locked<Result<SignInResult, APIError>>
    let twoFactorOutcome: Locked<Result<SignInResult, APIError>>
    let signOutFailure = Locked<APIError?>(nil)
    let signOutGate = Locked<Gate?>(nil)

    private let tokenStore: any TokenStore

    init(tokenStore: any TokenStore, signIn outcome: Result<SignInResult, APIError> = .failure(.noConnection)) {
        self.tokenStore = tokenStore
        self.signInOutcome = Locked(outcome)
        self.twoFactorOutcome = Locked(outcome)
    }

    static func accepted(_ user: User) -> Result<SignInResult, APIError> {
        .success(.signedIn(AuthSession(tokens: tokens, user: user)))
    }

    func signIn(_ credentials: SignInCredentials) async throws -> SignInResult {
        calls.update { $0.signIns += 1 }
        return try await finish(signInOutcome.get())
    }

    func signIn(_ credentials: SignInCredentials, authenticatorCode: String) async throws -> SignInResult {
        calls.update { $0.authenticatorCodes.append(authenticatorCode) }
        return try await finish(twoFactorOutcome.get())
    }

    private func finish(_ outcome: Result<SignInResult, APIError>) async throws -> SignInResult {
        let result = try outcome.get()
        if case .signedIn(let session) = result {
            await tokenStore.save(session.tokens)
        }
        return result
    }

    func signOut() async throws {
        calls.update { $0.signOuts += 1 }
        await signOutGate.get()?.pass()
        if let failure = signOutFailure.get() {
            throw failure
        }
        await tokenStore.clear()
    }

    func endSession() async {
        calls.update { $0.endedSessions += 1 }
        await tokenStore.clear()
    }

    func requestPasswordReset(for identifier: SignInIdentifier) async throws -> OTPChallenge {
        throw APIError.invalidRequest("Not part of these tests.")
    }

    func verifyOneTimeCode(_ code: String, for challenge: OTPChallenge) async throws -> String {
        throw APIError.invalidRequest("Not part of these tests.")
    }

    func resendOneTimeCode(for challenge: OTPChallenge) async throws -> OTPChallenge {
        throw APIError.invalidRequest("Not part of these tests.")
    }

    func resetPassword(
        token: String,
        loginType: LoginType,
        newPassword: String,
        confirmPassword: String
    ) async throws {
        throw APIError.invalidRequest("Not part of these tests.")
    }
}

/// Plays the profile and permission calls.
final class StubUserRepository: UserRepository, @unchecked Sendable {
    struct Calls: Sendable {
        var profiles = 0
        var permissions = 0
    }

    let calls = Locked(Calls())
    let profileScript: Locked<Script<User>>
    let permissionScript: Locked<Script<PermissionSet>>
    let profileGate = Locked<Gate?>(nil)
    let permissionGate = Locked<Gate?>(nil)

    init(
        profile: [Result<User, APIError>] = [.failure(.noConnection)],
        permissions: [Result<PermissionSet, APIError>] = [.failure(.noConnection)]
    ) {
        self.profileScript = Locked(Script(profile))
        self.permissionScript = Locked(Script(permissions))
    }

    func profile() async throws -> User {
        calls.update { $0.profiles += 1 }
        let outcome = profileScript.update { $0.next() }
        await profileGate.get()?.pass()
        return try outcome.get()
    }

    func rolePermissions() async throws -> PermissionSet {
        calls.update { $0.permissions += 1 }
        let outcome = permissionScript.update { $0.next() }
        await permissionGate.get()?.pass()
        return try outcome.get()
    }

    func changePassword(current: String, new: String, confirmation: String) async throws {
        throw APIError.invalidRequest("Not part of these tests.")
    }

    func generateTwoFactorSecret() async throws -> TwoFactorSetup {
        throw APIError.invalidRequest("Not part of these tests.")
    }

    func toggleTwoFactor(code: String) async throws {
        throw APIError.invalidRequest("Not part of these tests.")
    }

    func verifyTwoFactorCode(_ code: String) async throws {
        throw APIError.invalidRequest("Not part of these tests.")
    }
}

enum Sample {
    static let credentials = SignInCredentials(identifier: .email("guard@example.com"), password: "dummy-password")

    static func user(_ accountType: AccountType, name: String = "Sample User") -> User {
        User(id: "user-\(accountType)", name: name, email: "user@example.com", accountType: accountType)
    }

    static let staffPermissions = PermissionSet([.companyDashboard, .employeeList, .shiftingList])
}

/// One session store with everything it talks to.
@MainActor
struct SessionHarness {
    let tokenStore: InMemoryTokenStore
    let preferences = InMemoryPreferencesStore()
    let events = SessionEvents()
    let auth: StubAuthRepository
    let users: StubUserRepository
    let session: SessionStore

    init(
        tokens: TokenPair? = nil,
        cachedUser: User? = nil,
        cachedPermissions: PermissionSet = .empty,
        signIn: Result<SignInResult, APIError> = .failure(.noConnection),
        profile: [Result<User, APIError>] = [.failure(.noConnection)],
        permissions: [Result<PermissionSet, APIError>] = [.failure(.noConnection)]
    ) {
        tokenStore = InMemoryTokenStore(tokens: tokens)
        let cache = SessionCache(preferences: preferences)
        if let cachedUser {
            cache.save(user: cachedUser)
        }
        cache.save(permissions: cachedPermissions)
        auth = StubAuthRepository(tokenStore: tokenStore, signIn: signIn)
        users = StubUserRepository(profile: profile, permissions: permissions)
        session = SessionStore(
            auth: auth,
            users: users,
            tokenStore: tokenStore,
            preferences: preferences,
            sessionEvents: events
        )
    }

    /// A store that has restored a session of the given account type from the cache.
    static func signedIn(
        as accountType: AccountType,
        permissions: PermissionSet = .empty
    ) async -> SessionHarness {
        let harness = SessionHarness(
            tokens: StubAuthRepository.tokens,
            cachedUser: Sample.user(accountType),
            cachedPermissions: permissions
        )
        await harness.session.restore()
        return harness
    }

    var cachedUser: User? {
        SessionCache(preferences: preferences).user()
    }

    var cachedPermissions: PermissionSet {
        SessionCache(preferences: preferences).permissions()
    }
}

/// Waits for something that another task does. False when it did not happen in time.
@MainActor
func eventually(within timeout: Duration = .seconds(5), _ condition: @MainActor () async -> Bool) async -> Bool {
    let deadline = ContinuousClock.now + timeout
    while await !condition() {
        if ContinuousClock.now >= deadline { return false }
        try? await Task.sleep(for: .milliseconds(2))
    }
    return true
}
