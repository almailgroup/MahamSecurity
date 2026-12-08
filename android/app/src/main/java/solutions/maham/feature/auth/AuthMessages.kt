package solutions.maham.feature.auth

import androidx.annotation.StringRes
import java.net.HttpURLConnection
import solutions.maham.R
import solutions.maham.core.network.ApiException
import solutions.maham.core.validation.ConfirmPasswordError
import solutions.maham.core.validation.CurrentPasswordError
import solutions.maham.core.validation.EmailOrMobileError
import solutions.maham.core.validation.NewPasswordError
import solutions.maham.core.validation.OtpCodeError
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.UiText
import solutions.maham.designsystem.text.toMessage
import solutions.maham.designsystem.text.uiText

/**
 * The text for a failed request of the sign-in screens, in the words of the Flutter app.
 *
 * Every HTTP 403 reads "Your account is currently inactive…", whatever the server said: an
 * inactive account, an expired company package and an account type the server keeps out of
 * apps all answer 403, and the Flutter app words them alike. Everything else is the server's
 * own message (wrong password, unknown user, wrong code, too many requests) or the shared
 * text for no connection, a timeout and a server fault.
 */
internal fun Throwable.toAuthMessage(): UiText? =
    if (this is ApiException.Http && status == HttpURLConnection.HTTP_FORBIDDEN) {
        uiText(R.string.your_account_is_currently_inactive_please_contact_support_to_reactivate)
    } else {
        toMessage()
    }

internal fun AppMessenger.showAuthError(error: Throwable) {
    error.toAuthMessage()?.let { show(it, MessageKind.ERROR) }
}

@get:StringRes
internal val EmailOrMobileError.messageRes: Int
    get() = when (this) {
        EmailOrMobileError.REQUIRED -> R.string.error_email_mobile_required
        EmailOrMobileError.INVALID_MOBILE_FORMAT -> R.string.error_mobile_invalid_format
        EmailOrMobileError.INVALID_EMAIL_FORMAT -> R.string.error_email_address_invalid_format
    }

@get:StringRes
internal val CurrentPasswordError.messageRes: Int
    get() = when (this) {
        CurrentPasswordError.REQUIRED -> R.string.error_password_required
    }

@get:StringRes
internal val NewPasswordError.messageRes: Int
    get() = when (this) {
        NewPasswordError.REQUIRED -> R.string.error_password_required
        NewPasswordError.INVALID_PATTERN -> R.string.error_password_invalid_pattern
        NewPasswordError.SAME_AS_CURRENT -> R.string.error_new_password_same_as_current
    }

@get:StringRes
internal val OtpCodeError.messageRes: Int
    get() = when (this) {
        OtpCodeError.REQUIRED -> R.string.error_otp_code_required
        OtpCodeError.INVALID_LENGTH -> R.string.error_otp_code_invalid
    }

@get:StringRes
internal val ConfirmPasswordError.messageRes: Int
    get() = when (this) {
        ConfirmPasswordError.REQUIRED -> R.string.error_confirm_password_required
        ConfirmPasswordError.NOT_MATCH -> R.string.error_confirm_password_not_match
    }
