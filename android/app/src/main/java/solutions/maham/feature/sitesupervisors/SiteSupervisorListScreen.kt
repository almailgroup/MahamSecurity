package solutions.maham.feature.sitesupervisors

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
import solutions.maham.core.sitesupervisor.SiteSupervisor
import solutions.maham.core.sitesupervisor.SiteSupervisorAction
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.AddButtonBar
import solutions.maham.designsystem.component.Avatar
import solutions.maham.designsystem.component.ButtonRow
import solutions.maham.designsystem.component.ButtonSize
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

/** "Site Supervisors". */
@Composable
internal fun SiteSupervisorListScreen(
    viewModel: SiteSupervisorListViewModel,
    onBack: () -> Unit,
    onOpenDetails: (String) -> Unit,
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
                is SiteSupervisorListEvent.OpenDetails -> openDetails(event.supervisorId)
                is SiteSupervisorListEvent.OpenForm -> openForm(event.supervisorId)
                SiteSupervisorListEvent.OpenTwoFactorSetup -> openTwoFactorSetup()
                is SiteSupervisorListEvent.OpenPasswordReset -> openPasswordReset(event.target)
            }
        }
    }
    MahamScreen(
        title = stringResource(R.string.site_supervisor_list),
        onBack = onBack,
        bottomBar = {
            if (state.canView && state.canAdd) AddButtonBar(text = stringResource(R.string.add_site_supervisor), onClick = viewModel::add)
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
                key = { supervisor -> supervisor.id ?: supervisor.hashCode() },
                contentPadding = PaddingValues(Spacing.normal),
                itemSpacing = Spacing.normal,
                onClearFilters = (viewModel::clearFilterAndSearch).takeIf { state.isFilterApplied || viewModel.search.text.isNotEmpty() },
                empty = {
                    EmptyState(
                        title = stringResource(R.string.no_site_supervisor_list_found),
                        message = if (state.canAdd) stringResource(R.string.no_site_supervisor_desc) else null,
                        icon = painterResource(R.drawable.ic_multi_person),
                    )
                },
            ) { supervisor ->
                Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
                    SupervisorCard(
                        supervisor = supervisor,
                        state = state,
                        imageUrl = viewModel.pictureUrl(supervisor.profileImage),
                        onOpen = if (state.canViewDetails) ({ viewModel.open(supervisor) }) else null,
                        onAction = { viewModel.act(supervisor, it) },
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                    )
                }
            }
        }
    }
    state.statusDraft?.let { draft ->
        ActiveStatusFilterSheet(
            subtitle = stringResource(R.string.site_supervisor_list),
            draft = draft,
            canClear = state.isFilterApplied,
            onChoose = viewModel::chooseStatus,
            onDismiss = viewModel::dismissStatusFilter,
            onClear = viewModel::clearStatusFilter,
            onApply = viewModel::applyStatusFilter,
        )
    }
    state.question?.let { QuestionDialog(it, isBusy = state.busySupervisorId != null, viewModel = viewModel) }
    PasswordGateDialogs(
        state = state.password,
        code = viewModel.passwordCode,
        onVerify = viewModel::verifyCode,
        onIncomplete = viewModel::showPasswordCodeError,
        onCancel = viewModel::cancelPasswordChange,
        onOpenTwoFactorSetup = viewModel::openTwoFactorSetup,
    )
}

/**
 * One supervisor, as the Flutter card shows it: picture, name and status, ID, how to reach
 * them and their sites, then "View Details" and the actions the role may take.
 */
@Composable
private fun SupervisorCard(
    supervisor: SiteSupervisor,
    state: SiteSupervisorListUiState,
    imageUrl: String?,
    onOpen: (() -> Unit)?,
    onAction: (SiteSupervisorAction) -> Unit,
    modifier: Modifier = Modifier,
) {
    val actions = state.actions
    val busy = state.busySupervisorId == supervisor.id
    val active = supervisor.isActiveSupervisor
    MahamCard(modifier = modifier.fillMaxWidth(), onClick = onOpen) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium), verticalAlignment = Alignment.CenterVertically) {
                Avatar(name = supervisor.name, imageUrl = imageUrl)
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                    Text(
                        text = supervisor.name.filled() ?: "-",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.SemiBold,
                    )
                    ActiveStatusChip(active = active)
                }
                if (busy) CircularProgressIndicator(modifier = Modifier.size(24.dp), strokeWidth = 2.dp)
            }
            supervisor.number.filled()?.let { IconLine(R.drawable.ic_profile, "${stringResource(R.string.site_supervisor_id)}: $it") }
            supervisor.mobile.filled()?.let { IconLine(R.drawable.ic_support, it.leftToRight()) }
            supervisor.email.filled()?.let { IconLine(R.drawable.ic_email, it) }
            supervisor.siteNames.joinToString(", ").filled()?.let { IconLine(R.drawable.ic_site, it) }
            if (onOpen != null || actions.isNotEmpty()) {
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                val safe = actions - SiteSupervisorAction.DELETE
                if (onOpen != null || safe.isNotEmpty()) {
                    ButtonRow {
                        if (onOpen != null) {
                            SecondaryButton(text = stringResource(R.string.view_details), onClick = onOpen, leadingIcon = painterResource(R.drawable.ic_eye))
                        }
                        safe.forEach { action ->
                            val (label, icon) = actionLabel(action, active)
                            SecondaryButton(text = label, onClick = { onAction(action) }, enabled = !busy, leadingIcon = icon?.let { painterResource(it) })
                        }
                    }
                }
                // Delete stands apart from the safe actions, in the error colour, as a compact action
                // of its own; it asks first.
                if (SiteSupervisorAction.DELETE in actions) {
                    SecondaryButton(
                        text = stringResource(R.string.delete),
                        onClick = { onAction(SiteSupervisorAction.DELETE) },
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
private fun actionLabel(action: SiteSupervisorAction, active: Boolean): Pair<String, Int?> = when (action) {
    SiteSupervisorAction.TOGGLE_STATUS -> stringResource(if (active) R.string.in_active else R.string.active) to null
    SiteSupervisorAction.EDIT -> stringResource(R.string.edit) to R.drawable.ic_edit
    SiteSupervisorAction.CHANGE_PASSWORD -> stringResource(R.string.change_password) to R.drawable.ic_security
    SiteSupervisorAction.DELETE -> stringResource(R.string.delete) to R.drawable.ic_delete
}

@Composable
private fun QuestionDialog(question: SiteSupervisorQuestion, isBusy: Boolean, viewModel: SiteSupervisorListViewModel) {
    when (question.action) {
        SiteSupervisorAction.TOGGLE_STATUS -> {
            val active = question.supervisor.isActiveSupervisor
            ConfirmationDialog(
                title = stringResource(if (active) R.string.inactive_supervisor else R.string.active_supervisor),
                message = stringResource(
                    R.string.active_inactive_employee_desc,
                    stringResource(if (active) R.string.in_active_this_supervisor else R.string.active_this_supervisor),
                ),
                confirmLabel = stringResource(if (active) R.string.in_active else R.string.active),
                onConfirm = viewModel::confirmQuestion,
                onDismiss = viewModel::dismissQuestion,
                destructive = active,
                confirmLoading = isBusy,
            )
        }
        SiteSupervisorAction.DELETE -> ConfirmationDialog(
            title = stringResource(R.string.delete),
            message = stringResource(R.string.delete_desc),
            confirmLabel = stringResource(R.string.delete),
            onConfirm = viewModel::confirmQuestion,
            onDismiss = viewModel::dismissQuestion,
            destructive = true,
            confirmLoading = isBusy,
        )
        SiteSupervisorAction.EDIT, SiteSupervisorAction.CHANGE_PASSWORD -> Unit
    }
}
