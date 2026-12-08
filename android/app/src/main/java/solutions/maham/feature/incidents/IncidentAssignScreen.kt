package solutions.maham.feature.incidents

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.incident.IncidentAssignTarget
import solutions.maham.core.incident.IncidentAssignmentDraft
import solutions.maham.core.model.AssignableRole
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.FieldWithError
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.OptionPage
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.complaints.FieldNote
import solutions.maham.feature.complaints.FormSubmitBar
import solutions.maham.feature.complaints.LoadingField
import solutions.maham.feature.complaints.MemberCheckRow

/** "Assign Incident Report". */
@Composable
internal fun IncidentAssignScreen(viewModel: IncidentAssignViewModel, onBack: () -> Unit, onDone: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()

    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                IncidentAssignEvent.Done -> onDone()
            }
        }
    }

    MahamScreen(
        title = stringResource(R.string.assign_incident_report),
        onBack = onBack,
        bottomBar = {
            if (!state.missing) {
                FormSubmitBar(
                    text = stringResource(R.string.assign),
                    enabled = state.canSubmit,
                    loading = state.isSaving,
                    onClick = viewModel::submit,
                    onIncomplete = (viewModel::showAllErrors).takeIf { !state.isLoadingOptions },
                )
            }
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        if (state.missing) {
            EmptyState(title = stringResource(R.string.no_data_found), modifier = area)
            return@MahamScreen
        }
        val draft = state.draft
        val toSite = draft.target == IncidentAssignTarget.SITE_MANAGEMENT
        Box(modifier = area.verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
            Column(
                modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(Spacing.normal),
                verticalArrangement = Arrangement.spacedBy(Spacing.medium),
            ) {
                Text(
                    text = stringResource(if (toSite) R.string.incident_assign_site_hint else R.string.incident_assign_type_hint),
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                PickerField(
                    label = requiredLabel(stringResource(R.string.assignment_type)),
                    value = stringResource(draft.target.labelRes),
                    onClick = { viewModel.openPicker(IncidentAssignPicker.TARGET) },
                    onClear = null,
                )
                if (toSite) SiteField(state, viewModel) else RoleFields(state, viewModel)
                MahamTextField(
                    state = viewModel.notes,
                    label = stringResource(R.string.assignment_notes),
                    placeholder = stringResource(R.string.assignment_notes),
                    lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 3, maxHeightInLines = 3),
                )
            }
        }
    }

    state.picker?.let { IncidentAssignPickerSheet(it, state.draft, viewModel) }
}

private val IncidentAssignTarget.labelRes: Int
    get() = when (this) {
        IncidentAssignTarget.ROLE -> R.string.company_role
        IncidentAssignTarget.SITE_MANAGEMENT -> R.string.sites_management
    }

/** A role's name; one that may not handle incident reports says so, as the Flutter picker does. */
@Composable
private fun AssignableRole.pickerName(): String {
    val name = roleName.orEmpty()
    return if (canHandleIncidents) name else stringResource(R.string.incident_role_without_permission, name)
}

@Composable
private fun SiteField(state: IncidentAssignUiState, viewModel: IncidentAssignViewModel) {
    val draft = state.draft
    val label = requiredLabel(stringResource(R.string.select_site_management))
    when {
        draft.hasKnownSite -> FieldNote(label = label, note = draft.knownSiteName.ifEmpty { draft.knownSiteId }, isError = false)
        draft.sitesLoading -> LoadingField(label)
        draft.sites.isEmpty() -> FieldNote(label = label, note = stringResource(R.string.please_select_site_management))
        else -> PickerField(
            label = label,
            value = draft.sites.firstOrNull { it.id == draft.siteId }?.let { it.name?.trim()?.takeIf(String::isNotEmpty) ?: it.id },
            onClick = { viewModel.openPicker(IncidentAssignPicker.SITE) },
            onClear = null,
            error = stringResource(R.string.please_select_site_management).takeIf { state.siteMissing },
        )
    }
}

@Composable
private fun RoleFields(state: IncidentAssignUiState, viewModel: IncidentAssignViewModel) {
    val draft = state.draft
    val label = requiredLabel(stringResource(R.string.assign_to_role))
    val required = stringResource(R.string.error_extra_input_required)
    if (draft.rolesLoading) {
        LoadingField(label)
    } else {
        PickerField(
            label = label,
            value = draft.role?.pickerName(),
            onClick = { viewModel.openPicker(IncidentAssignPicker.ROLE) },
            onClear = null,
            error = required.takeIf { state.roleMissing },
        )
    }
    if (draft.role == null) return
    val usersLabel = stringResource(R.string.assign_to_users)
    when {
        draft.membersLoading -> LoadingField(usersLabel)
        // Nobody to choose: the reason the button cannot assign, where its tap scrolls to.
        draft.members.isEmpty() -> FieldWithError(error = required.takeIf { state.membersMissing }) {
            Text(
                text = stringResource(R.string.no_employee_available),
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
        else -> FieldWithError(error = required.takeIf { state.membersMissing }, verticalArrangement = Arrangement.Top) {
            Text(usersLabel, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            draft.members.forEach { member ->
                val id = member.id.orEmpty()
                MemberCheckRow(
                    name = member.name.orEmpty(),
                    email = member.email,
                    checked = id in draft.memberIds,
                    enabled = id.isNotEmpty(),
                    onToggle = { viewModel.toggleMember(id) },
                )
            }
        }
    }
}

@Composable
private fun IncidentAssignPickerSheet(picker: IncidentAssignPicker, draft: IncidentAssignmentDraft, viewModel: IncidentAssignViewModel) {
    MahamBottomSheet(onDismiss = viewModel::closePicker, scrollsContent = false) {
        val empty = stringResource(R.string.no_data_found)
        when (picker) {
            IncidentAssignPicker.TARGET -> {
                val labels = IncidentAssignTarget.entries.associateWith { stringResource(it.labelRes) }
                OptionPage(
                    title = stringResource(R.string.assignment_type),
                    options = IncidentAssignTarget.entries,
                    label = labels::getValue,
                    isSelected = { it == draft.target },
                    emptyText = empty,
                    searchable = false,
                    onPick = viewModel::chooseTarget,
                    onBack = viewModel::closePicker,
                )
            }
            IncidentAssignPicker.ROLE -> {
                val names = draft.roles.associateWith { it.pickerName() }
                OptionPage(
                    title = stringResource(R.string.select_role),
                    options = draft.roles,
                    label = names::getValue,
                    isSelected = { it.id == draft.role?.id },
                    emptyText = empty,
                    searchable = true,
                    onPick = viewModel::chooseRole,
                    onBack = viewModel::closePicker,
                )
            }
            IncidentAssignPicker.SITE -> OptionPage(
                title = stringResource(R.string.select_site_management),
                options = draft.sites,
                label = { it.name?.trim()?.takeIf(String::isNotEmpty) ?: it.id.orEmpty() },
                isSelected = { it.id == draft.siteId },
                emptyText = empty,
                searchable = true,
                onPick = viewModel::chooseSite,
                onBack = viewModel::closePicker,
            )
        }
    }
}
