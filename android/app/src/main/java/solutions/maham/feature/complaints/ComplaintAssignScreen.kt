package solutions.maham.feature.complaints

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Checkbox
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.complaint.ComplaintAssignType
import solutions.maham.core.complaint.ComplaintAssignmentDraft
import solutions.maham.core.complaint.ComplaintAssignmentError
import solutions.maham.core.model.ComplaintAssigneeOption
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.OptionPage
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** "Approve Complaint" and "Assign Complaint". */
@Composable
internal fun ComplaintAssignScreen(viewModel: ComplaintAssignViewModel, onBack: () -> Unit, onDone: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()

    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                ComplaintAssignEvent.Done -> onDone()
            }
        }
    }

    MahamScreen(
        title = stringResource(if (state.reassign) R.string.assign_complaint else R.string.approve_complaint),
        onBack = onBack,
        bottomBar = {
            if (!state.missing) {
                FormSubmitBar(
                    text = stringResource(if (state.reassign) R.string.reassign else R.string.approve),
                    enabled = state.canSubmit,
                    loading = state.isSaving,
                    onClick = viewModel::submit,
                )
            }
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        if (state.missing) {
            EmptyState(title = stringResource(R.string.no_data_found), modifier = area)
            return@MahamScreen
        }
        Box(modifier = area.verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
            Column(
                modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(Spacing.normal),
                verticalArrangement = Arrangement.spacedBy(Spacing.medium),
            ) {
                Text(
                    text = stringResource(
                        if (state.isEmployeeComplaint) R.string.approve_ticket_assignment_helper else R.string.complaint_approve_assignment_helper,
                    ),
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                val draft = state.draft
                if (draft.kinds.size > 1) {
                    PickerField(
                        label = stringResource(R.string.assignment_type),
                        value = stringResource(draft.kind.labelRes),
                        onClick = { viewModel.openPicker(ComplaintAssignPicker.KIND) },
                        onClear = null,
                    )
                }
                when (draft.kind) {
                    ComplaintAssignType.ROLE -> RoleFields(draft, viewModel)
                    ComplaintAssignType.SITE_SUPERVISOR, ComplaintAssignType.SITE_MANAGEMENT -> SiteFields(draft, viewModel)
                }
                MahamTextField(
                    state = viewModel.notes,
                    label = stringResource(R.string.assignment_notes),
                    placeholder = stringResource(R.string.enter_assignment_notes_optional),
                    lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 3, maxHeightInLines = 4),
                    maxLength = ComplaintAssignmentDraft.NOTES_LIMIT,
                )
            }
        }
    }

    state.picker?.let { ComplaintAssignPickerSheet(it, state.draft, viewModel) }
}

private val ComplaintAssignType.labelRes: Int
    get() = when (this) {
        ComplaintAssignType.ROLE -> R.string.member
        ComplaintAssignType.SITE_SUPERVISOR -> R.string.site_supervisor
        ComplaintAssignType.SITE_MANAGEMENT -> R.string.sites_management
    }

@Composable
private fun ComplaintAssignmentError.text(): String = stringResource(
    when (this) {
        ComplaintAssignmentError.ROLE_MISSING -> R.string.please_select_supervisor_role
        ComplaintAssignmentError.SITE_SUPERVISOR_MISSING -> R.string.please_select_site_supervisor
        ComplaintAssignmentError.SITE_MANAGEMENT_MISSING -> R.string.please_select_site_management
    },
)

@Composable
private fun RoleFields(draft: ComplaintAssignmentDraft, viewModel: ComplaintAssignViewModel) {
    val label = stringResource(R.string.assign_to_member)
    if (draft.originalRoleLacksPermission) {
        NoticeBox(stringResource(R.string.originally_requested_role_does_not_have_permission, draft.originalRoleName), isError = false)
    }
    if (draft.rolesLoading) {
        LoadingField(label)
    } else {
        val missing = draft.error?.text()
        PickerField(
            label = label,
            value = draft.role?.roleName,
            onClick = { viewModel.openPicker(ComplaintAssignPicker.ROLE) },
            onClear = null,
            error = missing ?: if (draft.roleLacksPermission) stringResource(R.string.role_does_not_have_complain_permission) else null,
        )
    }
    val role = draft.role ?: return
    if (!role.canHandleComplaints) return
    val membersLabel = stringResource(R.string.assign_to_specific_users_optional)
    when {
        draft.membersLoading -> LoadingField(membersLabel)
        draft.members.isEmpty() -> Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
            Text(membersLabel, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            NoticeBox(stringResource(R.string.no_users_found_for_selected_role_before_assigning_complain), isError = true)
        }
        else -> Column {
            Text(membersLabel, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            draft.members.forEach { member ->
                val id = member.id.orEmpty()
                MemberCheckRow(
                    name = member.name.orEmpty(),
                    email = null,
                    checked = id in draft.memberIds,
                    enabled = id.isNotEmpty(),
                    onToggle = { viewModel.toggleMember(id) },
                )
            }
            Text(
                text = stringResource(R.string.leave_empty_to_assign_all_users_of_role),
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
    }
}

@Composable
private fun SiteFields(draft: ComplaintAssignmentDraft, viewModel: ComplaintAssignViewModel) {
    val toSupervisor = draft.kind == ComplaintAssignType.SITE_SUPERVISOR
    val label = stringResource(if (toSupervisor) R.string.site_supervisor else R.string.sites_management)
    val options = if (toSupervisor) draft.supervisors else draft.sites
    val selectedId = if (toSupervisor) draft.supervisorId else draft.siteId
    val error = draft.error?.text()
    when {
        draft.sitesLoading -> LoadingField(label)
        options.isEmpty() -> FieldNote(
            label = label,
            note = error ?: stringResource(if (toSupervisor) R.string.no_site_supervisor_for_employee_site else R.string.no_data_found),
            isError = error != null,
        )
        options.size == 1 -> FieldNote(label = label, note = options.single().name.ifEmpty { "-" }, isError = false)
        else -> PickerField(
            label = label,
            value = options.firstOrNull { it.id == selectedId }?.name,
            onClick = { viewModel.openPicker(if (toSupervisor) ComplaintAssignPicker.SUPERVISOR else ComplaintAssignPicker.SITE) },
            onClear = null,
            error = error,
        )
    }
}

/** A row of a member list that ticks on a tap. */
@Composable
internal fun MemberCheckRow(name: String, email: String?, checked: Boolean, enabled: Boolean, onToggle: () -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(min = 48.dp)
            .toggleable(value = checked, enabled = enabled, role = Role.Checkbox, onValueChange = { onToggle() }),
        horizontalArrangement = Arrangement.spacedBy(Spacing.small),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Checkbox(checked = checked, onCheckedChange = null, enabled = enabled)
        Column(modifier = Modifier.weight(1f)) {
            Text(name, style = MaterialTheme.typography.bodyMedium)
            if (!email.isNullOrEmpty()) {
                Text(email, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
    }
}

/** A framed note: a warning in the error colour, or a remark. */
@Composable
internal fun NoticeBox(text: String, isError: Boolean) {
    val colors = MaterialTheme.colorScheme
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = MaterialTheme.shapes.small,
        color = if (isError) colors.errorContainer.copy(alpha = 0.3f) else colors.surfaceContainer,
        border = BorderStroke(1.dp, if (isError) colors.error else colors.outlineVariant),
    ) {
        Text(
            text = text,
            modifier = Modifier.padding(Spacing.small),
            style = MaterialTheme.typography.bodySmall,
            color = if (isError) colors.error else colors.onSurface,
        )
    }
}

@Composable
private fun ComplaintAssignPickerSheet(picker: ComplaintAssignPicker, draft: ComplaintAssignmentDraft, viewModel: ComplaintAssignViewModel) {
    MahamBottomSheet(onDismiss = viewModel::closePicker, scrollsContent = false) {
        val empty = stringResource(R.string.no_data_found)
        when (picker) {
            ComplaintAssignPicker.KIND -> {
                val labels = draft.kinds.associateWith { stringResource(it.labelRes) }
                OptionPage(
                    title = stringResource(R.string.assignment_type),
                    options = draft.kinds,
                    label = labels::getValue,
                    isSelected = { it == draft.kind },
                    emptyText = empty,
                    searchable = false,
                    onPick = viewModel::chooseKind,
                    onBack = viewModel::closePicker,
                )
            }
            ComplaintAssignPicker.ROLE -> OptionPage(
                title = stringResource(R.string.select_role),
                options = draft.roles.filter { !it.roleName.isNullOrEmpty() },
                label = { it.roleName.orEmpty() },
                isSelected = { it.id == draft.role?.id },
                emptyText = empty,
                searchable = true,
                onPick = viewModel::chooseRole,
                onBack = viewModel::closePicker,
            )
            ComplaintAssignPicker.SITE -> AssigneeOptions(R.string.select_site_management, draft.sites, draft.siteId, viewModel::chooseSite, viewModel::closePicker)
            ComplaintAssignPicker.SUPERVISOR ->
                AssigneeOptions(R.string.select_site_supervisor, draft.supervisors, draft.supervisorId, viewModel::chooseSupervisor, viewModel::closePicker)
        }
    }
}

@Composable
private fun AssigneeOptions(
    titleRes: Int,
    options: List<ComplaintAssigneeOption>,
    selectedId: String,
    onPick: (ComplaintAssigneeOption) -> Unit,
    onBack: () -> Unit,
) {
    OptionPage(
        title = stringResource(titleRes),
        options = options.filter { it.name.isNotEmpty() },
        label = { it.name },
        isSelected = { it.id == selectedId },
        emptyText = stringResource(R.string.no_data_found),
        searchable = true,
        onPick = onPick,
        onBack = onBack,
    )
}
