package solutions.maham.feature.auth

import androidx.annotation.StringRes
import androidx.compose.foundation.text.input.TextFieldState
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.core.repository.AuthRepository
import solutions.maham.core.validation.Validators
import solutions.maham.designsystem.message.AppMessenger

/**
 * @property isDone the password has been changed; the screen says so and returns to sign-in.
 */
data class ResetPasswordUiState(
    @StringRes val passwordError: Int? = null,
    @StringRes val confirmPasswordError: Int? = null,
    val canSubmit: Boolean = false,
    val isSubmitting: Boolean = false,
    val isDone: Boolean = false,
)

/** The last step of a password reset: the new password, typed twice. */
@HiltViewModel(assistedFactory = ResetPasswordViewModel.Factory::class)
class ResetPasswordViewModel @AssistedInject constructor(
    @Assisted private val route: ResetPasswordRoute,
    private val auth: AuthRepository,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(route: ResetPasswordRoute): ResetPasswordViewModel
    }

    val passwordField = TextFieldState()
    val confirmPasswordField = TextFieldState()

    private val progress = MutableStateFlow(Progress())

    private val showsAllErrors = MutableStateFlow(false)

    val state: StateFlow<ResetPasswordUiState> =
        combine(passwordField.edits(), confirmPasswordField.edits(), progress, showsAllErrors) { password, confirmation, progress, showsAll ->
            val passwordError = Validators.newPassword(password.text)
            val confirmationError = Validators.confirmPassword(confirmation.text, password.text)
            ResetPasswordUiState(
                passwordError = passwordError?.messageRes?.takeIf { password.edited || showsAll },
                confirmPasswordError = confirmationError?.messageRes?.takeIf { confirmation.edited || showsAll },
                canSubmit = passwordError == null && confirmationError == null && !progress.submitting && !progress.done,
                isSubmitting = progress.submitting,
                isDone = progress.done,
            )
        }.stateIn(viewModelScope, SharingStarted.Eagerly, ResetPasswordUiState())

    /** A tap on "Continue" before the form is finished: every field says what it needs. */
    fun showAllErrors() {
        showsAllErrors.value = true
    }

    fun submit() {
        if (!state.value.canSubmit) return
        progress.update { it.copy(submitting = true) }
        viewModelScope.launch {
            try {
                auth.resetPassword(
                    token = route.token,
                    type = route.type,
                    password = passwordField.text.toString(),
                    confirmPassword = confirmPasswordField.text.toString(),
                )
                progress.update { it.copy(done = true) }
            } catch (cancellation: CancellationException) {
                throw cancellation
            } catch (failure: Exception) {
                messenger.showAuthError(failure)
            } finally {
                progress.update { it.copy(submitting = false) }
            }
        }
    }

    private data class Progress(val submitting: Boolean = false, val done: Boolean = false)
}
