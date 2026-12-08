package solutions.maham.feature.settings

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.legal.LegalPageRules
import solutions.maham.core.legal.LegalTextError
import solutions.maham.core.settings.AppLanguage
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.BottomActionBar
import solutions.maham.designsystem.component.ErrorState
import solutions.maham.designsystem.component.LoadingState
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.RichTextEditor
import solutions.maham.designsystem.component.RichTextFieldState
import solutions.maham.designsystem.component.SegmentedChoice
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/**
 * The editor of one legal page, opened with "Edit" on the page.
 *
 * @param onSaved closes the editor once the page was saved.
 */
@Composable
fun LegalDocumentEditorScreen(
    viewModel: LegalDocumentEditorViewModel,
    onBack: () -> Unit,
    onSaved: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                LegalEditorEvent.Saved -> onSaved()
            }
        }
    }
    LegalDocumentEditorContent(
        state = state,
        texts = viewModel.texts,
        onSelectLanguage = viewModel::selectLanguage,
        onRetry = viewModel::retry,
        onSave = viewModel::save,
        onBack = onBack,
        modifier = modifier,
    )
}

@Composable
internal fun LegalDocumentEditorContent(
    state: LegalEditorUiState,
    texts: Map<AppLanguage, RichTextFieldState>,
    onSelectLanguage: (AppLanguage) -> Unit,
    onRetry: () -> Unit,
    onSave: () -> Unit,
    onBack: () -> Unit,
    modifier: Modifier = Modifier,
) {
    // No way back while the texts are on their way: the server may already have them.
    BackHandler(enabled = state.isSaving) {}
    val title = stringResource(state.type.titleRes)
    val showsForm = state.canEdit && state.content == LegalEditorContent.Loaded
    MahamScreen(
        title = title,
        modifier = modifier,
        onBack = onBack.takeUnless { state.isSaving },
        bottomBar = {
            if (showsForm) {
                BottomActionBar(modifier = Modifier.imePadding()) {
                    PrimaryButton(
                        text = stringResource(R.string.save),
                        onClick = onSave,
                        loading = state.isSaving,
                        leadingIcon = painterResource(R.drawable.ic_tick),
                    )
                }
            }
        },
    ) { padding ->
        val content = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        when {
            !state.canEdit -> AccessDeniedState(onGoBack = onBack, modifier = content)
            else -> when (val phase = state.content) {
                LegalEditorContent.Loading -> LoadingState(modifier = content)
                is LegalEditorContent.Failed -> ErrorState(error = phase.error, onRetry = onRetry, modifier = content)
                LegalEditorContent.Loaded -> LegalEditorForm(
                    state = state,
                    texts = texts,
                    title = title,
                    onSelectLanguage = onSelectLanguage,
                    modifier = content,
                )
            }
        }
    }
}

@Composable
private fun LegalEditorForm(
    state: LegalEditorUiState,
    texts: Map<AppLanguage, RichTextFieldState>,
    title: String,
    onSelectLanguage: (AppLanguage) -> Unit,
    modifier: Modifier = Modifier,
) {
    Box(
        modifier = modifier.verticalScroll(rememberScrollState()).padding(Spacing.normal),
        contentAlignment = Alignment.TopCenter,
    ) {
        Column(
            modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth(),
            verticalArrangement = Arrangement.spacedBy(Spacing.medium),
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                Text(
                    text = "${stringResource(R.string.content_by_language)} *",
                    modifier = Modifier.semantics { heading() },
                    style = MaterialTheme.typography.titleSmall,
                )
                Text(
                    text = stringResource(R.string.all_languages_required_hint),
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
            SegmentedChoice(
                options = AppLanguage.entries,
                selected = state.language,
                label = { it.nativeName },
                onSelect = onSelectLanguage,
                trailing = { language ->
                    // A language that cannot be saved is marked by a sign, not by colour alone.
                    state.errors[language]?.let { error ->
                        Icon(
                            painter = painterResource(R.drawable.ic_warning),
                            contentDescription = errorMessage(error),
                            modifier = Modifier.size(20.dp),
                            tint = if (language == state.language) MaterialTheme.colorScheme.onPrimary else MaterialTheme.colorScheme.error,
                        )
                    }
                },
            )
            key(state.language) {
                val language = state.language
                Text(
                    text = "${stringResource(R.string.describe_your_legal_data)} *",
                    style = MaterialTheme.typography.titleSmall,
                )
                RichTextEditor(
                    state = texts.getValue(language),
                    placeholder = stringResource(R.string.please_enter_your_title, title),
                    rightToLeft = language.isRightToLeft,
                    error = state.errors[language]?.let { errorMessage(it) },
                )
            }
        }
    }
}

@Composable
private fun errorMessage(error: LegalTextError): String = when (error) {
    LegalTextError.REQUIRED -> stringResource(R.string.error_extra_input_required)
    LegalTextError.TOO_LONG -> stringResource(R.string.maximum_maxlength_characters_only_allowed, LegalPageRules.MAX_LENGTH.toString())
}
