package solutions.maham.feature.grace

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.grace.AttendanceGraceRules
import solutions.maham.core.grace.GraceScope
import solutions.maham.core.grace.GraceTextError
import solutions.maham.core.grace.GraceWorkforce
import solutions.maham.designsystem.component.ButtonSize
import solutions.maham.designsystem.component.CheckboxRow
import solutions.maham.designsystem.component.DigitsOnly
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.NoMatchesState
import solutions.maham.designsystem.component.OptionPage
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.SearchField
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.component.SheetButtons
import solutions.maham.designsystem.component.clearAction
import solutions.maham.designsystem.text.asString
import solutions.maham.designsystem.text.toErrorText
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.complaints.LoadingField

/** The late and early minutes of the company default or of one site, group or person. */
@Composable
internal fun GraceMinutesSheet(form: GraceMinutesForm, onDismiss: () -> Unit) {
    val state by form.state.collectAsStateWithLifecycle()
    val targetTitle = stringResource(R.string.grace_select_target, stringResource(form.targetKindRes))
    MahamBottomSheet(onDismiss = onDismiss, title = if (state.choosingTarget) null else form.title(state), scrollsContent = !state.choosingTarget) {
        if (state.choosingTarget) {
            OptionPage(
                title = targetTitle,
                options = state.targets,
                label = { it.label },
                isSelected = { it.id == state.target?.id },
                emptyText = stringResource(R.string.no_data_found),
                searchable = true,
                onPick = form::chooseTarget,
                onBack = form::closeTargets,
            )
            return@MahamBottomSheet
        }
        Column(modifier = Modifier.padding(horizontal = Spacing.normal), verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            if (form.request.asksTarget) TargetField(form, state, "$targetTitle *")
            MinutesField(form, isLate = true, state)
            MinutesField(form, isLate = false, state)
        }
        SaveButton(
            onClick = form::save,
            enabled = state.canSave && state.isComplete,
            loading = state.isSaving,
            onIncomplete = (form::showAllErrors).takeIf { state.canSave },
        )
    }
}

@Composable
private fun TargetField(form: GraceMinutesForm, state: GraceMinutesFormState, label: String) {
    val error = state.targetsError
    when {
        state.targetsLoading -> LoadingField(label)
        error != null -> Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            Text(label, style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Text(error.toErrorText().message.asString(), style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.error)
            SecondaryButton(
                text = stringResource(R.string.try_again_button_label),
                onClick = form::loadTargets,
                modifier = Modifier.fillMaxWidth(),
            )
        }
        else -> PickerField(
            label = label,
            value = state.target?.name,
            onClick = form::openTargets,
            onClear = null,
            error = stringResource(R.string.grace_target_required).takeIf { state.targetMissing },
        )
    }
}

@Composable
private fun MinutesField(form: GraceMinutesForm, isLate: Boolean, state: GraceMinutesFormState) {
    MahamTextField(
        state = if (isLate) form.late else form.early,
        label = stringResource(if (isLate) R.string.grace_late_field else R.string.grace_early_field),
        helper = stringResource(if (isLate) R.string.grace_late_field_help else R.string.grace_early_field_help),
        error = if (if (isLate) state.lateError else state.earlyError) stringResource(R.string.grace_minutes_range) else null,
        enabled = !state.isSaving,
        inputTransformation = DigitsOnly,
        leadingIcon = { Icon(painterResource(R.drawable.ic_clock), contentDescription = null) },
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number, imeAction = if (isLate) ImeAction.Next else ImeAction.Done),
    )
}

/** The target's name once known: "Site Override: Tower A"; before, "Add Site Grace Override". */
@Composable
private fun GraceMinutesForm.title(state: GraceMinutesFormState): String {
    val name = (request.target ?: state.target)?.name.orEmpty()
    val supervisors = workforce == GraceWorkforce.SITE_SUPERVISORS
    return when (request.scope) {
        GraceScope.COMPANY -> stringResource(R.string.grace_company_policy_title)
        GraceScope.SITE -> if (name.isEmpty()) stringResource(R.string.grace_add_site_grace_title) else stringResource(R.string.grace_site_override_named, name)
        GraceScope.GROUP -> if (name.isEmpty()) stringResource(R.string.grace_add_group_grace_title) else stringResource(R.string.grace_group_override_named, name)
        GraceScope.PERSON -> when {
            name.isNotEmpty() -> stringResource(R.string.grace_guard_override_named, name)
            supervisors -> stringResource(R.string.grace_add_guard_override_site_supervisor)
            else -> stringResource(R.string.grace_add_guard_grace_title)
        }
    }
}

/** "Site Name", "Group", "Employee" or "Site Supervisor", for "Select …". */
private val GraceMinutesForm.targetKindRes: Int
    get() = when (request.scope) {
        GraceScope.SITE -> R.string.site_name
        GraceScope.GROUP -> R.string.grace_group
        GraceScope.COMPANY, GraceScope.PERSON ->
            if (workforce == GraceWorkforce.SITE_SUPERVISORS) R.string.site_supervisor else R.string.employee
    }

/** Creating or renaming a group. */
@Composable
internal fun GraceGroupSheet(form: GraceGroupForm, onDismiss: () -> Unit) {
    val state by form.state.collectAsStateWithLifecycle()
    val supervisors = form.workforce == GraceWorkforce.SITE_SUPERVISORS
    val title = when {
        form.group == null && supervisors -> R.string.grace_create_group_site_supervisor
        form.group == null -> R.string.grace_create_group_title
        supervisors -> R.string.grace_edit_group_title_site_supervisor
        else -> R.string.grace_edit_group_title
    }
    MahamBottomSheet(onDismiss = onDismiss, title = stringResource(title)) {
        Column(modifier = Modifier.padding(horizontal = Spacing.normal), verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            MahamTextField(
                state = form.name,
                label = "${stringResource(R.string.grace_group_name)} *",
                placeholder = stringResource(R.string.grace_group_name_hint),
                error = state.nameError?.let { textError(it, AttendanceGraceRules.NAME_MAX_LENGTH) },
                enabled = !state.isSaving,
                keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words, imeAction = ImeAction.Next),
            )
            MahamTextField(
                state = form.description,
                label = stringResource(R.string.grace_description_optional),
                placeholder = stringResource(R.string.grace_group_description_hint),
                error = state.descriptionError?.let { textError(it, AttendanceGraceRules.DESCRIPTION_MAX_LENGTH) },
                enabled = !state.isSaving,
                lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 3, maxHeightInLines = 6),
                keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences),
            )
        }
        SaveButton(
            onClick = form::save,
            enabled = state.canSave && state.isComplete,
            loading = state.isSaving,
            onIncomplete = (form::showAllErrors).takeIf { state.canSave },
        )
    }
}

@Composable
private fun textError(error: GraceTextError, limit: Int): String = when (error) {
    GraceTextError.REQUIRED -> stringResource(R.string.grace_name_required)
    GraceTextError.TOO_LONG -> stringResource(R.string.maximum_maxlength_characters_only_allowed, limit.toString())
}

/** "Manage Members" of a group. */
@Composable
internal fun GraceMembersSheet(form: GraceMembersForm, onDismiss: () -> Unit) {
    val state by form.state.collectAsStateWithLifecycle()
    val supervisors = form.workforce == GraceWorkforce.SITE_SUPERVISORS
    val listHeight = with(LocalDensity.current) { (LocalWindowInfo.current.containerSize.height * MEMBER_LIST_HEIGHT_FRACTION).toDp() }
    MahamBottomSheet(onDismiss = onDismiss, title = stringResource(R.string.grace_manage_members, form.group.name), scrollsContent = false) {
        if (state.isLoading) {
            Box(modifier = Modifier.padding(Spacing.normal)) { LoadingRow() }
            return@MahamBottomSheet
        }
        Column(modifier = Modifier.padding(horizontal = Spacing.normal), verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            Text(
                text = stringResource(if (supervisors) R.string.grace_one_group_note_site_supervisor else R.string.grace_one_group_note),
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Text(stringResource(R.string.grace_selected_count, state.selectedCount.toString()), style = MaterialTheme.typography.titleSmall)
            SearchField(
                state = form.search,
                placeholder = stringResource(if (supervisors) R.string.grace_search_members_site_supervisor else R.string.grace_search_members),
            )
        }
        Box(modifier = Modifier.fillMaxWidth().height(listHeight)) {
            val clearSearch = form.search.clearAction()
            if (state.rows.isEmpty() && !state.isLoadingMore && !state.canLoadMore && clearSearch != null) {
                NoMatchesState(onClear = clearSearch)
            } else if (state.rows.isEmpty() && !state.isLoadingMore && !state.canLoadMore) {
                EmptyState(title = stringResource(R.string.no_data_found), icon = painterResource(R.drawable.ic_search))
            } else {
                LazyColumn {
                    items(state.rows, key = { it.id }) { row ->
                        CheckboxRow(
                            label = row.name,
                            checked = row.isSelected,
                            onCheckedChange = { form.toggle(row.id) },
                            enabled = !row.isBlocked && !state.isSaving,
                            subtitle = row.assignedTo?.let { stringResource(R.string.grace_assigned_to, it) } ?: row.subtitle,
                        )
                    }
                    when {
                        state.isLoadingMore -> item(key = "footer") { LoadingRow() }
                        state.canLoadMore -> item(key = "footer") {
                            SecondaryButton(
                                text = stringResource(R.string.grace_load_more),
                                onClick = form::loadMore,
                                modifier = Modifier.fillMaxWidth().padding(Spacing.normal),
                                leadingIcon = painterResource(R.drawable.ic_arrow_down),
                            )
                        }
                    }
                }
            }
        }
        SaveButton(onClick = form::save, enabled = state.canSave, loading = state.isSaving)
    }
}

/**
 * "Save" at the foot of a grace form, full width at the key-action height. With [onIncomplete]
 * it stays tappable while the form is unfinished; without, it is off only without the update key
 * or while the members load.
 */
@Composable
private fun SaveButton(onClick: () -> Unit, enabled: Boolean, loading: Boolean, onIncomplete: (() -> Unit)? = null) {
    SheetButtons {
        PrimaryButton(
            text = stringResource(R.string.save),
            onClick = onClick,
            enabled = enabled || loading,
            loading = loading,
            leadingIcon = painterResource(R.drawable.ic_tick),
            size = ButtonSize.KEY,
            onIncomplete = onIncomplete,
        )
    }
}

private const val MEMBER_LIST_HEIGHT_FRACTION = 0.45f
