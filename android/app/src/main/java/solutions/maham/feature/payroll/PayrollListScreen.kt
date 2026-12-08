package solutions.maham.feature.payroll

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.model.PayrollBankDetails
import solutions.maham.core.model.PayrollSetting
import solutions.maham.core.payroll.PayrollAmountText
import solutions.maham.core.task.TaskWorkforce
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.ButtonRow
import solutions.maham.designsystem.component.DetailRow
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamDialog
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.PaginatedList
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.SearchField
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.component.StackedButtons
import solutions.maham.designsystem.component.TopBarAction
import solutions.maham.designsystem.component.clearAction
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** "Payroll List": the tabs, the search and one card per person. */
@Composable
internal fun PayrollListScreen(
    viewModel: PayrollListViewModel,
    onBack: () -> Unit,
    onOpenHistory: (personId: String) -> Unit,
    onEdit: (settingId: String, TaskWorkforce) -> Unit,
    onOpenPayslips: (personId: String, TaskWorkforce) -> Unit,
    onManagePayslips: (TaskWorkforce) -> Unit,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                is PayrollListEvent.OpenHistory -> onOpenHistory(event.personId)
                is PayrollListEvent.Edit -> onEdit(event.settingId, event.workforce)
                is PayrollListEvent.OpenPayslips -> onOpenPayslips(event.personId, event.workforce)
                is PayrollListEvent.ManagePayslips -> onManagePayslips(event.workforce)
            }
        }
    }
    MahamScreen(
        title = stringResource(R.string.payroll_list),
        onBack = onBack,
        actions = {
            if (state.rights.canList && state.rights.canManage) {
                TopBarAction(icon = painterResource(R.drawable.ic_pay), label = stringResource(R.string.manage_payslips), onClick = viewModel::manage)
            }
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        if (!state.rights.canList) {
            AccessDeniedState(onGoBack = onBack, modifier = area)
            return@MahamScreen
        }
        Column(modifier = area) {
            WorkforceTabs(
                selected = state.workforce,
                onSelect = viewModel::selectWorkforce,
                modifier = Modifier.padding(horizontal = Spacing.normal).padding(top = Spacing.small),
            )
            SearchField(state = viewModel.search, modifier = Modifier.padding(horizontal = Spacing.normal).padding(top = Spacing.small))
            PaginatedList(
                list = state.list,
                onRefresh = viewModel::refresh,
                onLoadMore = viewModel::loadMore,
                onRetry = viewModel::retry,
                modifier = Modifier.fillMaxSize(),
                key = { setting -> setting.id ?: setting.hashCode() },
                contentPadding = PaddingValues(Spacing.normal),
                itemSpacing = Spacing.normal,
                onClearFilters = viewModel.search.clearAction(),
                empty = { EmptyState(title = stringResource(R.string.no_payroll_list_found), icon = painterResource(R.drawable.ic_pay)) },
            ) { setting ->
                Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
                    PayrollSettingCard(
                        setting = setting,
                        actions = state.actions(setting),
                        imageUrl = viewModel.imageUrl(setting.person?.profileImage),
                        onAction = { viewModel.perform(it, setting) },
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                    )
                }
            }
        }
    }
    state.bankDetails?.let { BankDetailsDialog(it, onDismiss = viewModel::dismissBankDetails) }
}

@Composable
private fun PayrollSettingCard(
    setting: PayrollSetting,
    actions: List<PayrollRowAction>,
    imageUrl: String?,
    onAction: (PayrollRowAction) -> Unit,
    modifier: Modifier = Modifier,
) {
    MahamCard(modifier = modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            PayrollPersonHeader(name = setting.person?.name?.trim().orEmpty(), email = setting.person?.email, imageUrl = imageUrl)
            setting.basicWage?.let { DetailRow(stringResource(R.string.basic_wage), PayrollAmountText.amount(it)) }
            setting.grossWage?.let { DetailRow(stringResource(R.string.gross_wage), PayrollAmountText.amount(it)) }
            setting.netWage?.let { DetailRow(stringResource(R.string.net_wage), PayrollAmountText.amount(it)) }
            if (actions.isNotEmpty()) {
                ButtonRow {
                    actions.forEach { action -> RowActionButton(action) { onAction(action) } }
                }
            }
        }
    }
}

@Composable
private fun RowActionButton(action: PayrollRowAction, onClick: () -> Unit) {
    val (label, icon) = when (action) {
        PayrollRowAction.BANK_DETAILS -> R.string.bank_details to R.drawable.ic_pay
        PayrollRowAction.HISTORY -> R.string.payroll_history to R.drawable.ic_history
        PayrollRowAction.EDIT -> R.string.edit to R.drawable.ic_edit
        PayrollRowAction.PAYSLIPS -> R.string.payslips to R.drawable.ic_document
    }
    if (action == PayrollRowAction.PAYSLIPS) {
        PrimaryButton(text = stringResource(label), onClick = onClick, leadingIcon = painterResource(icon))
    } else {
        SecondaryButton(text = stringResource(label), onClick = onClick, leadingIcon = painterResource(icon))
    }
}

/** The bank details of one person; "-" for what the server did not send. */
@Composable
private fun BankDetailsDialog(bank: PayrollBankDetails, onDismiss: () -> Unit) {
    MahamDialog(
        title = stringResource(R.string.bank_details),
        onDismissRequest = onDismiss,
        buttons = { StackedButtons { PrimaryButton(text = stringResource(R.string.close), onClick = onDismiss, modifier = Modifier.fillMaxWidth()) } },
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            DetailRow(stringResource(R.string.bank_name), bank.bankName.orDash())
            DetailRow(stringResource(R.string.account_number), bank.accountNumber.orDash())
            DetailRow(stringResource(R.string.account_holder_name), bank.accountHolderName.orDash())
            DetailRow(stringResource(R.string.swift_code), bank.swiftCode.orDash())
        }
    }
}
