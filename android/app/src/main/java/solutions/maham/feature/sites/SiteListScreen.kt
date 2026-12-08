package solutions.maham.feature.sites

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
import solutions.maham.core.site.Site
import solutions.maham.core.site.SiteAction
import solutions.maham.core.site.SiteRules
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.AddButtonBar
import solutions.maham.designsystem.component.ButtonRow
import solutions.maham.designsystem.component.ButtonSize
import solutions.maham.designsystem.component.CardIcon
import solutions.maham.designsystem.component.ConfirmationDialog
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.FilterButton
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.PaginatedList
import solutions.maham.designsystem.component.SearchField
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.text.leftToRight
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.employees.ActiveStatusChip
import solutions.maham.feature.employees.ActiveStatusFilterSheet
import solutions.maham.feature.employees.IconLine
import solutions.maham.feature.employees.PasswordGateDialogs
import solutions.maham.feature.employees.PasswordTarget
import solutions.maham.feature.employees.filled

/** "Site List". */
@Composable
internal fun SiteListScreen(
    viewModel: SiteListViewModel,
    onBack: () -> Unit,
    onOpenDetails: (String, String?) -> Unit,
    onOpenForm: (String?) -> Unit,
    onOpenTwoFactorSetup: () -> Unit,
    onOpenPasswordReset: (PasswordTarget) -> Unit,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val openDetails by rememberUpdatedState(onOpenDetails)
    val openForm by rememberUpdatedState(onOpenForm)
    val openTwoFactorSetup by rememberUpdatedState(onOpenTwoFactorSetup)
    val openPasswordReset by rememberUpdatedState(onOpenPasswordReset)
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                is SiteListEvent.OpenDetails -> openDetails(event.siteId, event.name)
                is SiteListEvent.OpenForm -> openForm(event.siteId)
                SiteListEvent.OpenTwoFactorSetup -> openTwoFactorSetup()
                is SiteListEvent.OpenPasswordReset -> openPasswordReset(event.target)
            }
        }
    }
    MahamScreen(
        title = stringResource(R.string.site_list),
        onBack = onBack,
        bottomBar = {
            if (state.canView && state.canAdd) AddButtonBar(text = stringResource(R.string.add_site), onClick = viewModel::add)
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
                key = { site -> site.id ?: site.hashCode() },
                contentPadding = PaddingValues(Spacing.normal),
                itemSpacing = Spacing.normal,
                onClearFilters = (viewModel::clearFilterAndSearch).takeIf { state.isFilterApplied || viewModel.search.text.isNotEmpty() },
                empty = {
                    EmptyState(
                        title = stringResource(R.string.no_site_yet),
                        icon = painterResource(R.drawable.ic_site),
                    )
                },
            ) { site ->
                Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
                    SiteCard(
                        site = site,
                        state = state,
                        onOpen = if (state.canViewDetails) ({ viewModel.open(site) }) else null,
                        onAction = { viewModel.act(site, it) },
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                    )
                }
            }
        }
    }
    state.statusDraft?.let { draft ->
        ActiveStatusFilterSheet(
            subtitle = stringResource(R.string.site_list),
            draft = draft,
            canClear = state.isFilterApplied,
            onChoose = viewModel::chooseStatus,
            onDismiss = viewModel::dismissStatusFilter,
            onClear = viewModel::clearStatusFilter,
            onApply = viewModel::applyStatusFilter,
        )
    }
    state.question?.let { QuestionDialog(it, isBusy = state.busySiteId != null, viewModel = viewModel) }
    PasswordGateDialogs(
        state = state.password,
        code = viewModel.passwordCode,
        onVerify = viewModel::verifyCode,
        onIncomplete = viewModel::showPasswordCodeError,
        onCancel = viewModel::cancelPasswordChange,
        onOpenTwoFactorSetup = viewModel::openTwoFactorSetup,
    )
}

/** One site, as the Flutter card shows it: name and status, how to reach it, when it was added and where it is. */
@Composable
private fun SiteCard(
    site: Site,
    state: SiteListUiState,
    onOpen: (() -> Unit)?,
    onAction: (SiteAction) -> Unit,
    modifier: Modifier = Modifier,
) {
    val actions = state.actions
    val busy = state.busySiteId == site.id
    MahamCard(modifier = modifier.fillMaxWidth(), onClick = onOpen) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium), verticalAlignment = Alignment.CenterVertically) {
                CardIcon(R.drawable.ic_site)
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                    Text(
                        text = site.name.filled() ?: "-",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.SemiBold,
                    )
                    ActiveStatusChip(active = site.isActiveSite)
                }
                if (busy) CircularProgressIndicator(modifier = Modifier.size(24.dp), strokeWidth = 2.dp)
            }
            site.mobile.filled()?.let { IconLine(R.drawable.ic_support, it.leftToRight()) }
            site.email.filled()?.let { IconLine(R.drawable.ic_email, it) }
            SiteRules.addedOn(site, state.zone)?.let { IconLine(R.drawable.ic_calendar, it.toString()) }
            site.addressText?.let { IconLine(R.drawable.ic_location, it, maxLines = 3) }
            if (actions.isNotEmpty()) {
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                val safe = actions - SiteAction.DELETE
                if (safe.isNotEmpty()) {
                    ButtonRow {
                        safe.forEach { action ->
                            val (label, icon) = actionLabel(action, site.isActiveSite)
                            SecondaryButton(text = label, onClick = { onAction(action) }, enabled = !busy, leadingIcon = icon?.let { painterResource(it) })
                        }
                    }
                }
                // Delete stands apart from the safe actions, in the error colour, as a compact action
                // of its own; it asks first.
                if (SiteAction.DELETE in actions) {
                    SecondaryButton(
                        text = stringResource(R.string.delete),
                        onClick = { onAction(SiteAction.DELETE) },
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

/** The label and icon of a card button; the switch offers the other status. */
@Composable
private fun actionLabel(action: SiteAction, active: Boolean): Pair<String, Int?> = when (action) {
    SiteAction.TOGGLE_STATUS -> stringResource(if (active) R.string.in_active else R.string.active) to null
    SiteAction.EDIT -> stringResource(R.string.edit) to R.drawable.ic_edit
    SiteAction.CHANGE_PASSWORD -> stringResource(R.string.change_password) to R.drawable.ic_security
    SiteAction.DELETE -> stringResource(R.string.delete) to R.drawable.ic_delete
}

@Composable
private fun QuestionDialog(question: SiteQuestion, isBusy: Boolean, viewModel: SiteListViewModel) {
    when (question.action) {
        SiteAction.TOGGLE_STATUS -> {
            val active = question.site.isActiveSite
            ConfirmationDialog(
                title = stringResource(if (active) R.string.inactive_site else R.string.active_site),
                message = stringResource(
                    R.string.active_inactive_employee_desc,
                    stringResource(if (active) R.string.in_active_this_site else R.string.active_this_site),
                ),
                confirmLabel = stringResource(if (active) R.string.in_active else R.string.active),
                onConfirm = viewModel::confirmQuestion,
                onDismiss = viewModel::dismissQuestion,
                destructive = active,
                confirmLoading = isBusy,
            )
        }
        SiteAction.DELETE -> ConfirmationDialog(
            title = stringResource(R.string.delete),
            message = stringResource(R.string.delete_desc),
            confirmLabel = stringResource(R.string.delete),
            onConfirm = viewModel::confirmQuestion,
            onDismiss = viewModel::dismissQuestion,
            destructive = true,
            confirmLoading = isBusy,
        )
        SiteAction.EDIT, SiteAction.CHANGE_PASSWORD -> Unit
    }
}
