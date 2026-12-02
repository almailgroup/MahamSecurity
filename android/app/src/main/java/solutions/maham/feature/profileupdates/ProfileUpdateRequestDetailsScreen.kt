package solutions.maham.feature.profileupdates

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import solutions.maham.R
import solutions.maham.core.model.ProfileChange
import solutions.maham.core.model.ProfileUpdateRequest
import solutions.maham.core.model.ProfileUpdateStatus
import solutions.maham.core.profileupdate.RejectionReasonError
import solutions.maham.core.time.at
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.Avatar
import solutions.maham.designsystem.component.ConfirmationDialog
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.ErrorState
import solutions.maham.designsystem.component.LoadingState
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** One profile update request, with its decision. */
@Composable
fun ProfileUpdateRequestDetailsScreen(viewModel: ProfileUpdateRequestDetailsViewModel, onBack: () -> Unit, onDecided: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                ProfileUpdateRequestDetailsEvent.Decided -> onDecided()
            }
        }
    }
    val request = state.request
    MahamScreen(
        title = stringResource(R.string.profile_update_requests),
        onBack = onBack,
        bottomBar = {
            if (state.rights.canView && state.canAct) {
                Surface(color = MaterialTheme.colorScheme.surface) {
                    Row(
                        modifier = Modifier.fillMaxWidth().navigationBarsPadding().padding(Spacing.normal),
                        horizontalArrangement = Arrangement.spacedBy(Spacing.medium),
                    ) {
                        SecondaryButton(text = stringResource(R.string.reject), onClick = viewModel::askToReject, modifier = Modifier.weight(1f))
                        PrimaryButton(text = stringResource(R.string.approve), onClick = viewModel::askToApprove, modifier = Modifier.weight(1f))
                    }
                }
            }
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        when {
            !state.rights.canView -> AccessDeniedState(onGoBack = onBack, modifier = area)
            state.missing -> EmptyState(title = stringResource(R.string.unknown_error_title), modifier = area, icon = painterResource(R.drawable.ic_info))
            request == null && state.isLoading -> LoadingState(area)
            request == null -> {
                val error = state.error
                if (error != null) ErrorState(error = error, modifier = area, onRetry = viewModel::load) else LoadingState(area)
            }
            else -> Column(modifier = area) {
                if (state.isLoading) LinearProgressIndicator(modifier = Modifier.fillMaxWidth())
                Box(modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
                    Column(
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(Spacing.normal),
                        verticalArrangement = Arrangement.spacedBy(Spacing.normal),
                    ) {
                        SummaryCard(request, state.zone, viewModel::imageUrl)
                        if (request.changes.isNotEmpty()) ChangesCard(request.changes, viewModel::imageUrl)
                        request.rejectionReason?.trim()?.takeIf { it.isNotEmpty() }?.let { RejectionReason(it) }
                    }
                }
            }
        }
    }

    when (state.decision) {
        ProfileUpdateDecision.APPROVE -> ConfirmationDialog(
            title = stringResource(R.string.approve_request_title),
            message = stringResource(R.string.approve_request_description),
            confirmLabel = stringResource(R.string.approve),
            onConfirm = viewModel::confirmDecision,
            onDismiss = viewModel::dismissDecision,
            confirmLoading = state.isWorking,
        )
        ProfileUpdateDecision.REJECT -> request?.let {
            RejectSheet(
                request = it,
                zone = state.zone,
                imageUrl = viewModel::imageUrl,
                reason = viewModel.reason,
                error = state.reasonError,
                isWorking = state.isWorking,
                onReject = viewModel::confirmDecision,
                onDismiss = viewModel::dismissDecision,
            )
        }
        null -> Unit
    }
}

/** Who asked, for which site, when, and where both steps stand. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun SummaryCard(request: ProfileUpdateRequest, zone: ZoneId, imageUrl: (String?) -> String?) {
    val name = request.employee?.name?.takeIf { it.isNotEmpty() } ?: "—"
    MahamCard(modifier = Modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium), verticalAlignment = Alignment.CenterVertically) {
                Avatar(name = null, imageUrl = imageUrl(request.employee?.profileImage), size = 48.dp)
                Text(
                    text = name,
                    modifier = Modifier.weight(1f).semantics { heading() },
                    style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                )
            }
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium)) {
                Fact(stringResource(R.string.site), request.site?.name?.takeIf { it.isNotEmpty() } ?: "—", Modifier.weight(1f))
                Fact(
                    stringResource(R.string.requested_on),
                    request.createdAt?.at(zone)?.format(DateTimeFormatter.ofPattern("dd MMM yyyy, hh:mm a", currentLocale)) ?: "—",
                    Modifier.weight(1f),
                )
            }
            FlowRow(horizontalArrangement = Arrangement.spacedBy(Spacing.small), verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
                StepStatus(R.string.site_status, ProfileUpdateStatus.ofSite(request.siteStatus))
                StepStatus(R.string.company_status, ProfileUpdateStatus.ofCompany(request.companyStatus))
            }
        }
    }
}

@Composable
private fun Fact(label: String, value: String, modifier: Modifier = Modifier) {
    Column(modifier = modifier.semantics(mergeDescendants = true) {}, verticalArrangement = Arrangement.spacedBy(2.dp)) {
        Text(label, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(value, style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold))
    }
}

/** Every requested change: the current value next to the new one; a picture as two pictures. */
@Composable
private fun ChangesCard(changes: List<ProfileChange>, imageUrl: (String?) -> String?) {
    MahamCard(modifier = Modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            Text(
                text = stringResource(R.string.requested_changes_caps),
                modifier = Modifier.semantics { heading() },
                style = MaterialTheme.typography.titleSmall,
            )
            changes.forEachIndexed { index, change ->
                if (index > 0) HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
                    Text(fieldLabel(change.key), style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Bold))
                    if (change.isImage) {
                        ImageChange(change, imageUrl)
                    } else {
                        Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small), verticalAlignment = Alignment.CenterVertically) {
                            ValueBox(stringResource(R.string.current_label), fieldValue(change.key, change.currentValue), Modifier.weight(1f), highlighted = false)
                            Icon(
                                painter = painterResource(R.drawable.ic_arrow_right),
                                contentDescription = null,
                                modifier = Modifier.size(16.dp),
                                tint = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                            ValueBox(stringResource(R.string.new_label), fieldValue(change.key, change.requestedValue), Modifier.weight(1f), highlighted = true)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun ValueBox(label: String, value: String, modifier: Modifier, highlighted: Boolean) {
    val colors = MaterialTheme.colorScheme
    Surface(
        modifier = modifier.semantics(mergeDescendants = true) {},
        color = if (highlighted) colors.primaryContainer else colors.surfaceContainerHigh,
        shape = MaterialTheme.shapes.small,
    ) {
        Column(modifier = Modifier.padding(Spacing.small), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(label, style = MaterialTheme.typography.labelSmall, color = if (highlighted) colors.onPrimaryContainer else colors.onSurfaceVariant)
            Text(value, style = MaterialTheme.typography.bodyMedium, color = if (highlighted) colors.onPrimaryContainer else colors.onSurface)
        }
    }
}

@Composable
private fun ImageChange(change: ProfileChange, imageUrl: (String?) -> String?) {
    Row(horizontalArrangement = Arrangement.spacedBy(Spacing.normal), verticalAlignment = Alignment.CenterVertically) {
        PictureColumn(stringResource(R.string.current_label), imageUrl(change.currentValue), Modifier.weight(1f))
        Icon(
            painter = painterResource(R.drawable.ic_arrow_right),
            contentDescription = null,
            modifier = Modifier.size(16.dp),
            tint = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        PictureColumn(stringResource(R.string.new_label), imageUrl(change.requestedValue), Modifier.weight(1f))
    }
}

@Composable
private fun PictureColumn(label: String, url: String?, modifier: Modifier) {
    Column(modifier = modifier, horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
        Text(label, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Avatar(name = label, imageUrl = url, size = 80.dp)
    }
}

@Composable
private fun RejectionReason(reason: String) {
    Surface(color = MaterialTheme.colorScheme.errorContainer, shape = MaterialTheme.shapes.medium, modifier = Modifier.fillMaxWidth()) {
        Column(modifier = Modifier.padding(Spacing.normal).semantics(mergeDescendants = true) {}, verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
            Text(
                text = stringResource(R.string.rejection_reason),
                style = MaterialTheme.typography.labelLarge,
                color = MaterialTheme.colorScheme.onErrorContainer,
            )
            Text(reason, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onErrorContainer)
        }
    }
}

/** "Reject Profile Request": the request in short and the reason, which is required. */
@Composable
private fun RejectSheet(
    request: ProfileUpdateRequest,
    zone: ZoneId,
    imageUrl: (String?) -> String?,
    reason: TextFieldState,
    error: RejectionReasonError?,
    isWorking: Boolean,
    onReject: () -> Unit,
    onDismiss: () -> Unit,
) {
    MahamBottomSheet(onDismiss = { if (!isWorking) onDismiss() }, title = stringResource(R.string.reject_profile_request_title)) {
        Column(modifier = Modifier.padding(horizontal = Spacing.normal), verticalArrangement = Arrangement.spacedBy(Spacing.normal)) {
            SummaryCard(request, zone, imageUrl)
            MahamTextField(
                state = reason,
                label = stringResource(R.string.rejection_reason_required),
                placeholder = stringResource(R.string.rejection_reason_hint),
                error = error?.let {
                    stringResource(
                        when (it) {
                            RejectionReasonError.REQUIRED -> R.string.rejection_reason_empty_error
                            RejectionReasonError.TOO_SHORT -> R.string.rejection_reason_min_length_error
                        },
                    )
                },
                lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 3, maxHeightInLines = 6),
                enabled = !isWorking,
            )
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium)) {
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
