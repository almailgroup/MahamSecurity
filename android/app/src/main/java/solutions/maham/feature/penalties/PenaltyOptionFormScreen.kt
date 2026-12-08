package solutions.maham.feature.penalties

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.PrimaryTabRow
import androidx.compose.material3.Tab
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.LayoutDirection
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.penalty.PenaltyOptionTitleError
import solutions.maham.core.settings.AppLanguage
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.TabLabel
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.complaints.FormSubmitBar
import solutions.maham.feature.tasks.PenaltyAmountInput

/** "Add Penalty Option", "Edit Penalty Option" and "View Penalty Option". */
@Composable
internal fun PenaltyOptionFormScreen(viewModel: PenaltyOptionFormViewModel, onBack: () -> Unit, onSaved: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                PenaltyOptionFormEvent.Saved -> onSaved()
            }
        }
    }
    val title = when (state.mode) {
        PenaltyOptionFormMode.ADD -> R.string.add_penalty_option
        PenaltyOptionFormMode.EDIT -> R.string.edit_penalty_option
        PenaltyOptionFormMode.VIEW -> R.string.view_penalty_option
    }
    MahamScreen(
        title = stringResource(if (state.allowed) title else R.string.penalty_options),
        onBack = onBack,
        bottomBar = {
            if (state.allowed && !state.missing && !state.readOnly) {
                FormSubmitBar(
                    text = stringResource(if (state.mode == PenaltyOptionFormMode.EDIT) R.string.update else R.string.submit),
                    enabled = state.isComplete,
                    loading = state.isSaving,
                    onClick = viewModel::save,
                    onIncomplete = viewModel::showAllErrors,
                )
            }
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        when {
            !state.allowed -> AccessDeniedState(onGoBack = onBack, modifier = area)
            state.missing -> EmptyState(title = stringResource(R.string.no_data_found), modifier = area)
            else -> Box(modifier = area.verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
                OptionFields(state, viewModel, Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(Spacing.normal))
            }
        }
    }
}

@Composable
private fun OptionFields(state: PenaltyOptionFormUiState, viewModel: PenaltyOptionFormViewModel, modifier: Modifier) {
    val selected = state.language
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
            Text("${stringResource(R.string.penalty_option)} *", modifier = Modifier.semantics { heading() }, style = MaterialTheme.typography.titleSmall)
            Text(stringResource(R.string.all_languages_required_hint), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        PrimaryTabRow(selectedTabIndex = selected.ordinal, containerColor = MaterialTheme.colorScheme.surfaceContainerLow) {
            AppLanguage.entries.forEach { language ->
                Tab(
                    selected = language == selected,
                    onClick = { viewModel.selectLanguage(language) },
                    text = {
                        TabLabel(
                            text = language.code.uppercase(),
                            color = if (language in state.invalidLanguages) MaterialTheme.colorScheme.error else Color.Unspecified,
                        )
                    },
                )
            }
        }
        key(selected) {
            val direction = if (selected.isRightToLeft) LayoutDirection.Rtl else LayoutDirection.Ltr
            CompositionLocalProvider(LocalLayoutDirection provides direction) {
                MahamTextField(
                    state = viewModel.titles.getValue(selected),
                    label = stringResource(R.string.penalty_option),
                    placeholder = stringResource(R.string.enter_penalty_option_name, selected.nativeName),
                    error = state.titleError?.let { titleErrorText(it, selected) },
                    readOnly = state.readOnly,
                    keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences),
                )
            }
        }
        MahamTextField(
            state = viewModel.amount,
            label = stringResource(R.string.penalty_option_amount),
            placeholder = stringResource(R.string.enter_penalty_amount),
            error = stringResource(R.string.penalty_enter_valid_positive_amount).takeIf { state.amountInvalid },
            readOnly = state.readOnly,
            inputTransformation = PenaltyAmountInput,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
        )
    }
}

@Composable
private fun titleErrorText(error: PenaltyOptionTitleError, language: AppLanguage): String = when (error) {
    PenaltyOptionTitleError.REQUIRED -> stringResource(R.string.penalty_option_name_required, language.nativeName)
    PenaltyOptionTitleError.TOO_SHORT -> stringResource(R.string.penalty_option_name_min_length, language.nativeName)
    PenaltyOptionTitleError.TOO_LONG -> stringResource(R.string.penalty_option_name_max_length, language.nativeName)
}
