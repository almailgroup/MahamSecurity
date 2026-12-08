package solutions.maham.feature.employees

import androidx.annotation.StringRes
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.window.DialogProperties
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.repository.AccountRepository
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.user
import solutions.maham.core.validation.Validators
import solutions.maham.designsystem.component.ConfirmationDialog
import solutions.maham.designsystem.component.DialogMessage
import solutions.maham.designsystem.component.MahamDialog
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.settings.AuthenticatorCodeField
import solutions.maham.feature.settings.authenticatorCodeError

/**
 * The password gate as a screen draws it: the open step, whether "Verify" sends the code, and
 * the code's message once a tap on "Verify" found it missing or short.
 */
data class PasswordCheckState(val gate: PasswordGate? = null, val canVerify: Boolean = false, @StringRes val codeError: Int? = null)

/**
 * The steps before another account's password is changed, shared by the employee, site and
 * site supervisor lists (Flutter `presentGuardPasswordChangeFlow`): two-factor must be on for
 * the signed-in account, and a code from the authenticator app proves who is asking. The new
 * password itself is set on `EmployeePasswordRoute`.
 */
internal class PasswordCheck(
    private val scope: CoroutineScope,
    private val sessionManager: SessionManager,
    private val accounts: AccountRepository,
    private val messenger: AppMessenger,
) {
    /** The code from the authenticator app. */
    val code = TextFieldState()

    private val gate = MutableStateFlow<PasswordGate?>(null)
    private val showsCodeError = MutableStateFlow(false)

    val state: Flow<PasswordCheckState> =
        combine(gate, snapshotFlow { code.text.toString() }, showsCodeError) { open, typed, shows ->
            PasswordCheckState(open, canVerify(open, typed), authenticatorCodeError(typed).takeIf { shows && open != null })
        }

    val isOpen: Boolean
        get() = gate.value != null

    private fun canVerify(open: PasswordGate?, typed: String): Boolean =
        open != null && !open.needsTwoFactor && !open.isVerifying && Validators.authenticatorCode(typed) == null

    fun begin(target: PasswordTarget) {
        if (gate.value != null) return
        code.clearText()
        showsCodeError.value = false
        val hasTwoFactor = sessionManager.state.value.user?.isTwoFactorEnabled == true
        gate.value = PasswordGate(target, needsTwoFactor = !hasTwoFactor)
    }

    /** Closes the step that asks for two-factor; true when that step was open, so that the setup opens. */
    fun leaveForTwoFactorSetup(): Boolean {
        if (gate.value?.needsTwoFactor != true) return false
        gate.value = null
        return true
    }

    fun cancel() {
        if (gate.value?.isVerifying == true) return
        code.clearText()
        gate.value = null
    }

    /** A tap on "Verify" before the code is whole: the field says what it needs, and nothing is sent. */
    fun showCodeError() {
        if (gate.value?.needsTwoFactor == false) showsCodeError.value = true
    }

    /** Sends the code; once the server takes it, [onVerified] opens the new password for the target. */
    fun verify(onVerified: (PasswordTarget) -> Unit) {
        val open = gate.value ?: return
        if (!canVerify(open, code.text.toString())) return
        val typed = Validators.normalizedAuthenticatorCode(code.text.toString())
        gate.value = open.copy(isVerifying = true)
        scope.launch {
            try {
                accounts.verifyTwoFactorCode(typed)
                code.clearText()
                gate.value = null
                onVerified(open.target)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                // A refused code ends the flow, as in the Flutter app; the button starts it again.
                messenger.showError(failure)
                code.clearText()
                gate.value = null
            }
        }
    }
}

/** The two dialogs of the gate: "turn two-factor on first", or the code. */
@Composable
internal fun PasswordGateDialogs(
    state: PasswordCheckState,
    code: TextFieldState,
    onVerify: () -> Unit,
    onIncomplete: () -> Unit,
    onCancel: () -> Unit,
    onOpenTwoFactorSetup: () -> Unit,
) {
    val gate = state.gate ?: return
    if (gate.needsTwoFactor) {
        ConfirmationDialog(
            title = stringResource(R.string.two_factor_authentication),
            message = stringResource(R.string.employee_change_password_requires2fa_message),
            confirmLabel = stringResource(R.string.continue_label),
            onConfirm = onOpenTwoFactorSetup,
            onDismiss = onCancel,
        )
        return
    }
    MahamDialog(
        title = stringResource(R.string.verify_identity_for_employee_password_title),
        onDismissRequest = { if (!gate.isVerifying) onCancel() },
        properties = DialogProperties(dismissOnBackPress = !gate.isVerifying, dismissOnClickOutside = false),
        buttons = {
            PrimaryButton(
                text = stringResource(R.string.verify),
                onClick = onVerify,
                enabled = state.canVerify || gate.isVerifying,
                loading = gate.isVerifying,
                leadingIcon = painterResource(R.drawable.ic_tick),
                onIncomplete = onIncomplete,
            )
            SecondaryButton(text = stringResource(R.string.cancel), onClick = onCancel, enabled = !gate.isVerifying)
        },
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            DialogMessage(stringResource(R.string.please_enter_the_verification_code_from_your_google_authenticator_app))
            AuthenticatorCodeField(state = code, error = state.codeError?.let { stringResource(it) }, enabled = !gate.isVerifying)
        }
    }
}
