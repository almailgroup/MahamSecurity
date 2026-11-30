package solutions.maham.feature.auth

import kotlinx.serialization.Serializable

/** Asks for the email address or mobile number of the account whose password is forgotten. */
@Serializable
data object ForgotPasswordRoute

/**
 * Asks for the one-time code that was sent for a password reset.
 *
 * @property token names the code on the server; it is not a credential without the code.
 * @property type the `LoginType` value the reset was requested with.
 * @property destination where the code went, as the user typed it: the email address, or the
 *   mobile number with its calling code.
 */
@Serializable
data class OtpVerificationRoute(
    val token: String,
    val type: Int,
    val destination: String,
    val sentToMobile: Boolean,
)

/**
 * Asks for the new password.
 *
 * @property token the verified token the one-time code was exchanged for.
 */
@Serializable
data class ResetPasswordRoute(val token: String, val type: Int)
