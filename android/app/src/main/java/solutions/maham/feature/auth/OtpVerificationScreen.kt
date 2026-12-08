package solutions.maham.feature.auth

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.withStyle
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.validation.Validators
import solutions.maham.designsystem.component.NoticeDialog
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.theme.Spacing

/** Left-to-right isolate marks: an email address or a phone number keeps its order inside Arabic text. */
private const val LTR_ISOLATE = '⁦'
private const val POP_ISOLATE = '⁩'

/** The second step of a password reset: the one-time code. */
@Composable
fun OtpVerificationScreen(
    viewModel: OtpVerificationViewModel,
    onBack: () -> Unit,
    onVerified: (ResetPasswordRoute) -> Unit,
    modifier: Modifier = Modifier,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    OtpVerificationContent(
        state = state,
        codeField = viewModel.codeField,
        onSubmit = viewModel::submit,
        onIncomplete = viewModel::showAllErrors,
        onResend = viewModel::resend,
        onContinue = onVerified,
        onBack = onBack,
        modifier = modifier,
    )
}

@Composable
internal fun OtpVerificationContent(
    state: OtpVerificationUiState,
    codeField: TextFieldState,
    onSubmit: () -> Unit,
    onIncomplete: () -> Unit,
    onResend: () -> Unit,
    onContinue: (ResetPasswordRoute) -> Unit,
    onBack: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val busy = state.isSubmitting || state.isResending

    AuthFormScreen(modifier = modifier, onBack = onBack) {
        AuthTitle(title = stringResource(R.string.otp_verification_screen_title)) {
            val sentTo = stringResource(
                if (state.sentToMobile) {
                    R.string.otp_verification_screen_description_mobile
                } else {
                    R.string.otp_verification_screen_description_email
                },
            )
            Text(
                buildAnnotatedString {
                    append(sentTo)
                    append(' ')
                    withStyle(SpanStyle(fontWeight = FontWeight.SemiBold, color = MaterialTheme.colorScheme.primary)) {
                        append(LTR_ISOLATE)
                        append(state.destination)
                        append(POP_ISOLATE)
                    }
                },
            )
        }

        OtpCodeField(
            state = codeField,
            length = Validators.OTP_CODE_LENGTH,
            enabled = !busy,
            error = state.codeError?.let { stringResource(it) },
        )

        PrimaryButton(
            text = stringResource(R.string.continue_button_label),
            onClick = onSubmit,
            modifier = Modifier.fillMaxWidth(),
            enabled = state.canSubmit || state.isSubmitting,
            loading = state.isSubmitting,
            // While a new code is requested, or once the code is accepted, the button waits.
            onIncomplete = onIncomplete.takeIf { !state.isResending && state.verified == null },
        )

        Column(
            modifier = Modifier.fillMaxWidth(),
            verticalArrangement = Arrangement.spacedBy(Spacing.xSmall),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Text(
                text = stringResource(R.string.didnt_received_code),
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurface,
                textAlign = TextAlign.Center,
            )
            if (state.secondsUntilResend > 0) {
                val seconds = state.secondsUntilResend.toString().padStart(2, '0')
                Text(
                    text = buildAnnotatedString {
                        append(stringResource(R.string.resend_in))
                        withStyle(SpanStyle(fontWeight = FontWeight.SemiBold, color = MaterialTheme.colorScheme.primary)) {
                            append(stringResource(R.string.resend_timer, seconds))
                        }
                    },
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurface,
                    textAlign = TextAlign.Center,
                )
            } else {
                SecondaryButton(
                    text = stringResource(R.string.resend_code_link),
                    onClick = onResend,
                    modifier = Modifier.fillMaxWidth().padding(top = Spacing.small),
                    enabled = state.canResend || state.isResending,
                    loading = state.isResending,
                )
            }
        }
    }

    state.verified?.let { next ->
        NoticeDialog(
            title = stringResource(R.string.success),
            message = stringResource(R.string.otp_verified_successfully),
            confirmLabel = stringResource(R.string.continue_label),
            onConfirm = { onContinue(next) },
        )
    }
}
