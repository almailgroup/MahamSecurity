package solutions.maham.feature.complaints

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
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
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.complaint.ComplaintAssigneeLabel
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.AttachmentItem
import solutions.maham.designsystem.component.AttachmentViewer
import solutions.maham.designsystem.component.ButtonRow
import solutions.maham.designsystem.component.ErrorState
import solutions.maham.designsystem.component.KeyActionButton
import solutions.maham.designsystem.component.LoadingState
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextButton
import solutions.maham.designsystem.component.RefreshBox
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** What the details of a complaint lead to. */
internal class ComplaintDetailsLinks(
    val onOpenForm: (complaintId: String) -> Unit,
    val onOpenReply: (complaintId: String) -> Unit,
    val onOpenAssign: (complaintId: String, reassign: Boolean) -> Unit,
)

/** "Complaint Details". */
@Composable
internal fun ComplaintDetailsScreen(viewModel: ComplaintDetailsViewModel, messenger: AppMessenger, links: ComplaintDetailsLinks, onBack: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val formats = rememberComplaintFormats(state.zone)
    var shownFile by remember { mutableStateOf<AttachmentItem?>(null) }

    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                is ComplaintDetailsEvent.OpenForm -> links.onOpenForm(event.complaintId)
                is ComplaintDetailsEvent.OpenReply -> links.onOpenReply(event.complaintId)
                is ComplaintDetailsEvent.OpenAssign -> links.onOpenAssign(event.complaintId, event.reassign)
            }
        }
    }

    MahamScreen(title = stringResource(R.string.complaint_details), onBack = onBack) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        val complaint = state.complaint
        val error = state.error
        when {
            !state.canView -> AccessDeniedState(onGoBack = onBack, modifier = area)
            complaint == null && error != null -> ErrorState(error = error, onRetry = viewModel::load, modifier = area)
            complaint == null -> LoadingState(modifier = area)
            else -> RefreshBox(isRefreshing = state.isLoading && state.hasDetails, onRefresh = viewModel::load, modifier = area) {
                Box(modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
                    Column(
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(Spacing.normal),
                        verticalArrangement = Arrangement.spacedBy(Spacing.medium),
                    ) {
                        if (state.isLoading && !state.hasDetails) LinearProgressIndicator(modifier = Modifier.fillMaxWidth())
                        MahamCard(modifier = Modifier.fillMaxWidth()) {
                            ComplaintCardContent(
                                complaint = complaint,
                                formats = formats,
                                showsAuthor = !state.viewer.isGuard,
                                detailed = true,
                                assignee = if (state.viewer.seesAssignee) ComplaintAssigneeLabel.of(complaint) else null,
                                fileUrl = viewModel::fileUrl,
                                onOpenFile = { shownFile = it },
                                footer = if (state.canApprove || state.canReply || state.canEdit) {
                                    {
                                        // The key action across the card, the compact ones under it.
                                        Column(verticalArrangement = Arrangement.spacedBy(Spacing.betweenButtons)) {
                                            if (state.canApprove) {
                                                KeyActionButton(
                                                    text = stringResource(if (state.reassigns) R.string.reassign else R.string.approve),
                                                    icon = painterResource(R.drawable.ic_tick),
                                                    onClick = viewModel::approve,
                                                )
                                            }
                                            if (state.canReply || state.canEdit) {
                                                ButtonRow {
                                                    if (state.canReply) MahamTextButton(text = stringResource(R.string.reply), onClick = viewModel::reply)
                                                    if (state.canEdit) MahamTextButton(text = stringResource(R.string.update), onClick = viewModel::edit)
                                                }
                                            }
                                        }
                                    }
                                } else {
                                    null
                                },
                            )
                        }
                        ComplaintHistoryCard(state, formats)
                        if (state.isClosed) {
                            Text(
                                text = stringResource(R.string.complaint_closed_message),
                                modifier = Modifier.fillMaxWidth().padding(vertical = Spacing.normal),
                                style = MaterialTheme.typography.bodyMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                textAlign = TextAlign.Center,
                            )
                        }
                    }
                }
            }
        }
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
private fun ComplaintHistoryCard(state: ComplaintDetailsUiState, formats: ComplaintFormats) {
    val history = state.complaint?.history.orEmpty()
    MahamCard(modifier = Modifier.fillMaxWidth()) {
        Text(
            text = stringResource(R.string.complaint_history),
            modifier = Modifier.semantics { heading() },
            style = MaterialTheme.typography.titleMedium,
            fontWeight = FontWeight.SemiBold,
        )
        HorizontalDivider(modifier = Modifier.padding(vertical = Spacing.medium), color = MaterialTheme.colorScheme.outlineVariant)
        when {
            history.isNotEmpty() -> ComplaintTimeline(history, formats)
            state.isLoading && !state.hasDetails -> Box(modifier = Modifier.fillMaxWidth().padding(Spacing.large), contentAlignment = Alignment.Center) {
                CircularProgressIndicator(modifier = Modifier.size(24.dp), strokeWidth = 2.dp)
            }
            else -> Text(
                text = stringResource(R.string.no_history_found),
                modifier = Modifier.fillMaxWidth().padding(vertical = Spacing.large),
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                textAlign = TextAlign.Center,
            )
        }
    }
}
