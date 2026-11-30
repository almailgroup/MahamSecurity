package solutions.maham.core.session

import solutions.maham.core.model.AccountType
import solutions.maham.core.model.User
import solutions.maham.core.repository.SignInIdentifier

/** Where the app stands between "nobody is signed in" and "a user is signed in". */
sealed interface SessionState {

    /** The process has started and the stored session has not been looked at yet. */
    data object Launching : SessionState

    data object SignedOut : SessionState

    /**
     * The password was accepted and the server asks for an authenticator code. Nothing is
     * stored; the credentials live in memory only, so a killed app starts again at sign-in.
     */
    class TwoFactorPending(val identifier: SignInIdentifier, val password: String) : SessionState {
        // The credentials must not reach a log through a rendered state.
        override fun toString(): String = "TwoFactorPending(redacted)"
    }

    /**
     * @property permissions the keys of the user's role. Only a company role has any; every
     *   other account type is decided by the type alone. Ask [PermissionChecker] rather than
     *   reading the set.
     */
    data class SignedIn(val user: User, val permissions: Set<String> = emptySet()) : SessionState {
        val accountType: AccountType
            get() = user.accountType
    }
}

val SessionState.user: User?
    get() = (this as? SessionState.SignedIn)?.user

val SessionState.accountType: AccountType?
    get() = (this as? SessionState.SignedIn)?.accountType
