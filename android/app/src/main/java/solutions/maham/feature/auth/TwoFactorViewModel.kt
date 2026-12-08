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
import solutions.maham.core.model.SignInResult
import solutions.maham.core.session.SessionManager
import solutions.maham.core.validation.Validators
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText

data class TwoFactorUiState(
    @StringRes val codeError: Int? = null,
    val canSubmit: Boolean = false,
    val isSubmitting: Boolean = false,
)

/**
 * The authenticator code after a sign-in that needs one. The identifier and the password of
 * that sign-in are held by [SessionManager], in memory only.
 */
@HiltViewModel
class TwoFactorViewModel @Inject constructor(
    private val sessionManager: SessionManager,
    private val messenger: AppMessenger,
) : ViewModel() {

    val codeField = TextFieldState()

    private val submitting = MutableStateFlow(false)

    private val showsAllErrors = MutableStateFlow(false)

    val state: StateFlow<TwoFactorUiState> = combine(codeField.edits(), submitting, showsAllErrors) { code, submitting, showsAll ->
        val normalized = Validators.normalizedAuthenticatorCode(code.text)
        TwoFactorUiState(
            codeError = when {
                !code.edited && !showsAll -> null
                normalized.isEmpty() -> R.string.please_enter_verification_code
                Validators.authenticatorCode(code.text) != null -> R.string.please_enter_valid_verification_code
                else -> null
            },
            canSubmit = Validators.authenticatorCode(code.text) == null && !submitting,
            isSubmitting = submitting,
        )
    }.stateIn(viewModelScope, SharingStarted.Eagerly, TwoFactorUiState())

    /** A tap on "Verify" before the code is complete: the field says what it needs. */
    fun showAllErrors() {
        showsAllErrors.value = true
    }

    fun submit() {
        if (!state.value.canSubmit) return
        submitting.value = true
        viewModelScope.launch {
            var leaving = false
            try {
                val code = Validators.normalizedAuthenticatorCode(codeField.text.toString())
                when (sessionManager.confirmTwoFactor(code)) {
                    is SignInResult.SignedIn -> leaving = true
                    // The server does not ask twice; nothing to do if it ever did.
                    SignInResult.TwoFactorRequired -> Unit
                    is SignInResult.AccountTypeRefused -> messenger.show(
                        uiText(R.string.this_user_has_not_logged_in_through_the_app),
                        MessageKind.ERROR,
                    )
                }
            } catch (cancellation: CancellationException) {
                throw cancellation
            } catch (_: IllegalStateException) {
                // The pending sign-in is gone (cancelled from elsewhere); the session has
                // already put the sign-in screen back in front.
            } catch (failure: Exception) {
                messenger.showAuthError(failure)
            } finally {
                if (!leaving) submitting.value = false
            }
        }
    }

    /** Back to the sign-in screen; the credentials of the pending sign-in are forgotten. */
    fun cancel() = sessionManager.cancelTwoFactor()
}
