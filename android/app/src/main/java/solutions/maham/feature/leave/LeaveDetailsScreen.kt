package solutions.maham.feature.leave

import androidx.annotation.DrawableRes
import androidx.compose.foundation.background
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.leave.LeaveDetailsRights
import solutions.maham.core.leave.LeaveDuration
import solutions.maham.core.leave.LeaveStatus
import solutions.maham.core.leave.LeaveStepStatus
import solutions.maham.core.leave.companyStep
import solutions.maham.core.leave.isCancelledLeave
import solutions.maham.core.leave.overallStatus
import solutions.maham.core.leave.siteStep
import solutions.maham.core.model.Leave
import solutions.maham.designsystem.component.AttachmentItem
import solutions.maham.designsystem.component.AttachmentTiles
import solutions.maham.designsystem.component.AttachmentViewer
import solutions.maham.designsystem.component.DetailCard
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.ErrorState
import solutions.maham.designsystem.component.LoadingState
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.StatusChip
import solutions.maham.designsystem.component.StatusTone
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** "Leave Request": the details of one leave and what the signed-in user may do with it. */
@Composable
internal fun LeaveDetailsScreen(
    viewModel: LeaveDetailsViewModel,
    messenger: AppMessenger,
    onBack: () -> Unit,
    onEdit: (LeaveDetailsEvent.Edit) -> Unit,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val formats = rememberLeaveFormats(state.zone)
    var shownFile by remember { mutableStateOf<AttachmentItem?>(null) }
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                is LeaveDetailsEvent.Edit -> onEdit(event)
            }
        }
    }
    MahamScreen(
        title = stringResource(R.string.leave_request),
        onBack = onBack,
        actions = {
            if (state.leave != null && state.rights.canEdit) {
                IconButton(onClick = viewModel::edit) {
                    Icon(painterResource(R.drawable.ic_edit), contentDescription = stringResource(R.string.edit_leave))
                }
            }
        },
        bottomBar = { state.leave?.takeIf { state.rights.hasActions }?.let { DetailsActions(state.rights, viewModel) } },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        val leave = state.leave
        val error = state.error
        when {
            leave != null -> Box(modifier = area.verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
                LeaveDetailsContent(
                    leave = leave,
                    formats = formats,
                    fileUrl = viewModel::fileUrl,
                    onOpenFile = { shownFile = it },
                    modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(Spacing.normal),
                )
            }
            error != null -> ErrorState(error = error, onRetry = viewModel::load, modifier = area)
            state.isLoading -> LoadingState(modifier = area)
            else -> EmptyState(title = stringResource(R.string.no_leave_list_found), modifier = area)
        }
    }
    state.confirmation?.let { confirmation ->
        LeaveConfirmationDialog(
            confirmation = confirmation,
            reason = viewModel.rejectReason,
            reasonMissing = state.reasonMissing,
            isWorking = state.isWorking,
            onConfirm = viewModel::confirm,
            onDismiss = viewModel::dismissConfirmation,
        )
    }
    shownFile?.let { file ->
        AttachmentViewer(
            item = file,
            onDismiss = { shownFile = null },
            onUnavailable = { messenger.show(uiText(R.string.export_open_unavailable), MessageKind.ERROR) },
        )
    }
}

/** Cancel for the person; cancel, reject and approve for those who decide. */
@Composable
private fun DetailsActions(rights: LeaveDetailsRights, viewModel: LeaveDetailsViewModel) {
    Surface(color = MaterialTheme.colorScheme.surface) {
        Row(
            modifier = Modifier.fillMaxWidth().navigationBarsPadding().padding(horizontal = Spacing.normal, vertical = Spacing.small),
            horizontalArrangement = Arrangement.spacedBy(Spacing.medium),
        ) {
            if (rights.canCancelOwn || rights.canCancelForCompany) {
                PrimaryButton(text = stringResource(R.string.cancel_leave), onClick = viewModel::askToCancel, destructive = true, modifier = Modifier.weight(1f))
            }
            if (rights.canDecide && !rights.canCancelOwn) {
                PrimaryButton(text = stringResource(R.string.reject), onClick = viewModel::askToReject, destructive = true, modifier = Modifier.weight(1f))
                PrimaryButton(text = stringResource(R.string.approve), onClick = viewModel::askToApprove, modifier = Modifier.weight(1f))
            }
        }
    }
}

@Composable
private fun LeaveDetailsContent(
    leave: Leave,
    formats: LeaveFormats,
    fileUrl: (String?) -> String?,
    onOpenFile: (AttachmentItem) -> Unit,
    modifier: Modifier = Modifier,
) {
    val duration = LeaveDuration.of(leave.leaveDate.firstOrNull()?.durationType)
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(Spacing.normal)) {
        leave.userId?.let { person ->
            DetailCard(title = stringResource(R.string.user_information), iconRes = R.drawable.ic_profile) {
                InfoItem(R.drawable.ic_profile, stringResource(R.string.user_name_label)) { InfoValue(person.name ?: "-") }
                InfoDivider()
                InfoItem(R.drawable.ic_email, stringResource(R.string.user_email_label)) { InfoValue(person.email ?: "-") }
            }
        }
        DetailCard(title = stringResource(R.string.leave_information), iconRes = R.drawable.ic_calendar) {
            InfoItem(R.drawable.ic_info, stringResource(R.string.leave_status_label)) { StatusLines(leave) }
            leave.siteName?.trim()?.takeIf { it.isNotEmpty() }?.let { site ->
                InfoDivider()
                InfoItem(R.drawable.ic_location, stringResource(R.string.site_name)) { InfoValue(site) }
            }
            InfoDivider()
            InfoItem(R.drawable.ic_leave, stringResource(R.string.leave_type_label)) {
                InlineValues {
                    InfoValue(leaveTypeName(leave))
                    leave.leaveCode?.trim()?.takeIf { it.isNotEmpty() }?.let { StatusChip(label = it, tone = StatusTone.INFO) }
                }
            }
            InfoDivider()
            InfoItem(R.drawable.ic_profile, stringResource(R.string.applied_by_label)) {
                InfoValue(leave.appliedBy?.name?.takeIf { it.isNotBlank() } ?: leave.userId?.name ?: "-")
            }
            InfoDivider()
            InfoItem(R.drawable.ic_security, stringResource(R.string.applied_by_role_label)) { InfoValue(stringResource(appliedByRoleRes(leave.appliedByType))) }
            InfoDivider()
            InfoItem(R.drawable.ic_clock, stringResource(R.string.duration_label)) { InfoValue(stringResource(duration.labelRes)) }
            InfoDivider()
            InfoItem(R.drawable.ic_calendar, stringResource(R.string.total_days_label)) {
                Text("${formatDays(leave.totalDays)} ${stringResource(R.string.days)}", style = MaterialTheme.typography.bodyLarge, fontWeight = FontWeight.Bold, color = MahamTheme.status.success)
            }
            InfoDivider()
            InfoItem(R.drawable.ic_clock, stringResource(R.string.applied_on_label)) { InfoValue(formats.detailsDay(leave.createdAt)) }
            InfoDivider()
            InfoItem(R.drawable.ic_calendar, stringResource(R.string.leave_date_label)) {
                InlineValues {
                    InfoValue(formats.detailsRange(leave))
                    StatusChip(label = stringResource(duration.labelRes), tone = StatusTone.NEUTRAL)
                }
            }
        }
        DetailCard(title = stringResource(R.string.leave_reason_header), iconRes = R.drawable.ic_note) {
            Text(leave.reason?.takeIf { it.isNotBlank() } ?: "-", style = MaterialTheme.typography.bodyMedium)
        }
        val files = leave.attachments.mapNotNull { document -> fileUrl(document.fileUrl)?.let { AttachmentItem.of(it, document.name) } }
        if (files.isNotEmpty()) {
            DetailCard(title = stringResource(R.string.uploaded_documents), iconRes = R.drawable.ic_upload_document) {
                AttachmentTiles(items = files, onOpen = onOpenFile)
            }
        }
        DetailCard(title = stringResource(R.string.activity), iconRes = R.drawable.ic_clock) {
            ActivityTimeline(leave, formats)
        }
    }
}

/** The overall state, and the site's and the company's steps unless the leave was cancelled. */
@Composable
private fun StatusLines(leave: Leave) {
    Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
        LeaveStatusChip(leave.overallStatus)
        if (!leave.isCancelledLeave) {
            val site = leave.siteStep ?: LeaveStepStatus.PENDING
            val company = leave.companyStep ?: LeaveStepStatus.PENDING
            Text(
                "${stringResource(R.string.site_approval)}: ${statusWord(site.labelRes)}",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Text(
                "${stringResource(R.string.company_approval)}: ${statusWord(company.labelRes)}",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
    }
}

/** The state the leave is in with who decided it and when, and when it was raised. */
@Composable
private fun ActivityTimeline(leave: Leave, formats: LeaveFormats) {
    val status = leave.overallStatus
    val approver = (leave.approvedBy?.name ?: leave.companyActionBy?.name)?.trim()?.takeIf { it.isNotEmpty() }
    val rejection = (leave.rejectionReason ?: leave.companyRejectionReason)?.trim()?.takeIf { it.isNotEmpty() }
    val title = when (status) {
        LeaveStatus.APPROVED -> statusWord(R.string.approved)
        LeaveStatus.REJECTED -> statusWord(R.string.rejected)
        LeaveStatus.PENDING -> stringResource(R.string.pending_approval)
        LeaveStatus.CANCELLED -> stringResource(R.string.cancelled)
    }
    val description = when (status) {
        LeaveStatus.APPROVED -> {
            val at = leave.approvedAt?.let(formats::time)
            when {
                approver != null && at != null -> stringResource(R.string.leave_approved_by_on, approver, at)
                approver != null -> stringResource(R.string.approved_by, approver)
                else -> at.orEmpty()
            }
        }
        LeaveStatus.REJECTED -> {
            val who = approver?.let { stringResource(R.string.rejected_by, it) } ?: stringResource(R.string.leave_request_rejected_desc)
            if (rejection != null) "$who: $rejection" else who
        }
        LeaveStatus.PENDING -> stringResource(R.string.awaiting_review_desc)
        LeaveStatus.CANCELLED -> stringResource(R.string.leave_request_cancelled_desc)
    }
    Column(verticalArrangement = Arrangement.spacedBy(Spacing.normal)) {
        TimelineStep(title, description, status.tone)
        TimelineStep(stringResource(R.string.leave_request_raised), formats.time(leave.createdAt), StatusTone.INFO)
    }
}

@Composable
private fun TimelineStep(title: String, description: String, tone: StatusTone) {
    Row(
        modifier = Modifier.fillMaxWidth().semantics(mergeDescendants = true) {},
        horizontalArrangement = Arrangement.spacedBy(Spacing.medium),
    ) {
        Box(modifier = Modifier.padding(top = 4.dp).size(14.dp).background(toneColor(tone), CircleShape))
        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
            Text(title, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
            if (description.isNotBlank()) {
                Text(description, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
    }
}

/** One fact of the leave: a round icon, a small label and its value. */
@Composable
private fun InfoItem(@DrawableRes iconRes: Int, label: String, value: @Composable () -> Unit) {
    Row(
        modifier = Modifier.fillMaxWidth().padding(vertical = Spacing.xSmall).semantics(mergeDescendants = true) {},
        horizontalArrangement = Arrangement.spacedBy(Spacing.medium),
    ) {
        Box(
            modifier = Modifier.size(32.dp).background(MaterialTheme.colorScheme.onSurface.copy(alpha = 0.06f), CircleShape),
            contentAlignment = Alignment.Center,
        ) {
            Icon(painterResource(iconRes), contentDescription = null, modifier = Modifier.size(16.dp))
        }
        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
            Text(label, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant, fontWeight = FontWeight.Bold)
            value()
        }
    }
}

/** A value with its badge, side by side while they fit. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun InlineValues(content: @Composable () -> Unit) {
    FlowRow(
        horizontalArrangement = Arrangement.spacedBy(Spacing.small),
        verticalArrangement = Arrangement.spacedBy(Spacing.xSmall),
        itemVerticalAlignment = Alignment.CenterVertically,
    ) {
        content()
    }
}

@Composable
private fun InfoValue(text: String) {
    Text(text, style = MaterialTheme.typography.bodyLarge, fontWeight = FontWeight.Bold)
}

@Composable
private fun InfoDivider() {
    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.6f))
}
