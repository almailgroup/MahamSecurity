package solutions.maham.feature.incidents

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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.PrimaryScrollableTabRow
import androidx.compose.material3.Surface
import androidx.compose.material3.Tab
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.incident.IncidentAction
import solutions.maham.core.incident.IncidentAssigneeLabel
import solutions.maham.core.incident.IncidentReportTab
import solutions.maham.core.incident.attachmentCount
import solutions.maham.core.incident.occurredAt
import solutions.maham.core.incident.resolvedCompanyStatus
import solutions.maham.core.incident.resolvedSiteStatus
import solutions.maham.core.incident.showsSiteStatus
import solutions.maham.core.model.IncidentReport
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.AppliedFilterBar
import solutions.maham.designsystem.component.AddButtonBar
import solutions.maham.designsystem.component.ButtonRow
import solutions.maham.designsystem.component.ButtonRowArrangement
import solutions.maham.designsystem.component.ButtonSize
import solutions.maham.designsystem.component.ConfirmationDialog
import solutions.maham.designsystem.component.CountBadge
import solutions.maham.designsystem.component.DayPickerDialog
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.ErrorState
import solutions.maham.designsystem.component.ExportMenuButton
import solutions.maham.designsystem.component.FilterButton
import solutions.maham.designsystem.component.FilterButtons
import solutions.maham.designsystem.component.FilterDateRow
import solutions.maham.designsystem.component.FilterHeading
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextButton
import solutions.maham.designsystem.component.OptionPage
import solutions.maham.designsystem.component.PaginatedList
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.SearchField
import solutions.maham.designsystem.component.TabLabel
import solutions.maham.designsystem.text.ErrorText
import solutions.maham.designsystem.text.uiText
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** What the incident report list leads to. */
internal class IncidentReportListLinks(
    val onOpenDetails: (reportId: String) -> Unit,
    val onOpenForm: (reportId: String?) -> Unit,
    val onOpenResponse: (reportId: String) -> Unit,
    val onOpenAssign: (reportId: String) -> Unit,
    val onOpenHistory: (reportId: String) -> Unit,
)

/** "Incident Report List", with tabs for the company side and a site supervisor. */
@Composable
internal fun IncidentReportListScreen(viewModel: IncidentReportListViewModel, links: IncidentReportListLinks, onBack: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val formats = rememberIncidentFormats(state.zone)
    val viewer = state.viewer
    val spec = state.spec

    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                is IncidentReportListEvent.OpenDetails -> links.onOpenDetails(event.reportId)
                is IncidentReportListEvent.OpenForm -> links.onOpenForm(event.reportId)
                is IncidentReportListEvent.OpenResponse -> links.onOpenResponse(event.reportId)
                is IncidentReportListEvent.OpenAssign -> links.onOpenAssign(event.reportId)
                is IncidentReportListEvent.OpenHistory -> links.onOpenHistory(event.reportId)
            }
        }
    }

    MahamScreen(
        title = stringResource(R.string.incident_report_list),
        onBack = onBack,
        actions = {
            if (state.canExport) ExportMenuButton(isExporting = state.isExporting, onExport = viewModel::export)
        },
        bottomBar = {
            if (viewer.canView && spec.canAdd) {
                AddButtonBar(text = stringResource(R.string.add_incident_report), onClick = viewModel::add, size = ButtonSize.KEY)
            }
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        if (!viewer.canView) {
            AccessDeniedState(onGoBack = onBack, modifier = area)
            return@MahamScreen
        }
        Column(modifier = area) {
            val tabs = viewer.tabs
            if (tabs.isNotEmpty()) {
                PrimaryScrollableTabRow(
                    selectedTabIndex = tabs.indexOf(spec.effectiveTab).coerceAtLeast(0),
                    containerColor = MaterialTheme.colorScheme.surface,
                    edgePadding = Spacing.normal,
                ) {
                    tabs.forEach { tab ->
                        Tab(
                            selected = tab == spec.effectiveTab,
                            onClick = { viewModel.selectTab(tab) },
                            text = {
                                Row(horizontalArrangement = Arrangement.spacedBy(Spacing.xSmall), verticalAlignment = Alignment.CenterVertically) {
                                    TabLabel(stringResource(tab.labelRes), Modifier.weight(1f, fill = false))
                                    CountBadge(state.badgeOf(tab))
                                }
                            },
                        )
                    }
                }
            }
            if (viewer.showsSearchAndFilter) {
                Row(
                    modifier = Modifier.fillMaxWidth().padding(horizontal = Spacing.normal).padding(top = Spacing.small),
                    horizontalArrangement = Arrangement.spacedBy(Spacing.betweenButtons),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    SearchField(state = viewModel.search, modifier = Modifier.weight(1f))
                    FilterButton(isApplied = state.filter.isApplied, onClick = viewModel::openFilter)
                }
                state.filter.status?.let { status ->
                    AppliedFilterBar(
                        label = status.label(),
                        onClear = viewModel::clearFilter,
                        modifier = Modifier.padding(horizontal = Spacing.normal).padding(top = Spacing.small),
                    )
                }
            }
            val failure = state.list.error
            if (state.list.items.isEmpty() && failure != null) {
                // The Flutter list names what failed to load rather than the error itself.
                ErrorState(
                    error = ErrorText(uiText(R.string.incident_report_load_error), uiText(R.string.please_try_again_later)),
                    modifier = Modifier.fillMaxSize(),
                    onRetry = viewModel::retry,
                )
                return@MahamScreen
            }
            PaginatedList(
                list = state.list,
                onRefresh = viewModel::refresh,
                onLoadMore = viewModel::loadMore,
                onRetry = viewModel::retry,
                modifier = Modifier.fillMaxSize(),
                key = { it.id ?: it.hashCode() },
                contentPadding = PaddingValues(start = Spacing.normal, end = Spacing.normal, top = Spacing.normal, bottom = 88.dp),
                itemSpacing = Spacing.normal,
                onClearFilters = (viewModel::clearFilter).takeIf { state.filter.isApplied || viewModel.search.text.isNotEmpty() },
                empty = {
                    EmptyState(
                        title = stringResource(R.string.no_incident_reports_found),
                        message = stringResource(
                            when {
                                viewer.isCompanyView -> R.string.incident_reports_will_be_displayed_once_they_are_generated_by
                                viewer.isSiteSupervisor && spec.isEmployeeTab -> R.string.incident_reports_empty_view_desc
                                else -> R.string.no_incident_reports_found_desc
                            },
                        ),
                        icon = painterResource(R.drawable.ic_note),
                    )
                },
            ) { report ->
                Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
                    IncidentReportCard(
                        report = report,
                        state = state,
                        formats = formats,
                        viewModel = viewModel,
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                    )
                }
            }
        }
    }

    state.filterSheet?.let { IncidentFilterSheetView(it, formats, viewModel) }
    state.deleting?.let {
        ConfirmationDialog(
            title = stringResource(R.string.delete),
            message = stringResource(R.string.delete_desc),
            confirmLabel = stringResource(R.string.delete),
            onConfirm = viewModel::confirmDelete,
            onDismiss = viewModel::dismissDelete,
            destructive = true,
            confirmLoading = state.isDeleting,
        )
    }
}

private val IncidentReportTab.labelRes: Int
    get() = when (this) {
        IncidentReportTab.SITE_MANAGEMENT -> R.string.sites_management
        IncidentReportTab.SITE_SUPERVISOR -> R.string.site_supervisor
        IncidentReportTab.EMPLOYEE -> R.string.employee
    }

@Composable
private fun IncidentReportCard(
    report: IncidentReport,
    state: IncidentReportListUiState,
    formats: IncidentFormats,
    viewModel: IncidentReportListViewModel,
    modifier: Modifier = Modifier,
) {
    val spec = state.spec
    val actions = spec.actionsFor(report)
    val muted = MaterialTheme.colorScheme.onSurfaceVariant
    MahamCard(modifier = modifier.fillMaxWidth(), onClick = { viewModel.open(report) }) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            if (spec.showsOnlyCompanyStatus) {
                Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small), verticalAlignment = Alignment.Top) {
                    Text(report.subject ?: "-", modifier = Modifier.weight(1f), style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
                    IncidentStatusChip(report.resolvedCompanyStatus)
                }
            } else {
                Text(report.subject ?: "-", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
                Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small)) {
                    if (report.showsSiteStatus) {
                        StatusTile(stringResource(R.string.site_status), report.resolvedSiteStatus, Modifier.weight(1f))
                    }
                    StatusTile(stringResource(R.string.company_status), report.resolvedCompanyStatus, Modifier.weight(1f))
                }
            }
            Text(
                text = "${stringResource(R.string.incident_type)}: ${report.incidentType.label()}",
                style = MaterialTheme.typography.bodySmall,
                color = muted,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            val siteName = report.siteId?.name?.trim().orEmpty()
            if (state.viewer.isSiteUser && siteName.isNotEmpty()) {
                Text("${stringResource(R.string.site)}: $siteName", style = MaterialTheme.typography.bodySmall, color = muted, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
            val assignee = IncidentAssigneeLabel.of(report)
            if (assignee != IncidentAssigneeLabel.Nobody) {
                Text("${stringResource(R.string.assigned_to_label)}: ${assignee.text()}", style = MaterialTheme.typography.bodySmall, color = muted, maxLines = 2, overflow = TextOverflow.Ellipsis)
            }
            Text(report.description ?: "-", style = MaterialTheme.typography.bodyMedium, maxLines = 2, overflow = TextOverflow.Ellipsis)
            report.occurredAt?.let { occurred ->
                Text("${stringResource(R.string.incident_date_time)}: ${formats.dateTime(occurred, state.now)}", style = MaterialTheme.typography.bodySmall, color = muted)
            }
            Text("${stringResource(R.string.created_date)}: ${formats.dateTime(report.createdAt, state.now)}", style = MaterialTheme.typography.bodySmall, color = muted)
            Text(stringResource(R.string.attachment_count, report.attachmentCount), style = MaterialTheme.typography.bodySmall, color = muted)
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            ButtonRow(arrangement = ButtonRowArrangement.APART) {
                if (actions.canEditOrDelete) {
                    MahamTextButton(text = stringResource(R.string.delete), onClick = { viewModel.askToDelete(report) }, destructive = true)
                    MahamTextButton(text = stringResource(R.string.edit_report), onClick = { viewModel.edit(report) })
                }
                MahamTextButton(text = stringResource(R.string.view_details), onClick = { viewModel.open(report) })
                if (actions.canRespond) {
                    MahamTextButton(
                        text = stringResource(if (actions.responseIsUpdate) R.string.update_incident_report_response else R.string.add_incident_report_response),
                        onClick = { viewModel.respond(report) },
                    )
                }
                if (actions.canAssign) MahamTextButton(text = stringResource(R.string.assign), onClick = { viewModel.assign(report) })
                if (actions.canReadHistory) MahamTextButton(text = stringResource(R.string.view_history), onClick = { viewModel.history(report) })
            }
        }
    }
}

/** A side's state on a tinted tile: its label over the state in its colour. */
@Composable
private fun StatusTile(label: String, raw: String, modifier: Modifier = Modifier) {
    Surface(modifier = modifier, shape = MaterialTheme.shapes.small, color = MaterialTheme.colorScheme.surfaceContainer) {
        Column(modifier = Modifier.padding(horizontal = Spacing.medium, vertical = Spacing.small)) {
            LabelledStatus(label, raw)
        }
    }
}

private enum class IncidentFilterPage { FORM, STATUS, SITES, EMPLOYEES }

private enum class IncidentDateField { FROM, TO }

@Composable
private fun IncidentFilterSheetView(sheet: IncidentFilterSheet, formats: IncidentFormats, viewModel: IncidentReportListViewModel) {
    var page by rememberSaveable { mutableStateOf(IncidentFilterPage.FORM) }
    var pickingDate by rememberSaveable { mutableStateOf<IncidentDateField?>(null) }
    val draft = sheet.draft
    val all = stringResource(R.string.all)
    MahamBottomSheet(onDismiss = viewModel::dismissFilter, scrollsContent = false) {
        when (page) {
            IncidentFilterPage.FORM -> Column(
                modifier = Modifier.verticalScroll(rememberScrollState()).padding(horizontal = Spacing.normal),
                verticalArrangement = Arrangement.spacedBy(Spacing.medium),
            ) {
                FilterHeading(subtitle = stringResource(R.string.incident_reports))
                FilterDateRow(
                    from = draft.fromDate?.let(formats::filterDay),
                    to = draft.toDate?.let(formats::filterDay),
                    onPickFrom = { pickingDate = IncidentDateField.FROM },
                    onPickTo = { pickingDate = IncidentDateField.TO },
                    onClearFrom = { viewModel.chooseFromDate(null) },
                    onClearTo = { viewModel.chooseToDate(null) },
                )
                PickerField(
                    label = stringResource(R.string.select_status),
                    value = draft.status?.label() ?: all,
                    onClick = { page = IncidentFilterPage.STATUS },
                    onClear = if (draft.status != null) ({ viewModel.chooseStatus(null) }) else null,
                )
                if (sheet.showsSite) {
                    PickerField(
                        label = stringResource(R.string.select_site),
                        value = draft.site?.label ?: all,
                        onClick = { page = IncidentFilterPage.SITES },
                        onClear = if (draft.site != null) ({ viewModel.chooseSite(null) }) else null,
                    )
                }
                if (sheet.showsEmployee) {
                    PickerField(
                        label = stringResource(R.string.employee),
                        value = draft.employee?.label ?: all,
                        onClick = { page = IncidentFilterPage.EMPLOYEES },
                        onClear = if (draft.employee != null) ({ viewModel.chooseEmployee(null) }) else null,
                    )
                }
                FilterButtons(canClear = sheet.canClear, onClear = viewModel::clearFilter, onApply = viewModel::applyFilter)
            }
            IncidentFilterPage.STATUS -> {
                val labels = IncidentAction.entries.associateWith { it.label() }
                OptionPage(
                    title = stringResource(R.string.select_status),
                    options = listOf<IncidentAction?>(null) + IncidentAction.entries,
                    label = { status -> status?.let(labels::getValue) ?: all },
                    isSelected = { it == draft.status },
                    emptyText = stringResource(R.string.no_data_found),
                    searchable = false,
                    onPick = {
                        viewModel.chooseStatus(it)
                        page = IncidentFilterPage.FORM
                    },
                    onBack = { page = IncidentFilterPage.FORM },
                )
            }
            IncidentFilterPage.SITES -> OptionPage(
                title = stringResource(R.string.select_site),
                options = listOf(null) + sheet.sites,
                label = { site -> site?.label ?: all },
                isSelected = { site -> site?.id == draft.site?.id },
                emptyText = stringResource(R.string.no_site_available),
                searchable = true,
                onPick = { site ->
                    viewModel.chooseSite(site)
                    page = IncidentFilterPage.FORM
                },
                onBack = { page = IncidentFilterPage.FORM },
            )
            IncidentFilterPage.EMPLOYEES -> OptionPage(
                title = stringResource(R.string.employee),
                options = listOf(null) + sheet.employees,
                label = { employee -> employee?.label ?: all },
                isSelected = { employee -> employee?.id == draft.employee?.id },
                emptyText = stringResource(R.string.no_employee_available),
                searchable = true,
                onPick = { employee ->
                    viewModel.chooseEmployee(employee)
                    page = IncidentFilterPage.FORM
                },
                onBack = { page = IncidentFilterPage.FORM },
            )
        }
    }
    when (pickingDate) {
        IncidentDateField.FROM -> DayPickerDialog(
            selected = draft.fromDate,
            earliest = sheet.earliestDay,
            latest = draft.toDate ?: sheet.latestDay,
            onPick = {
                viewModel.chooseFromDate(it)
                pickingDate = null
            },
            onDismiss = { pickingDate = null },
        )
        IncidentDateField.TO -> DayPickerDialog(
            selected = draft.toDate,
            earliest = draft.fromDate ?: sheet.earliestDay,
            latest = sheet.latestDay,
            onPick = {
                viewModel.chooseToDate(it)
                pickingDate = null
            },
            onDismiss = { pickingDate = null },
        )
        null -> Unit
    }
}
