package solutions.maham.feature.editprofile

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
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
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.text.withStyle
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.profile.CredentialKind
import solutions.maham.core.profile.VerifiedCredential
import solutions.maham.core.validation.Validators
import solutions.maham.designsystem.component.CountryCodeButton
import solutions.maham.designsystem.component.CountryPickerSheet
import solutions.maham.designsystem.component.DigitsOnly
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.NoticeDialog
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.auth.OtpCodeField

/** Left-to-right isolate marks: an email address or a phone number keeps its order inside Arabic text. */
private const val LTR_ISOLATE = '\u2066'
private const val POP_ISOLATE = '\u2069'

/**
 * The change of the email address or the mobile number, one step at a time.
 *
 * @param onVerified the new value has been proved; it goes back to the profile.
 */
@Composable
fun ChangeCredentialScreen(viewModel: ChangeCredentialViewModel, onBack: () -> Unit, onVerified: (VerifiedCredential) -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val isMobile = state.kind == CredentialKind.MOBILE
    MahamScreen(
        title = stringResource(
            when (state.step) {
                CredentialStep.ENTER_NEW -> if (isMobile) R.string.mobile_number else R.string.email_address
                else -> R.string.otp_verification_screen_title
            },
        ),
        onBack = onBack,
    ) { padding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .consumeWindowInsets(padding)
                .imePadding()
                .verticalScroll(rememberScrollState())
                .padding(Spacing.large),
            contentAlignment = Alignment.TopCenter,
        ) {
            Column(
                modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(Spacing.xLarge),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                when (state.step) {
                    CredentialStep.VERIFY_CURRENT, CredentialStep.VERIFY_NEW -> CodeStep(state, viewModel)
                    CredentialStep.ENTER_NEW -> NewValueStep(state, viewModel)
                }
            }
        }
    }
    if (state.choosingCountry) CountryPickerSheet(onSelect = viewModel::chooseCountry, onDismiss = viewModel::closeCountries)
    state.verified?.let { verified ->
        NoticeDialog(
            title = stringResource(R.string.success),
            message = stringResource(R.string.otp_verified_successfully),
            confirmLabel = stringResource(R.string.continue_label),
            onConfirm = { onVerified(verified) },
        )
    }
}

/** The code sent to the current value, or to the new one, which the description then names. */
@Composable
private fun CodeStep(state: ChangeCredentialUiState, viewModel: ChangeCredentialViewModel) {
    val busy = state.isWorking || state.isResending
    val sentTo = stringResource(
        if (state.kind == CredentialKind.MOBILE) R.string.otp_verification_screen_description_mobile else R.string.otp_verification_screen_description_email,
    )
    Text(
        text = buildAnnotatedString {
            append(sentTo)
            if (state.step == CredentialStep.VERIFY_NEW) {
                append(' ')
                withStyle(SpanStyle(fontWeight = FontWeight.SemiBold, color = MaterialTheme.colorScheme.primary)) {
                    append(LTR_ISOLATE)
                    append(state.newValue)
                    append(POP_ISOLATE)
                }
            }
        },
        style = MaterialTheme.typography.bodyLarge,
        textAlign = TextAlign.Center,
    )
    OtpCodeField(
        state = viewModel.code,
        length = Validators.OTP_CODE_LENGTH,
        enabled = !busy,
        error = state.codeError?.let { stringResource(it) },
    )
    PrimaryButton(
        text = stringResource(R.string.verify),
        onClick = viewModel::verify,
        modifier = Modifier.fillMaxWidth(),
        enabled = state.canVerify || state.isWorking,
        loading = state.isWorking,
        // While a new code is requested, or once the code is accepted, the button waits.
        onIncomplete = (viewModel::showAllErrors).takeIf { !state.isResending && state.verified == null },
    )
    Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
        Text(stringResource(R.string.didnt_received_code), style = MaterialTheme.typography.bodyMedium, textAlign = TextAlign.Center)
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
                textAlign = TextAlign.Center,
            )
        } else {
            SecondaryButton(
                text = stringResource(R.string.resend_code_link),
                onClick = viewModel::resend,
                modifier = Modifier.fillMaxWidth().padding(top = Spacing.small),
                enabled = state.canResend || state.isResending,
                loading = state.isResending,
            )
        }
    }
}

/** The new email address, or the new number with its country. */
@Composable
private fun NewValueStep(state: ChangeCredentialUiState, viewModel: ChangeCredentialViewModel) {
    val isMobile = state.kind == CredentialKind.MOBILE
    Text(
        text = stringResource(if (isMobile) R.string.please_enter_your_mobile_number_you_will_receive_a6digit else R.string.please_enter_email_address),
        modifier = Modifier.fillMaxWidth(),
        style = MaterialTheme.typography.bodyLarge,
    )
    if (isMobile) {
        MahamTextField(
            state = viewModel.newValue,
            label = stringResource(R.string.mobile_number),
            placeholder = stringResource(R.string.please_enter_mobile_number),
            leadingIcon = { CountryCodeButton(country = state.country, onClick = viewModel::openCountries, enabled = !state.isWorking) },
            error = state.newValueError?.let { stringResource(it) },
            inputTransformation = DigitsOnly,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
            textDirection = TextDirection.Ltr,
            enabled = !state.isWorking,
        )
    } else {
        MahamTextField(
            state = viewModel.newValue,
            label = stringResource(R.string.email_address),
            placeholder = stringResource(R.string.enter_your_email_address),
            error = state.newValueError?.let { stringResource(it) },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
            textDirection = TextDirection.Ltr,
            enabled = !state.isWorking,
        )
    }
    PrimaryButton(
        text = stringResource(R.string.continue_button_label),
        onClick = viewModel::submitNewValue,
        modifier = Modifier.fillMaxWidth(),
        enabled = state.canContinue || state.isWorking,
        loading = state.isWorking,
        onIncomplete = viewModel::showAllErrors,
    )
}
