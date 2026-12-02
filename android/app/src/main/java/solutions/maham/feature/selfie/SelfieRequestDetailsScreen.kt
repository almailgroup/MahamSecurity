package solutions.maham.feature.selfie

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import coil3.compose.AsyncImage
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale
import solutions.maham.R
import solutions.maham.feature.penalties.text
import solutions.maham.core.model.SelfieExistingAction
import solutions.maham.core.model.SelfieReminderHistoryEntry
import solutions.maham.core.model.SelfieRequest
import solutions.maham.core.selfie.ApprovalActionLabels
import solutions.maham.core.selfie.ExistingRequestKind
import solutions.maham.core.selfie.SelfieHistoryEvent
import solutions.maham.core.selfie.SelfieRequestStatus
import solutions.maham.core.selfie.SelfieReviewAction
import solutions.maham.core.selfie.SelfieReviewDecision
import solutions.maham.core.selfie.dayFinalOwnership
import solutions.maham.core.selfie.isMultipleActionsWarning
import solutions.maham.core.selfie.penaltyAmount
import solutions.maham.core.selfie.sender
import solutions.maham.core.selfie.shownDeadline
import solutions.maham.core.selfie.state
import solutions.maham.core.selfie.steps
import solutions.maham.core.time.at
import solutions.maham.designsystem.component.DetailRow
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.PhotoViewerDialog
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.StatusChip
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** "Selfie reminder details", with "Revoke current final action" at its foot for those who may. */
@Composable
internal fun SelfieRequestDetailsScreen(viewModel: SelfieRequestDetailsViewModel, onBack: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val revoke by viewModel.revoke.dialog.collectAsStateWithLifecycle()
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                SelfieRequestDetailsEvent.Close -> onBack()
            }
        }
    }
    val locale = currentLocale
    val row = state.row
    MahamScreen(
        title = stringResource(R.string.selfie_reminder_details),
        onBack = onBack,
        bottomBar = {
            if (state.canRevoke) {
                Surface(color = MaterialTheme.colorScheme.surface) {
                    Box(modifier = Modifier.fillMaxWidth().navigationBarsPadding().padding(Spacing.normal), contentAlignment = Alignment.Center) {
                        PrimaryButton(
                            text = stringResource(R.string.approval_revoke_current_final).uppercase(locale),
                            onClick = viewModel::askToRevoke,
                            destructive = true,
                            modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth(),
                        )
                    }
                }
            }
        },
    ) { padding ->
        if (row == null) return@MahamScreen
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .consumeWindowInsets(padding)
                .verticalScroll(rememberScrollState())
                .padding(Spacing.normal),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Column(modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
                if (state.isLoadingActions || state.actions.existingActions.isNotEmpty()) {
                    ExistingActions(state.isLoadingActions, state.actions.existingActions, state.actions.warningMessageKey, state.zone, locale)
                }
                RequestCard(row, state.zone, locale)
                RequestReview(row, state.zone, locale, imageUrl = viewModel.imageUrl(row.selfieImageUrl))
                History(state.isLoadingActions, state.actions.history, state.zone, locale)
            }
        }
    }
    revoke?.let { SelfieRevokeDialogView(it, viewModel.revoke) }
}

@Composable
private fun RequestCard(row: SelfieRequest, zone: ZoneId, locale: Locale) {
    MahamCard(modifier = Modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small), verticalAlignment = Alignment.Top) {
                Text(
                    text = row.guard?.name?.trim()?.ifEmpty { null } ?: stringResource(R.string.unknown_guard),
                    modifier = Modifier.weight(1f).semantics { heading() },
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.SemiBold,
                )
                SelfieStatusChip(row.state)
            }
            row.site?.name?.trim()?.ifEmpty { null }?.let { DetailRow(stringResource(R.string.site_name), it) }
            row.shiftText()?.let { DetailRow(stringResource(R.string.shift), it) }
            DetailRow(stringResource(R.string.sent_by), row.sender.label())
            DetailRow(stringResource(R.string.sent_at), row.sentAt.selfieDateTime(zone, locale))
            DetailRow(stringResource(R.string.deadline), row.shownDeadline.selfieDateTime(zone, locale))
        }
    }
}

/** The steps, the reasons, the selfie and the decision. A selfie sent on time has no steps. */
@Composable
private fun RequestReview(row: SelfieRequest, zone: ZoneId, locale: Locale, imageUrl: String?) {
    val onTime = row.state == SelfieRequestStatus.RESPONDED
    val steps = row.steps
    if (!onTime) {
        FlowRow(horizontalArrangement = Arrangement.spacedBy(Spacing.small), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
            StatusChip(label = "${stringResource(R.string.site_status)}: ${steps.site.label()}", tone = steps.site.tone)
            StatusChip(label = "${stringResource(R.string.company_status)}: ${steps.company.label()}", tone = steps.company.tone)
        }
        if (steps.escalatedToCompany) Text(stringResource(R.string.selfie_reminder_escalated_to_company), style = MaterialTheme.typography.labelMedium)
        if (steps.showsSiteRecommendation) {
            Text(stringResource(R.string.selfie_reminder_site_recommendation), style = MaterialTheme.typography.labelMedium)
            DetailRow(stringResource(R.string.selfie_reminder_decision), decisionLabel(row.siteReviewDecision))
            if (row.siteReviewDecision == SelfieReviewDecision.REJECTED.value) {
                DetailRow(stringResource(R.string.selfie_reminder_review_action), SelfieReviewAction.of(row.siteReviewAction).label())
            }
        }
    }
    row.siteReviewNotes?.trim()?.ifEmpty { null }?.let { Paragraph(stringResource(R.string.selfie_reminder_site_review_reason), it) }
    row.guardReason?.trim()?.ifEmpty { null }?.let { Paragraph(stringResource(R.string.selfie_reminder_guard_reason), it) }
    imageUrl?.let { url ->
        var viewing by rememberSaveable { mutableStateOf(false) }
        val description = stringResource(R.string.selfie_reminder_uploaded_selfie)
        Text(description, style = MaterialTheme.typography.titleSmall)
        AsyncImage(
            model = url,
            contentDescription = description,
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(max = 420.dp)
                .clip(MaterialTheme.shapes.medium)
                .clickable(role = Role.Image, onClickLabel = description) { viewing = true },
            contentScale = ContentScale.FillWidth,
        )
        if (viewing) PhotoViewerDialog(model = url, description = description, onDismiss = { viewing = false })
    }
    if (row.reviewDecision != null) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
            DetailRow(stringResource(R.string.selfie_reminder_decision), decisionLabel(row.reviewDecision))
            if (row.reviewDecision == SelfieReviewDecision.REJECTED.value) {
                DetailRow(stringResource(R.string.selfie_reminder_review_action), SelfieReviewAction.of(row.reviewAction).label())
                row.dayFinalOwnership?.Badge()
            }
            row.penaltyAmount?.let { DetailRow(stringResource(R.string.selfie_reminder_penalty_amount), String.format(Locale.ROOT, "%.2f", it)) }
            row.reviewNotes?.trim()?.ifEmpty { null }?.let { DetailRow(stringResource(R.string.selfie_reminder_company_review_reason), it) }
            DetailRow(stringResource(R.string.selfie_reminder_reviewed_at), row.reviewedAt.selfieDateTime(zone, locale))
        }
    }
}

@Composable
private fun Paragraph(title: String, text: String) {
    Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
        Text(title, style = MaterialTheme.typography.titleSmall)
        Text(text, style = MaterialTheme.typography.bodyMedium)
    }
}

/**
 * "Existing Actions Found": the decisions already taken on the guard's shift that day, open at
 * first and folded with a tap. The Flutter screen draws them as a wide table; here each is a
 * card with the same columns.
 */
@Composable
private fun ExistingActions(loading: Boolean, actions: List<SelfieExistingAction>, warningKey: String?, zone: ZoneId, locale: Locale) {
    var expanded by rememberSaveable { mutableStateOf(true) }
    Surface(shape = MaterialTheme.shapes.medium, color = MaterialTheme.colorScheme.surfaceContainer, modifier = Modifier.fillMaxWidth()) {
        if (loading) {
            Column(modifier = Modifier.fillMaxWidth().padding(Spacing.xLarge), horizontalAlignment = Alignment.CenterHorizontally) {
                CircularProgressIndicator(modifier = Modifier.size(24.dp), strokeWidth = 2.dp)
                Text(stringResource(R.string.selfie_existing_actions_loading), style = MaterialTheme.typography.bodySmall, modifier = Modifier.padding(top = Spacing.small))
            }
            return@Surface
        }
        Column {
            val toggleLabel = stringResource(if (expanded) R.string.read_less else R.string.read_more).trim()
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = Sizes.touchTarget)
                    .clickable(role = Role.Button, onClickLabel = toggleLabel) { expanded = !expanded }
                    .padding(horizontal = Spacing.normal, vertical = Spacing.medium),
                horizontalArrangement = Arrangement.spacedBy(Spacing.small),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Icon(painterResource(R.drawable.ic_assignment), contentDescription = null, modifier = Modifier.size(18.dp))
                Text(
                    stringResource(R.string.attendance_approval_existing_actions_found),
                    modifier = Modifier.weight(1f).semantics { heading() },
                    style = MaterialTheme.typography.titleSmall,
                )
                Icon(
                    painterResource(R.drawable.ic_arrow_down),
                    contentDescription = null,
                    modifier = Modifier.size(18.dp).rotate(if (expanded) 180f else 0f),
                )
            }
            if (expanded) {
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                Column(modifier = Modifier.padding(Spacing.normal), verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
                    Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small)) {
                        Icon(painterResource(R.drawable.ic_info), contentDescription = null, modifier = Modifier.size(16.dp))
                        Text(
                            stringResource(if (isMultipleActionsWarning(warningKey)) R.string.selfie_existing_action_warning_multiple else R.string.selfie_existing_action_warning_single),
                            style = MaterialTheme.typography.bodySmall,
                        )
                    }
                    actions.forEachIndexed { index, action -> ExistingActionCard(action, index, zone, locale) }
                }
            }
        }
    }
}

@Composable
private fun ExistingActionCard(action: SelfieExistingAction, index: Int, zone: ZoneId, locale: Locale) {
    val kind = ExistingRequestKind.of(action.type)
    val tableTime: (kotlin.time.Instant?) -> String = { instant ->
        instant?.at(zone)?.format(DateTimeFormatter.ofPattern("dd/MM/yyyy hh:mm a", locale)) ?: "-"
    }
    val actualPrefix = stringResource(
        when (kind) {
            ExistingRequestKind.MISSED_SELFIE -> R.string.deadline
            ExistingRequestKind.EARLY_CHECK_OUT -> R.string.check_out
            else -> R.string.check_in
        },
    )
    MahamCard(modifier = Modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
            DetailRow(stringResource(R.string.selfie_existing_action_column_id), (action.requestNumber?.takeIf { it > 0 } ?: (index + 1)).toString())
            DetailRow(
                stringResource(R.string.request_type),
                stringResource(
                    when (kind) {
                        ExistingRequestKind.MISSED_SELFIE -> R.string.selfie_existing_action_missed_selfie
                        ExistingRequestKind.EARLY_CHECK_OUT -> R.string.attendance_approval_early_check_out_title
                        ExistingRequestKind.LATE_CHECK_IN -> R.string.attendance_approval_late_check_in_title
                        null -> R.string.unknown
                    },
                ),
            )
            DetailRow(stringResource(R.string.selfie_existing_action_scheduled_time), tableTime(action.scheduledTime))
            DetailRow(stringResource(R.string.selfie_existing_action_actual_time), "$actualPrefix: ${tableTime(action.actualTime)}")
            DetailRow(stringResource(R.string.attendance_approval_action_column), ApprovalActionLabels.of(action).text())
            DetailRow(stringResource(R.string.selfie_existing_action_by), actorText(action.performedByName, action.performedByUserType))
            DetailRow(stringResource(R.string.selfie_existing_action_date_time), tableTime(action.performedAt))
        }
    }
}

/** "Action history" of this request, newest as the server orders it. */
@Composable
private fun History(loading: Boolean, history: List<SelfieReminderHistoryEntry>, zone: ZoneId, locale: Locale) {
    Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
        Text(stringResource(R.string.selfie_reminder_action_history), modifier = Modifier.semantics { heading() }, style = MaterialTheme.typography.titleSmall)
        Text(stringResource(R.string.selfie_reminder_history_this_reminder), style = MaterialTheme.typography.bodySmall)
        when {
            loading -> CircularProgressIndicator(modifier = Modifier.size(24.dp), strokeWidth = 2.dp)
            history.isEmpty() -> Text(stringResource(R.string.selfie_reminder_action_history_empty), style = MaterialTheme.typography.bodyMedium)
            else -> history.forEach { HistoryEntry(it, zone, locale) }
        }
    }
}

@Composable
private fun HistoryEntry(entry: SelfieReminderHistoryEntry, zone: ZoneId, locale: Locale) {
    Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small), modifier = Modifier.semantics(mergeDescendants = true) {}) {
        Box(modifier = Modifier.padding(top = 6.dp).size(8.dp).background(MaterialTheme.colorScheme.primary, CircleShape))
        Column(modifier = Modifier.weight(1f)) {
            Text(entry.performedAt.selfieDateTime(zone, locale), style = MaterialTheme.typography.bodySmall)
            Text(entry.eventLabel(), style = MaterialTheme.typography.bodyMedium)
            entry.newPenaltyAmount?.takeIf { it > 0 }?.let {
                Text("${stringResource(R.string.selfie_reminder_penalty_amount)}: ${String.format(Locale.ROOT, "%.2f", it)}", style = MaterialTheme.typography.bodySmall)
            }
            entry.remark?.trim()?.ifEmpty { null }?.let { Text(it, style = MaterialTheme.typography.bodySmall) }
            entry.performedByName?.trim()?.ifEmpty { null }?.let {
                Text("${stringResource(R.string.selfie_reminder_changed_by)} $it", style = MaterialTheme.typography.bodySmall)
            }
        }
    }
}

/** What a history step did; a rejection names its action. */
@Composable
private fun SelfieReminderHistoryEntry.eventLabel(): String = when (SelfieHistoryEvent.of(eventType)) {
    SelfieHistoryEvent.ESCALATED -> stringResource(R.string.selfie_reminder_history_escalated)
    SelfieHistoryEvent.REVOKED -> stringResource(R.string.selfie_reminder_history_revoked)
    SelfieHistoryEvent.APPROVED -> stringResource(R.string.selfie_reminder_history_approved)
    SelfieHistoryEvent.SUPERSEDED -> stringResource(R.string.selfie_reminder_history_superseded)
    SelfieHistoryEvent.ACTION_UPDATED -> stringResource(R.string.selfie_reminder_history_updated)
    SelfieHistoryEvent.REJECTED, null -> {
        val rejected = stringResource(R.string.selfie_reminder_history_rejected)
        SelfieReviewAction.of(newReviewAction)?.let { "$rejected · ${it.label()}" } ?: rejected
    }
}
