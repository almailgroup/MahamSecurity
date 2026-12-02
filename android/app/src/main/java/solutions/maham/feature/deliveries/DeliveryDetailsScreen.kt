package solutions.maham.feature.deliveries

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.DialogProperties
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.delivery.DeliveryHistory
import solutions.maham.core.delivery.DeliveryProofDraft
import solutions.maham.core.model.Delivery
import solutions.maham.core.model.DeliveryActivity
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.AttachmentItem
import solutions.maham.designsystem.component.AttachmentTiles
import solutions.maham.designsystem.component.AttachmentViewer
import solutions.maham.designsystem.component.DetailRow
import solutions.maham.designsystem.component.ErrorState
import solutions.maham.designsystem.component.LoadingState
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextButton
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.OptionPage
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.component.StatusTone
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** "Delivery details": the facts, the notes for the signed-in account, the history and the next step. */
@Composable
internal fun DeliveryDetailsScreen(
    viewModel: DeliveryDetailsViewModel,
    messenger: AppMessenger,
    onBack: () -> Unit,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val formats = rememberDeliveryFormats(state.zone)
    var shownFile by remember { mutableStateOf<AttachmentItem?>(null) }

    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                DeliveryDetailsEvent.Close -> onBack()
            }
        }
    }

    val delivery = state.delivery
    MahamScreen(
        title = stringResource(R.string.delivery_details),
        onBack = onBack,
        bottomBar = {
            if (state.canView && delivery != null && state.steps.hasAny) StepButtons(state, viewModel)
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        when {
            !state.canView -> AccessDeniedState(onGoBack = onBack, modifier = area)
            delivery != null -> Box(modifier = area.verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
                Column(
                    modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(Spacing.normal),
                    verticalArrangement = Arrangement.spacedBy(Spacing.medium),
                ) {
                    Facts(delivery, formats)
                    Notes(state)
                    History(delivery, formats, viewModel::fileUrl, onOpen = { shownFile = it })
                }
            }
            state.isLoading -> LoadingState(modifier = area)
            else -> ErrorState(error = state.error ?: IllegalStateException(), modifier = area, onRetry = viewModel::retry)
        }
    }

    state.dialog?.let { CommentDialog(it, viewModel) }
    state.transfer?.let { TransferSheet(it, viewModel) }
    state.proof?.let { sheet ->
        DeliveryProofSheetView(
            sheet = sheet,
            form = viewModel.proofForm,
            formats = formats,
            messenger = messenger,
            onOpenFile = { shownFile = it },
            onSave = viewModel::saveReceived,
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

@Composable
private fun Facts(delivery: Delivery, formats: DeliveryFormats) {
    MahamCard(modifier = Modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            DetailRow(stringResource(R.string.delivery_status), stringResource(deliveryStatusLabel(delivery.status)))
            DetailRow(stringResource(R.string.delivery_origin), stringResource(deliveryOriginLabel(delivery.origin)))
            DetailRow(stringResource(R.string.delivery_kind), delivery.deliveryType?.titleFor(currentLanguageCode)?.ifEmpty { null } ?: "—")
            DetailRow(stringResource(R.string.delivery_site), delivery.site?.name?.trim()?.ifEmpty { null } ?: "—")
            DetailRow(stringResource(R.string.delivery_guard), delivery.guard?.name?.trim()?.ifEmpty { null } ?: "—")
            delivery.expectedAt?.let { DetailRow(stringResource(R.string.delivery_expected_time), formats.whenAt(it)) }
            if (delivery.comment.isNotBlank()) DetailRow(stringResource(R.string.delivery_comment), delivery.comment)
        }
    }
}

/** What the signed-in account may do here, worded as the Flutter screen words it. */
@Composable
private fun Notes(state: DeliveryDetailsUiState) {
    val steps = state.steps
    val notes = buildList {
        if (steps.canAccept) add(R.string.delivery_accept_hint)
        if (steps.canReceive) add(R.string.delivery_reminder_hint)
        if (steps.canTransfer) add(R.string.delivery_transfer_hint)
        if (steps.showsClientNote) add(R.string.delivery_client_will_close)
        if (steps.showsViewOnlyNote) add(R.string.delivery_view_only)
    }
    if (notes.isEmpty()) return
    Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
        notes.forEach { note ->
            Text(stringResource(note), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

/** "History": the steps, oldest first, on a line of coloured dots. */
@Composable
private fun History(delivery: Delivery, formats: DeliveryFormats, fileUrl: (String) -> String?, onOpen: (AttachmentItem) -> Unit) {
    val steps = DeliveryHistory.ordered(delivery.activities)
    MahamCard(modifier = Modifier.fillMaxWidth()) {
        Text(stringResource(R.string.delivery_history), modifier = Modifier.semantics { heading() }, style = MaterialTheme.typography.titleMedium)
        HorizontalDivider(modifier = Modifier.padding(vertical = Spacing.medium), color = MaterialTheme.colorScheme.outlineVariant)
        if (steps.isEmpty()) {
            Text(
                text = stringResource(R.string.delivery_no_history),
                modifier = Modifier.fillMaxWidth().padding(vertical = Spacing.large),
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            return@MahamCard
        }
        steps.forEachIndexed { index, step ->
            HistoryEntry(
                step = step,
                isLast = index == steps.lastIndex,
                hidesComment = DeliveryHistory.hidesComment(step, delivery),
                formats = formats,
                fileUrl = fileUrl,
                onOpen = onOpen,
            )
        }
    }
}

@Composable
private fun HistoryEntry(
    step: DeliveryActivity,
    isLast: Boolean,
    hidesComment: Boolean,
    formats: DeliveryFormats,
    fileUrl: (String) -> String?,
    onOpen: (AttachmentItem) -> Unit,
) {
    val color = toneColor(deliveryActionTone(step.action))
    val line = MaterialTheme.colorScheme.outlineVariant
    // The line to the next step runs down the middle of the dot's column, on the reading side.
    Row(
        modifier = Modifier.fillMaxWidth().drawBehind {
            if (isLast) return@drawBehind
            val center = DOT_SIZE.toPx() / 2
            val x = if (layoutDirection == LayoutDirection.Rtl) size.width - center else center
            val top = Spacing.xSmall.toPx() * 2 + DOT_SIZE.toPx()
            drawLine(line, Offset(x, top), Offset(x, size.height), strokeWidth = 1.5.dp.toPx())
        },
        horizontalArrangement = Arrangement.spacedBy(Spacing.small),
    ) {
        Box(
            modifier = Modifier
                .padding(vertical = Spacing.xSmall)
                .size(DOT_SIZE)
                .background(color.copy(alpha = 0.3f), CircleShape)
                .border(2.dp, color, CircleShape),
        )
        Column(modifier = Modifier.weight(1f).padding(bottom = Spacing.medium), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
            Text(stringResource(deliveryActionLabel(step.action)), style = MaterialTheme.typography.titleSmall)
            val comment = step.comment.trim()
            if (comment.isNotEmpty() && !hidesComment) Text(comment, style = MaterialTheme.typography.bodyMedium)
            val files = step.documents.mapNotNull { document -> fileUrl(document.fileUrl)?.let { AttachmentItem.of(it, document.name) } }
            if (files.isNotEmpty()) AttachmentTiles(items = files, onOpen = onOpen)
            val actor = step.actor?.name?.trim()?.ifEmpty { null } ?: "-"
            val time = formats.historyAt(step.createdAt).ifEmpty { "-" }
            Text("$actor  |  $time", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

private val DOT_SIZE = 15.dp

@Composable
private fun toneColor(tone: StatusTone) = when (tone) {
    StatusTone.NEUTRAL -> MaterialTheme.colorScheme.onSurfaceVariant
    StatusTone.PENDING -> MahamTheme.status.pending
    StatusTone.IN_PROGRESS -> MahamTheme.status.inProgress
    StatusTone.SUCCESS -> MahamTheme.status.success
    StatusTone.INFO -> MahamTheme.status.info
    StatusTone.DANGER -> MahamTheme.status.danger
}

/** The buttons of the steps the signed-in account can take now. */
@Composable
private fun StepButtons(state: DeliveryDetailsUiState, viewModel: DeliveryDetailsViewModel) {
    val steps = state.steps
    Surface(color = MaterialTheme.colorScheme.surface) {
        Box(modifier = Modifier.fillMaxWidth().navigationBarsPadding().padding(Spacing.normal), contentAlignment = Alignment.Center) {
            Row(modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(Spacing.small)) {
                if (steps.canAccept) {
                    PrimaryButton(text = stringResource(R.string.delivery_accept), onClick = { viewModel.openStep(DeliveryCommentStep.ACCEPT) }, modifier = Modifier.weight(1f))
                }
                if (steps.canTransfer) {
                    SecondaryButton(text = stringResource(R.string.delivery_transfer), onClick = viewModel::openTransfer, modifier = Modifier.weight(1f))
                }
                if (steps.canReceive) {
                    PrimaryButton(text = stringResource(R.string.delivery_mark_received), onClick = viewModel::openReceived, modifier = Modifier.weight(1f))
                }
                if (steps.canApprove) {
                    PrimaryButton(text = stringResource(R.string.delivery_approve), onClick = { viewModel.openStep(DeliveryCommentStep.APPROVE) }, modifier = Modifier.weight(1f))
                }
                if (steps.canComplete) {
                    val complete = stringResource(R.string.delivery_close)
                    if (steps.canApprove) {
                        SecondaryButton(text = complete, onClick = { viewModel.openStep(DeliveryCommentStep.COMPLETE) }, modifier = Modifier.weight(1f))
                    } else {
                        PrimaryButton(text = complete, onClick = { viewModel.openStep(DeliveryCommentStep.COMPLETE) }, modifier = Modifier.weight(1f))
                    }
                }
            }
        }
    }
}

/** "Accept", "Approve" or "Complete", with the comment the step takes. */
@Composable
private fun CommentDialog(dialog: DeliveryCommentDialog, viewModel: DeliveryDetailsViewModel) {
    val title = when (dialog.step) {
        DeliveryCommentStep.ACCEPT -> R.string.delivery_accept
        DeliveryCommentStep.APPROVE -> R.string.delivery_approve
        DeliveryCommentStep.COMPLETE -> R.string.delivery_close
    }
    val required = dialog.step.commentRequired
    AlertDialog(
        onDismissRequest = viewModel::closeStep,
        confirmButton = { MahamTextButton(text = stringResource(title), onClick = viewModel::sendStep, loading = dialog.isSending) },
        dismissButton = { MahamTextButton(text = stringResource(R.string.cancel), onClick = viewModel::closeStep, enabled = !dialog.isSending) },
        title = { Text(stringResource(title)) },
        text = {
            MahamTextField(
                state = viewModel.comment,
                label = stringResource(if (required) R.string.delivery_handling_comment else R.string.delivery_optional_comment),
                placeholder = stringResource(if (required) R.string.delivery_handling_hint else R.string.delivery_comment_hint),
                error = if (dialog.missingComment) stringResource(R.string.delivery_handling_required) else null,
                lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 3, maxHeightInLines = 4),
                maxLength = DeliveryProofDraft.COMMENT_MAX,
                keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences),
            )
        },
        shape = MaterialTheme.shapes.large,
        containerColor = MaterialTheme.colorScheme.surfaceContainerLow,
        properties = DialogProperties(dismissOnBackPress = !dialog.isSending, dismissOnClickOutside = !dialog.isSending),
    )
}

/** "Transfer delivery": another employee of the site, and an optional comment. */
@Composable
private fun TransferSheet(sheet: DeliveryTransferSheet, viewModel: DeliveryDetailsViewModel) {
    var choosing by rememberSaveable { mutableStateOf(false) }
    MahamBottomSheet(onDismiss = viewModel::closeTransfer, scrollsContent = false) {
        if (choosing) {
            OptionPage(
                title = stringResource(R.string.delivery_guard),
                options = sheet.guards,
                label = { it.name },
                isSelected = { it.id == sheet.chosen?.id },
                emptyText = stringResource(R.string.delivery_transfer_no_guards),
                searchable = true,
                onPick = {
                    viewModel.chooseGuard(it)
                    choosing = false
                },
                onBack = { choosing = false },
            )
            return@MahamBottomSheet
        }
        Column(
            modifier = Modifier.verticalScroll(rememberScrollState()).padding(horizontal = Spacing.normal),
            verticalArrangement = Arrangement.spacedBy(Spacing.medium),
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                Text(stringResource(R.string.delivery_transfer_title), modifier = Modifier.semantics { heading() }, style = MaterialTheme.typography.titleLarge)
                Text(stringResource(R.string.delivery_transfer_hint), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            when {
                sheet.isLoading -> LinearProgressIndicator(modifier = Modifier.fillMaxWidth())
                sheet.guards.isEmpty() -> Text(stringResource(R.string.delivery_transfer_no_guards), style = MaterialTheme.typography.bodyMedium)
                else -> PickerField(
                    label = stringResource(R.string.delivery_guard),
                    value = sheet.chosen?.name,
                    onClick = { choosing = true },
                    onClear = null,
                    error = if (sheet.missingGuard) stringResource(R.string.delivery_transfer_guard_required) else null,
                )
            }
            MahamTextField(
                state = viewModel.comment,
                label = stringResource(R.string.delivery_optional_comment),
                placeholder = stringResource(R.string.delivery_comment_hint),
                lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 3, maxHeightInLines = 4),
                maxLength = DeliveryProofDraft.COMMENT_MAX,
                keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences),
            )
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small)) {
                SecondaryButton(text = stringResource(R.string.cancel), onClick = viewModel::closeTransfer, enabled = !sheet.isSending, modifier = Modifier.weight(1f))
                PrimaryButton(
                    text = stringResource(R.string.delivery_transfer),
                    onClick = viewModel::sendTransfer,
                    enabled = sheet.guards.isNotEmpty(),
                    loading = sheet.isSending,
                    modifier = Modifier.weight(1f),
                )
            }
        }
    }
}
