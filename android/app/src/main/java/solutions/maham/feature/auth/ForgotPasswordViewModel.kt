package solutions.maham.feature.auth

import androidx.compose.foundation.text.input.TextFieldState
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import solutions.maham.core.country.Country
import solutions.maham.core.repository.AuthRepository
import solutions.maham.core.repository.SignInIdentifier
import solutions.maham.designsystem.message.AppMessenger

data class ForgotPasswordUiState(
    val identifier: EmailOrMobileUi = EmailOrMobileUi(),
    val canSubmit: Boolean = false,
    val isSubmitting: Boolean = false,
)

/** Requests the one-time code that starts a password reset. */
@HiltViewModel
class ForgotPasswordViewModel @Inject constructor(
    private val auth: AuthRepository,
    private val messenger: AppMessenger,
) : ViewModel() {

    private val identifierInput = EmailOrMobileInput()

    val identifierField: TextFieldState get() = identifierInput.field

    private val submitting = MutableStateFlow(false)

    val state: StateFlow<ForgotPasswordUiState> = combine(identifierInput.ui, submitting) { identifier, submitting ->
        ForgotPasswordUiState(
            identifier = identifier,
            canSubmit = identifier.isValid && !submitting,
            isSubmitting = submitting,
        )
    }.stateIn(viewModelScope, SharingStarted.Eagerly, ForgotPasswordUiState())

    private val codeSentChannel = Channel<OtpVerificationRoute>(Channel.BUFFERED)

    /** A code is on its way: the screen opens the one-time code step with this route. */
    val codeSent: Flow<OtpVerificationRoute> = codeSentChannel.receiveAsFlow()

    fun selectCountry(country: Country) = identifierInput.selectCountry(country)

    /** A tap on "Continue" before the field is right: it says what it needs. */
    fun showAllErrors() = identifierInput.revealErrors()

    fun submit() {
        if (!state.value.canSubmit) return
        submitting.value = true
        viewModelScope.launch {
            try {
                val identifier = identifierInput.identifier()
                val challenge = auth.requestPasswordReset(identifier)
                codeSentChannel.send(
                    OtpVerificationRoute(
                        token = challenge.token,
                        // The server echoes the type of the request.
                        type = challenge.type ?: identifier.loginType.value,
                        destination = when (identifier) {
                            is SignInIdentifier.Email -> identifier.address
                            is SignInIdentifier.Mobile -> identifier.formatted
                        },
                        sentToMobile = identifier is SignInIdentifier.Mobile,
                    ),
                )
            } catch (cancellation: CancellationException) {
                throw cancellation
            } catch (failure: Exception) {
                messenger.showAuthError(failure)
            } finally {
                submitting.value = false
            }
        }
    }
}
