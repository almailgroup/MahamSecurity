package solutions.maham.feature.bulletins

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.PrimaryTabRow
import androidx.compose.material3.Tab
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.bulletin.BULLETIN_FILE_RULES
import solutions.maham.core.policy.PolicyAudience
import solutions.maham.core.policy.PolicyRoles
import solutions.maham.core.policy.PolicyTextError
import solutions.maham.core.policy.PolicyTextRule
import solutions.maham.core.settings.AppLanguage
import solutions.maham.designsystem.component.AttachmentItem
import solutions.maham.designsystem.component.AttachmentViewer
import solutions.maham.designsystem.component.ChoiceRow
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.RichTextEditor
import solutions.maham.designsystem.component.RichTextFieldState
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.complaints.FormSubmitBar
import solutions.maham.feature.complaints.RecordFileSourceSheet
import solutions.maham.feature.complaints.RecordFilesField
import solutions.maham.feature.complaints.rememberRecordFilePicker
import solutions.maham.feature.policy.labelRes

/** "Add News", "Update News", "Add Announcement" and "Update Announcement". */
@Composable
fun BulletinFormScreen(viewModel: BulletinFormViewModel, messenger: AppMessenger, onBack: () -> Unit, onSaved: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    var shownFile by remember { mutableStateOf<AttachmentItem?>(null) }
    val picker = rememberRecordFilePicker(messenger, viewModel::onFilesPicked)
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                BulletinFormEvent.Saved -> onSaved()
            }
        }
    }
    MahamScreen(
        title = stringResource(if (state.isEditing) state.kind.updateTitle else state.kind.addTitle),
        onBack = onBack,
        bottomBar = {
            FormSubmitBar(
                text = stringResource(if (state.isEditing) R.string.update else R.string.create),
                enabled = state.canSave,
                loading = state.isSaving,
                onClick = viewModel::save,
            )
        },
    ) { padding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .consumeWindowInsets(padding)
                .verticalScroll(rememberScrollState())
                .padding(Spacing.normal),
            contentAlignment = Alignment.TopCenter,
        ) {
            Column(
                modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(Spacing.medium),
            ) {
                LanguageContent(state, viewModel.titles, viewModel.descriptions, viewModel::selectLanguage)
                PickerField(
                    label = "${stringResource(R.string.send_to)} *",
                    value = stringResource(state.draft.audience.labelRes),
                    onClick = { viewModel.openPicker(BulletinFormPicker.AUDIENCE) },
                    onClear = null,
                )
                if (state.draft.needsRoles) {
                    PickerField(
                        label = "${stringResource(R.string.roles)} *",
                        value = state.roleSummary
                            .map { if (it == PolicyRoles.ALL) stringResource(R.string.all) else it }
                            .joinToString(", ")
                            .takeIf { it.isNotEmpty() },
                        onClick = { viewModel.openPicker(BulletinFormPicker.ROLES) },
                        onClear = null,
                    )
                }
                RecordFilesField(
                    label = stringResource(R.string.documents),
                    stored = state.draft.storedFiles,
                    picked = state.draft.newFiles,
                    fileUrl = viewModel::fileUrl,
                    canAdd = state.canAddFiles,
                    onAdd = viewModel::addFiles,
                    onOpen = { shownFile = it },
                    onRemoveStored = viewModel::removeStoredFile,
                    onRemovePicked = viewModel::removeNewFile,
                )
            }
        }
    }

    when (state.picker) {
        BulletinFormPicker.AUDIENCE -> AudienceSheet(state, viewModel)
        BulletinFormPicker.ROLES -> RolesSheet(state, viewModel)
        null -> Unit
    }
    if (state.choosingFileSource) RecordFileSourceSheet(picker, BULLETIN_FILE_RULES, onDismiss = viewModel::closeFileSource)
    shownFile?.let { file -> AttachmentViewer(item = file, onDismiss = { shownFile = null }, onUnavailable = viewModel::fileUnavailable) }
}

/** The title and description of each language, one language at a time behind shared tabs. */
@Composable
private fun LanguageContent(
    state: BulletinFormUiState,
    titles: Map<AppLanguage, TextFieldState>,
    descriptions: Map<AppLanguage, RichTextFieldState>,
    onSelectLanguage: (AppLanguage) -> Unit,
) {
    val selected = state.language
    Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
        Row(horizontalArrangement = Arrangement.spacedBy(Spacing.xSmall), verticalAlignment = Alignment.CenterVertically) {
            Text(
                text = stringResource(R.string.content_by_language),
                modifier = Modifier.semantics { heading() },
                style = MaterialTheme.typography.titleSmall,
            )
            Text(
                text = stringResource(R.string.all_languages_required_hint),
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
        PrimaryTabRow(selectedTabIndex = selected.ordinal, containerColor = MaterialTheme.colorScheme.background) {
            AppLanguage.entries.forEach { language ->
                val invalid = state.showsTitleError(language) || state.showsDescriptionError(language)
                Tab(
                    selected = language == selected,
                    onClick = { onSelectLanguage(language) },
                    text = {
                        Text(
                            text = "${language.code.uppercase()} *",
                            color = if (invalid) MaterialTheme.colorScheme.error else Color.Unspecified,
                        )
                    },
                )
            }
        }
        key(selected) {
            val direction = if (selected.isRightToLeft) LayoutDirection.Rtl else LayoutDirection.Ltr
            val content = state.draft.content(selected)
            CompositionLocalProvider(LocalLayoutDirection provides direction) {
                MahamTextField(
                    state = titles.getValue(selected),
                    label = stringResource(R.string.title),
                    placeholder = stringResource(R.string.enter_title_param, selected.nativeName),
                    error = content.titleError?.takeIf { state.showsTitleError(selected) }?.let { textError(it, content.titleRule, isTitle = true) },
                    keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences),
                )
            }
            Text(
                text = stringResource(R.string.description),
                modifier = Modifier.padding(top = Spacing.small),
                style = MaterialTheme.typography.titleSmall,
            )
            RichTextEditor(
                state = descriptions.getValue(selected),
                placeholder = stringResource(R.string.enter_description_param, selected.nativeName),
                rightToLeft = selected.isRightToLeft,
                error = content.descriptionError?.takeIf { state.showsDescriptionError(selected) }
                    ?.let { textError(it, content.descriptionRule, isTitle = false) },
            )
        }
    }
}

/** The message of a refused title or description, as the Flutter form words it. */
@Composable
private fun textError(error: PolicyTextError, rule: PolicyTextRule, isTitle: Boolean): String = when (error) {
    PolicyTextError.REQUIRED -> stringResource(R.string.error_extra_input_required)
    PolicyTextError.TOO_SHORT ->
        stringResource(if (isTitle) R.string.title_min_length_error else R.string.description_min_length_error, rule.minLength.toString())
    PolicyTextError.TOO_LONG -> stringResource(R.string.maximum_maxlength_characters_only_allowed, rule.maxLength.toString())
    PolicyTextError.NO_LETTER -> stringResource(R.string.please_enter_a_valid_input)
}

@Composable
private fun AudienceSheet(state: BulletinFormUiState, viewModel: BulletinFormViewModel) {
    MahamBottomSheet(onDismiss = viewModel::dismissPicker, title = stringResource(R.string.send_to)) {
        Column(modifier = Modifier.selectableGroup()) {
            PolicyAudience.entries.forEach { audience ->
                ChoiceRow(
                    label = stringResource(audience.labelRes),
                    selected = audience == state.draft.audience,
                    onClick = { viewModel.chooseAudience(audience) },
                )
            }
        }
    }
}

/** The roles of a company item, several at a time, or all of them. */
@Composable
private fun RolesSheet(state: BulletinFormUiState, viewModel: BulletinFormViewModel) {
    MahamBottomSheet(onDismiss = viewModel::dismissPicker, title = stringResource(R.string.select_roles)) {
        when {
            state.rolesLoading && state.roles.isEmpty() -> Box(
                modifier = Modifier.fillMaxWidth().padding(Spacing.xLarge),
                contentAlignment = Alignment.Center,
            ) {
                CircularProgressIndicator(modifier = Modifier.size(32.dp))
            }
            state.roles.isEmpty() -> EmptyState(
                title = stringResource(R.string.no_roles_available),
                modifier = Modifier.heightIn(max = 320.dp),
                icon = painterResource(R.drawable.ic_multi_person),
            )
            else -> {
                CheckRow(
                    label = stringResource(R.string.all),
                    checked = PolicyRoles.ALL in state.draft.roleIds,
                    onToggle = { viewModel.toggleRole(PolicyRoles.ALL) },
                )
                state.roles.forEach { role ->
                    val id = role.id ?: return@forEach
                    CheckRow(
                        label = role.name ?: role.roleCode.orEmpty(),
                        checked = id in state.draft.roleIds,
                        onToggle = { viewModel.toggleRole(id) },
                    )
                }
            }
        }
        PrimaryButton(
            text = stringResource(R.string.ok),
            onClick = viewModel::dismissPicker,
            modifier = Modifier.fillMaxWidth().padding(horizontal = Spacing.normal).padding(top = Spacing.small),
        )
    }
}

@Composable
private fun CheckRow(label: String, checked: Boolean, onToggle: () -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .toggleable(value = checked, role = Role.Checkbox, onValueChange = { onToggle() })
            .heightIn(min = 56.dp)
            .padding(horizontal = Spacing.normal, vertical = Spacing.small),
        horizontalArrangement = Arrangement.spacedBy(Spacing.normal),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(label, modifier = Modifier.weight(1f), style = MaterialTheme.typography.bodyLarge)
        // The row is the control; the box only draws the state.
        Checkbox(checked = checked, onCheckedChange = null)
    }
}
