package solutions.maham.feature.settings

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.autofill.ContentType
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentType
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.designsystem.component.MahamPasswordField
import solutions.maham.designsystem.component.NoticeDialog
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.auth.AuthFormScreen

/** "Change Password". [onDone] is called when the user has acknowledged the success. */
@Composable
fun ChangePasswordScreen(
    viewModel: ChangePasswordViewModel,
    onBack: () -> Unit,
    onDone: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    ChangePasswordContent(
        state = state,
        currentPasswordField = viewModel.currentPasswordField,
        newPasswordField = viewModel.newPasswordField,
        confirmPasswordField = viewModel.confirmPasswordField,
        onSubmit = viewModel::submit,
        onIncomplete = viewModel::showAllErrors,
        onDone = onDone,
        onBack = onBack,
        modifier = modifier,
    )
}

@Composable
internal fun ChangePasswordContent(
    state: ChangePasswordUiState,
    currentPasswordField: TextFieldState,
    newPasswordField: TextFieldState,
    confirmPasswordField: TextFieldState,
    onSubmit: () -> Unit,
    onIncomplete: () -> Unit,
    onDone: () -> Unit,
    onBack: () -> Unit,
    modifier: Modifier = Modifier,
) {
    AuthFormScreen(modifier = modifier, onBack = onBack, title = stringResource(R.string.change_password_screen_title)) {
        Text(
            text = stringResource(R.string.change_password_desc),
            style = MaterialTheme.typography.bodyLarge,
            color = MaterialTheme.colorScheme.onSurface,
        )
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            MahamPasswordField(
                state = currentPasswordField,
                label = stringResource(R.string.current_password_field_label),
                modifier = Modifier.semantics { contentType = ContentType.Password },
                placeholder = stringResource(R.string.current_password_field_hint),
                error = state.currentPasswordError?.let { stringResource(it) },
                enabled = !state.isSubmitting,
                imeAction = ImeAction.Next,
            )
            MahamPasswordField(
                state = newPasswordField,
                label = stringResource(R.string.new_password_field_label),
                modifier = Modifier.semantics { contentType = ContentType.NewPassword },
                placeholder = stringResource(R.string.new_password_field_hint),
                error = state.newPasswordError?.let { stringResource(it) },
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
        // Only the button answers it, as in the Flutter app; the screen then closes.
        NoticeDialog(
            title = stringResource(R.string.change_password_success_title),
            message = stringResource(R.string.change_password_success_description),
            confirmLabel = stringResource(R.string.continue_button_label),
            onConfirm = onDone,
        )
    }
}
