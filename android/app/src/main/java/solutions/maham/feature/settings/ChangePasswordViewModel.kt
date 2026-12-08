package solutions.maham.feature.settings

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
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.core.repository.AccountRepository
import solutions.maham.core.validation.Validators
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.feature.auth.edits
import solutions.maham.feature.auth.messageRes

/**
 * @property isDone the password has been changed; the screen says so and closes.
 */
data class ChangePasswordUiState(
    @StringRes val currentPasswordError: Int? = null,
    @StringRes val newPasswordError: Int? = null,
    @StringRes val confirmPasswordError: Int? = null,
    val canSubmit: Boolean = false,
    val isSubmitting: Boolean = false,
    val isDone: Boolean = false,
)

/**
 * "Change Password": the current password and the new one, typed twice. The user stays signed
 * in on this phone; the server closes the sessions on every other device.
 */
@HiltViewModel
class ChangePasswordViewModel @Inject constructor(
    private val accounts: AccountRepository,
    private val messenger: AppMessenger,
) : ViewModel() {

    val currentPasswordField = TextFieldState()
    val newPasswordField = TextFieldState()
    val confirmPasswordField = TextFieldState()

    private val progress = MutableStateFlow(Progress())

    private val showsAllErrors = MutableStateFlow(false)

    val state: StateFlow<ChangePasswordUiState> = combine(
        currentPasswordField.edits(),
        newPasswordField.edits(),
        confirmPasswordField.edits(),
        progress,
        showsAllErrors,
    ) { current, new, confirmation, progress, showsAll ->
        val currentError = Validators.currentPassword(current.text)
        val newError = Validators.changedPassword(new.text, current.text)
        val confirmationError = Validators.confirmPassword(confirmation.text, new.text)
        ChangePasswordUiState(
            currentPasswordError = currentError?.messageRes?.takeIf { current.edited || showsAll },
            newPasswordError = newError?.messageRes?.takeIf { new.edited || showsAll },
            confirmPasswordError = confirmationError?.messageRes?.takeIf { confirmation.edited || showsAll },
            canSubmit = currentError == null && newError == null && confirmationError == null &&
                !progress.submitting && !progress.done,
            isSubmitting = progress.submitting,
            isDone = progress.done,
        )
    }.stateIn(viewModelScope, SharingStarted.Eagerly, ChangePasswordUiState())

    /** A tap on "Continue" before the form is finished: every field says what it needs. */
    fun showAllErrors() {
        showsAllErrors.value = true
    }

    fun submit() {
        if (!state.value.canSubmit) return
        progress.update { it.copy(submitting = true) }
        viewModelScope.launch {
            try {
                accounts.changePassword(
                    currentPassword = currentPasswordField.text.toString(),
                    newPassword = newPasswordField.text.toString(),
                    confirmPassword = confirmPasswordField.text.toString(),
                )
                progress.update { it.copy(done = true) }
            } catch (cancellation: CancellationException) {
                throw cancellation
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                progress.update { it.copy(submitting = false) }
            }
        }
    }

    private data class Progress(val submitting: Boolean = false, val done: Boolean = false)
}
