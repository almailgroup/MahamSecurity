package solutions.maham.feature.employees

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.employee.EmployeeRules
import solutions.maham.core.employee.EmployeeType
import solutions.maham.core.model.ActiveStatusFilter
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.CardIcon
import solutions.maham.designsystem.component.ChoiceRow
import solutions.maham.designsystem.component.ConfirmationDialog
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.FilterButton
import solutions.maham.designsystem.component.FilterButtons
import solutions.maham.designsystem.component.FilterHeading
import solutions.maham.designsystem.component.FlowButtons
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.PaginatedList
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.SearchField
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.text.asString
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.complaints.FormSubmitBar

/** "Employee Type". */
@Composable
internal fun EmployeeTypesScreen(viewModel: EmployeeTypesViewModel, onBack: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    MahamScreen(
        title = stringResource(R.string.employee_type_title),
        onBack = onBack,
        bottomBar = {
            if (state.canView && state.canAdd) {
                FormSubmitBar(
                    text = stringResource(R.string.create_employee_type),
                    enabled = true,
                    loading = false,
                    onClick = viewModel::add,
                    leadingIcon = painterResource(R.drawable.ic_add),
                )
            }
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
                FilterButton(isApplied = state.status != ActiveStatusFilter.ALL, onClick = viewModel::openStatusFilter)
            }
            PaginatedList(
                list = state.list,
                onRefresh = viewModel::refresh,
                onLoadMore = viewModel::loadMore,
                onRetry = viewModel::retry,
                modifier = Modifier.fillMaxSize(),
                key = { type -> type.id ?: type.hashCode() },
                contentPadding = PaddingValues(Spacing.normal),
                itemSpacing = Spacing.normal,
                empty = {
                    // The Flutter hint points at a corner button; the labelled button under the list speaks for itself.
                    EmptyState(title = stringResource(R.string.no_employee_type_yet), icon = painterResource(R.drawable.ic_multi_person))
                },
            ) { type ->
                Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
                    TypeCard(
                        type = type,
                        state = state,
                        onToggle = { viewModel.askToToggle(type) },
                        onEdit = { viewModel.edit(type) },
                        onDelete = { viewModel.askToDelete(type) },
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                    )
                }
            }
        }
    }
    state.statusDraft?.let { StatusFilterSheet(it, canClear = state.status != ActiveStatusFilter.ALL, viewModel = viewModel) }
    state.form?.let { TypeFormSheet(it, state, viewModel) }
    state.question?.let { question ->
        when (question) {
            is EmployeeTypeQuestion.Toggle -> {
                val active = question.type.isActiveType
                ConfirmationDialog(
                    title = stringResource(if (active) R.string.inactive_employee_type_title else R.string.active_employee_type_title),
                    message = stringResource(
                        if (active) R.string.are_you_sure_want_to_inactive_employee_type_desc else R.string.are_you_sure_want_to_active_employee_type_desc,
                    ),
                    confirmLabel = stringResource(if (active) R.string.in_active else R.string.active),
                    onConfirm = viewModel::confirmQuestion,
                    onDismiss = viewModel::dismissQuestion,
                    destructive = active,
                    confirmLoading = state.isBusy,
                )
            }
            is EmployeeTypeQuestion.Delete -> ConfirmationDialog(
                title = stringResource(R.string.delete),
                message = stringResource(R.string.delete_desc),
                confirmLabel = stringResource(R.string.delete),
                onConfirm = viewModel::confirmQuestion,
                onDismiss = viewModel::dismissQuestion,
                destructive = true,
                confirmLoading = state.isBusy,
            )
        }
    }
}

@Composable
private fun TypeCard(
    type: EmployeeType,
    state: EmployeeTypesUiState,
    onToggle: () -> Unit,
    onEdit: () -> Unit,
    onDelete: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val active = type.isActiveType
    MahamCard(modifier = modifier.fillMaxWidth()) {
        Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium), verticalAlignment = Alignment.CenterVertically) {
            CardIcon(R.drawable.ic_multi_person)
            Text(
                text = type.displayTitle.ifEmpty { "—" },
                modifier = Modifier.weight(1f),
                style = MaterialTheme.typography.titleMedium,
            )
            ActiveStatusChip(active = active)
        }
        if (state.canUpdate || state.canDelete) {
            HorizontalDivider(modifier = Modifier.padding(vertical = Spacing.small), color = MaterialTheme.colorScheme.outlineVariant)
            if (state.canUpdate) {
                FlowButtons {
                    SecondaryButton(text = stringResource(if (active) R.string.in_active else R.string.active), onClick = onToggle)
                    SecondaryButton(text = stringResource(R.string.edit), onClick = onEdit, leadingIcon = painterResource(R.drawable.ic_edit))
                }
            }
            // Delete stands apart from the safe actions, in the error colour; it asks first.
            if (state.canDelete) {
                PrimaryButton(
                    text = stringResource(R.string.delete),
                    onClick = onDelete,
                    destructive = true,
                    leadingIcon = painterResource(R.drawable.ic_delete),
                    modifier = Modifier.fillMaxWidth().padding(top = if (state.canUpdate) Spacing.medium else 0.dp),
                )
            }
        }
    }
}

@Composable
private fun StatusFilterSheet(draft: ActiveStatusFilter, canClear: Boolean, viewModel: EmployeeTypesViewModel) {
    MahamBottomSheet(onDismiss = viewModel::dismissStatusFilter) {
        Column(modifier = Modifier.padding(horizontal = Spacing.normal)) {
            FilterHeading(subtitle = stringResource(R.string.employee_type_title))
        }
        Column(modifier = Modifier.selectableGroup().padding(vertical = Spacing.small)) {
            ActiveStatusFilter.entries.forEach { option ->
                ChoiceRow(label = stringResource(option.labelRes), selected = option == draft, onClick = { viewModel.chooseStatus(option) })
            }
        }
        Column(modifier = Modifier.padding(horizontal = Spacing.normal)) {
            FilterButtons(canClear = canClear, onClear = viewModel::clearStatusFilter, onApply = viewModel::applyStatusFilter)
        }
    }
}

/** "Add Employee Type" and "Edit Employee Type": the title. */
@Composable
private fun TypeFormSheet(form: EmployeeTypeForm, state: EmployeeTypesUiState, viewModel: EmployeeTypesViewModel) {
    val titleInput = remember { FilteredInput(EmployeeRules::typeTitleInput) }
    MahamBottomSheet(onDismiss = viewModel::closeForm) {
        Column(modifier = Modifier.padding(horizontal = Spacing.normal), verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            Text(
                text = stringResource(if (form.isEditing) R.string.update_employee_type else R.string.create_employee_type),
                modifier = Modifier.semantics { heading() },
                style = MaterialTheme.typography.titleLarge,
            )
            MahamTextField(
                state = viewModel.title,
                label = "${stringResource(R.string.employee_type)} *",
                placeholder = stringResource(R.string.enter_employee_type),
                error = state.titleError?.message()?.asString(),
                enabled = !form.isSaving,
                inputTransformation = titleInput,
                keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words, imeAction = ImeAction.Done),
                onKeyboardAction = { viewModel.saveForm() },
            )
            PrimaryButton(
                text = stringResource(if (form.isEditing) R.string.update else R.string.create),
                onClick = viewModel::saveForm,
                enabled = state.canSave || form.isSaving,
                loading = form.isSaving,
                leadingIcon = painterResource(R.drawable.ic_tick),
                modifier = Modifier.fillMaxWidth(),
            )
        }
    }
}

internal val ActiveStatusFilter.labelRes: Int
    get() = when (this) {
        ActiveStatusFilter.ALL -> R.string.all
        ActiveStatusFilter.ACTIVE -> R.string.active
        ActiveStatusFilter.INACTIVE -> R.string.inactive
    }
