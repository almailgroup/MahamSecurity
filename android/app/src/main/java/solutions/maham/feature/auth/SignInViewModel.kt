package solutions.maham.feature.auth

import androidx.annotation.StringRes
import androidx.compose.foundation.text.input.TextFieldState
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.country.Country
import solutions.maham.core.model.SignInResult
import solutions.maham.core.session.SessionManager
import solutions.maham.core.settings.AppLanguage
import solutions.maham.core.settings.LanguageManager
import solutions.maham.core.validation.Validators
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText

/**
 * @property canSubmit both fields hold something that may be sent and no request is running.
 * @property isSubmitting the sign-in request is running; the form is locked meanwhile.
 */
data class SignInUiState(
    val identifier: EmailOrMobileUi = EmailOrMobileUi(),
    @StringRes val passwordError: Int? = null,
    val canSubmit: Boolean = false,
    val isSubmitting: Boolean = false,
    val language: AppLanguage = AppLanguage.DEFAULT,
)

/**
 * Sign-in with an email address or a mobile number and a password.
 *
 * The screen does not navigate after a sign-in: the session decides. A full sign-in puts the
 * shell in front, a sign-in that needs an authenticator code puts the challenge on top of this
 * screen, and both happen because [SessionManager] changed its state.
 */
@HiltViewModel
class SignInViewModel @Inject constructor(
    private val sessionManager: SessionManager,
    private val languageManager: LanguageManager,
    private val messenger: AppMessenger,
) : ViewModel() {

    private val identifierInput = EmailOrMobileInput()

    val identifierField: TextFieldState get() = identifierInput.field
    val passwordField = TextFieldState()

    private val submitting = MutableStateFlow(false)

    private val showsAllErrors = MutableStateFlow(false)

    val state: StateFlow<SignInUiState> = combine(
        identifierInput.ui,
        passwordField.edits(),
        submitting,
        languageManager.language,
        showsAllErrors,
    ) { identifier, password, submitting, language, showsAll ->
        val passwordError = Validators.currentPassword(password.text)
        SignInUiState(
            identifier = identifier,
            passwordError = passwordError?.messageRes?.takeIf { password.edited || showsAll },
            canSubmit = identifier.isValid && passwordError == null && !submitting,
            isSubmitting = submitting,
            language = language,
        )
    }.stateIn(viewModelScope, SharingStarted.Eagerly, SignInUiState(language = languageManager.language.value))

    fun selectCountry(country: Country) = identifierInput.selectCountry(country)

    /** Device setting only: nobody is signed in, so there is no profile to save it to. */
    fun selectLanguage(language: AppLanguage) {
        viewModelScope.launch { languageManager.select(language) }
    }

    /** A tap on "Continue" before the form is finished: every field says what it needs. */
    fun showAllErrors() {
        identifierInput.revealErrors()
        showsAllErrors.value = true
    }

    fun submit() {
        if (!state.value.canSubmit) return
        submitting.value = true
        viewModelScope.launch {
            // Stays locked after a full sign-in: the shell is about to replace this screen.
            var leaving = false
            try {
                when (sessionManager.signIn(identifierInput.identifier(), passwordField.text.toString())) {
                    is SignInResult.SignedIn -> leaving = true
                    SignInResult.TwoFactorRequired -> Unit
                    is SignInResult.AccountTypeRefused -> messenger.show(
                        uiText(R.string.this_user_has_not_logged_in_through_the_app),
                        MessageKind.ERROR,
                    )
                }
            } catch (cancellation: CancellationException) {
                throw cancellation
            } catch (failure: Exception) {
                messenger.showAuthError(failure)
            } finally {
                if (!leaving) submitting.value = false
            }
        }
    }
}
