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
        var credentials: [SignInCredentials] = []
        var authenticatorCodes: [String] = []
        var signOuts = 0
        var endedSessions = 0
        var resetRequests: [SignInIdentifier] = []
        var verifications: [Verification] = []
        var resends: [OTPChallenge] = []
        var resets: [Reset] = []
    }

    struct Verification: Sendable, Equatable {
        let code: String
        let challenge: OTPChallenge
    }

    struct Reset: Sendable, Equatable {
        let token: String
        let loginType: LoginType
        let newPassword: String
        let confirmPassword: String
    }

    static let untested = APIError.invalidRequest("Not part of these tests.")

    static let tokens = TokenPair(accessToken: "access-1", refreshToken: "refresh-1")

    let calls = Locked(Calls())
    let signInOutcome: Locked<Result<SignInResult, APIError>>
    let twoFactorOutcome: Locked<Result<SignInResult, APIError>>
    let signOutFailure = Locked<APIError?>(nil)
    let signOutGate = Locked<Gate?>(nil)
    /// Holds a sign-in or a password-recovery call until the test opens it.
    let requestGate = Locked<Gate?>(nil)
    let resetRequestOutcome = Locked<Result<OTPChallenge, APIError>>(.failure(untested))
    let verificationOutcome = Locked<Result<String, APIError>>(.failure(untested))
    let resendOutcome = Locked<Result<OTPChallenge, APIError>>(.failure(untested))
    let resetFailure = Locked<APIError?>(untested)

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
        calls.update {
            $0.signIns += 1
            $0.credentials.append(credentials)
        }
        await requestGate.get()?.pass()
        return try await finish(signInOutcome.get())
    }

    func signIn(_ credentials: SignInCredentials, authenticatorCode: String) async throws -> SignInResult {
        calls.update { $0.authenticatorCodes.append(authenticatorCode) }
        await requestGate.get()?.pass()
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
        calls.update { $0.resetRequests.append(identifier) }
        await requestGate.get()?.pass()
        return try resetRequestOutcome.get().get()
    }

    func verifyOneTimeCode(_ code: String, for challenge: OTPChallenge) async throws -> String {
        calls.update { $0.verifications.append(Verification(code: code, challenge: challenge)) }
        await requestGate.get()?.pass()
        return try verificationOutcome.get().get()
    }

    func resendOneTimeCode(for challenge: OTPChallenge) async throws -> OTPChallenge {
        calls.update { $0.resends.append(challenge) }
        await requestGate.get()?.pass()
        return try resendOutcome.get().get()
    }

    func resetPassword(
        token: String,
        loginType: LoginType,
        newPassword: String,
        confirmPassword: String
    ) async throws {
        calls.update {
            $0.resets.append(Reset(
                token: token,
                loginType: loginType,
                newPassword: newPassword,
                confirmPassword: confirmPassword
            ))
        }
        await requestGate.get()?.pass()
        if let failure = resetFailure.get() {
            throw failure
        }
    }
}

/// Plays the calls about the user's own account: the profile and the permissions, which are
/// scripted, and the account settings, which succeed unless the test sets a failure.
final class StubUserRepository: UserRepository, @unchecked Sendable {
    struct Calls: Sendable {
        var profiles = 0
        var permissions = 0
        var passwordChanges: [PasswordChange] = []
        var secretRequests = 0
        var toggledCodes: [String] = []
        var verifiedCodes: [String] = []
        var savedLanguages: [String] = []
        var deletionRequests = 0
    }

    struct PasswordChange: Sendable, Equatable {
        let current: String
        let new: String
        let confirmation: String
    }

    let calls = Locked(Calls())
    let profileScript: Locked<Script<User>>
    let permissionScript: Locked<Script<PermissionSet>>
    let profileGate = Locked<Gate?>(nil)
    let permissionGate = Locked<Gate?>(nil)
    /// Holds an account-settings call until the test opens it.
    let settingsGate = Locked<Gate?>(nil)
    let passwordChangeFailure = Locked<APIError?>(nil)
    let secretScript = Locked(Script<TwoFactorSetup>([.failure(.noConnection)]))
    let toggleFailure = Locked<APIError?>(nil)
    let verifyFailure = Locked<APIError?>(nil)
    let languageFailure = Locked<APIError?>(nil)
    let deletionFailure = Locked<APIError?>(nil)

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
        calls.update {
            $0.passwordChanges.append(PasswordChange(current: current, new: new, confirmation: confirmation))
        }
        try await finish(passwordChangeFailure)
    }

    func generateTwoFactorSecret() async throws -> TwoFactorSetup {
        calls.update { $0.secretRequests += 1 }
        let outcome = secretScript.update { $0.next() }
        await settingsGate.get()?.pass()
        return try outcome.get()
    }

    func toggleTwoFactor(code: String) async throws {
        calls.update { $0.toggledCodes.append(code) }
        try await finish(toggleFailure)
    }

    func verifyTwoFactorCode(_ code: String) async throws {
        calls.update { $0.verifiedCodes.append(code) }
        try await finish(verifyFailure)
    }

    func saveLanguage(_ languageCode: String) async throws {
        calls.update { $0.savedLanguages.append(languageCode) }
        try await finish(languageFailure)
    }

    func requestAccountDeletion() async throws {
        calls.update { $0.deletionRequests += 1 }
        try await finish(deletionFailure)
    }

    private func finish(_ failure: Locked<APIError?>) async throws {
        await settingsGate.get()?.pass()
        if let failure = failure.get() {
            throw failure
        }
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
