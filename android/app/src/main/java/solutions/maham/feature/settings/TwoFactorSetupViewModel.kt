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
import solutions.maham.R
import solutions.maham.core.repository.AccountRepository
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.user
import solutions.maham.core.validation.Validators
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.edits

/** The steps of turning two-factor on, in order. */
enum class TwoFactorStep {
    DOWNLOAD_APP,
    SCAN_QR_CODE,
    BACKUP_KEY,
    VERIFY,
}

/**
 * @property isLoadingSecret a new secret has been asked for and has not arrived yet.
 * @property qrCode the QR code of the secret as a `data:image/png;base64,` address.
 * @property secret the same secret as text, for typing it in and for keeping it as a backup;
 *   empty until it has arrived.
 * @property isDone two-factor is on; the screen says so and closes.
 */
data class TwoFactorSetupUiState(
    val step: TwoFactorStep = TwoFactorStep.DOWNLOAD_APP,
    val isLoadingSecret: Boolean = false,
    val qrCode: String? = null,
    val secret: String = "",
    @StringRes val codeError: Int? = null,
    val isSubmitting: Boolean = false,
    val isDone: Boolean = false,
) {
    // The secret must not reach a log through the default data-class rendering.
    override fun toString(): String = "TwoFactorSetupUiState(step=$step, redacted)"
}

/**
 * Turns two-factor authentication on in four steps: get an authenticator app, scan the QR
 * code of a new secret, keep the secret as a backup, and prove a code from the app.
 */
@HiltViewModel
class TwoFactorSetupViewModel @Inject constructor(
    private val accounts: AccountRepository,
    private val sessionManager: SessionManager,
    private val messenger: AppMessenger,
) : ViewModel() {

    val codeField = TextFieldState()

    private val progress = MutableStateFlow(Progress())

    val state: StateFlow<TwoFactorSetupUiState> = combine(codeField.edits(), progress) { code, progress ->
        TwoFactorSetupUiState(
            step = progress.step,
            isLoadingSecret = progress.loadingSecret,
            qrCode = progress.qrCode,
            secret = progress.secret,
            codeError = authenticatorCodeError(code.text).takeIf { code.edited || progress.submitRefused },
            isSubmitting = progress.submitting,
            isDone = progress.done,
        )
    }.stateIn(viewModelScope, SharingStarted.Eagerly, TwoFactorSetupUiState())

    /**
     * Moves to the next step. Arriving at the QR code from the first step asks the server for
     * a new secret, every time, as the Flutter screen does; an authenticator entry made from
     * an earlier secret stops matching.
     */
    fun next() {
        val current = progress.value.step
        val following = TwoFactorStep.entries.getOrNull(current.ordinal + 1) ?: return
        progress.update { it.copy(step = following) }
        if (following == TwoFactorStep.SCAN_QR_CODE) requestSecret()
    }

    fun previous() {
        val earlier = TwoFactorStep.entries.getOrNull(progress.value.step.ordinal - 1) ?: return
        progress.update { it.copy(step = earlier) }
    }

    /** A tap on the step bar: only steps that are already behind the user can be returned to. */
    fun jumpTo(step: TwoFactorStep) {
        progress.update { if (step < it.step) it.copy(step = step) else it }
    }

    private fun requestSecret() {
        progress.update { it.copy(loadingSecret = true) }
        viewModelScope.launch {
            try {
                val setup = accounts.beginTwoFactorSetup()
                progress.update { it.copy(qrCode = setup.qrCodeDataUrl, secret = setup.secret.orEmpty()) }
            } catch (cancellation: CancellationException) {
                throw cancellation
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                progress.update { it.copy(loadingSecret = false) }
            }
        }
    }

    /**
     * Proves the code and turns two-factor on. The server has one call that flips the current
     * state, so it is only sent while the account has two-factor off.
     */
    fun submit() {
        val current = progress.value
        if (current.submitting || current.done) return
        if (Validators.authenticatorCode(codeField.text.toString()) != null) {
            // The button is always enabled; a refused tap is what makes the error show.
            progress.update { it.copy(submitRefused = true) }
            return
        }
        if (sessionManager.state.value.user?.isTwoFactorEnabled == true) {
            // It was turned on elsewhere in the meantime. Sending the code now would turn it off.
            progress.update { it.copy(done = true) }
            return
        }
        progress.update { it.copy(submitting = true) }
        viewModelScope.launch {
            try {
                accounts.enableTwoFactor(Validators.normalizedAuthenticatorCode(codeField.text.toString()))
                sessionManager.updateUser { it.withTwoFactor(enabled = true) }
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

    /** The backup key was copied; the screen has put it on the clipboard. */
    fun onSecretCopied() {
        messenger.showSuccess(uiText(R.string.copied_to_clipboard))
    }

    private data class Progress(
        val step: TwoFactorStep = TwoFactorStep.DOWNLOAD_APP,
        val loadingSecret: Boolean = false,
        val qrCode: String? = null,
        val secret: String = "",
        val submitRefused: Boolean = false,
        val submitting: Boolean = false,
        val done: Boolean = false,
    ) {
        override fun toString(): String = "Progress(step=$step, redacted)"
    }
}
