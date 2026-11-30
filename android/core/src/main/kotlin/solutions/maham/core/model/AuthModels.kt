package solutions.maham.core.model

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

/** How a sign-in attempt ended when the server accepted the credentials. */
sealed interface SignInResult {

    /** The session is stored and [user] is the full profile. */
    data class SignedIn(val user: User) : SignInResult

    /**
     * The account has two-factor on. Nothing is stored; ask for the authenticator code and
     * repeat the sign-in with it. The identifier and the password are kept in memory only.
     */
    data object TwoFactorRequired : SignInResult

    /**
     * The credentials are right but the account type may not use the mobile app. The session
     * the server opened has been closed again and nothing is stored. Flutter shows
     * `thisUserHasNotLoggedInThroughTheApp`.
     */
    data class AccountTypeRefused(val accountType: AccountType) : SignInResult
}

/**
 * The answer to a password-reset request: a one-time code is on its way and [token] names it.
 *
 * @property verifyType always [OtpPurpose.FORGOT_PASSWORD] here; sent back when verifying.
 * @property type the [LoginType] value the request was made with; sent back in each later step.
 */
@Serializable
data class PasswordResetChallenge(
    val token: String = "",
    @Serializable(with = LenientIntSerializer::class)
    val verifyType: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val type: Int? = null,
)

/**
 * A freshly generated two-factor secret. It replaces any earlier secret at once, but
 * two-factor only turns on when a code from it is confirmed.
 *
 * @property qrCodeDataUrl a `data:image/png;base64,` URL of the QR code for authenticator apps.
 * @property secret the same secret as base32 text, for typing it in by hand.
 */
@Serializable
data class TwoFactorSetup(
    @SerialName("data_url")
    @Serializable(with = LenientStringSerializer::class)
    val qrCodeDataUrl: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val secret: String? = null,
) {
    // The secret must not reach a log through the default data-class rendering.
    override fun toString(): String = "TwoFactorSetup(redacted)"
}
