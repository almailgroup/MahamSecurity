package solutions.maham.feature.penalties

import androidx.compose.foundation.background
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
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.model.ActiveStatusFilter
import solutions.maham.core.model.PenaltyOption
import solutions.maham.core.penalty.formattedAmount
import solutions.maham.core.penalty.isActiveOption
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.AddButtonBar
import solutions.maham.designsystem.component.ButtonRow
import solutions.maham.designsystem.component.ButtonRowArrangement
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
import solutions.maham.designsystem.component.MahamTextButton
import solutions.maham.designsystem.component.PaginatedList
import solutions.maham.designsystem.component.SearchField
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** "Penalty Options": the company's reasons for a penalty. */
@Composable
internal fun PenaltyOptionsScreen(
    viewModel: PenaltyOptionsViewModel,
    onBack: () -> Unit,
    onOpenForm: (optionId: String?, readOnly: Boolean) -> Unit,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                is PenaltyOptionsEvent.OpenForm -> onOpenForm(event.optionId, event.readOnly)
            }
        }
    }
    MahamScreen(
        title = stringResource(R.string.penalty_options),
        onBack = onBack,
        bottomBar = {
            if (state.canView && state.canAdd) {
                AddButtonBar(text = stringResource(R.string.add_penalty_option), onClick = viewModel::add)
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
                key = { option -> option.id ?: option.hashCode() },
                contentPadding = PaddingValues(start = Spacing.normal, end = Spacing.normal, top = Spacing.normal, bottom = 88.dp),
                itemSpacing = Spacing.normal,
                onClearFilters = (viewModel::clearFilterAndSearch).takeIf { state.status != ActiveStatusFilter.ALL || viewModel.search.text.isNotEmpty() },
                empty = {
                    EmptyState(
                        title = stringResource(R.string.no_penalty_options_found),
                        message = stringResource(R.string.no_penalty_options_found_desc),
                        icon = painterResource(R.drawable.ic_pay),
                    )
                },
            ) { option ->
                Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
                    OptionCard(
                        option = option,
                        canChange = state.canChange(option),
                        onView = { viewModel.view(option) },
                        onToggle = { viewModel.askToToggle(option) },
                        onEdit = { viewModel.edit(option) },
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                    )
                }
            }
        }
    }
    state.statusDraft?.let { StatusFilterSheet(it, canClear = state.status != ActiveStatusFilter.ALL, viewModel = viewModel) }
    state.toggling?.let { option ->
        val active = option.isActiveOption
        ConfirmationDialog(
            title = stringResource(if (active) R.string.penalty_option_inactive_title else R.string.penalty_option_active_title),
            message = stringResource(if (active) R.string.penalty_option_inactive_desc else R.string.penalty_option_active_desc),
            confirmLabel = stringResource(if (active) R.string.in_active else R.string.active),
            onConfirm = viewModel::confirmToggle,
            onDismiss = viewModel::dismissToggle,
            destructive = active,
            confirmLoading = state.isToggling,
        )
    }
}

/**
 * One option: its name in the app's language, its preset amount and whether it is on. A locked
 * option, or one the viewer may not change, offers "View details" only.
 */
@Composable
private fun OptionCard(
    option: PenaltyOption,
    canChange: Boolean,
    onView: () -> Unit,
    onToggle: () -> Unit,
    onEdit: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val active = option.isActiveOption
    val status = MahamTheme.status
    MahamCard(modifier = modifier.fillMaxWidth(), onClick = onView) {
        Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium), verticalAlignment = Alignment.CenterVertically) {
            CardIcon(R.drawable.ic_pay)
            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                Text(option.displayName(currentLocale.language).ifEmpty { "—" }, style = MaterialTheme.typography.titleMedium)
                Text("${stringResource(R.string.penalty_option_amount)}: ${option.formattedAmount}", style = MaterialTheme.typography.bodyMedium)
            }
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.xSmall), verticalAlignment = Alignment.CenterVertically) {
                Box(modifier = Modifier.size(8.dp).background(if (active) status.success else status.danger, CircleShape))
                Text(stringResource(if (active) R.string.active else R.string.inactive), style = MaterialTheme.typography.bodyMedium)
            }
        }
        HorizontalDivider(modifier = Modifier.padding(vertical = Spacing.small), color = MaterialTheme.colorScheme.outlineVariant)
        ButtonRow(arrangement = ButtonRowArrangement.APART) {
            if (canChange) {
                MahamTextButton(text = stringResource(if (active) R.string.inactive else R.string.active), onClick = onToggle, destructive = active)
                MahamTextButton(text = stringResource(R.string.edit), onClick = onEdit)
            } else {
                MahamTextButton(text = stringResource(R.string.view_details), onClick = onView)
            }
        }
    }
}

@Composable
private fun StatusFilterSheet(draft: ActiveStatusFilter, canClear: Boolean, viewModel: PenaltyOptionsViewModel) {
    MahamBottomSheet(onDismiss = viewModel::dismissStatusFilter) {
        Column(modifier = Modifier.padding(horizontal = Spacing.normal)) {
            FilterHeading(subtitle = stringResource(R.string.penalty_options))
        }
        Column(modifier = Modifier.selectableGroup().padding(vertical = Spacing.small)) {
            ActiveStatusFilter.entries.forEach { option ->
                val label = when (option) {
                    ActiveStatusFilter.ALL -> R.string.all
                    ActiveStatusFilter.ACTIVE -> R.string.active
                    ActiveStatusFilter.INACTIVE -> R.string.inactive
                }
                ChoiceRow(label = stringResource(label), selected = option == draft, onClick = { viewModel.chooseStatus(option) })
            }
        }
        Column(modifier = Modifier.padding(horizontal = Spacing.normal)) {
            FilterButtons(canClear = canClear, onClear = viewModel::clearStatusFilter, onApply = viewModel::applyStatusFilter)
        }
    }
}
