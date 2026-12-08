package solutions.maham.feature.complaints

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
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.complaint.ComplaintAssigneeLabel
import solutions.maham.core.complaint.ComplaintType
import solutions.maham.core.model.Complaint
import solutions.maham.core.model.ComplaintStatus
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.AppliedFilterBar
import solutions.maham.designsystem.component.AddButtonBar
import solutions.maham.designsystem.component.AttachmentItem
import solutions.maham.designsystem.component.AttachmentViewer
import solutions.maham.designsystem.component.ButtonRow
import solutions.maham.designsystem.component.ButtonRowArrangement
import solutions.maham.designsystem.component.ButtonSize
import solutions.maham.designsystem.component.ConfirmationDialog
import solutions.maham.designsystem.component.DayPickerDialog
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.ExportMenuButton
import solutions.maham.designsystem.component.FilterButton
import solutions.maham.designsystem.component.FilterButtons
import solutions.maham.designsystem.component.FilterDateRow
import solutions.maham.designsystem.component.FilterHeading
import solutions.maham.designsystem.component.KeyActionButton
import solutions.maham.designsystem.component.ListRow
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextButton
import solutions.maham.designsystem.component.OptionPage
import solutions.maham.designsystem.component.PaginatedList
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.SearchField
import solutions.maham.designsystem.component.SectionHeader
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/**
 * "Complaint List" of the company, its roles and a site supervisor: the lines that open each
 * list, with the number of complaints waiting.
 */
@Composable
internal fun ComplaintMenuScreen(viewModel: ComplaintMenuViewModel, onOpenList: (ComplaintListArgs) -> Unit, onBack: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    // The badges are read again each time the menu shows, also on the way back from a list.
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) { viewModel.refresh() }
    MahamScreen(title = stringResource(R.string.complaint_list), onBack = onBack) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        if (!state.canView) {
            AccessDeniedState(onGoBack = onBack, modifier = area)
            return@MahamScreen
        }
        Box(modifier = area.verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
            Column(modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(vertical = Spacing.normal)) {
                SectionHeader(title = stringResource(R.string.complaint_list))
                MahamCard(modifier = Modifier.fillMaxWidth().padding(horizontal = Spacing.normal), contentPadding = PaddingValues(0.dp)) {
                    state.lines.forEach { line ->
                        ListRow(
                            title = stringResource(line.type.menuLabelRes),
                            badgeCount = line.badge,
                            onClick = { onOpenList(line.opens) },
                        )
                    }
                }
            }
        }
    }
}

private val ComplaintType.menuLabelRes: Int
    get() = when (this) {
        ComplaintType.EMPLOYEE -> R.string.employee
        ComplaintType.SITE_MANAGEMENT -> R.string.sites_management
        ComplaintType.SITE_SUPERVISOR -> R.string.site_supervisor
    }

/** What a complaint list leads to. */
internal class ComplaintListLinks(
    val onOpenDetails: (complaintId: String) -> Unit,
    val onOpenForm: (complaintId: String?) -> Unit,
    val onOpenReply: (complaintId: String) -> Unit,
    val onOpenAssign: (complaintId: String, reassign: Boolean) -> Unit,
)

/** "Complaint List": the complaints, with "add" for their writers and the export for the others. */
@Composable
internal fun ComplaintListScreen(viewModel: ComplaintListViewModel, messenger: AppMessenger, links: ComplaintListLinks, onBack: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val formats = rememberComplaintFormats(state.zone)
    var shownFile by remember { mutableStateOf<AttachmentItem?>(null) }
    val viewer = state.viewer

    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                is ComplaintListEvent.OpenDetails -> links.onOpenDetails(event.complaintId)
                is ComplaintListEvent.OpenForm -> links.onOpenForm(event.complaintId)
                is ComplaintListEvent.OpenReply -> links.onOpenReply(event.complaintId)
                is ComplaintListEvent.OpenAssign -> links.onOpenAssign(event.complaintId, event.reassign)
            }
        }
    }

    MahamScreen(
        title = stringResource(R.string.complaint_list),
        onBack = onBack,
        actions = {
            if (state.canExport) ExportMenuButton(isExporting = state.isExporting, onExport = viewModel::export)
        },
        bottomBar = {
            if (viewer.canView && state.spec.canAdd) {
                AddButtonBar(
                    text = stringResource(R.string.add_complaint),
                    onClick = viewModel::add,
                    description = stringResource(R.string.complaints),
                    size = ButtonSize.KEY,
                )
            }
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        if (!viewer.canView) {
            AccessDeniedState(onGoBack = onBack, modifier = area)
            return@MahamScreen
        }
        Column(modifier = area) {
            if (state.showsSearch) {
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
                        label = stringResource(status.labelRes),
                        onClear = viewModel::clearFilter,
                        modifier = Modifier.padding(horizontal = Spacing.normal).padding(top = Spacing.small),
                    )
                }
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
                        title = stringResource(R.string.no_complaint_list_found),
                        message = stringResource(R.string.no_complaint_list_found_desc),
                        icon = painterResource(R.drawable.ic_note),
                    )
                },
            ) { complaint ->
                Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
                    ComplaintListCard(
                        complaint = complaint,
                        state = state,
                        formats = formats,
                        viewModel = viewModel,
                        onOpenFile = { shownFile = it },
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                    )
                }
            }
        }
    }

    state.filterSheet?.let { ComplaintFilterSheetView(it, formats, viewModel) }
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
    shownFile?.let { file ->
        AttachmentViewer(
            item = file,
            onDismiss = { shownFile = null },
            onUnavailable = { messenger.show(uiText(R.string.export_open_unavailable), MessageKind.ERROR) },
        )
    }
}

@Composable
private fun ComplaintListCard(
    complaint: Complaint,
    state: ComplaintListUiState,
    formats: ComplaintFormats,
    viewModel: ComplaintListViewModel,
    onOpenFile: (AttachmentItem) -> Unit,
    modifier: Modifier = Modifier,
) {
    val rights = state.rightsOf(complaint)
    val hasButtons = rights.canApprove || rights.canReply || rights.canManage
    MahamCard(modifier = modifier.fillMaxWidth(), onClick = if (rights.canOpen) ({ viewModel.open(complaint) }) else null) {
        ComplaintCardContent(
            complaint = complaint,
            formats = formats,
            showsAuthor = !state.viewer.isGuard,
            detailed = false,
            assignee = if (state.viewer.seesAssignee) ComplaintAssigneeLabel.of(complaint) else null,
            fileUrl = viewModel::fileUrl,
            onOpenFile = onOpenFile,
            footer = if (hasButtons) {
                {
                    // The key action across the card, the compact ones under it; delete apart from the others.
                    Column(verticalArrangement = Arrangement.spacedBy(Spacing.betweenButtons)) {
                        if (rights.canApprove) {
                            KeyActionButton(
                                text = stringResource(if (rights.reassigns) R.string.reassign else R.string.approve),
                                icon = painterResource(R.drawable.ic_tick),
                                onClick = { viewModel.approve(complaint) },
                            )
                        }
                        if (rights.canManage || rights.canReply) {
                            ButtonRow(arrangement = if (rights.canManage) ButtonRowArrangement.APART else ButtonRowArrangement.END) {
                                if (rights.canManage) {
                                    MahamTextButton(text = stringResource(R.string.delete), onClick = { viewModel.askToDelete(complaint) }, destructive = true)
                                    MahamTextButton(text = stringResource(R.string.update), onClick = { viewModel.edit(complaint) })
                                }
                                if (rights.canReply) MahamTextButton(text = stringResource(R.string.reply), onClick = { viewModel.reply(complaint) })
                            }
                        }
                    }
                }
            } else {
                null
            },
        )
    }
}

private enum class ComplaintFilterPage { FORM, STATUS, SITES }

private enum class ComplaintDateField { FROM, TO }

@Composable
private fun ComplaintFilterSheetView(sheet: ComplaintFilterSheet, formats: ComplaintFormats, viewModel: ComplaintListViewModel) {
    var page by rememberSaveable { mutableStateOf(ComplaintFilterPage.FORM) }
    var pickingDate by rememberSaveable { mutableStateOf<ComplaintDateField?>(null) }
    val draft = sheet.draft
    val all = stringResource(R.string.all)
    MahamBottomSheet(onDismiss = viewModel::dismissFilter, scrollsContent = false) {
        when (page) {
            ComplaintFilterPage.FORM -> Column(
                modifier = Modifier.verticalScroll(rememberScrollState()).padding(horizontal = Spacing.normal),
                verticalArrangement = Arrangement.spacedBy(Spacing.medium),
            ) {
                FilterHeading(subtitle = stringResource(R.string.complaint_list))
                FilterDateRow(
                    from = draft.fromDate?.let(formats::filterDay),
                    to = draft.toDate?.let(formats::filterDay),
                    onPickFrom = { pickingDate = ComplaintDateField.FROM },
                    onPickTo = { pickingDate = ComplaintDateField.TO },
                    onClearFrom = { viewModel.chooseFromDate(null) },
                    onClearTo = { viewModel.chooseToDate(null) },
                )
                PickerField(
                    label = stringResource(R.string.select_status),
                    value = draft.status?.let { stringResource(it.labelRes) } ?: all,
                    onClick = { page = ComplaintFilterPage.STATUS },
                    onClear = if (draft.status != null) ({ viewModel.chooseStatus(null) }) else null,
                )
                if (sheet.showsSite) {
                    PickerField(
                        label = stringResource(R.string.select_site),
                        value = draft.siteLabel ?: all,
                        onClick = { page = ComplaintFilterPage.SITES },
                        onClear = if (draft.siteId != null) ({ viewModel.chooseSite(null) }) else null,
                    )
                }
                FilterButtons(canClear = sheet.canClear, onClear = viewModel::clearFilter, onApply = viewModel::applyFilter)
            }
            ComplaintFilterPage.STATUS -> {
                val labels = ComplaintStatus.entries.associateWith { stringResource(it.labelRes) }
                OptionPage(
                    title = stringResource(R.string.select_status),
                    options = listOf<ComplaintStatus?>(null) + ComplaintStatus.entries,
                    label = { status -> status?.let(labels::getValue) ?: all },
                    isSelected = { it == draft.status },
                    emptyText = stringResource(R.string.no_data_found),
                    searchable = false,
                    onPick = {
                        viewModel.chooseStatus(it)
                        page = ComplaintFilterPage.FORM
                    },
                    onBack = { page = ComplaintFilterPage.FORM },
                )
            }
            ComplaintFilterPage.SITES -> OptionPage(
                title = stringResource(R.string.select_site),
                options = listOf(null) + sheet.sites,
                label = { site -> site?.label ?: all },
                isSelected = { site -> site?.id == draft.siteId },
                emptyText = stringResource(R.string.no_site_available),
                searchable = true,
                onPick = { site ->
                    viewModel.chooseSite(site)
                    page = ComplaintFilterPage.FORM
                },
                onBack = { page = ComplaintFilterPage.FORM },
            )
        }
    }
    when (pickingDate) {
        ComplaintDateField.FROM -> DayPickerDialog(
            selected = draft.fromDate,
            earliest = sheet.earliestDay,
            latest = draft.toDate ?: sheet.latestDay,
            onPick = {
                viewModel.chooseFromDate(it)
                pickingDate = null
            },
            onDismiss = { pickingDate = null },
        )
        ComplaintDateField.TO -> DayPickerDialog(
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
