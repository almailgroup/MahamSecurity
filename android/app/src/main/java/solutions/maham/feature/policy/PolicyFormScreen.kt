package solutions.maham.feature.policy

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.selection.toggleable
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
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.foundation.text.KeyboardOptions
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.policy.PolicyAudience
import solutions.maham.core.policy.PolicyRoles
import solutions.maham.core.policy.PolicyTextError
import solutions.maham.core.policy.PolicyTextRule
import solutions.maham.core.settings.AppLanguage
import solutions.maham.designsystem.component.ChoiceRow
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.RichTextEditor
import solutions.maham.designsystem.component.RichTextFieldState
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** The form that makes a policy or changes one. */
@Composable
fun PolicyFormScreen(viewModel: PolicyFormViewModel, onBack: () -> Unit, onSaved: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                PolicyFormEvent.Saved -> onSaved()
            }
        }
    }
    PolicyFormContent(
        state = state,
        titles = viewModel.titles,
        descriptions = viewModel.descriptions,
        onBack = onBack,
        actions = PolicyFormActions(
            onSelectLanguage = viewModel::selectLanguage,
            onOpenPicker = viewModel::openPicker,
            onDismissPicker = viewModel::dismissPicker,
            onChooseTemplate = { viewModel.chooseTemplate(it) },
            onChooseAudience = viewModel::chooseAudience,
            onToggleRole = viewModel::toggleRole,
            onSave = viewModel::save,
        ),
    )
}

internal class PolicyFormActions(
    val onSelectLanguage: (AppLanguage) -> Unit = {},
    val onOpenPicker: (PolicyFormPicker) -> Unit = {},
    val onDismissPicker: () -> Unit = {},
    val onChooseTemplate: (solutions.maham.core.model.PolicyTemplate) -> Unit = {},
    val onChooseAudience: (PolicyAudience) -> Unit = {},
    val onToggleRole: (String) -> Unit = {},
    val onSave: () -> Unit = {},
)

@Composable
internal fun PolicyFormContent(
    state: PolicyFormUiState,
    titles: Map<AppLanguage, TextFieldState>,
    descriptions: Map<AppLanguage, RichTextFieldState>,
    onBack: () -> Unit,
    actions: PolicyFormActions,
    modifier: Modifier = Modifier,
) {
    val draft = state.draft
    val language = appLanguage
    MahamScreen(
        title = stringResource(if (state.isEditing) R.string.edit_policy else R.string.add_policy),
        modifier = modifier,
        onBack = onBack,
        bottomBar = {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .navigationBarsPadding()
                    .imePadding()
                    .padding(Spacing.normal),
                contentAlignment = Alignment.Center,
            ) {
                PrimaryButton(
                    text = stringResource(if (state.isEditing) R.string.update else R.string.save),
                    onClick = actions.onSave,
                    modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth(),
                    loading = state.isSaving,
                )
            }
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
                PickerField(
                    label = stringResource(R.string.policy_template),
                    value = state.templateTitle?.resolve(language.code)?.takeIf { it.isNotEmpty() },
                    onClick = { actions.onOpenPicker(PolicyFormPicker.TEMPLATE) },
                    onClear = null,
                )
                PickerField(
                    label = "${stringResource(R.string.visible_to)} *",
                    value = stringResource(draft.audience.labelRes),
                    onClick = { actions.onOpenPicker(PolicyFormPicker.AUDIENCE) },
                    onClear = null,
                )
                if (draft.needsRoles) {
                    PickerField(
                        label = "${stringResource(R.string.roles)} *",
                        value = state.roleSummary
                            .map { if (it == PolicyRoles.ALL) stringResource(R.string.all) else it }
                            .joinToString(", ")
                            .takeIf { it.isNotEmpty() },
                        onClick = { actions.onOpenPicker(PolicyFormPicker.ROLES) },
                        onClear = null,
                        error = stringResource(R.string.role_is_required).takeIf { state.showsRolesError },
                    )
                }
                LanguageContent(state, titles, descriptions, actions)
            }
        }
    }

    when (state.picker) {
        PolicyFormPicker.TEMPLATE -> TemplateSheet(state, actions)
        PolicyFormPicker.AUDIENCE -> AudienceSheet(state, actions)
        PolicyFormPicker.ROLES -> RolesSheet(state, actions)
        null -> Unit
    }
}

/** The title and description of each language, one language at a time behind tabs. */
@Composable
private fun LanguageContent(
    state: PolicyFormUiState,
    titles: Map<AppLanguage, TextFieldState>,
    descriptions: Map<AppLanguage, RichTextFieldState>,
    actions: PolicyFormActions,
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
                    onClick = { actions.onSelectLanguage(language) },
                    text = {
                        Text(
                            text = "${language.code.uppercase()} *",
                            color = if (invalid) MaterialTheme.colorScheme.error else androidx.compose.ui.graphics.Color.Unspecified,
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
                    error = content.titleError?.takeIf { state.showsTitleError(selected) }
                        ?.let { textErrorMessage(it, isTitle = true, language = selected, touched = content.titleTouched) },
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
                    ?.let { textErrorMessage(it, isTitle = false, language = selected, touched = content.descriptionTouched) },
            )
        }
    }
}

/** The message of a refused title or description, as the Flutter form words it. */
@Composable
private fun textErrorMessage(error: PolicyTextError, isTitle: Boolean, language: AppLanguage, touched: Boolean): String {
    val rule = when {
        !touched -> PolicyTextRule.UNTOUCHED
        isTitle -> PolicyTextRule.TITLE
        else -> PolicyTextRule.DESCRIPTION
    }
    return when (error) {
        PolicyTextError.REQUIRED -> stringResource(R.string.error_extra_input_required)
        PolicyTextError.TOO_SHORT ->
            stringResource(if (isTitle) R.string.title_min_length_param else R.string.description_min_length_param, language.nativeName)
        PolicyTextError.TOO_LONG -> stringResource(R.string.maximum_maxlength_characters_only_allowed, rule.maxLength.toString())
        PolicyTextError.NO_LETTER -> stringResource(R.string.please_enter_a_valid_input)
    }
}

@Composable
private fun TemplateSheet(state: PolicyFormUiState, actions: PolicyFormActions) {
    val language = appLanguage
    MahamBottomSheet(onDismiss = actions.onDismissPicker, title = stringResource(R.string.select_policy_template)) {
        if (state.templates.isEmpty()) {
            EmptyState(title = stringResource(R.string.no_data_found), modifier = Modifier.heightIn(max = 320.dp), icon = painterResource(R.drawable.ic_note))
        } else {
            Column(modifier = Modifier.selectableGroup()) {
                state.templates.forEach { template ->
                    ChoiceRow(
                        label = template.title.resolve(language.code).ifEmpty { template.policyCode.orEmpty() },
                        selected = template.id == state.draft.templateId,
                        onClick = { actions.onChooseTemplate(template) },
                    )
                }
            }
        }
    }
}

@Composable
private fun AudienceSheet(state: PolicyFormUiState, actions: PolicyFormActions) {
    MahamBottomSheet(onDismiss = actions.onDismissPicker, title = stringResource(R.string.select_visible_to)) {
        Column(modifier = Modifier.selectableGroup()) {
            PolicyAudience.entries.forEach { audience ->
                ChoiceRow(
                    label = stringResource(audience.labelRes),
                    selected = audience == state.draft.audience,
                    onClick = { actions.onChooseAudience(audience) },
                )
            }
        }
    }
}

/** The roles of a company policy, several at a time, or all of them. */
@Composable
private fun RolesSheet(state: PolicyFormUiState, actions: PolicyFormActions) {
    MahamBottomSheet(onDismiss = actions.onDismissPicker, title = stringResource(R.string.select_roles)) {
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
                    onToggle = { actions.onToggleRole(PolicyRoles.ALL) },
                )
                state.roles.forEach { role ->
                    val id = role.id ?: return@forEach
                    CheckRow(
                        label = role.name ?: role.roleCode.orEmpty(),
                        checked = id in state.draft.roleIds,
                        onToggle = { actions.onToggleRole(id) },
                    )
                }
            }
        }
        PrimaryButton(
            text = stringResource(R.string.ok),
            onClick = actions.onDismissPicker,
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
