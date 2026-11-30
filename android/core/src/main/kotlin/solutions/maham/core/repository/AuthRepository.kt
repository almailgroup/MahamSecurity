package solutions.maham.core.repository

import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.withContext
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.LoginType
import solutions.maham.core.model.OtpPurpose
import solutions.maham.core.model.PasswordResetChallenge
import solutions.maham.core.model.SignInResult
import solutions.maham.core.model.User
import solutions.maham.core.network.ApiClient
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.ApiHeaders
import solutions.maham.core.network.AuthService
import solutions.maham.core.network.ForgotPasswordRequest
import solutions.maham.core.network.ResendOtpRequest
import solutions.maham.core.network.ResetPasswordRequest
import solutions.maham.core.network.SignInRequest
import solutions.maham.core.network.VerifyOtpRequest
import solutions.maham.core.network.apiCall
import solutions.maham.core.network.isHeaderSafe
import solutions.maham.core.session.AuthTokens
import solutions.maham.core.session.DeviceIdentity
import solutions.maham.core.session.TokenStore

/**
 * What the user typed into the "email or mobile" field, already told apart.
 *
 * Build it with [solutions.maham.core.validation.Validators.signInIdentifier] after the field
 * has passed validation.
 */
sealed interface SignInIdentifier {

    data class Email(val address: String) : SignInIdentifier

    /**
     * @property dialCode the country calling code without the plus sign, for example `965`.
     * @property number the national number as typed, a leading zero included.
     */
    data class Mobile(val dialCode: String, val number: String) : SignInIdentifier {
        /** The form the server stores and compares: plus sign, code, one space, number. */
        val formatted: String
            get() = "+$dialCode $number"
    }

    val loginType: LoginType
        get() = when (this) {
            is Email -> LoginType.EMAIL
            is Mobile -> LoginType.MOBILE
        }
}

/**
 * Sign-in, the forgotten-password flow and sign-out.
 *
 * Every function throws [ApiException] on failure. The server's message for the user is in
 * [ApiException.Http.serverMessage].
 */
interface AuthRepository {

    /**
     * Signs in with a password. On [SignInResult.SignedIn] the tokens are in the token store
     * and the returned user is the full profile.
     *
     * The device's push token and id travel with the request; that is how this device is
     * registered for notifications.
     *
     * Failures of note: 404 unknown user, wrong password or inactive role; 403 inactive
     * account, expired company package, or an account type the server refuses for an app.
     */
    suspend fun signIn(identifier: SignInIdentifier, password: String): SignInResult

    /**
     * Completes a sign-in that answered [SignInResult.TwoFactorRequired] with the code from the
     * authenticator app. A wrong code fails with HTTP 400.
     */
    suspend fun signInWithTwoFactor(identifier: SignInIdentifier, password: String, code: String): SignInResult

    /**
     * Sends a one-time code to the email address or mobile number of an active account.
     * An unknown identifier fails with HTTP 400; too many requests with HTTP 429.
     */
    suspend fun requestPasswordReset(identifier: SignInIdentifier): PasswordResetChallenge

    /**
     * Checks a one-time code.
     *
     * @param token the token that came with the code.
     * @param type the [LoginType] value of the flow.
     * @return the verified token for the next step. A wrong or expired code fails with HTTP 422.
     */
    suspend fun verifyOtp(code: String, token: String, purpose: OtpPurpose, type: Int): String

    /**
     * Sends the one-time code again.
     *
     * @return the token that replaces [token]; the old one no longer verifies.
     */
    suspend fun resendOtp(token: String, type: Int): String

    /**
     * Sets a new password with a verified [token]. Reusing the current password fails with
     * HTTP 409.
     */
    suspend fun resetPassword(token: String, type: Int, password: String, confirmPassword: String)

    /**
     * The user's own sign-out. The server closes this session and forgets the device's push
     * token; then the local push token and the stored tokens are removed.
     *
     * When the server call fails nothing is removed and the user stays signed in.
     */
    suspend fun signOut()

    /**
     * Ends the session without asking: after a forced logout or a session the server no longer
     * accepts. The server is told if tokens are still stored, its answer is ignored, and the
     * local push token and the stored tokens are always removed. Never throws [ApiException].
     */
    suspend fun forceSignOut()
}

class DefaultAuthRepository(
    client: ApiClient,
    private val tokenStore: TokenStore,
    private val device: DeviceIdentity,
    private val accounts: AccountRepository,
) : AuthRepository {

    private val service: AuthService = client.create()

    override suspend fun signIn(identifier: SignInIdentifier, password: String): SignInResult =
        authenticate(identifier, password, code = null)

    override suspend fun signInWithTwoFactor(
        identifier: SignInIdentifier,
        password: String,
        code: String,
    ): SignInResult = authenticate(identifier, password, code)

    private suspend fun authenticate(identifier: SignInIdentifier, password: String, code: String?): SignInResult {
        val deviceId = device.deviceId()
        val request = SignInRequest(
            type = identifier.loginType.value,
            email = (identifier as? SignInIdentifier.Email)?.address,
            mobile = (identifier as? SignInIdentifier.Mobile)?.formatted,
            password = password,
            pushToken = currentPushToken(),
            deviceId = deviceId,
            otp = code,
        )
        val result = apiCall { if (code == null) service.login(request) else service.twoFactorLogin(request) }
        if (code == null && result.message == TWO_FACTOR_REQUIRED) return SignInResult.TwoFactorRequired

        val accessToken = result.data.accessToken.orEmpty()
        val signedInUser = result.data.user
        if (accessToken.isEmpty() || signedInUser == null) throw ApiException.InvalidResponse()

        // The server lets some account types in that the app has no screens for. Storing such
        // a session would open the app for that account on the next start.
        if (!signedInUser.accountType.allowsMobileAppLogin) {
            closeServerSession(deviceId, accessToken)
            return SignInResult.AccountTypeRefused(signedInUser.accountType)
        }

        tokenStore.write(AuthTokens(accessToken, result.data.refreshToken.orEmpty()))
        val user = try {
            resolveProfile(signedInUser)
        } catch (failure: Throwable) {
            // Half a sign-in must not survive: the screen stays on the form, so the stored
            // session would only show up, unannounced, on the next start.
            abandonSession(deviceId)
            throw failure
        }
        if (!user.accountType.allowsMobileAppLogin) {
            abandonSession(deviceId)
            return SignInResult.AccountTypeRefused(user.accountType)
        }
        return SignInResult.SignedIn(user)
    }

    /** The full profile, with the account type of the sign-in response when the profile has none. */
    private suspend fun resolveProfile(signedInUser: User): User {
        val profile = accounts.profile()
        return if (profile.accountType == AccountType.UNKNOWN) {
            profile.copy(accountType = signedInUser.accountType)
        } else {
            profile
        }
    }

    private suspend fun abandonSession(deviceId: String) {
        val accessToken = tokenStore.read()?.accessToken
        tokenStore.clear()
        if (accessToken != null) {
            withContext(NonCancellable) { closeServerSession(deviceId, accessToken) }
        }
    }

    /** Closes a session by its token, whether or not that token is stored. Failures are ignored. */
    private suspend fun closeServerSession(deviceId: String, accessToken: String) {
        if (!accessToken.isHeaderSafe()) return
        ignoringFailure { service.logOut(deviceId, ApiHeaders.BEARER_PREFIX + accessToken) }
    }

    private suspend fun currentPushToken(): String? = try {
        device.pushToken()?.takeIf { it.isNotEmpty() }
    } catch (cancellation: CancellationException) {
        throw cancellation
    } catch (_: Exception) {
        // Signing in matters more than notifications; the token is registered at the next sign-in.
        null
    }

    override suspend fun requestPasswordReset(identifier: SignInIdentifier): PasswordResetChallenge {
        val request = ForgotPasswordRequest(
            type = identifier.loginType.value,
            email = (identifier as? SignInIdentifier.Email)?.address,
            mobile = (identifier as? SignInIdentifier.Mobile)?.formatted,
        )
        val challenge = apiCall { service.forgotPassword(request) }.data
        if (challenge.token.isEmpty()) throw ApiException.InvalidResponse()
        return challenge
    }

    override suspend fun verifyOtp(code: String, token: String, purpose: OtpPurpose, type: Int): String {
        val request = VerifyOtpRequest(otp = code, token = token, verifyType = purpose.value, type = type)
        return apiCall { service.verifyOtp(request) }.data.token.requireToken()
    }

    override suspend fun resendOtp(token: String, type: Int): String =
        apiCall { service.resendOtp(ResendOtpRequest(preToken = token, type = type)) }.data.token.requireToken()

    override suspend fun resetPassword(token: String, type: Int, password: String, confirmPassword: String) {
        val request = ResetPasswordRequest(
            type = type,
            token = token,
            password = password,
            confirmPassword = confirmPassword,
        )
        apiCall { service.resetPassword(request) }
    }

    override suspend fun signOut() {
        val deviceId = device.deviceId()
        apiCall { service.logOut(deviceId, authorization = null) }
        clearLocalSession()
    }

    override suspend fun forceSignOut() {
        if (tokenStore.read() != null) {
            ignoringFailure { service.logOut(device.deviceId(), authorization = null) }
        }
        clearLocalSession()
    }

    private suspend fun clearLocalSession() {
        tokenStore.clear()
        ignoringFailure { device.deletePushToken() }
    }

    // The flow cannot continue without the token, so its absence is a failure, not a default.
    private fun String.requireToken(): String = ifEmpty { throw ApiException.InvalidResponse() }

    private suspend fun ignoringFailure(block: suspend () -> Unit) {
        try {
            apiCall(block)
        } catch (cancellation: CancellationException) {
            throw cancellation
        } catch (_: Exception) {
            // Best effort by contract.
        }
    }

    private companion object {
        /** Not a translated text: the server sends this key as the message when a code is needed. */
        const val TWO_FACTOR_REQUIRED = "2fa_enable"
    }
}
