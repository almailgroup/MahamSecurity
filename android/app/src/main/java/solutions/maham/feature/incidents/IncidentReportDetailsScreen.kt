package solutions.maham.feature.incidents

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import kotlin.time.Instant
import solutions.maham.R
import solutions.maham.core.incident.IncidentAssigneeLabel
import solutions.maham.core.incident.occurredAt
import solutions.maham.core.incident.resolvedCompanyStatus
import solutions.maham.core.incident.resolvedSiteStatus
import solutions.maham.core.incident.showsSiteStatus
import solutions.maham.core.incident.supervisorNames
import solutions.maham.core.incident.visibleCompanyResponses
import solutions.maham.core.incident.visibleSiteResponses
import solutions.maham.core.model.IncidentReport
import solutions.maham.core.model.IncidentResponseEntry
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.AttachmentItem
import solutions.maham.designsystem.component.AttachmentTiles
import solutions.maham.designsystem.component.AttachmentViewer
import solutions.maham.designsystem.component.ErrorState
import solutions.maham.designsystem.component.LoadingState
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.RefreshBox
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.complaints.ComplaintTextBlock
import solutions.maham.feature.complaints.attachmentItems

/** "Incident Report Details". */
@Composable
internal fun IncidentReportDetailsScreen(viewModel: IncidentReportDetailsViewModel, messenger: AppMessenger, onBack: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val formats = rememberIncidentFormats(state.zone)
    var shownFile by remember { mutableStateOf<AttachmentItem?>(null) }

    MahamScreen(title = stringResource(R.string.incident_report_details), onBack = onBack) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        val report = state.report
        val error = state.error
        when {
            !state.viewer.canView -> AccessDeniedState(onGoBack = onBack, modifier = area)
            report == null && error != null -> ErrorState(error = error, onRetry = viewModel::load, modifier = area)
            report == null -> LoadingState(modifier = area)
            else -> RefreshBox(isRefreshing = state.isLoading, onRefresh = viewModel::load, modifier = area) {
                Box(modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
                    Column(
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(Spacing.normal),
                        verticalArrangement = Arrangement.spacedBy(Spacing.large),
                    ) {
                        ReportCard(report, state, formats, viewModel::fileUrl, onOpenFile = { shownFile = it })
                        val company = report.visibleCompanyResponses
                        if (company.isNotEmpty()) {
                            ResponseSection(stringResource(R.string.incident_report_company_response), company, formats, state.now, viewModel::fileUrl) { shownFile = it }
                        }
                        val site = report.visibleSiteResponses
                        if (site.isNotEmpty()) {
                            ResponseSection(stringResource(R.string.site_response), site, formats, state.now, viewModel::fileUrl) { shownFile = it }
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

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun ReportCard(
    report: IncidentReport,
    state: IncidentReportDetailsUiState,
    formats: IncidentFormats,
    fileUrl: (String) -> String?,
    onOpenFile: (AttachmentItem) -> Unit,
) {
    val viewer = state.viewer
    MahamCard(modifier = Modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            Text(report.subject ?: "-", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
            FlowRow(horizontalArrangement = Arrangement.spacedBy(Spacing.small), verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
                LabelledStatus(stringResource(R.string.status), report.resolvedCompanyStatus)
                if (report.showsSiteStatus && (!report.siteStatus.isNullOrBlank() || report.siteResponse.isNotEmpty())) {
                    LabelledStatus(stringResource(R.string.site_status), report.resolvedSiteStatus)
                }
            }
            if (viewer.seesReporter) {
                report.guardId?.name?.takeIf { it.isNotEmpty() }?.let { Fact(stringResource(R.string.employee), it) }
                report.siteId?.name?.takeIf { it.isNotEmpty() }?.let { Fact(stringResource(R.string.sites_management), it) }
                report.supervisorNames.takeIf { it.isNotEmpty() }?.let { Fact(stringResource(R.string.site_supervisor), it.joinToString(", ")) }
            }
            if (viewer.isSiteSupervisor) {
                report.siteId?.name?.trim()?.takeIf { it.isNotEmpty() }?.let { Fact(stringResource(R.string.site), it) }
            }
            Fact(stringResource(R.string.assigned_to_label), IncidentAssigneeLabel.of(report).text())
            Fact(stringResource(R.string.incident_type), report.incidentType.label())
            report.occurredAt?.let { Fact(stringResource(R.string.incident_date_time), formats.dateTime(it, state.now)) }
            ComplaintTextBlock(stringResource(R.string.description), report.description ?: "-")
            Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                SmallLine("${stringResource(R.string.created_date)}: ${formats.dateTime(report.createdAt, state.now)}")
                if (report.updatedAt != null) SmallLine("${stringResource(R.string.updated_date)}: ${formats.dateTime(report.updatedAt, state.now)}")
            }
            report.address?.fullAddress?.takeIf { it.isNotEmpty() }?.let { Fact(stringResource(R.string.location_information), it) }
            if (report.document.isNotEmpty()) {
                Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
                    Text(stringResource(R.string.attachments, report.document.size), style = MaterialTheme.typography.titleSmall)
                    AttachmentTiles(items = attachmentItems(report.document, fileUrl), onOpen = onOpenFile)
                }
            }
        }
    }
}

/** A heading over its value, as the details list the facts of a report. */
@Composable
private fun Fact(label: String, value: String) {
    Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall), modifier = Modifier.semantics(mergeDescendants = true) {}) {
        Text(label, style = MaterialTheme.typography.titleSmall)
        Text(value, style = MaterialTheme.typography.bodyMedium)
    }
}

@Composable
private fun SmallLine(text: String) {
    Text(text, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
}

@Composable
private fun ResponseSection(
    title: String,
    responses: List<IncidentResponseEntry>,
    formats: IncidentFormats,
    now: Instant,
    fileUrl: (String) -> String?,
    onOpenFile: (AttachmentItem) -> Unit,
) {
    MahamCard(modifier = Modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            Text(title, modifier = Modifier.semantics { heading() }, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.SemiBold)
            responses.forEach { IncidentResponseCard(it, formats, now, fileUrl, onOpenFile) }
        }
    }
}
