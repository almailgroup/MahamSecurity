package solutions.maham.feature.auth

import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.country.Country
import solutions.maham.designsystem.component.PrimaryButton

/** The first step of a password reset: where to send the one-time code. */
@Composable
fun ForgotPasswordScreen(
    viewModel: ForgotPasswordViewModel,
    onBack: () -> Unit,
    onCodeSent: (OtpVerificationRoute) -> Unit,
    modifier: Modifier = Modifier,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val openCodeStep by rememberUpdatedState(onCodeSent)
    LaunchedEffect(viewModel) { viewModel.codeSent.collect { openCodeStep(it) } }

    ForgotPasswordContent(
        state = state,
        identifierField = viewModel.identifierField,
        onSelectCountry = viewModel::selectCountry,
        onSubmit = viewModel::submit,
        onIncomplete = viewModel::showAllErrors,
        onBack = onBack,
        modifier = modifier,
    )
}

@Composable
internal fun ForgotPasswordContent(
    state: ForgotPasswordUiState,
    identifierField: TextFieldState,
    onSelectCountry: (Country) -> Unit,
    onSubmit: () -> Unit,
    onIncomplete: () -> Unit,
    onBack: () -> Unit,
    modifier: Modifier = Modifier,
) {
    AuthFormScreen(modifier = modifier, onBack = onBack) {
        AuthTitle(title = stringResource(R.string.forgot_password_screen_title)) {
            Text(stringResource(R.string.forgot_password_screen_description))
        }
        EmailOrMobileField(
            state = identifierField,
            ui = state.identifier,
            onSelectCountry = onSelectCountry,
            enabled = !state.isSubmitting,
        )
        PrimaryButton(
            text = stringResource(R.string.continue_button_label),
            onClick = onSubmit,
            modifier = Modifier.fillMaxWidth(),
            enabled = state.canSubmit || state.isSubmitting,
            loading = state.isSubmitting,
            onIncomplete = onIncomplete,
        )
    }
}
