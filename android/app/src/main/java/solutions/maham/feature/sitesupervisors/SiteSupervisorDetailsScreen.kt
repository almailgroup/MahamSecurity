package solutions.maham.feature.sitesupervisors

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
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
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.employee.EmployeeDetailSectionKind
import solutions.maham.core.sitesupervisor.SiteSupervisorDetailsRules
import solutions.maham.core.sitesupervisor.SupervisorSite
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.AttachmentItem
import solutions.maham.designsystem.component.AttachmentViewer
import solutions.maham.designsystem.component.CardIcon
import solutions.maham.designsystem.component.DetailCard
import solutions.maham.designsystem.component.ErrorState
import solutions.maham.designsystem.component.LoadingState
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.RefreshBox
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.reportFileUnavailable
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.employees.ActiveStatusChip
import solutions.maham.feature.employees.PersonDocumentsCard
import solutions.maham.feature.employees.PersonHeaderCard
import solutions.maham.feature.employees.PersonSectionCard
import solutions.maham.feature.employees.PersonStatsCard
import solutions.maham.feature.employees.filled
import solutions.maham.feature.employees.rememberDetailDayFormat

/** "Site Supervisor Details". */
@Composable
internal fun SiteSupervisorDetailsScreen(viewModel: SiteSupervisorDetailsViewModel, messenger: AppMessenger, onBack: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    var shownFile by remember { mutableStateOf<AttachmentItem?>(null) }
    MahamScreen(title = stringResource(R.string.site_supervisor_details), onBack = onBack) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        val error = state.error
        when {
            !state.canView -> AccessDeniedState(onGoBack = onBack, modifier = area)
            state.supervisor != null -> RefreshBox(isRefreshing = state.loading, onRefresh = viewModel::load, modifier = area) {
                Box(modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
                    SupervisorDetails(
                        state = state,
                        viewModel = viewModel,
                        onOpenFile = { shownFile = it },
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(Spacing.normal),
                    )
                }
            }
            error != null && !state.loading -> ErrorState(error = error, onRetry = viewModel::load, modifier = area)
            else -> LoadingState(modifier = area)
        }
    }
    shownFile?.let { file ->
        AttachmentViewer(item = file, onDismiss = { shownFile = null }, onUnavailable = messenger::reportFileUnavailable)
    }
}

/** The Flutter screen's order: the header and figures, the details, and after the work details the sites and the files. */
@Composable
private fun SupervisorDetails(
    state: SiteSupervisorDetailsUiState,
    viewModel: SiteSupervisorDetailsViewModel,
    onOpenFile: (AttachmentItem) -> Unit,
    modifier: Modifier,
) {
    val supervisor = state.supervisor ?: return
    val dayFormat = rememberDetailDayFormat()
    val header = SiteSupervisorDetailsRules.header(supervisor, stringResource(R.string.site_supervisor))
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
        PersonHeaderCard(
            header = header,
            pictureUrl = viewModel.pictureUrl(header.imagePath),
            onCopied = viewModel::numberCopied,
            numberLabel = R.string.site_supervisor_id,
        )
        PersonStatsCard(state.stats, dayFormat)
        state.sections.forEach { section ->
            PersonSectionCard(section, dayFormat, onViewBalances = null, numberLabel = R.string.site_supervisor_id)
            if (section.kind == EmployeeDetailSectionKind.PROFESSIONAL) {
                AssignedSitesCard(state.assignedSites)
                val files = supervisor.documents.mapNotNull { file -> viewModel.fileUrl(file.fileUrl)?.let { AttachmentItem.of(it, file.name) } }
                PersonDocumentsCard(state.documentTiles, files, onOpenFile)
            }
        }
    }
}

/** "Assigned Sites": each site the supervisor looks after, with its status. */
@Composable
private fun AssignedSitesCard(sites: List<SupervisorSite>) {
    DetailCard(title = stringResource(R.string.assigned_sites), iconRes = R.drawable.ic_site) {
        if (sites.isEmpty()) {
            Text(
                stringResource(R.string.no_data_found),
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
        sites.forEach { site ->
            Row(
                modifier = Modifier.fillMaxWidth().heightIn(min = Sizes.listRowMinHeight).semantics(mergeDescendants = true) {},
                horizontalArrangement = Arrangement.spacedBy(Spacing.medium),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                CardIcon(R.drawable.ic_site)
                Text(
                    site.name.filled().orEmpty(),
                    modifier = Modifier.weight(1f),
                    style = MaterialTheme.typography.bodyLarge,
                    fontWeight = FontWeight.Medium,
                )
                ActiveStatusChip(active = site.isActiveSite)
            }
        }
    }
}
