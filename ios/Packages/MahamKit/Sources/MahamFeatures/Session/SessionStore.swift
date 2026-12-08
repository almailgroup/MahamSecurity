import Foundation
import Observation
import MahamCore

/// Where the app is between launch and a signed-in user. The root view shows one screen
/// family per case.
public enum SessionState: Sendable, Hashable {
    /// The stored session has not been read yet.
    case launching
    /// No session. The intro comes first while `SessionStore.showsIntro` is true, then the
    /// sign-in screen.
    case signedOut
    /// The password was accepted and the account has two-factor on: the code of the
    /// authenticator app is awaited.
    case twoFactorPending
    case signedIn
}

/// How a sign-in attempt that the server accepted ended.
public enum SignInOutcome: Sendable, Equatable {
    case signedIn
    case twoFactorRequired
    /// The account exists but its type may not use the mobile app. Nothing was stored. The
    /// Flutter app shows `thisUserHasNotLoggedInThroughTheApp`.
    case accountNotAllowed(AccountType)
}

/// The signed-in state of the app: restoring a session at launch, sign-in with its
/// two-factor step, sign-out, forced sign-out, and the current user with the permissions of
/// their role.
///
/// A session ends only on the signals meant for it: the user signs out, the HTTP layer
/// reports that the server no longer accepts the tokens, or the server sends a forced
/// sign-out. A refusal with HTTP 403 does not end it; the server uses that status for many
/// unrelated refusals and answers 401 when an account or a company is deactivated.
@MainActor
@Observable
public final class SessionStore {
    public private(set) var state: SessionState = .launching

    /// The signed-in user. Nil unless `state` is `.signedIn`.
    public private(set) var user: User?

    /// The permission keys of the user's role. Only a Company role has any.
    public private(set) var permissions: PermissionSet = .empty

    /// Whether the intro is still to be shown before the sign-in screen. Kept at sign-out.
    public private(set) var showsIntro: Bool

    /// True while a sign-out, asked for or forced, is talking to the server. The user is
    /// still signed in during that time; the views block input.
    public private(set) var isSigningOut = false

    /// The filters applied to each list during this session; emptied when the session
    /// starts or ends.
    public let filterMemory = FilterMemory()

    /// The last reasons the user typed to reject a request, which the reject sheets offer
    /// again. Kept in the preferences, which sign-out empties.
    public let recentReasons: RecentReasons

    private let auth: any AuthRepository
    private let users: any UserRepository
    private let tokenStore: any TokenStore
    private let cache: SessionCache

    /// The two-factor step sends the identifier and password again, so they wait here, in
    /// memory only. Killing the app at that step means starting again at the sign-in screen.
    @ObservationIgnored private var pendingCredentials: SignInCredentials?
    /// Counts sessions, so that an answer to a request of an earlier session is dropped.
    @ObservationIgnored private var generation = 0
    @ObservationIgnored private var isRestoring = false
    @ObservationIgnored private var isLoadingPermissions = false
    @ObservationIgnored private var permissionsRefreshRequested = false
    @ObservationIgnored private var forcedSignOutRequested = false
    @ObservationIgnored private var stateObservers: [@MainActor (SessionState) -> Void] = []
    @ObservationIgnored private var permissionObservers: [@MainActor () -> Void] = []
    @ObservationIgnored private var eventListener: CancelOnDeinit?

    /// - Parameters:
    ///   - tokenStore: The store the API client and `auth` use.
    ///   - sessionEvents: The API client's `sessionEvents`. A forced sign-out received over
    ///     the socket goes through `forceSignOut()` instead.
    public init(
        auth: any AuthRepository,
        users: any UserRepository,
        tokenStore: any TokenStore,
        preferences: any PreferencesStore,
        sessionEvents: SessionEvents
    ) {
        self.auth = auth
        self.users = users
        self.tokenStore = tokenStore
        self.cache = SessionCache(preferences: preferences)
        self.recentReasons = RecentReasons(preferences: preferences)
        self.showsIntro = cache.showsIntro

        // Subscribed here, before any request can be made, so that no event is missed.
        let events = sessionEvents.stream()
        eventListener = CancelOnDeinit(Task { [weak self] in
            for await event in events {
                await self?.handle(event)
            }
        })
    }

    public var accountType: AccountType {
        user?.accountType ?? .unknown
    }

    /// The one place that answers whether the current user may see or do something.
    public var access: AccessControl {
        AccessControl(accountType: accountType, permissions: permissions)
    }

    /// Calls the observer after every change of `state`, on the main actor and before the
    /// views are redrawn. `user` and `permissions` already match the new state. For state
    /// that must follow the session, such as the shell's navigation.
    public func onStateChange(_ observer: @escaping @MainActor (SessionState) -> Void) {
        stateObservers.append(observer)
    }

    /// Calls the observer when a refresh during the session has changed the permission keys
    /// of the user's role, for example after the socket event `roleUpdated`. For data that
    /// was loaded under the old keys. A change of session is reported by `onStateChange`
    /// instead.
    public func onPermissionsChange(_ observer: @escaping @MainActor () -> Void) {
        permissionObservers.append(observer)
    }

    // MARK: Launch

    /// Decides the first screen from what is stored, without waiting for the network: no
    /// tokens means signed out; tokens with the cached user mean signed in at once, and the
    /// profile and permissions are then refreshed. Returns when that refresh has ended.
    public func restore() async {
        guard state == .launching, !isRestoring else { return }
        isRestoring = true
        defer { isRestoring = false }

        guard await tokenStore.tokens() != nil else {
            cache.clearSession()
            transition(to: .signedOut)
            return
        }
        guard let cachedUser = cache.user(), cachedUser.accountType.allowsMobileSignIn else {
            // Tokens without their user: the Keychain outlives an uninstall and the
            // preferences do not. Such a session is ended, not resumed, so that a
            // reinstalled app starts signed out as the Flutter app does.
            await auth.endSession()
            cache.clearSession()
            transition(to: .signedOut)
            return
        }

        generation += 1
        user = cachedUser
        // Read from the cache so that a Company role does not start with access-denied
        // screens until the refresh below has answered.
        permissions = cachedUser.accountType.isLimitedByPermissions ? cache.permissions() : .empty
        transition(to: .signedIn)

        // Without a connection the cached user stays; an expired session signs out inside.
        try? await refreshProfile()
    }

    /// Marks the intro as seen, by "Skip" or "Get Started".
    public func completeIntro() {
        cache.completeIntro()
        showsIntro = false
    }

    // MARK: Sign-in

    /// Signs in with an identifier and a password. Throws `APIError` when the server refuses
    /// the attempt or cannot be reached; the state is then unchanged.
    @discardableResult
    public func signIn(_ credentials: SignInCredentials) async throws -> SignInOutcome {
        guard state != .signedIn else { return .signedIn }
        let result = try await auth.signIn(credentials)
        return try await conclude(result, credentials: credentials)
    }

    /// Completes a sign-in that is waiting for the code of the authenticator app. A wrong
    /// code throws (HTTP 400) and the step stays open.
    @discardableResult
    public func verifyTwoFactor(code: String) async throws -> SignInOutcome {
        guard state == .twoFactorPending, let credentials = pendingCredentials else {
            throw APIError.invalidRequest("No sign-in is waiting for an authenticator code.")
        }
        let result = try await auth.signIn(credentials, authenticatorCode: code)
        return try await conclude(result, credentials: credentials)
    }

    /// Leaves the two-factor step and returns to the sign-in screen.
    public func cancelTwoFactor() {
        guard state == .twoFactorPending else { return }
        pendingCredentials = nil
        transition(to: .signedOut)
    }

    private func conclude(_ result: SignInResult, credentials: SignInCredentials) async throws -> SignInOutcome {
        switch result {
        case .twoFactorRequired:
            pendingCredentials = credentials
            transition(to: .twoFactorPending)
            return .twoFactorRequired

        case .accountNotAllowed(let accountType):
            pendingCredentials = nil
            transition(to: .signedOut)
            return .accountNotAllowed(accountType)

        case .signedIn(let session):
            let profile: User
            do {
                profile = try await users.profile().keepingAccountType(of: session.user)
            } catch {
                // The sign-in answer is only the short form of the user. Without the full
                // profile the attempt fails as a whole and leaves no session behind, where
                // the Flutter app shows the error and keeps the tokens.
                await auth.endSession()
                throw error
            }
            guard profile.accountType.allowsMobileSignIn else {
                await auth.endSession()
                pendingCredentials = nil
                transition(to: .signedOut)
                return .accountNotAllowed(profile.accountType)
            }
            var rolePermissions = PermissionSet.empty
            if profile.accountType.isLimitedByPermissions {
                // A failure here does not undo the sign-in. The user starts with no
                // permissions and the next refresh fills them in.
                rolePermissions = (try? await users.rolePermissions()) ?? .empty
            }
            begin(user: profile, permissions: rolePermissions)
            return .signedIn
        }
    }

    private func begin(user newUser: User, permissions newPermissions: PermissionSet) {
        generation += 1
        pendingCredentials = nil
        user = newUser
        permissions = newPermissions
        cache.save(user: newUser)
        cache.save(permissions: newPermissions)
        transition(to: .signedIn)
    }

    // MARK: Profile and permissions

    /// Fetches the profile again and, for a Company role, the permissions of the role.
    /// Throws `APIError` when the profile could not be fetched; the current user stays.
    public func refreshProfile() async throws {
        guard state == .signedIn, let current = user else { return }
        let startedIn = generation
        let fetched: User
        do {
            fetched = try await users.profile()
        } catch {
            await endSessionIfEnded(by: error, startedIn: startedIn)
            throw error
        }
        guard state == .signedIn, generation == startedIn else { return }
        store(user: fetched.keepingAccountType(of: current))
        await refreshPermissions()
    }

    /// Publishes a change of the user's own record made on this device, such as an edited
    /// profile, without asking the server again.
    public func replaceUser(_ changed: User) {
        guard state == .signedIn, let current = user else { return }
        store(user: changed.keepingAccountType(of: current))
    }

    /// Fetches the permission keys of the user's role. Does nothing for any account type
    /// other than a Company role, which the server would refuse. A failed request leaves
    /// the current keys in place.
    ///
    /// Call it when the profile menu opens or is returned to, when a permission-guarded
    /// list opens, and on the socket event `roleUpdated`.
    public func refreshPermissions() async {
        guard state == .signedIn, accountType.isLimitedByPermissions else { return }
        guard !isLoadingPermissions else {
            // The running request may have read the role before the change that caused
            // this call, so it is repeated once it has answered.
            permissionsRefreshRequested = true
            return
        }
        isLoadingPermissions = true
        defer { isLoadingPermissions = false }

        repeat {
            permissionsRefreshRequested = false
            guard state == .signedIn, accountType.isLimitedByPermissions else { return }
            let startedIn = generation
            do {
                let fetched = try await users.rolePermissions()
                if state == .signedIn, generation == startedIn {
                    // Assigning equal keys would still redraw every screen that reads them.
                    if fetched != permissions {
                        permissions = fetched
                        for observer in permissionObservers {
                            observer()
                        }
                    }
                    cache.save(permissions: fetched)
                }
            } catch {
                await endSessionIfEnded(by: error, startedIn: startedIn)
            }
        } while permissionsRefreshRequested
    }

    private func store(user newUser: User) {
        user = newUser
        cache.save(user: newUser)
    }

    // MARK: Sign-out

    /// Signs out because the user asked. Throws `APIError` when the server could not be
    /// told, for example without a connection; the user then stays signed in, as in the
    /// Flutter app.
    public func signOut() async throws {
        guard state == .signedIn, !isSigningOut else { return }
        isSigningOut = true
        defer { isSigningOut = false }
        do {
            try await auth.signOut()
        } catch {
            // A session the server has dropped, or one that must end anyway, is not kept
            // because the request failed.
            guard Self.isSessionEnded(error) || forcedSignOutRequested else { throw error }
            await auth.endSession()
        }
        finishSignOut()
    }

    /// Signs out without asking: for the socket event `forceLogout`, and for a session the
    /// server no longer accepts. The server is told when tokens are still stored and its
    /// answer is ignored. No message explains the sign-out, as in the Flutter app.
    public func forceSignOut() async {
        guard state == .signedIn else { return }
        guard !isSigningOut else {
            forcedSignOutRequested = true
            return
        }
        isSigningOut = true
        defer { isSigningOut = false }
        await auth.endSession()
        finishSignOut()
    }

    private func handle(_ event: SessionEvent) async {
        switch event {
        case .ended:
            await forceSignOut()
        }
    }

    private func endSessionIfEnded(by error: any Error, startedIn startGeneration: Int) async {
        guard Self.isSessionEnded(error), generation == startGeneration else { return }
        await forceSignOut()
    }

    private func finishSignOut() {
        generation += 1
        forcedSignOutRequested = false
        pendingCredentials = nil
        user = nil
        permissions = .empty
        cache.clearSession()
        transition(to: .signedOut)
    }

    private func transition(to newState: SessionState) {
        guard state != newState else { return }
        state = newState
        filterMemory.clear()
        for observer in stateObservers {
            observer(newState)
        }
    }

    private static func isSessionEnded(_ error: any Error) -> Bool {
        (error as? APIError) == .sessionEnded
    }
}

/// Stops the task when its owner goes away. A main-actor class cannot cancel a task from
/// its own `deinit`.
private final class CancelOnDeinit: Sendable {
    private let task: Task<Void, Never>

    init(_ task: Task<Void, Never>) {
        self.task = task
    }

    deinit {
        task.cancel()
    }
}
