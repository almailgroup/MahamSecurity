package solutions.maham.feature.auth

import androidx.annotation.StringRes
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.runtime.snapshotFlow
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.runningFold
import solutions.maham.core.country.Countries
import solutions.maham.core.country.Country
import solutions.maham.core.repository.SignInIdentifier
import solutions.maham.core.validation.EmailOrMobileError
import solutions.maham.core.validation.Validators

/**
 * The text of a field and whether the user has changed it yet. A field shows its error only
 * once it has been edited, so an empty form does not open covered in "Please enter…".
 */
internal data class FieldText(val text: String = "", val edited: Boolean = false)

/** Follows the text of the field. Once edited it stays edited, also when emptied again. */
internal fun TextFieldState.edits(): Flow<FieldText> =
    snapshotFlow { text.toString() }
        .runningFold(FieldText()) { previous, text -> FieldText(text, previous.edited || text != previous.text) }
        .distinctUntilChanged()

/** What the "email or mobile" field holds, which decides what stands in front of the text. */
enum class IdentifierKind {
    /** Nothing typed yet. */
    NONE,

    /** Digits only: a mobile number, sent with the calling code of the chosen country. */
    MOBILE,
    EMAIL,
}

/**
 * What the screen draws for the "email or mobile" field.
 *
 * @property error the message under the field; null while the field is untouched or valid.
 * @property isValid whether the value may be sent, whether or not an error is showing.
 */
data class EmailOrMobileUi(
    val kind: IdentifierKind = IdentifierKind.NONE,
    val country: Country = Countries.default,
    @StringRes val error: Int? = null,
    val isValid: Boolean = false,
)

/**
 * The "email or mobile" field of sign-in and of the forgotten-password screen: the text, the
 * country whose calling code goes in front of a mobile number, and the rules of both.
 */
internal class EmailOrMobileInput {

    val field = TextFieldState()

    private val country = MutableStateFlow(Countries.default)

    // Picking a country counts as an edit, as in the Flutter field.
    private val countryPicked = MutableStateFlow(false)

    // A tap on the button of the unfinished form shows the error of an untouched field too.
    private val revealed = MutableStateFlow(false)

    val ui: Flow<EmailOrMobileUi> =
        combine(field.edits(), country, countryPicked, revealed) { text, country, picked, revealed ->
            describe(text.text, country, edited = text.edited || picked || revealed)
        }

    fun selectCountry(choice: Country) {
        country.value = choice
        countryPicked.value = true
    }

    /** Shows the field's error whether or not it was edited. */
    fun revealErrors() {
        revealed.value = true
    }

    /** The value as the server takes it. Call it only while the field is valid. */
    fun identifier(): SignInIdentifier =
        Validators.signInIdentifier(field.text.toString(), country.value.dialCode)

    private fun describe(text: String, country: Country, edited: Boolean): EmailOrMobileUi {
        val error = Validators.emailOrMobile(text, country.phoneRule)
        return EmailOrMobileUi(
            // Decided by the same test as what is sent, so the calling code is on screen
            // whenever one will be sent.
            kind = when {
                error == EmailOrMobileError.REQUIRED -> IdentifierKind.NONE
                Validators.signInIdentifier(text, country.dialCode) is SignInIdentifier.Mobile -> IdentifierKind.MOBILE
                else -> IdentifierKind.EMAIL
            },
            country = country,
            error = error?.messageRes?.takeIf { edited },
            isValid = error == null,
        )
    }
}
