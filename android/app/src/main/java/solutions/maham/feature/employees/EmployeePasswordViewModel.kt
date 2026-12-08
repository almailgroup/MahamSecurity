package solutions.maham.feature.employees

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
import solutions.maham.core.employee.EmployeeChanges
import solutions.maham.core.employee.EmployeeRules
import solutions.maham.core.repository.AccountPasswordRepository
import solutions.maham.core.validation.Validators
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.feature.auth.edits
import solutions.maham.feature.auth.messageRes

/**
 * @property name the employee's name for the description; empty for the generic wording.
 * @property isDone the password was changed and the success notice shows until it is answered.
 */
data class EmployeePasswordUiState(
    val name: String = "",
    @StringRes val newPasswordError: Int? = null,
    @StringRes val confirmPasswordError: Int? = null,
    val canSubmit: Boolean = false,
    val isSubmitting: Boolean = false,
    val isDone: Boolean = false,
)

/**
 * "Change Password" of an employee, after the company proved who they are with two-factor:
 * the new password twice, by the server's rule.
 */
@HiltViewModel(assistedFactory = EmployeePasswordViewModel.Factory::class)
class EmployeePasswordViewModel @AssistedInject constructor(
    @Assisted("userId") private val userId: String,
    @Assisted("name") name: String,
    private val passwords: AccountPasswordRepository,
    private val changes: EmployeeChanges,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(@Assisted("userId") userId: String, @Assisted("name") name: String): EmployeePasswordViewModel
    }

    val newPasswordField = TextFieldState()
    val confirmPasswordField = TextFieldState()

    private val progress = MutableStateFlow(Progress())
    private val shownName = name.trim()

    val state: StateFlow<EmployeePasswordUiState> = combine(
        newPasswordField.edits(),
        confirmPasswordField.edits(),
        progress,
    ) { new, confirmation, progress ->
        val newError = EmployeeRules.passwordError(new.text)
        val confirmationError = Validators.confirmPassword(confirmation.text, new.text)
        EmployeePasswordUiState(
            name = shownName,
            newPasswordError = newError?.messageRes?.takeIf { new.edited || progress.showsAllErrors },
            confirmPasswordError = confirmationError?.messageRes?.takeIf { confirmation.edited || progress.showsAllErrors },
            canSubmit = newError == null && confirmationError == null && !progress.submitting && !progress.done,
            isSubmitting = progress.submitting,
            isDone = progress.done,
        )
    }.stateIn(viewModelScope, SharingStarted.Eagerly, EmployeePasswordUiState(name = shownName))

    /** A tap on "Continue" before both fields pass: each says what it needs, and nothing is sent. */
    fun showAllErrors() = progress.update { it.copy(showsAllErrors = true) }

    fun submit() {
        if (!state.value.canSubmit || userId.isEmpty()) return
        progress.update { it.copy(submitting = true) }
        viewModelScope.launch {
            try {
                passwords.resetPassword(userId, newPasswordField.text.toString(), confirmPasswordField.text.toString())
                changes.markChanged()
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

    private data class Progress(val submitting: Boolean = false, val done: Boolean = false, val showsAllErrors: Boolean = false)
}
