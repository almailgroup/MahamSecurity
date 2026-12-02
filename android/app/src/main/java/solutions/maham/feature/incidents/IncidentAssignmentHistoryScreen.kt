package solutions.maham.feature.incidents

import androidx.compose.foundation.BorderStroke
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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.model.IncidentAssignmentRecord
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.ErrorState
import solutions.maham.designsystem.component.LoadingState
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.RefreshBox
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** "Incident Assignment History". */
@Composable
internal fun IncidentAssignmentHistoryScreen(viewModel: IncidentAssignmentHistoryViewModel, onBack: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val formats = rememberIncidentFormats(state.zone)
    MahamScreen(title = stringResource(R.string.incident_assignment_history), onBack = onBack) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        val error = state.error
        when {
            state.entries.isEmpty() && state.isLoading -> LoadingState(modifier = area)
            state.entries.isEmpty() && error != null -> ErrorState(error = error, onRetry = viewModel::load, modifier = area)
            else -> RefreshBox(isRefreshing = state.isLoading, onRefresh = viewModel::load, modifier = area) {
                if (state.entries.isEmpty()) {
                    EmptyState(title = stringResource(R.string.no_assignment_history_found), icon = painterResource(R.drawable.ic_assignment))
                } else {
                    LazyColumn(
                        modifier = Modifier.fillMaxSize(),
                        contentPadding = PaddingValues(Spacing.normal),
                        verticalArrangement = Arrangement.spacedBy(Spacing.medium),
                        horizontalAlignment = Alignment.CenterHorizontally,
                    ) {
                        items(state.entries) { entry ->
                            HistoryEntryCard(entry, formats.dateTime(entry.createdAt, state.now), Modifier.widthIn(max = Sizes.contentMaxWidth))
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun HistoryEntryCard(entry: IncidentAssignmentRecord, assignedAt: String, modifier: Modifier = Modifier) {
    MahamCard(modifier = modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
            val role = entry.roleCode?.takeIf { it.isNotEmpty() } ?: entry.assignedToRoleName?.takeIf { it.isNotEmpty() }
            if (role != null) {
                Text(role, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.primary)
            }
            entry.assignedBy?.name?.takeIf { it.isNotEmpty() }?.let { HistoryRow(stringResource(R.string.assigned_by), it) }
            val assignees = entry.assignedTo.mapNotNull { it.name?.takeIf(String::isNotEmpty) }.joinToString(", ")
            if (assignees.isNotEmpty()) HistoryRow(stringResource(R.string.assigned_to_label), assignees)
            entry.action?.trim()?.takeIf { it.isNotEmpty() }?.let { action ->
                HistoryRow(stringResource(R.string.selfie_reminder_review_action)) { ActionBadge(action.uppercase(currentLocale)) }
            }
            entry.assignmentNotes?.takeIf { it.isNotEmpty() }?.let { HistoryRow(stringResource(R.string.assignment_notes), it) }
            if (entry.createdAt != null) HistoryRow(stringResource(R.string.assigned_at), assignedAt)
        }
    }
}

@Composable
private fun HistoryRow(label: String, value: String) {
    HistoryRow(label) {
        Text(value, style = MaterialTheme.typography.bodySmall, fontWeight = FontWeight.SemiBold)
    }
}

/** "Label:" beside its value; a trailing colon of the label is not doubled. */
@Composable
private fun HistoryRow(label: String, value: @Composable () -> Unit) {
    Row(modifier = Modifier.fillMaxWidth().semantics(mergeDescendants = true) {}, horizontalArrangement = Arrangement.spacedBy(Spacing.small)) {
        Text(
            text = "${label.trimEnd().trimEnd(':')}:",
            modifier = Modifier.weight(LABEL_SHARE),
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        Box(modifier = Modifier.weight(1f - LABEL_SHARE)) { value() }
    }
}

private const val LABEL_SHARE = 0.38f

@Composable
private fun ActionBadge(text: String) {
    val primary = MaterialTheme.colorScheme.primary
    Surface(
        shape = MaterialTheme.shapes.extraSmall,
        color = primary.copy(alpha = 0.12f),
        border = BorderStroke(1.dp, primary.copy(alpha = 0.4f)),
    ) {
        Text(
            text = text,
            modifier = Modifier.padding(horizontal = 6.dp, vertical = 1.dp),
            style = MaterialTheme.typography.labelSmall,
            fontWeight = FontWeight.Bold,
            color = primary,
        )
    }
}
