package solutions.maham.core.session

import solutions.maham.core.model.AccountType
import solutions.maham.core.model.OtpPurpose
import solutions.maham.core.model.PasswordResetChallenge
import solutions.maham.core.model.SignInResult
import solutions.maham.core.model.TwoFactorSetup
import solutions.maham.core.model.User
import solutions.maham.core.network.ApiException
import solutions.maham.core.repository.AccountRepository
import solutions.maham.core.repository.AuthRepository
import solutions.maham.core.repository.SignInIdentifier

internal val DUMMY_TOKENS = AuthTokens("access-1", "refresh-1")

internal fun user(type: AccountType, id: String = "user-1", name: String = "Test User"): User =
    User(id = id, name = name, accountType = type)

internal fun signedIn(type: AccountType, vararg keys: String): SessionState.SignedIn =
    SessionState.SignedIn(user(type), keys.toSet())

/**
 * Behaves like the real repository towards the token store: a completed sign-in stores a pair,
 * both sign-outs remove it.
 */
internal class FakeAuthRepository(private val tokens: TokenStore) : AuthRepository {
    var signInAnswer: suspend () -> SignInResult = { error("signIn was not expected") }
    var twoFactorAnswer: suspend (code: String) -> SignInResult = { error("signInWithTwoFactor was not expected") }
    var signOutFailure: ApiException? = null

    var signOutCalls = 0
        private set
    var forceSignOutCalls = 0
        private set
    var lastTwoFactorCredentials: Pair<SignInIdentifier, String>? = null
        private set

    override suspend fun signIn(identifier: SignInIdentifier, password: String): SignInResult =
        signInAnswer().also(::storeTokensFor)

    override suspend fun signInWithTwoFactor(identifier: SignInIdentifier, password: String, code: String): SignInResult {
        lastTwoFactorCredentials = identifier to password
        return twoFactorAnswer(code).also(::storeTokensFor)
    }

    private fun storeTokensFor(result: SignInResult) {
        if (result is SignInResult.SignedIn) tokens.write(DUMMY_TOKENS)
    }

    override suspend fun signOut() {
        signOutCalls++
        signOutFailure?.let { throw it }
        tokens.clear()
    }

    override suspend fun forceSignOut() {
        forceSignOutCalls++
        tokens.clear()
    }

    override suspend fun requestPasswordReset(identifier: SignInIdentifier): PasswordResetChallenge = unused()

    override suspend fun verifyOtp(code: String, token: String, purpose: OtpPurpose, type: Int): String = unused()

    override suspend fun resendOtp(token: String, type: Int): String = unused()

    override suspend fun resetPassword(token: String, type: Int, password: String, confirmPassword: String) = unused()
}

internal class FakeAccountRepository : AccountRepository {
    var profileAnswer: suspend () -> User = { error("profile was not expected") }
    var permissionsAnswer: suspend () -> List<String> = { error("rolePermissions was not expected") }

    var profileCalls = 0
        private set
    var permissionCalls = 0
        private set

    override suspend fun profile(): User {
        profileCalls++
        return profileAnswer()
    }

    override suspend fun rolePermissions(): List<String> {
        permissionCalls++
        return permissionsAnswer()
    }

    override suspend fun changePassword(currentPassword: String, newPassword: String, confirmPassword: String) = unused()

    override suspend fun beginTwoFactorSetup(): TwoFactorSetup = unused()

    override suspend fun enableTwoFactor(code: String) = unused()

    override suspend fun disableTwoFactor(code: String) = unused()

    override suspend fun verifyTwoFactorCode(code: String) = unused()

    override suspend fun updateLanguage(languageCode: String) = unused()

    override suspend fun requestAccountDeletion() = unused()
}

private fun unused(): Nothing = error("Not part of the session tests")
