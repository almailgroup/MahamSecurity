package solutions.maham.feature.policy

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
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.model.Policy
import solutions.maham.core.model.PolicyDocument
import solutions.maham.core.policy.PolicyAudience
import solutions.maham.core.policy.PolicyFilter
import solutions.maham.core.policy.PolicyStatusFilter
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.ChoiceRow
import solutions.maham.designsystem.component.ConfirmationDialog
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.FilterButton
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.PaginatedList
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.SearchField
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** "Create Policy": the company's own policies, for the company and its roles. */
@Composable
fun CompanyPoliciesScreen(viewModel: CompanyPoliciesViewModel, onBack: () -> Unit, onOpenForm: (policyJson: String?) -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                is CompanyPoliciesEvent.OpenForm -> onOpenForm(event.policyJson)
            }
        }
    }
    CompanyPoliciesContent(
        state = state,
        search = viewModel.search,
        onBack = onBack,
        actions = CompanyPoliciesActions(
            onRefresh = viewModel::refresh,
            onLoadMore = viewModel::loadMore,
            onRetry = viewModel::retry,
            onAdd = viewModel::add,
            onEdit = viewModel::edit,
            onChangeStatus = viewModel::askToChangeStatus,
            onDelete = viewModel::askToDelete,
            onConfirm = viewModel::confirm,
            onDismissConfirmation = viewModel::dismissConfirmation,
            onOpenFilter = viewModel::openFilter,
            onDismissFilter = viewModel::dismissFilter,
            onChooseAudience = viewModel::chooseAudience,
            onChooseStatus = viewModel::chooseStatus,
            onApplyFilter = viewModel::applyFilter,
            onClearFilter = viewModel::clearFilter,
            documentUrl = viewModel::documentUrl,
        ),
    )
}

/** What the list, its cards, its dialogs and its filter can do. */
internal class CompanyPoliciesActions(
    val onRefresh: () -> Unit = {},
    val onLoadMore: () -> Unit = {},
    val onRetry: () -> Unit = {},
    val onAdd: () -> Unit = {},
    val onEdit: (Policy) -> Unit = {},
    val onChangeStatus: (Policy) -> Unit = {},
    val onDelete: (Policy) -> Unit = {},
    val onConfirm: () -> Unit = {},
    val onDismissConfirmation: () -> Unit = {},
    val onOpenFilter: () -> Unit = {},
    val onDismissFilter: () -> Unit = {},
    val onChooseAudience: (PolicyAudience?) -> Unit = {},
    val onChooseStatus: (PolicyStatusFilter) -> Unit = {},
    val onApplyFilter: () -> Unit = {},
    val onClearFilter: () -> Unit = {},
    val documentUrl: (PolicyDocument) -> String? = { null },
)

@Composable
internal fun CompanyPoliciesContent(
    state: CompanyPoliciesUiState,
    search: TextFieldState,
    onBack: () -> Unit,
    actions: CompanyPoliciesActions,
    modifier: Modifier = Modifier,
) {
    val rights = state.rights
    var shownId by rememberSaveable { mutableStateOf<String?>(null) }
    MahamScreen(
        title = stringResource(R.string.create_policy),
        modifier = modifier,
        onBack = onBack,
        actions = { if (rights.canView) FilterButton(isApplied = state.filter.isApplied, onClick = actions.onOpenFilter) },
        floatingActionButton = {
            if (rights.canAdd) {
                FloatingActionButton(onClick = actions.onAdd, containerColor = MaterialTheme.colorScheme.primary) {
                    Icon(painterResource(R.drawable.ic_add), contentDescription = stringResource(R.string.add_policy))
                }
            }
        },
    ) { padding ->
        if (!rights.canView) {
            AccessDeniedState(onGoBack = onBack, modifier = Modifier.padding(padding))
            return@MahamScreen
        }
        Column(modifier = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)) {
            SearchField(state = search, modifier = Modifier.padding(horizontal = Spacing.normal).padding(top = Spacing.small))
            PaginatedList(
                list = state.list,
                onRefresh = actions.onRefresh,
                onLoadMore = actions.onLoadMore,
                onRetry = actions.onRetry,
                modifier = Modifier.fillMaxSize(),
                key = { policy -> policy.id ?: policy.hashCode() },
                // Room under the last card for the add button.
                contentPadding = PaddingValues(start = Spacing.normal, top = Spacing.normal, end = Spacing.normal, bottom = 88.dp),
                itemSpacing = Spacing.normal,
                empty = {
                    EmptyState(
                        title = stringResource(R.string.no_policy_found),
                        message = stringResource(R.string.add_policy_text).takeIf { rights.canAdd },
                        icon = painterResource(R.drawable.ic_note),
                    )
                },
            ) { policy ->
                Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
                    PolicyCard(
                        policy = policy,
                        zone = state.zone,
                        onOpen = { shownId = policy.id },
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                        actions = PolicyCardActions(
                            canChangeStatus = rights.canChangeStatus,
                            canEdit = rights.canEdit,
                            canDelete = rights.canDelete,
                            onChangeStatus = { actions.onChangeStatus(policy) },
                            onEdit = { actions.onEdit(policy) },
                            onDelete = { actions.onDelete(policy) },
                        ),
                    )
                }
            }
        }
    }

    state.list.items.firstOrNull { it.id != null && it.id == shownId }?.let { policy ->
        PolicyDetailsSheet(policy = policy, zone = state.zone, documentUrl = actions.documentUrl, onDismiss = { shownId = null })
    }
    state.filterDraft?.let { draft -> PolicyFilterSheet(draft = draft, canClear = state.filter.isApplied, actions = actions) }
    state.confirmation?.let { confirmation -> PolicyConfirmationDialog(confirmation, state.isWorking, actions) }
}

@Composable
private fun PolicyConfirmationDialog(confirmation: PolicyConfirmation, isWorking: Boolean, actions: CompanyPoliciesActions) {
    when (confirmation) {
        is PolicyConfirmation.ChangeStatus -> {
            // The dialog names the status the policy will get, as in the Flutter app.
            val next = stringResource(if (confirmation.policy.isActive) R.string.in_active else R.string.active)
            ConfirmationDialog(
                title = stringResource(R.string.are_you_sure),
                message = next,
                confirmLabel = next,
                onConfirm = actions.onConfirm,
                onDismiss = actions.onDismissConfirmation,
                confirmLoading = isWorking,
            )
        }
        is PolicyConfirmation.Delete -> ConfirmationDialog(
            title = stringResource(R.string.delete),
            message = stringResource(R.string.delete_desc),
            confirmLabel = stringResource(R.string.delete),
            onConfirm = actions.onConfirm,
            onDismiss = actions.onDismissConfirmation,
            destructive = true,
            confirmLoading = isWorking,
        )
    }
}

/** Narrows the list by who the policies are for and by status. Nothing changes before "Apply". */
@Composable
private fun PolicyFilterSheet(draft: PolicyFilter, canClear: Boolean, actions: CompanyPoliciesActions) {
    MahamBottomSheet(onDismiss = actions.onDismissFilter) {
        Column(modifier = Modifier.padding(horizontal = Spacing.normal)) {
            Text(
                text = stringResource(R.string.filter),
                modifier = Modifier.semantics { heading() },
                style = MaterialTheme.typography.titleLarge,
            )
            Text(
                text = "${stringResource(R.string.policy)} ${stringResource(R.string.filter)}",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
        FilterGroup(stringResource(R.string.visible_to)) {
            ChoiceRow(label = stringResource(R.string.all), selected = draft.audience == null, onClick = { actions.onChooseAudience(null) })
            PolicyAudience.entries.forEach { audience ->
                ChoiceRow(
                    label = stringResource(audience.labelRes),
                    selected = draft.audience == audience,
                    onClick = { actions.onChooseAudience(audience) },
                )
            }
        }
        FilterGroup(stringResource(R.string.status)) {
            PolicyStatusFilter.entries.forEach { status ->
                ChoiceRow(
                    label = stringResource(status.labelRes),
                    selected = draft.status == status,
                    onClick = { actions.onChooseStatus(status) },
                )
            }
        }
        Row(
            modifier = Modifier.padding(horizontal = Spacing.normal).padding(top = Spacing.small),
            horizontalArrangement = Arrangement.spacedBy(Spacing.small),
        ) {
            if (canClear) {
                SecondaryButton(text = stringResource(R.string.clear_filters), onClick = actions.onClearFilter, modifier = Modifier.weight(1f))
            }
            PrimaryButton(text = stringResource(R.string.apply), onClick = actions.onApplyFilter, modifier = Modifier.weight(1f))
        }
    }
}

@Composable
private fun FilterGroup(title: String, content: @Composable () -> Unit) {
    Text(
        text = title,
        modifier = Modifier.padding(horizontal = Spacing.normal).padding(top = Spacing.medium).semantics { heading() },
        style = MaterialTheme.typography.titleSmall,
    )
    Column(modifier = Modifier.selectableGroup()) { content() }
}

private val PolicyStatusFilter.labelRes: Int
    get() = when (this) {
        PolicyStatusFilter.ALL -> R.string.all
        PolicyStatusFilter.ACTIVE -> R.string.active
        PolicyStatusFilter.INACTIVE -> R.string.in_active
    }
