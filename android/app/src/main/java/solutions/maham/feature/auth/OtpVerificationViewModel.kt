package solutions.maham.feature.auth

import androidx.annotation.StringRes
import androidx.compose.foundation.text.input.TextFieldState
import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlin.coroutines.cancellation.CancellationException
import kotlin.time.Duration.Companion.seconds
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.model.OtpPurpose
import solutions.maham.core.repository.AuthRepository
import solutions.maham.core.validation.Validators
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText

/**
 * @property destination where the code went: the email address or the mobile number.
 * @property secondsUntilResend counts down from [OtpVerificationViewModel.RESEND_WAIT_SECONDS];
 *   the code can be sent again at zero.
 * @property verified set once the code was accepted: the next step, which the screen opens
 *   after the user has acknowledged the success.
 * @property codeError shown under the code once "Continue" was tapped before it was complete.
 */
data class OtpVerificationUiState(
    val destination: String,
    val sentToMobile: Boolean,
    @StringRes val codeError: Int? = null,
    val canSubmit: Boolean = false,
    val isSubmitting: Boolean = false,
    val secondsUntilResend: Int = OtpVerificationViewModel.RESEND_WAIT_SECONDS,
    val isResending: Boolean = false,
    val verified: ResetPasswordRoute? = null,
) {
    val canResend: Boolean
        get() = secondsUntilResend == 0 && !isResending && !isSubmitting && verified == null
}

/**
 * The one-time code of a password reset: four digits, sent by email or SMS.
 *
 * The code can be sent again once a minute. Each resend comes with a new token; the old one no
 * longer verifies. How long a code is valid is the server's rule, and a wrong or expired code
 * comes back as its message.
 */
@HiltViewModel(assistedFactory = OtpVerificationViewModel.Factory::class)
class OtpVerificationViewModel @AssistedInject constructor(
    @Assisted private val route: OtpVerificationRoute,
    private val savedState: SavedStateHandle,
    private val auth: AuthRepository,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(route: OtpVerificationRoute): OtpVerificationViewModel
    }

    val codeField = TextFieldState()

    // Kept across process death: after a resend the route still carries the token that no
    // longer verifies.
    private var token: String
        get() = savedState[KEY_TOKEN] ?: route.token
        set(value) {
            savedState[KEY_TOKEN] = value
        }

    private val progress = MutableStateFlow(Progress())
    private val secondsUntilResend = MutableStateFlow(RESEND_WAIT_SECONDS)
    private var timer: Job? = null

    private val showsAllErrors = MutableStateFlow(false)

    val state: StateFlow<OtpVerificationUiState> =
        combine(codeField.edits(), progress, secondsUntilResend, showsAllErrors) { code, progress, seconds, showsAll ->
            val codeError = Validators.otpCode(code.text)
            OtpVerificationUiState(
                destination = route.destination,
                sentToMobile = route.sentToMobile,
                codeError = codeError?.messageRes?.takeIf { showsAll },
                canSubmit = codeError == null && !progress.busy && progress.verified == null,
                isSubmitting = progress.submitting,
                secondsUntilResend = seconds,
                isResending = progress.resending,
                verified = progress.verified,
            )
        }.stateIn(
            viewModelScope,
            SharingStarted.Eagerly,
            OtpVerificationUiState(destination = route.destination, sentToMobile = route.sentToMobile),
        )

    init {
        startTimer()
    }

    /** A tap on "Continue" before the code is complete: the field says what it needs. */
    fun showAllErrors() {
        showsAllErrors.value = true
    }

    fun submit() {
        if (!state.value.canSubmit) return
        progress.update { it.copy(submitting = true) }
        viewModelScope.launch {
            try {
                val verifiedToken = auth.verifyOtp(
                    code = codeField.text.toString(),
                    token = token,
                    purpose = OtpPurpose.FORGOT_PASSWORD,
                    type = route.type,
                )
                progress.update { it.copy(verified = ResetPasswordRoute(token = verifiedToken, type = route.type)) }
            } catch (cancellation: CancellationException) {
                throw cancellation
            } catch (failure: Exception) {
                messenger.showAuthError(failure)
            } finally {
                progress.update { it.copy(submitting = false) }
            }
        }
    }

    fun resend() {
        if (!state.value.canResend) return
        // The wait starts over whether or not the request succeeds, as in the Flutter app.
        startTimer()
        progress.update { it.copy(resending = true) }
        viewModelScope.launch {
            try {
                token = auth.resendOtp(token = token, type = route.type)
                messenger.showSuccess(uiText(R.string.successfully_resent_code))
            } catch (cancellation: CancellationException) {
                throw cancellation
            } catch (failure: Exception) {
                messenger.showAuthError(failure)
            } finally {
                progress.update { it.copy(resending = false) }
            }
        }
    }

    private fun startTimer() {
        timer?.cancel()
        secondsUntilResend.value = RESEND_WAIT_SECONDS
        timer = viewModelScope.launch {
            while (secondsUntilResend.value > 0) {
                delay(1.seconds)
                secondsUntilResend.update { it - 1 }
            }
        }
    }

    private data class Progress(
        val submitting: Boolean = false,
        val resending: Boolean = false,
        val verified: ResetPasswordRoute? = null,
    ) {
        val busy: Boolean get() = submitting || resending
    }

    companion object {
        const val RESEND_WAIT_SECONDS = 60
        private const val KEY_TOKEN = "otp_token"
    }
}
