package solutions.maham.feature.auth

import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextDirection
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.validation.Validators
import solutions.maham.designsystem.component.DigitsOnly
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.PrimaryButton

/** The authenticator code after a sign-in that needs one. Back returns to sign-in. */
@Composable
fun TwoFactorScreen(viewModel: TwoFactorViewModel, modifier: Modifier = Modifier) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    TwoFactorContent(
        state = state,
        codeField = viewModel.codeField,
        onSubmit = viewModel::submit,
        onIncomplete = viewModel::showAllErrors,
        onBack = viewModel::cancel,
        modifier = modifier,
    )
}

@Composable
internal fun TwoFactorContent(
    state: TwoFactorUiState,
    codeField: TextFieldState,
    onSubmit: () -> Unit,
    onIncomplete: () -> Unit,
    onBack: () -> Unit,
    modifier: Modifier = Modifier,
) {
    AuthFormScreen(modifier = modifier, onBack = onBack, title = stringResource(R.string.two_factor_authentication)) {
        Text(
            text = stringResource(R.string.please_enter_the_verification_code_from_your_google_authenticator_app),
            style = MaterialTheme.typography.bodyLarge,
            color = MaterialTheme.colorScheme.onSurface,
        )
        MahamTextField(
            state = codeField,
            label = stringResource(R.string.enter_verification_code),
            error = state.codeError?.let { stringResource(it) },
            enabled = !state.isSubmitting,
            maxLength = Validators.AUTHENTICATOR_CODE_LENGTH,
            inputTransformation = DigitsOnly,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword, imeAction = ImeAction.Done),
            textDirection = TextDirection.Ltr,
        )
        PrimaryButton(
            text = stringResource(R.string.verify),
            onClick = onSubmit,
            modifier = Modifier.fillMaxWidth(),
            enabled = state.canSubmit || state.isSubmitting,
            loading = state.isSubmitting,
            onIncomplete = onIncomplete,
        )
    }
}
