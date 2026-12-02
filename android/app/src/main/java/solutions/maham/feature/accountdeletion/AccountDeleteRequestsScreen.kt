package solutions.maham.feature.accountdeletion

import androidx.annotation.StringRes
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import solutions.maham.R
import solutions.maham.core.accountdeletion.AccountDeletionReason
import solutions.maham.core.accountdeletion.AccountDeletionReasonKind
import solutions.maham.core.accountdeletion.AccountDeletionRules
import solutions.maham.core.model.AccountDeleteRequest
import solutions.maham.core.model.AccountDeletionStatus
import solutions.maham.core.model.AccountType
import solutions.maham.core.time.at
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.Avatar
import solutions.maham.designsystem.component.ConfirmationDialog
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.PaginatedList
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.SearchField
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.component.StatusChip
import solutions.maham.designsystem.component.StatusTone
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** "Account Delete Request", for one account type of who asked or for all of them. */
@Composable
fun AccountDeleteRequestsScreen(viewModel: AccountDeleteRequestsViewModel, onBack: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    MahamScreen(title = title(state.requesterType), onBack = onBack) { padding ->
        if (!state.rules.canView) {
            AccessDeniedState(onGoBack = onBack, modifier = Modifier.padding(padding))
            return@MahamScreen
        }
        Column(modifier = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)) {
            SearchField(state = viewModel.search, modifier = Modifier.padding(horizontal = Spacing.normal).padding(top = Spacing.small))
            PaginatedList(
                list = state.list,
                onRefresh = viewModel::refresh,
                onLoadMore = viewModel::loadMore,
                onRetry = viewModel::retry,
                modifier = Modifier.fillMaxSize(),
                key = { request -> request.id ?: request.hashCode() },
                contentPadding = PaddingValues(Spacing.normal),
                itemSpacing = Spacing.normal,
                empty = {
                    EmptyState(title = stringResource(R.string.no_account_deletion_requests_found), icon = painterResource(R.drawable.ic_delete_account))
                },
            ) { request ->
                Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
                    RequestCard(
                        request = request,
                        rules = state.rules,
                        zone = state.zone,
                        onOpen = { viewModel.show(request) },
                        onApprove = { viewModel.askToApprove(request) },
                        onReject = { viewModel.askToReject(request) },
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                    )
                }
            }
        }
    }

    state.shown?.let { request -> DetailsDialog(request, state.rules, state.zone, onClose = viewModel::closeDetails) }
    when (val decision = state.decision) {
        is AccountDeletionDecision.Approve -> ConfirmationDialog(
            title = stringResource(R.string.approve_request_title),
            message = stringResource(R.string.account_delete_request_approve_description),
            confirmLabel = stringResource(R.string.approve),
            onConfirm = viewModel::confirmDecision,
            onDismiss = viewModel::dismissDecision,
            confirmLoading = state.isWorking,
        )
        is AccountDeletionDecision.Reject -> RejectSheet(
            reason = viewModel.reason,
            showsError = decision.showsReasonError,
            isWorking = state.isWorking,
            onReject = viewModel::confirmDecision,
            onDismiss = viewModel::dismissDecision,
        )
        null -> Unit
    }
}

/** The list's title: the account type of who asked, then "Account Delete Request". */
@Composable
private fun title(requesterType: Int?): String {
    val base = stringResource(R.string.account_delete_request)
    val role = when (requesterType) {
        AccountType.GUARD.value -> R.string.employee
        AccountType.SITE_MANAGEMENT.value -> R.string.sites_management
        AccountType.SITE_SUPERVISOR.value -> R.string.site_supervisor
        AccountType.COMPANY_ROLE.value -> R.string.company_role
        else -> null
    }
    return role?.let { "${stringResource(it)} — $base" } ?: base
}

/** When the request was made, on the company's clock: `02/12/2026 14:30`. */
private fun requestedOn(request: AccountDeleteRequest, zone: ZoneId): String =
    request.createdAt?.at(zone)?.format(DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm")) ?: "—"

@Composable
private fun RequestCard(
    request: AccountDeleteRequest,
    rules: AccountDeletionRules,
    zone: ZoneId,
    onOpen: () -> Unit,
    onApprove: () -> Unit,
    onReject: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val muted = MaterialTheme.colorScheme.onSurfaceVariant
    MahamCard(modifier = modifier.fillMaxWidth(), contentPadding = PaddingValues(0.dp)) {
        Column(modifier = Modifier.fillMaxWidth().clickable(onClick = onOpen)) {
            Row(
                modifier = Modifier.padding(Spacing.normal),
                horizontalArrangement = Arrangement.spacedBy(Spacing.normal),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Avatar(name = null, imageUrl = null)
                Text(
                    text = request.name?.takeIf { it.isNotEmpty() } ?: "—",
                    modifier = Modifier.weight(1f).semantics { heading() },
                    style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                )
            }
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            Column(modifier = Modifier.padding(Spacing.normal), verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
                if (rules.showsSite(request)) LabelledValue(stringResource(R.string.site).uppercase(currentLocale), request.siteName?.ifEmpty { null } ?: "—", muted)
                LabelledValue(stringResource(R.string.requested_on).uppercase(currentLocale), requestedOn(request, zone), muted)
            }
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            Column(modifier = Modifier.padding(Spacing.normal), verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
                StatusRow(request, rules)
                Reasons(AccountDeletionRules.reasonsOf(request))
            }
        }
        if (rules.canAct(request)) {
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            Row(modifier = Modifier.padding(Spacing.normal), horizontalArrangement = Arrangement.spacedBy(Spacing.small)) {
                SecondaryButton(text = stringResource(R.string.reject), onClick = onReject, modifier = Modifier.weight(1f))
                PrimaryButton(text = stringResource(R.string.approve), onClick = onApprove, modifier = Modifier.weight(1f))
            }
        }
    }
}

@Composable
private fun LabelledValue(label: String, value: String, labelColor: androidx.compose.ui.graphics.Color) {
    Column(modifier = Modifier.semantics(mergeDescendants = true) {}, verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
        Text(label, style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold), color = labelColor)
        Text(value, style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold))
    }
}

/** The site step, for an employee's request, and the company step. */
@Composable
private fun StatusRow(request: AccountDeleteRequest, rules: AccountDeletionRules) {
    Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small)) {
        if (rules.showsSiteStatus(request)) StatusTile(R.string.site_status, request.siteStatus, Modifier.weight(1f))
        StatusTile(R.string.company_status, request.companyStatus, Modifier.weight(1f))
    }
}

@Composable
private fun StatusTile(@StringRes labelRes: Int, value: Int?, modifier: Modifier = Modifier) {
    val status = AccountDeletionStatus.of(value) ?: AccountDeletionStatus.PENDING
    Column(modifier = modifier.semantics(mergeDescendants = true) {}, verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
        Text(
            text = stringResource(labelRes).uppercase(currentLocale),
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
        StatusChip(label = stringResource(status.labelRes), tone = status.tone)
    }
}

private val AccountDeletionStatus.labelRes: Int
    @StringRes get() = when (this) {
        AccountDeletionStatus.PENDING -> R.string.pending
        AccountDeletionStatus.APPROVED -> R.string.attendance_approval_approved
        AccountDeletionStatus.REJECTED -> R.string.rejected
    }

private val AccountDeletionStatus.tone: StatusTone
    get() = when (this) {
        AccountDeletionStatus.PENDING -> StatusTone.PENDING
        AccountDeletionStatus.APPROVED -> StatusTone.SUCCESS
        AccountDeletionStatus.REJECTED -> StatusTone.DANGER
    }

@Composable
private fun Reasons(reasons: List<AccountDeletionReason>) {
    reasons.forEach { reason ->
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(top = Spacing.xSmall)
                .semantics(mergeDescendants = true) {},
            verticalArrangement = Arrangement.spacedBy(Spacing.xSmall),
        ) {
            Text(
                text = stringResource(reason.kind.labelRes),
                style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold),
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Text(reason.text, style = MaterialTheme.typography.bodySmall.copy(fontStyle = FontStyle.Italic))
        }
    }
}

private val AccountDeletionReasonKind.labelRes: Int
    @StringRes get() = when (this) {
        AccountDeletionReasonKind.REQUESTED -> R.string.account_delete_reason
        AccountDeletionReasonKind.SITE_REJECTED -> R.string.site_reject_reason
        AccountDeletionReasonKind.COMPANY_REJECTED -> R.string.company_reject_reason
    }

@Composable
private fun DetailsDialog(request: AccountDeleteRequest, rules: AccountDeletionRules, zone: ZoneId, onClose: () -> Unit) {
    val muted = MaterialTheme.colorScheme.onSurfaceVariant
    MahamBottomSheet(onDismiss = onClose, title = stringResource(R.string.account_delete_request_details)) {
        Column(modifier = Modifier.padding(horizontal = Spacing.normal), verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            LabelledValue(stringResource(R.string.employee_name_title), request.name?.ifEmpty { null } ?: "—", muted)
            if (rules.showsSite(request)) LabelledValue(stringResource(R.string.site), request.siteName?.ifEmpty { null } ?: "—", muted)
            LabelledValue(stringResource(R.string.requested_on), requestedOn(request, zone), muted)
            StatusRow(request, rules)
            Reasons(AccountDeletionRules.reasonsOf(request))
            PrimaryButton(text = stringResource(R.string.close), onClick = onClose, modifier = Modifier.fillMaxWidth())
        }
    }
}

/** The reason of a rejection; it is required. */
@Composable
private fun RejectSheet(reason: TextFieldState, showsError: Boolean, isWorking: Boolean, onReject: () -> Unit, onDismiss: () -> Unit) {
    MahamBottomSheet(onDismiss = { if (!isWorking) onDismiss() }, title = stringResource(R.string.reject_reason)) {
        Column(modifier = Modifier.padding(horizontal = Spacing.normal), verticalArrangement = Arrangement.spacedBy(Spacing.normal)) {
            MahamTextField(
                state = reason,
                label = stringResource(R.string.reject_reason),
                error = stringResource(R.string.reject_reason_cannot_be_empty).takeIf { showsError && reason.text.isBlank() },
                lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 4, maxHeightInLines = 6),
                enabled = !isWorking,
            )
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small)) {
                SecondaryButton(text = stringResource(R.string.cancel), onClick = onDismiss, modifier = Modifier.weight(1f), enabled = !isWorking)
                PrimaryButton(
                    text = stringResource(R.string.reject),
                    onClick = onReject,
                    modifier = Modifier.weight(1f),
                    loading = isWorking,
                    destructive = true,
                )
            }
        }
    }
}
