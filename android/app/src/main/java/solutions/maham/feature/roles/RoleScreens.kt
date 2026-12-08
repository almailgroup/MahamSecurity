package solutions.maham.feature.roles

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.role.CompanyRole
import solutions.maham.core.role.PermissionGroup
import solutions.maham.core.role.PermissionSelection
import solutions.maham.core.role.RoleAction
import solutions.maham.core.role.RoleHubEntry
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.AddButtonBar
import solutions.maham.designsystem.component.ButtonRow
import solutions.maham.designsystem.component.ButtonSize
import solutions.maham.designsystem.component.CardIcon
import solutions.maham.designsystem.component.CheckboxRow
import solutions.maham.designsystem.component.ConfirmationDialog
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.ErrorState
import solutions.maham.designsystem.component.FieldWithError
import solutions.maham.designsystem.component.FilterButton
import solutions.maham.designsystem.component.ListRow
import solutions.maham.designsystem.component.LoadingState
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.PaginatedList
import solutions.maham.designsystem.component.SearchField
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.text.message
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.complaints.FormSubmitBar
import solutions.maham.feature.employees.ActiveStatusChip
import solutions.maham.feature.employees.ActiveStatusFilterSheet
import solutions.maham.feature.employees.filled
import solutions.maham.feature.employees.requiredLabel

/** "Role & Permission": the staff list and the role list, each for whoever may open it. */
@Composable
internal fun RolePermissionScreen(viewModel: RolePermissionViewModel, onBack: () -> Unit, onOpen: (RoleHubEntry) -> Unit) {
    val entries by viewModel.entries.collectAsStateWithLifecycle()
    MahamScreen(title = stringResource(R.string.role_permission), onBack = onBack) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        val rows = entries
        if (rows == null) {
            AccessDeniedState(onGoBack = onBack, modifier = area)
            return@MahamScreen
        }
        Box(modifier = area.verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
            MahamCard(
                modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(Spacing.normal),
                contentPadding = PaddingValues(0.dp),
            ) {
                rows.forEachIndexed { index, entry ->
                    if (index > 0) HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                    ListRow(
                        title = stringResource(if (entry == RoleHubEntry.STAFF_LIST) R.string.supervisor_list else R.string.role_list),
                        leading = {
                            CardIcon(if (entry == RoleHubEntry.STAFF_LIST) R.drawable.ic_multi_person else R.drawable.ic_privacy_policy)
                        },
                        onClick = { onOpen(entry) },
                    )
                }
            }
        }
    }
}

/** "Role List". */
@Composable
internal fun RoleListScreen(viewModel: RoleListViewModel, onBack: () -> Unit, onOpenForm: (CompanyRole?) -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val openForm by rememberUpdatedState(onOpenForm)
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                is RoleListEvent.OpenForm -> openForm(event.role)
            }
        }
    }
    MahamScreen(
        title = stringResource(R.string.role_list),
        onBack = onBack,
        bottomBar = {
            if (state.canView && state.canAdd) AddButtonBar(text = stringResource(R.string.add_role), onClick = viewModel::add)
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        if (!state.canView) {
            AccessDeniedState(onGoBack = onBack, modifier = area)
            return@MahamScreen
        }
        Column(modifier = area) {
            Row(
                modifier = Modifier.fillMaxWidth().padding(horizontal = Spacing.normal).padding(top = Spacing.small),
                horizontalArrangement = Arrangement.spacedBy(Spacing.betweenButtons),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                SearchField(state = viewModel.search, modifier = Modifier.weight(1f))
                FilterButton(isApplied = state.isFilterApplied, onClick = viewModel::openStatusFilter)
            }
            PaginatedList(
                list = state.list,
                onRefresh = viewModel::refresh,
                onLoadMore = viewModel::loadMore,
                onRetry = viewModel::retry,
                modifier = Modifier.fillMaxSize(),
                key = { role -> role.id ?: role.hashCode() },
                contentPadding = PaddingValues(Spacing.normal),
                itemSpacing = Spacing.normal,
                onClearFilters = (viewModel::clearFilterAndSearch).takeIf { state.isFilterApplied || viewModel.search.text.isNotEmpty() },
                empty = {
                    EmptyState(
                        title = stringResource(R.string.no_role_list_found),
                        icon = painterResource(R.drawable.ic_privacy_policy),
                    )
                },
            ) { role ->
                Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
                    RoleCard(
                        role = role,
                        actions = state.actions(role),
                        busy = state.busyRoleId == role.id,
                        onAction = { viewModel.act(role, it) },
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                    )
                }
            }
        }
    }
    state.statusDraft?.let { draft ->
        ActiveStatusFilterSheet(
            subtitle = stringResource(R.string.role_list),
            draft = draft,
            canClear = state.isFilterApplied,
            onChoose = viewModel::chooseStatus,
            onDismiss = viewModel::dismissStatusFilter,
            onClear = viewModel::clearStatusFilter,
            onApply = viewModel::applyStatusFilter,
        )
    }
    state.question?.let { RoleQuestionDialog(it, isBusy = state.busyRoleId != null, viewModel = viewModel) }
}

/** One role: its name and status, then the actions the user may take on it. */
@Composable
private fun RoleCard(role: CompanyRole, actions: List<RoleAction>, busy: Boolean, onAction: (RoleAction) -> Unit, modifier: Modifier = Modifier) {
    val active = role.isActiveRole
    MahamCard(modifier = modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium), verticalAlignment = Alignment.CenterVertically) {
                CardIcon(R.drawable.ic_privacy_policy)
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                    Text(role.roleName.filled() ?: "-", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
                    ActiveStatusChip(active = active)
                }
                if (busy) CircularProgressIndicator(modifier = Modifier.size(24.dp), strokeWidth = 2.dp)
            }
            if (actions.isNotEmpty()) {
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                val safe = actions - RoleAction.DELETE
                if (safe.isNotEmpty()) {
                    ButtonRow {
                        safe.forEach { action ->
                            when (action) {
                                RoleAction.TOGGLE_STATUS -> SecondaryButton(
                                    text = stringResource(if (active) R.string.in_active else R.string.active),
                                    onClick = { onAction(action) },
                                    enabled = !busy,
                                )
                                RoleAction.EDIT -> SecondaryButton(
                                    text = stringResource(R.string.edit),
                                    onClick = { onAction(action) },
                                    enabled = !busy,
                                    leadingIcon = painterResource(R.drawable.ic_edit),
                                )
                                RoleAction.DELETE -> Unit
                            }
                        }
                    }
                }
                // Delete stands apart from the safe actions, in the error colour, as a compact action
                // of its own; it asks first.
                if (RoleAction.DELETE in actions) {
                    SecondaryButton(
                        text = stringResource(R.string.delete),
                        onClick = { onAction(RoleAction.DELETE) },
                        enabled = !busy,
                        destructive = true,
                        leadingIcon = painterResource(R.drawable.ic_delete),
                        modifier = Modifier.fillMaxWidth().padding(top = Spacing.medium),
                        size = ButtonSize.COMPACT,
                    )
                }
            }
        }
    }
}

@Composable
private fun RoleQuestionDialog(question: RoleQuestion, isBusy: Boolean, viewModel: RoleListViewModel) {
    when (question.action) {
        RoleAction.TOGGLE_STATUS -> {
            val active = question.role.isActiveRole
            ConfirmationDialog(
                title = stringResource(if (active) R.string.inactive_role else R.string.active_role),
                message = stringResource(if (active) R.string.inactive_role_desc else R.string.active_role_desc),
                confirmLabel = stringResource(if (active) R.string.in_active else R.string.active),
                onConfirm = viewModel::confirmQuestion,
                onDismiss = viewModel::dismissQuestion,
                destructive = active,
                confirmLoading = isBusy,
            )
        }
        RoleAction.DELETE -> ConfirmationDialog(
            title = stringResource(R.string.delete),
            message = stringResource(R.string.delete_desc),
            confirmLabel = stringResource(R.string.delete),
            onConfirm = viewModel::confirmQuestion,
            onDismiss = viewModel::dismissQuestion,
            destructive = true,
            confirmLoading = isBusy,
        )
        RoleAction.EDIT -> Unit
    }
}

/** "Add Role" and "Edit Role". */
@Composable
internal fun RoleFormScreen(viewModel: RoleFormViewModel, onBack: () -> Unit, onSaved: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val saved by rememberUpdatedState(onSaved)
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                RoleFormEvent.Saved -> saved()
            }
        }
    }
    MahamScreen(
        title = stringResource(if (state.isEditing) R.string.edit_role else R.string.add_role),
        onBack = onBack,
        bottomBar = {
            if (state.canUse && state.isLoaded) {
                FormSubmitBar(
                    text = stringResource(if (state.isEditing) R.string.update else R.string.create),
                    enabled = state.canSave,
                    loading = state.isSaving,
                    onClick = viewModel::save,
                    onIncomplete = (viewModel::showAllErrors).takeIf { state.canAskForMissing },
                )
            }
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        val error = state.loadError
        when {
            !state.canUse -> AccessDeniedState(onGoBack = onBack, modifier = area)
            state.isLoaded -> Box(modifier = area.verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
                Column(
                    modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(Spacing.normal),
                    verticalArrangement = Arrangement.spacedBy(Spacing.medium),
                ) {
                    MahamTextField(
                        state = viewModel.name,
                        label = requiredLabel(stringResource(R.string.role_name)),
                        placeholder = stringResource(R.string.please_enter_role_name),
                        error = state.nameError?.message(state.nameRule),
                    )
                    PermissionTree(state.selection, state.permissionsMissing, viewModel)
                }
            }
            error != null && !state.loading -> ErrorState(error = error, onRetry = viewModel::load, modifier = area)
            else -> LoadingState(modifier = area)
        }
    }
}

/**
 * "Select All Permission", then each module with its permissions.
 *
 * @param missing none is ticked and the button was tapped: the message stands under "Select All".
 */
@Composable
private fun PermissionTree(selection: PermissionSelection, missing: Boolean, viewModel: RoleFormViewModel) {
    val groups = selection.catalog.groups
    if (groups.isEmpty()) return
    FieldWithError(error = stringResource(R.string.role_permission_required).takeIf { missing }) {
        MahamCard(modifier = Modifier.fillMaxWidth(), contentPadding = PaddingValues(0.dp)) {
            CheckboxRow(
                label = stringResource(R.string.select_all_permission),
                checked = selection.isAllSelected,
                onCheckedChange = { viewModel.toggleAll() },
            )
        }
    }
    groups.forEach { group -> PermissionModule(group, selection, viewModel) }
}

@Composable
private fun PermissionModule(group: PermissionGroup, selection: PermissionSelection, viewModel: RoleFormViewModel) {
    MahamCard(modifier = Modifier.fillMaxWidth(), contentPadding = PaddingValues(0.dp)) {
        if (PermissionSelection.hasModuleToggle(group)) {
            CheckboxRow(
                label = group.name,
                checked = selection.isModuleSelected(group),
                onCheckedChange = { viewModel.toggleModule(group) },
                modifier = Modifier.semantics { heading() },
            )
        } else {
            Text(
                text = group.name,
                modifier = Modifier.fillMaxWidth().padding(horizontal = Spacing.normal, vertical = Spacing.medium).semantics { heading() },
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.SemiBold,
            )
        }
        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
        group.permissions.forEach { permission ->
            CheckboxRow(
                label = permission.showName,
                checked = selection.isSelected(permission),
                onCheckedChange = { viewModel.toggle(permission) },
            )
        }
    }
}
