package solutions.maham.feature.auth

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.autofill.ContentType
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentType
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.designsystem.component.BrandMark
import solutions.maham.designsystem.component.MahamPasswordField
import solutions.maham.designsystem.component.NoticeDialog
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.theme.Spacing

/** The last step of a password reset: the new password. Ends at sign-in. */
@Composable
fun ResetPasswordScreen(
    viewModel: ResetPasswordViewModel,
    onBack: () -> Unit,
    onDone: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    ResetPasswordContent(
        state = state,
        passwordField = viewModel.passwordField,
        confirmPasswordField = viewModel.confirmPasswordField,
        onSubmit = viewModel::submit,
        onIncomplete = viewModel::showAllErrors,
        onDone = onDone,
        onBack = onBack,
        modifier = modifier,
    )
}

@Composable
internal fun ResetPasswordContent(
    state: ResetPasswordUiState,
    passwordField: TextFieldState,
    confirmPasswordField: TextFieldState,
    onSubmit: () -> Unit,
    onIncomplete: () -> Unit,
    onDone: () -> Unit,
    onBack: () -> Unit,
    modifier: Modifier = Modifier,
) {
    AuthFormScreen(modifier = modifier, onBack = onBack) {
        BrandMark(modifier = Modifier.align(Alignment.CenterHorizontally))
        AuthTitle(title = stringResource(R.string.reset_password_screen_title)) {
            Text(stringResource(R.string.reset_password_desc))
        }
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            MahamPasswordField(
                state = passwordField,
                label = stringResource(R.string.password_field_label),
                modifier = Modifier.semantics { contentType = ContentType.NewPassword },
                placeholder = stringResource(R.string.password_field_hint),
                error = state.passwordError?.let { stringResource(it) },
                enabled = !state.isSubmitting,
                imeAction = ImeAction.Next,
            )
            MahamPasswordField(
                state = confirmPasswordField,
                label = stringResource(R.string.confirm_password_field_label),
                modifier = Modifier.semantics { contentType = ContentType.NewPassword },
                placeholder = stringResource(R.string.confirm_password_field_hint),
                error = state.confirmPasswordError?.let { stringResource(it) },
                enabled = !state.isSubmitting,
            )
        }
        PrimaryButton(
            text = stringResource(R.string.continue_button_label),
            onClick = onSubmit,
            modifier = Modifier.fillMaxWidth(),
            enabled = state.canSubmit || state.isSubmitting,
            loading = state.isSubmitting,
            // Once the password is changed the form is done, not unfinished.
            onIncomplete = onIncomplete.takeIf { !state.isDone },
        )
    }

    if (state.isDone) {
        // Leaving the dialog any way leads to sign-in, as in the Flutter app.
        NoticeDialog(
            title = stringResource(R.string.reset_password_success_title),
            message = stringResource(R.string.reset_password_success_description),
            confirmLabel = stringResource(R.string.continue_login_button_label),
            onConfirm = onDone,
            onDismiss = onDone,
        )
    }
}
