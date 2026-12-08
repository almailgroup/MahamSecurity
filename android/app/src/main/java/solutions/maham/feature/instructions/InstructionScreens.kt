package solutions.maham.feature.instructions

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
import androidx.compose.foundation.text.KeyboardOptions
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.instruction.Instruction
import solutions.maham.core.instruction.InstructionAction
import solutions.maham.core.instruction.InstructionText
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.AddButtonBar
import solutions.maham.designsystem.component.ButtonSize
import solutions.maham.designsystem.component.CardIcon
import solutions.maham.designsystem.component.ConfirmationDialog
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.ErrorState
import solutions.maham.designsystem.component.FilterButton
import solutions.maham.designsystem.component.FilterButtons
import solutions.maham.designsystem.component.FilterHeading
import solutions.maham.designsystem.component.LoadingState
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.OptionPage
import solutions.maham.designsystem.component.PaginatedList
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.RichTextEditor
import solutions.maham.designsystem.component.RichTextView
import solutions.maham.designsystem.component.SearchField
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.text.leftToRight
import solutions.maham.designsystem.text.message
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.complaints.FormSubmitBar
import solutions.maham.feature.employees.IconLine
import solutions.maham.feature.employees.LockedField
import solutions.maham.feature.employees.PrerequisiteBanner
import solutions.maham.feature.employees.filled
import solutions.maham.feature.shifting.NoAccessState
import solutions.maham.feature.shifting.text

/**
 * "Instruction".
 *
 * @param onBack null where the list is a tab of the bottom bar.
 */
@Composable
internal fun InstructionListScreen(viewModel: InstructionListViewModel, onBack: (() -> Unit)?, onOpenForm: (Instruction?) -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val openForm by rememberUpdatedState(onOpenForm)
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                is InstructionListEvent.OpenForm -> openForm(event.instruction)
            }
        }
    }
    MahamScreen(
        title = stringResource(R.string.instruction),
        onBack = onBack,
        bottomBar = {
            if (state.canView && state.canAdd) AddButtonBar(text = stringResource(R.string.add_instruction), onClick = viewModel::add)
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        if (!state.canView) {
            NoAccessState(onBack = onBack, modifier = area)
            return@MahamScreen
        }
        Column(modifier = area) {
            Row(
                modifier = Modifier.fillMaxWidth().padding(horizontal = Spacing.normal).padding(top = Spacing.small),
                horizontalArrangement = Arrangement.spacedBy(Spacing.betweenButtons),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                SearchField(state = viewModel.search, modifier = Modifier.weight(1f))
                if (state.showsFilter) FilterButton(isApplied = state.isFilterApplied, onClick = viewModel::openFilter)
            }
            PaginatedList(
                list = state.list,
                onRefresh = viewModel::refresh,
                onLoadMore = viewModel::loadMore,
                onRetry = viewModel::retry,
                modifier = Modifier.fillMaxSize(),
                key = { instruction -> instruction.id ?: instruction.hashCode() },
                contentPadding = PaddingValues(Spacing.normal),
                itemSpacing = Spacing.normal,
                onClearFilters = (viewModel::clearFilterAndSearch).takeIf { state.isFilterApplied || viewModel.search.text.isNotEmpty() },
                empty = {
                    // The Flutter hint points at a corner button; the labelled button under the list speaks for itself.
                    EmptyState(title = stringResource(R.string.no_instruction_text), icon = painterResource(R.drawable.ic_instruction))
                },
            ) { instruction ->
                Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
                    InstructionCard(
                        instruction = instruction,
                        actions = state.actions(instruction),
                        busy = state.busyInstructionId == instruction.id,
                        onAction = { viewModel.act(instruction, it) },
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                    )
                }
            }
        }
    }
    state.filterSheet?.let { InstructionFilterSheetView(it, viewModel) }
    if (state.deleting != null) {
        ConfirmationDialog(
            title = stringResource(R.string.delete),
            message = stringResource(R.string.delete_desc),
            confirmLabel = stringResource(R.string.delete),
            onConfirm = viewModel::confirmDelete,
            onDismiss = viewModel::dismissDelete,
            destructive = true,
            confirmLoading = state.busyInstructionId != null,
        )
    }
}

/** One instruction (Flutter `InstructionItemView`): its title and text, and the site it is for. */
@Composable
private fun InstructionCard(
    instruction: Instruction,
    actions: List<InstructionAction>,
    busy: Boolean,
    onAction: (InstructionAction) -> Unit,
    modifier: Modifier = Modifier,
) {
    val site = instruction.site
    MahamCard(modifier = modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium), verticalAlignment = Alignment.CenterVertically) {
                CardIcon(R.drawable.ic_instruction)
                Text(
                    text = instruction.title.filled() ?: "-",
                    modifier = Modifier.weight(1f),
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.SemiBold,
                )
                if (busy) CircularProgressIndicator(modifier = Modifier.size(24.dp), strokeWidth = 2.dp)
            }
            instruction.description.filled()?.let { RichTextView(html = it) }
            site?.name.filled()?.let { IconLine(R.drawable.ic_site, it) }
            site?.mobile.filled()?.let { IconLine(R.drawable.ic_support, it.leftToRight()) }
            site?.email.filled()?.let { IconLine(R.drawable.ic_email, it) }
            site?.address?.fullAddress.filled()?.let { IconLine(R.drawable.ic_location, it, maxLines = 3) }
            if (actions.isNotEmpty()) {
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                if (InstructionAction.EDIT in actions) {
                    SecondaryButton(
                        text = stringResource(R.string.edit),
                        onClick = { onAction(InstructionAction.EDIT) },
                        enabled = !busy,
                        leadingIcon = painterResource(R.drawable.ic_edit),
                        modifier = Modifier.fillMaxWidth(),
                        size = ButtonSize.COMPACT,
                    )
                }
                // Delete stands apart from editing, in the error colour; it asks first.
                if (InstructionAction.DELETE in actions) {
                    SecondaryButton(
                        text = stringResource(R.string.delete),
                        onClick = { onAction(InstructionAction.DELETE) },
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

/** The filter of the company's accounts: the site. */
@Composable
private fun InstructionFilterSheetView(sheet: InstructionFilterSheet, viewModel: InstructionListViewModel) {
    val all = stringResource(R.string.all)
    MahamBottomSheet(onDismiss = viewModel::dismissFilter, scrollsContent = false) {
        if (sheet.choosingSite) {
            OptionPage(
                title = stringResource(R.string.select_site),
                options = listOf(null) + sheet.sites,
                label = { it?.label?.ifEmpty { null } ?: if (it == null) all else "-" },
                isSelected = { it?.id == sheet.siteId },
                emptyText = stringResource(R.string.no_site_available),
                searchable = true,
                onPick = viewModel::chooseSite,
                onBack = { viewModel.showSites(false) },
            )
            return@MahamBottomSheet
        }
        Column(
            modifier = Modifier.verticalScroll(rememberScrollState()).padding(horizontal = Spacing.normal),
            verticalArrangement = Arrangement.spacedBy(Spacing.medium),
        ) {
            FilterHeading(subtitle = stringResource(R.string.instruction_list))
            if (sheet.loading) {
                Box(modifier = Modifier.fillMaxWidth().padding(Spacing.normal), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator()
                }
            } else {
                PickerField(
                    label = stringResource(R.string.select_site),
                    value = sheet.siteLabel ?: all,
                    onClick = { viewModel.showSites(true) },
                    onClear = null,
                )
            }
            FilterButtons(canClear = sheet.canClear, onClear = viewModel::clearFilter, onApply = viewModel::applyFilter)
        }
    }
}

/** "Add Instruction" and "Edit Instruction". */
@Composable
internal fun InstructionFormScreen(viewModel: InstructionFormViewModel, onBack: () -> Unit, onSaved: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val saved by rememberUpdatedState(onSaved)
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                InstructionFormEvent.Saved -> saved()
            }
        }
    }
    MahamScreen(
        title = stringResource(if (state.isEditing) R.string.edit_instruction else R.string.add_instruction),
        onBack = onBack,
        bottomBar = {
            if (state.canUse && state.isLoaded) {
                FormSubmitBar(
                    text = stringResource(if (state.isEditing) R.string.update else R.string.create),
                    enabled = state.canSave,
                    loading = state.isSaving,
                    onClick = viewModel::save,
                    onIncomplete = viewModel::showAllErrors,
                )
            }
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        val error = state.loadError
        when {
            !state.canUse -> AccessDeniedState(onGoBack = onBack, modifier = area)
            state.isLoaded -> Box(modifier = area.verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
                InstructionFields(
                    state = state,
                    viewModel = viewModel,
                    modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(Spacing.normal),
                )
            }
            error != null && !state.loading -> ErrorState(error = error, onRetry = viewModel::load, modifier = area)
            else -> LoadingState(modifier = area)
        }
    }
    if (state.choosingSite) {
        MahamBottomSheet(onDismiss = viewModel::closeSites, scrollsContent = false) {
            OptionPage(
                title = stringResource(R.string.select_site),
                options = state.activeSites,
                label = { it.label.ifEmpty { "-" } },
                isSelected = { it.id == state.siteId },
                emptyText = stringResource(R.string.no_site_available),
                searchable = true,
                onPick = viewModel::chooseSite,
                onBack = viewModel::closeSites,
            )
        }
    }
}

@Composable
private fun InstructionFields(state: InstructionFormUiState, viewModel: InstructionFormViewModel, modifier: Modifier = Modifier) {
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
        state.missing?.let { missing ->
            PrerequisiteBanner(
                items = listOf(missing.text()),
                intro = stringResource(if (state.isEditing) R.string.instruction_prerequisite_banner_intro_edit else R.string.instruction_prerequisite_banner_intro),
                footer = stringResource(if (state.isEditing) R.string.instruction_prerequisite_banner_footer_edit else R.string.instruction_prerequisite_banner_footer),
            )
        }
        if (state.canChooseSite) {
            PickerField(
                label = stringResource(R.string.select_site),
                value = state.siteTitle,
                onClick = viewModel::openSites,
                onClear = null,
                error = stringResource(R.string.please_select_site).takeIf { state.siteMissing },
            )
        } else {
            LockedField(label = stringResource(R.string.site), value = state.siteTitle)
        }
        MahamTextField(
            state = viewModel.title,
            label = stringResource(R.string.title),
            placeholder = stringResource(R.string.please_enter_title),
            error = state.titleError?.message(InstructionText.TITLE),
            maxLength = InstructionText.TITLE_INPUT_LIMIT,
            keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences),
        )
        Text(text = stringResource(R.string.instruction), style = MaterialTheme.typography.titleSmall)
        RichTextEditor(
            state = viewModel.description,
            placeholder = stringResource(R.string.please_enter_the_instructions),
            error = state.descriptionError?.message(InstructionText.DESCRIPTION),
        )
    }
}
