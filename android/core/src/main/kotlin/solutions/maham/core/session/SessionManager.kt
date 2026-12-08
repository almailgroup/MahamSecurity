package solutions.maham.core.session

import java.util.concurrent.atomic.AtomicBoolean
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.SignInResult
import solutions.maham.core.model.User
import solutions.maham.core.network.ApiException
import solutions.maham.core.repository.AccountRepository
import solutions.maham.core.repository.AuthRepository
import solutions.maham.core.repository.SignInIdentifier

/**
 * Something that holds data of the signed-in user (a socket, cached screen state) and must let
 * go of it when the session ends, however it ends.
 */
fun interface SessionEndListener {
    suspend fun onSessionEnded()
}

/**
 * The one owner of "who is signed in". Screens read [state] and call the transitions; nothing
 * else writes the user, the permission keys or the stored session.
 *
 * Start-up: collect [collectSessionEnd] for the life of the process, then call [restore].
 */
class SessionManager(
    private val auth: AuthRepository,
    private val accounts: AccountRepository,
    private val tokens: TokenStore,
    private val storage: SessionStorage,
    private val events: SessionEvents,
    private val endListeners: Set<SessionEndListener> = emptySet(),
) {
    private val current = MutableStateFlow<SessionState>(SessionState.Launching)

    val state: StateFlow<SessionState> = current.asStateFlow()

    // Every change of who is signed in happens under this lock, one at a time.
    private val transition = Mutex()

    // Counts sessions. A profile or permission answer that was requested in one session must
    // not be written into the next one. Changed only under the lock.
    @Volatile
    private var epoch = 0

    private val permissionRefreshRunning = AtomicBoolean(false)

    /** The lists' filters for this session; forgotten at every sign-in and sign-out. */
    val filterMemory = FilterMemory()

    /** The last reasons this person typed to reject a request, kept on the device until sign-out. */
    val recentReasons = RecentReasons(storage)

    /**
     * Decides the state at process start. Without tokens nobody is signed in. With tokens and a
     * stored user the app is signed in at once and the profile is refreshed behind it; a
     * refresh that fails for lack of network changes nothing, one that fails because the
     * session has expired signs the user out. Returns when the refresh has finished.
     */
    suspend fun restore() {
        var startedIn = 0
        val cached = transition.withLock {
            if (current.value != SessionState.Launching) return
            if (tokens.read() == null) {
                // Whatever an earlier session left behind must not show up in a later one.
                closeLocally()
                return
            }
            val user = storage.user()
            if (user != null) {
                if (!user.accountType.allowsMobileAppLogin) {
                    end()
                    return
                }
                current.value = SessionState.SignedIn(user, storage.permissions())
            }
            startedIn = epoch
            user
        }

        val profile = try {
            accounts.profile()
        } catch (failure: ApiException) {
            // Tokens without a stored user are the remains of a sign-in that never finished.
            // With no profile there is nothing to show for them, so they go.
            if (failure is ApiException.SessionEnded || cached == null) forceSignOutIf(startedIn)
            return
        }
        val user = profile.withAccountTypeOf(cached)
        if (!adopt(user, startedIn)) return
        if (user.accountType.usesRolePermissions) {
            try {
                refreshPermissions()
            } catch (_: ApiException) {
                // The stored list stays in use until a later refresh succeeds.
            }
        }
    }

    /**
     * Follows the HTTP layer's signal that the session could not be renewed and signs the user
     * out wherever the app is. It never returns; collect it in a scope that lives as long as
     * the process, and start collecting before the first request, because the signal is not
     * replayed.
     */
    suspend fun collectSessionEnd(): Nothing {
        events.ended.collect {
            transition.withLock {
                // The signal means the tokens are gone. If a pair is stored, a new sign-in has
                // already replaced the session the signal was about.
                val stillMeant = tokens.read() == null
                val hasSession = current.value is SessionState.SignedIn || current.value == SessionState.Launching
                if (stillMeant && hasSession) end()
            }
        }
    }

    /**
     * Signs in with a password and moves to [SessionState.SignedIn] or
     * [SessionState.TwoFactorPending]. A refused account type changes nothing. For a company
     * role the permission keys are loaded before the state changes, so the first screen is
     * drawn with them.
     *
     * @throws ApiException when the server refuses the credentials or cannot be reached.
     */
    suspend fun signIn(identifier: SignInIdentifier, password: String): SignInResult = transition.withLock {
        // A second tap that arrives after the first one succeeded.
        current.value.user?.let { return SignInResult.SignedIn(it) }
        settle(auth.signIn(identifier, password), identifier, password)
    }

    /**
     * Completes a pending two-factor sign-in with the authenticator code. A wrong code throws
     * and leaves the state pending, so the user can try again.
     *
     * @throws ApiException as [signIn].
     * @throws IllegalStateException when no two-factor sign-in is pending.
     */
    suspend fun confirmTwoFactor(code: String): SignInResult = transition.withLock {
        current.value.user?.let { return SignInResult.SignedIn(it) }
        val pending = current.value as? SessionState.TwoFactorPending
            ?: throw IllegalStateException("No two-factor sign-in is pending")
        settle(auth.signInWithTwoFactor(pending.identifier, pending.password, code), pending.identifier, pending.password)
    }

    /** Leaves the two-factor challenge and forgets the credentials. */
    fun cancelTwoFactor() {
        current.update { if (it is SessionState.TwoFactorPending) SessionState.SignedOut else it }
    }

    /**
     * The user's own sign-out. The server is told first; when that fails the user stays signed
     * in and the failure is thrown, as in the Flutter app.
     *
     * @throws ApiException when the server call fails.
     */
    suspend fun signOut() {
        transition.withLock {
            if (current.value !is SessionState.SignedIn) return
            try {
                auth.signOut()
            } catch (_: ApiException.SessionEnded) {
                // The session was already dead on the server, which is what the user asked for.
                end()
                return
            }
            closeLocally()
        }
    }

    /**
     * Ends the session without asking the user: a forced logout from the server, or an account
     * that may no longer use the app. The server is told when tokens are still stored; its
     * answer does not matter. Never throws [ApiException].
     */
    suspend fun forceSignOut() {
        transition.withLock {
            if (current.value != SessionState.SignedOut) end()
        }
    }

    /**
     * Fetches the profile again and publishes it; for a company role the permission keys
     * follow. Does nothing when nobody is signed in.
     *
     * @throws ApiException when a request fails; the state keeps what it had.
     */
    suspend fun refreshProfile() {
        val before = current.value as? SessionState.SignedIn ?: return
        val startedIn = epoch
        val user = accounts.profile().withAccountTypeOf(before.user)
        if (!adopt(user, startedIn)) return
        if (user.accountType.usesRolePermissions) refreshPermissions()
    }

    /**
     * Fetches the permission keys of the user's role again. Only a company role has any; for
     * every other account the call returns at once, and so does a call made while another one
     * is running. A failure leaves the current keys in place.
     *
     * @throws ApiException when the request fails.
     */
    suspend fun refreshPermissions() {
        val before = current.value as? SessionState.SignedIn ?: return
        if (!before.accountType.usesRolePermissions) return
        if (!permissionRefreshRunning.compareAndSet(false, true)) return
        try {
            val startedIn = epoch
            val keys = accounts.rolePermissions().toSet()
            transition.withLock {
                val signedIn = current.value as? SessionState.SignedIn
                if (signedIn != null && epoch == startedIn) {
                    withContext(NonCancellable) {
                        storage.savePermissions(keys)
                        current.value = signedIn.copy(permissions = keys)
                    }
                }
            }
        } finally {
            permissionRefreshRunning.set(false)
        }
    }

    /**
     * Publishes and stores a change of the signed-in user that the app made itself, for
     * example after the profile or the language was saved on the server.
     */
    suspend fun updateUser(change: (User) -> User) {
        transition.withLock {
            val signedIn = current.value as? SessionState.SignedIn ?: return
            val user = change(signedIn.user)
            withContext(NonCancellable) {
                storage.saveUser(user)
                current.value = signedIn.copy(user = user)
            }
        }
    }

    private suspend fun settle(result: SignInResult, identifier: SignInIdentifier, password: String): SignInResult {
        when (result) {
            is SignInResult.SignedIn -> open(result.user)
            SignInResult.TwoFactorRequired -> current.value = SessionState.TwoFactorPending(identifier, password)
            // The repository has already closed the session; the screen shows why.
            is SignInResult.AccountTypeRefused -> Unit
        }
        return result
    }

    /** The last step of a sign-in. The tokens are stored by now, so it must not stop halfway. */
    private suspend fun open(user: User) = withContext(NonCancellable) {
        epoch++
        filterMemory.clear()
        storage.saveUser(user)
        val permissions = if (user.accountType.usesRolePermissions) permissionsAtSignIn() else emptySet()
        storage.savePermissions(permissions)
        current.value = SessionState.SignedIn(user, permissions)
    }

    private suspend fun permissionsAtSignIn(): Set<String> = try {
        accounts.rolePermissions().toSet()
    } catch (failure: ApiException) {
        if (failure is ApiException.SessionEnded) {
            // The tokens are gone again, so there is no session to open.
            end()
            throw failure
        }
        // Signing in matters more; the keys arrive with the next refresh.
        emptySet()
    }

    /** Publishes a fresh profile unless the session it was requested in is over. */
    private suspend fun adopt(user: User, startedIn: Int): Boolean {
        if (!user.accountType.allowsMobileAppLogin) {
            forceSignOutIf(startedIn)
            return false
        }
        return transition.withLock {
            if (epoch != startedIn) return false
            withContext(NonCancellable) {
                storage.saveUser(user)
                val permissions = (current.value as? SessionState.SignedIn)?.permissions ?: storage.permissions()
                current.value = SessionState.SignedIn(user, permissions)
            }
            true
        }
    }

    private suspend fun forceSignOutIf(startedIn: Int) {
        transition.withLock {
            if (epoch == startedIn) end()
        }
    }

    /** Call under the lock. */
    private suspend fun end() = withContext(NonCancellable) {
        auth.forceSignOut()
        closeLocally()
    }

    /** Call under the lock. The state changes last, so nobody acts on "signed out" too early. */
    private suspend fun closeLocally() = withContext(NonCancellable) {
        epoch++
        storage.clear()
        filterMemory.clear()
        for (listener in endListeners) {
            try {
                listener.onSessionEnded()
            } catch (_: Exception) {
                // One listener that fails must not leave the user half signed out.
            }
        }
        current.value = SessionState.SignedOut
    }

    /** The profile sometimes comes without an account type; the one already known then stays. */
    private fun User.withAccountTypeOf(known: User?): User =
        if (accountType == AccountType.UNKNOWN && known != null) copy(accountType = known.accountType) else this
}
