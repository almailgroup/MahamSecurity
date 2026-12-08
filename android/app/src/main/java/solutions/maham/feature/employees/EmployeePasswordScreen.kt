package solutions.maham.feature.employees

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.autofill.ContentType
import androidx.compose.ui.res.painterResource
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

/** "Change Password" of an employee. [onDone] is called once the success is acknowledged. */
@Composable
internal fun EmployeePasswordScreen(viewModel: EmployeePasswordViewModel, onBack: () -> Unit, onDone: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    AuthFormScreen(onBack = onBack, title = stringResource(R.string.change_password_screen_title)) {
        Text(
            text = if (state.name.isEmpty()) {
                stringResource(R.string.employee_change_password_desc_generic)
            } else {
                stringResource(R.string.employee_change_password_desc, state.name)
            },
            style = MaterialTheme.typography.bodyLarge,
            color = MaterialTheme.colorScheme.onSurface,
        )
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            MahamPasswordField(
                state = viewModel.newPasswordField,
                label = stringResource(R.string.new_password_field_label),
                modifier = Modifier.semantics { contentType = ContentType.NewPassword },
                placeholder = stringResource(R.string.new_password_field_hint),
                error = state.newPasswordError?.let { stringResource(it) },
                enabled = !state.isSubmitting,
                imeAction = ImeAction.Next,
            )
            MahamPasswordField(
                state = viewModel.confirmPasswordField,
                label = stringResource(R.string.confirm_password_field_label),
                modifier = Modifier.semantics { contentType = ContentType.NewPassword },
                placeholder = stringResource(R.string.confirm_password_field_hint),
                error = state.confirmPasswordError?.let { stringResource(it) },
                enabled = !state.isSubmitting,
                onKeyboardAction = { viewModel.submit() },
            )
        }
        PrimaryButton(
            text = stringResource(R.string.continue_button_label),
            onClick = viewModel::submit,
            modifier = Modifier.fillMaxWidth(),
            enabled = state.canSubmit || state.isSubmitting,
            loading = state.isSubmitting,
            leadingIcon = painterResource(R.drawable.ic_tick),
            onIncomplete = (viewModel::showAllErrors).takeIf { !state.isDone },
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
