package solutions.maham.feature.settings

import androidx.annotation.StringRes
import solutions.maham.R
import solutions.maham.core.validation.Validators

/**
 * The message under an authenticator-code field: nothing while the code is complete, otherwise
 * what is missing. Whether it is shown yet (after an edit, after a refused submit) is the
 * caller's decision.
 */
@StringRes
internal fun authenticatorCodeError(code: String): Int? = when {
    Validators.normalizedAuthenticatorCode(code).isEmpty() -> R.string.please_enter_verification_code
    Validators.authenticatorCode(code) != null -> R.string.please_enter_valid_verification_code
    else -> null
}
