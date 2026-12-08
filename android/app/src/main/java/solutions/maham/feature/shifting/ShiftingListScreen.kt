package solutions.maham.feature.shifting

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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.model.ActiveStatusFilter
import solutions.maham.core.shifting.ShiftHoursText
import solutions.maham.core.shifting.Shifting
import solutions.maham.core.shifting.ShiftingAction
import solutions.maham.designsystem.component.AddButtonBar
import solutions.maham.designsystem.component.ButtonRow
import solutions.maham.designsystem.component.ButtonSize
import solutions.maham.designsystem.component.CardIcon
import solutions.maham.designsystem.component.ChoiceRow
import solutions.maham.designsystem.component.ConfirmationDialog
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.FilterButton
import solutions.maham.designsystem.component.FilterButtons
import solutions.maham.designsystem.component.FilterHeading
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.OptionPage
import solutions.maham.designsystem.component.PaginatedList
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.SearchField
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.employees.ActiveStatusChip
import solutions.maham.feature.employees.IconLine
import solutions.maham.feature.employees.filled
import solutions.maham.feature.employees.labelRes

/**
 * "Shifting List".
 *
 * @param onBack null where the list is a tab of the bottom bar.
 */
@Composable
internal fun ShiftingListScreen(viewModel: ShiftingListViewModel, onBack: (() -> Unit)?, onOpenForm: (Shifting?) -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val openForm by rememberUpdatedState(onOpenForm)
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                is ShiftingListEvent.OpenForm -> openForm(event.shifting)
            }
        }
    }
    MahamScreen(
        title = stringResource(R.string.shifting_list),
        onBack = onBack,
        bottomBar = {
            if (state.canView && state.canAdd) AddButtonBar(text = stringResource(R.string.add_shifting), onClick = viewModel::add)
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        if (!state.canView) {
            NoAccessState(onBack = onBack, modifier = area)
            return@MahamScreen
        }
        Column(modifier = area) {
            state.siteName?.filled()?.let { site ->
                IconLine(R.drawable.ic_site, site, modifier = Modifier.padding(horizontal = Spacing.normal).padding(top = Spacing.small))
            }
            Row(
                modifier = Modifier.fillMaxWidth().padding(horizontal = Spacing.normal).padding(top = Spacing.small),
                horizontalArrangement = Arrangement.spacedBy(Spacing.betweenButtons),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                SearchField(state = viewModel.search, modifier = Modifier.weight(1f))
                FilterButton(isApplied = state.isFilterApplied, onClick = viewModel::openFilter)
            }
            PaginatedList(
                list = state.list,
                onRefresh = viewModel::refresh,
                onLoadMore = viewModel::loadMore,
                onRetry = viewModel::retry,
                modifier = Modifier.fillMaxSize(),
                key = { shifting -> shifting.id ?: shifting.hashCode() },
                contentPadding = PaddingValues(Spacing.normal),
                itemSpacing = Spacing.normal,
                onClearFilters = (viewModel::clearFilterAndSearch).takeIf { state.isFilterApplied || viewModel.search.text.isNotEmpty() },
                empty = {
                    // The Flutter hint points at a corner button; the labelled button under the list speaks for itself.
                    EmptyState(title = stringResource(R.string.no_shifting_list_found), icon = painterResource(R.drawable.ic_shift))
                },
            ) { shifting ->
                Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
                    ShiftingCard(
                        shifting = shifting,
                        actions = state.actions(shifting),
                        busy = state.busyShiftingId == shifting.id,
                        onAction = { viewModel.act(shifting, it) },
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                    )
                }
            }
        }
    }
    state.filterSheet?.let { ShiftingFilterSheetView(it, viewModel) }
    state.question?.let { QuestionDialog(it, isBusy = state.busyShiftingId != null, viewModel = viewModel) }
}

/** One shift, as the Flutter card shows it: its name and status, its hours and its site. */
@Composable
private fun ShiftingCard(
    shifting: Shifting,
    actions: List<ShiftingAction>,
    busy: Boolean,
    onAction: (ShiftingAction) -> Unit,
    modifier: Modifier = Modifier,
) {
    val locale = currentLocale
    MahamCard(modifier = modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium), verticalAlignment = Alignment.CenterVertically) {
                CardIcon(R.drawable.ic_shift)
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                    Text(
                        text = shifting.shiftName.filled() ?: "-",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.SemiBold,
                    )
                    ActiveStatusChip(active = shifting.isActiveShift)
                }
                if (busy) CircularProgressIndicator(modifier = Modifier.size(24.dp), strokeWidth = 2.dp)
            }
            ShiftHoursText.range(shifting.startTime, shifting.endTime, locale).filled()?.let { IconLine(R.drawable.ic_clock, it) }
            shifting.site?.name.filled()?.let { IconLine(R.drawable.ic_site, it) }
            if (actions.isNotEmpty()) {
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                val safe = actions - ShiftingAction.DELETE
                if (safe.isNotEmpty()) {
                    ButtonRow {
                        safe.forEach { action ->
                            when (action) {
                                ShiftingAction.TOGGLE_STATUS -> SecondaryButton(
                                    text = stringResource(if (shifting.isActiveShift) R.string.in_active else R.string.active),
                                    onClick = { onAction(action) },
                                    enabled = !busy,
                                )
                                ShiftingAction.EDIT -> SecondaryButton(
                                    text = stringResource(R.string.edit),
                                    onClick = { onAction(action) },
                                    enabled = !busy,
                                    leadingIcon = painterResource(R.drawable.ic_edit),
                                )
                                ShiftingAction.DELETE -> Unit
                            }
                        }
                    }
                }
                // Delete stands apart from the safe actions, in the error colour, as a compact action
                // of its own; it asks first.
                if (ShiftingAction.DELETE in actions) {
                    SecondaryButton(
                        text = stringResource(R.string.delete),
                        onClick = { onAction(ShiftingAction.DELETE) },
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
private fun QuestionDialog(question: ShiftingQuestion, isBusy: Boolean, viewModel: ShiftingListViewModel) {
    when (question.action) {
        ShiftingAction.TOGGLE_STATUS -> {
            val active = question.shifting.isActiveShift
            ConfirmationDialog(
                title = stringResource(if (active) R.string.inactive_shift else R.string.active_shift),
                message = stringResource(
                    R.string.active_inactive_employee_desc,
                    stringResource(if (active) R.string.in_active_this_shift else R.string.active_this_shift),
                ),
                confirmLabel = stringResource(if (active) R.string.in_active else R.string.active),
                onConfirm = viewModel::confirmQuestion,
                onDismiss = viewModel::dismissQuestion,
                destructive = active,
                confirmLoading = isBusy,
            )
        }
        ShiftingAction.DELETE -> ConfirmationDialog(
            title = stringResource(R.string.delete),
            message = stringResource(R.string.delete_desc),
            confirmLabel = stringResource(R.string.delete),
            onConfirm = viewModel::confirmQuestion,
            onDismiss = viewModel::dismissQuestion,
            destructive = true,
            confirmLoading = isBusy,
        )
        ShiftingAction.EDIT -> Unit
    }
}

/** The filter (Flutter `ShiftingFilterSheet`): the status and, for the company's own accounts, the site. */
@Composable
private fun ShiftingFilterSheetView(sheet: ShiftingFilterSheet, viewModel: ShiftingListViewModel) {
    val draft = sheet.draft
    val all = stringResource(R.string.all)
    MahamBottomSheet(onDismiss = viewModel::dismissFilter, scrollsContent = false) {
        when (sheet.page) {
            ShiftingFilterPage.FORM -> Column(
                modifier = Modifier.verticalScroll(rememberScrollState()).padding(horizontal = Spacing.normal),
                verticalArrangement = Arrangement.spacedBy(Spacing.medium),
            ) {
                FilterHeading(subtitle = stringResource(R.string.shifting_list))
                if (sheet.showsSiteFilter) {
                    if (sheet.loading) {
                        Box(modifier = Modifier.fillMaxWidth().padding(Spacing.normal), contentAlignment = Alignment.Center) {
                            CircularProgressIndicator()
                        }
                    } else {
                        PickerField(
                            label = stringResource(R.string.site),
                            value = sheet.siteLabel ?: all,
                            onClick = { viewModel.showFilterPage(ShiftingFilterPage.SITE) },
                            onClear = null,
                        )
                    }
                }
                Text(stringResource(R.string.select_status), style = MaterialTheme.typography.labelLarge)
                Column {
                    ActiveStatusFilter.entries.forEach { option ->
                        ChoiceRow(
                            label = stringResource(option.labelRes),
                            selected = option == draft.status,
                            onClick = { viewModel.chooseStatus(option) },
                        )
                    }
                }
                FilterButtons(canClear = sheet.canClear, onClear = viewModel::clearFilter, onApply = viewModel::applyFilter)
            }
            ShiftingFilterPage.SITE -> OptionPage(
                title = stringResource(R.string.select_site),
                options = listOf(null) + sheet.sites,
                label = { it?.label?.ifEmpty { null } ?: if (it == null) all else "-" },
                isSelected = { it?.id == draft.siteId },
                emptyText = stringResource(R.string.no_site_available),
                searchable = true,
                onPick = viewModel::chooseSite,
                onBack = { viewModel.showFilterPage(ShiftingFilterPage.FORM) },
            )
        }
    }
}
