package solutions.maham.feature.editprofile

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.compose.runtime.snapshotFlow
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
import kotlinx.serialization.Serializable
import solutions.maham.core.country.Countries
import solutions.maham.core.country.Country
import solutions.maham.core.model.OtpPurpose
import solutions.maham.core.profile.CredentialKind
import solutions.maham.core.profile.ProfilePhone
import solutions.maham.core.profile.VerifiedCredential
import solutions.maham.core.repository.AuthRepository
import solutions.maham.core.repository.ProfileRepository
import solutions.maham.core.validation.Validators
import solutions.maham.designsystem.message.AppMessenger

/**
 * The change of the user's email address or mobile number (the Flutter `ChangeCredentialScreen`).
 *
 * @property kind the [CredentialKind.value] being changed.
 * @property token the token of the code just sent to the current one.
 */
@Serializable
data class ChangeCredentialRoute(val kind: Int, val token: String) {
    val credential: CredentialKind
        get() = CredentialKind.entries.firstOrNull { it.value == kind } ?: CredentialKind.EMAIL
}

/** The three steps: the code sent to the current value, the new value, the code sent to it. */
enum class CredentialStep { VERIFY_CURRENT, ENTER_NEW, VERIFY_NEW }

/**
 * @property newValue the new address, or the new number with its calling code, as typed.
 * @property secondsUntilResend counts down from [ChangeCredentialViewModel.RESEND_WAIT_SECONDS];
 *   the code can be sent again at zero.
 * @property verified set once the last code was accepted; the screen hands it back after the
 *   user has acknowledged the success.
 */
data class ChangeCredentialUiState(
    val kind: CredentialKind,
    val step: CredentialStep = CredentialStep.VERIFY_CURRENT,
    val country: Country = Countries.default,
    val newValue: String = "",
    val canVerify: Boolean = false,
    val canContinue: Boolean = false,
    val isWorking: Boolean = false,
    val secondsUntilResend: Int = ChangeCredentialViewModel.RESEND_WAIT_SECONDS,
    val isResending: Boolean = false,
    val choosingCountry: Boolean = false,
    val verified: VerifiedCredential? = null,
) {
    val canResend: Boolean
        get() = secondsUntilResend == 0 && !isResending && !isWorking && verified == null
}

/**
 * Proves a new email address or mobile number with two one-time codes: one sent to the current
 * value, then one sent to the new value. The token of the second code goes back to the profile,
 * which saves the new value with it.
 */
@HiltViewModel(assistedFactory = ChangeCredentialViewModel.Factory::class)
class ChangeCredentialViewModel @AssistedInject constructor(
    @Assisted private val route: ChangeCredentialRoute,
    private val savedState: SavedStateHandle,
    private val auth: AuthRepository,
    private val profiles: ProfileRepository,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(route: ChangeCredentialRoute): ChangeCredentialViewModel
    }

    private val kind = route.credential

    /** The one-time code of the step on screen. */
    val code = TextFieldState()

    /** The new email address, or the national part of the new number. */
    val newValue = TextFieldState()

    // Kept across process death: every step hands over a new token.
    private var token: String
        get() = savedState[KEY_TOKEN] ?: route.token
        set(value) {
            savedState[KEY_TOKEN] = value
        }

    private val progress = MutableStateFlow(Progress())
    private val secondsUntilResend = MutableStateFlow(RESEND_WAIT_SECONDS)
    private var timer: Job? = null

    val state: StateFlow<ChangeCredentialUiState> = combine(
        snapshotFlow { code.text.toString() to newValue.text.toString() },
        progress,
        secondsUntilResend,
    ) { (code, typed), progress, seconds -> describe(code, typed, progress, seconds) }
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe("", "", Progress(), RESEND_WAIT_SECONDS))

    init {
        startTimer()
    }

    private fun describe(code: String, typed: String, progress: Progress, seconds: Int): ChangeCredentialUiState {
        val value = valueOf(typed, progress.country)
        return ChangeCredentialUiState(
            kind = kind,
            step = progress.step,
            country = progress.country,
            newValue = value,
            canVerify = code.length >= Validators.OTP_CODE_LENGTH && !progress.busy && progress.verified == null,
            canContinue = kind.accepts(typed) && !progress.busy,
            isWorking = progress.working,
            secondsUntilResend = seconds,
            isResending = progress.resending,
            choosingCountry = progress.choosingCountry,
            verified = progress.verified,
        )
    }

    private fun valueOf(typed: String, country: Country): String = when (kind) {
        CredentialKind.EMAIL -> typed.trim()
        CredentialKind.MOBILE -> ProfilePhone(country, typed.trim()).formatted
    }

    fun openCountries() = progress.update { it.copy(choosingCountry = true) }

    fun closeCountries() = progress.update { it.copy(choosingCountry = false) }

    fun chooseCountry(country: Country) = progress.update { it.copy(country = country, choosingCountry = false) }

    /** Checks the code of the current or of the new value. */
    fun verify() {
        val now = state.value
        if (!now.canVerify || now.step == CredentialStep.ENTER_NEW) return
        val purpose = if (now.step == CredentialStep.VERIFY_CURRENT) OtpPurpose.VERIFY_OLD_CREDENTIAL else OtpPurpose.VERIFY_NEW_CREDENTIAL
        progress.update { it.copy(working = true) }
        viewModelScope.launch {
            try {
                val verifiedToken = auth.verifyOtp(code = code.text.toString(), token = token, purpose = purpose, type = kind.value)
                if (now.step == CredentialStep.VERIFY_CURRENT) {
                    token = verifiedToken
                    timer?.cancel()
                    code.clearText()
                    progress.update { it.copy(step = CredentialStep.ENTER_NEW) }
                } else {
                    progress.update { it.copy(verified = VerifiedCredential(kind, verifiedToken, it.sentTo)) }
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                progress.update { it.copy(working = false) }
            }
        }
    }

    /** Sends a code to the new value. Another account's value is refused by the server. */
    fun submitNewValue() {
        val now = state.value
        if (now.step != CredentialStep.ENTER_NEW || !now.canContinue) return
        val value = now.newValue
        progress.update { it.copy(working = true) }
        viewModelScope.launch {
            try {
                token = profiles.sendCodeToNew(kind, token, value)
                code.clearText()
                progress.update { it.copy(step = CredentialStep.VERIFY_NEW, sentTo = value) }
                startTimer()
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                progress.update { it.copy(working = false) }
            }
        }
    }

    fun resend() {
        if (!state.value.canResend) return
        progress.update { it.copy(resending = true) }
        viewModelScope.launch {
            try {
                token = auth.resendOtp(token = token, type = kind.value)
                code.clearText()
                startTimer()
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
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
        val step: CredentialStep = CredentialStep.VERIFY_CURRENT,
        val country: Country = Countries.default,
        val sentTo: String = "",
        val working: Boolean = false,
        val resending: Boolean = false,
        val choosingCountry: Boolean = false,
        val verified: VerifiedCredential? = null,
    ) {
        val busy: Boolean get() = working || resending
    }

    companion object {
        const val RESEND_WAIT_SECONDS = 60
        private const val KEY_TOKEN = "credential_token"
    }
}
