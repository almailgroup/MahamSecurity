package solutions.maham.feature.auth

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.autofill.ContentType
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentType
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.country.Country
import solutions.maham.core.settings.AppLanguage
import solutions.maham.designsystem.component.BrandMark
import solutions.maham.designsystem.component.LanguagePickerSheet
import solutions.maham.designsystem.component.MahamPasswordField
import solutions.maham.designsystem.component.MahamTextButton
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.TopBarAction
import solutions.maham.designsystem.theme.Spacing

/** Sign-in: the root of the signed-out screens. Back closes the app. */
@Composable
fun SignInScreen(
    viewModel: SignInViewModel,
    onForgotPassword: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    SignInContent(
        state = state,
        identifierField = viewModel.identifierField,
        passwordField = viewModel.passwordField,
        onSelectCountry = viewModel::selectCountry,
        onSelectLanguage = viewModel::selectLanguage,
        onForgotPassword = onForgotPassword,
        onSubmit = viewModel::submit,
        onIncomplete = viewModel::showAllErrors,
        modifier = modifier,
    )
}

@Composable
internal fun SignInContent(
    state: SignInUiState,
    identifierField: TextFieldState,
    passwordField: TextFieldState,
    onSelectCountry: (Country) -> Unit,
    onSelectLanguage: (AppLanguage) -> Unit,
    onForgotPassword: () -> Unit,
    onSubmit: () -> Unit,
    onIncomplete: () -> Unit,
    modifier: Modifier = Modifier,
) {
    var choosingLanguage by rememberSaveable { mutableStateOf(false) }

    AuthFormScreen(
        modifier = modifier,
        actions = {
            TopBarAction(
                icon = painterResource(R.drawable.ic_language),
                label = stringResource(R.string.change_language),
                onClick = { choosingLanguage = true },
            )
        },
    ) {
        BrandMark(modifier = Modifier.align(Alignment.CenterHorizontally))
        AuthTitle(title = stringResource(R.string.welcome)) { Text(stringResource(R.string.sign_in_desc)) }

        Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            EmailOrMobileField(
                state = identifierField,
                ui = state.identifier,
                onSelectCountry = onSelectCountry,
                enabled = !state.isSubmitting,
                imeAction = ImeAction.Next,
            )
            MahamPasswordField(
                state = passwordField,
                label = stringResource(R.string.password_field_label),
                modifier = Modifier.semantics { contentType = ContentType.Password },
                placeholder = stringResource(R.string.password_field_hint),
                error = state.passwordError?.let { stringResource(it) },
                enabled = !state.isSubmitting,
            )
            MahamTextButton(
                text = stringResource(R.string.forgot_password),
                onClick = onForgotPassword,
                modifier = Modifier.align(Alignment.End),
                enabled = !state.isSubmitting,
            )
        }

        PrimaryButton(
            text = stringResource(R.string.continue_button_label),
            onClick = onSubmit,
            modifier = Modifier.fillMaxWidth(),
            enabled = state.canSubmit || state.isSubmitting,
            loading = state.isSubmitting,
            onIncomplete = onIncomplete,
        )
    }

    if (choosingLanguage) {
        LanguagePickerSheet(
            selected = state.language,
            onSelect = { choice ->
                // Closed first: the new language rebuilds the screen, and the sheet must not come back.
                choosingLanguage = false
                onSelectLanguage(choice)
            },
            onDismiss = { choosingLanguage = false },
        )
    }
}
