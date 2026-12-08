package solutions.maham.feature.leave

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
import androidx.compose.material3.PrimaryTabRow
import androidx.compose.material3.Tab
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.leave.LeaveCardRights
import solutions.maham.core.leave.LeaveCategory
import solutions.maham.core.leave.LeaveDuration
import solutions.maham.core.leave.LeaveStatus
import solutions.maham.core.leave.LeaveStepStatus
import solutions.maham.core.leave.LeaveWorkforce
import solutions.maham.core.leave.companyStep
import solutions.maham.core.leave.firstDay
import solutions.maham.core.leave.isCancelledLeave
import solutions.maham.core.leave.lastDay
import solutions.maham.core.leave.overallStatus
import solutions.maham.core.leave.siteStep
import solutions.maham.core.model.Leave
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.AddButtonBar
import solutions.maham.designsystem.component.AppliedFilterBar
import solutions.maham.designsystem.component.Avatar
import solutions.maham.designsystem.component.ButtonRow
import solutions.maham.designsystem.component.ButtonRowArrangement
import solutions.maham.designsystem.component.ButtonSize
import solutions.maham.designsystem.component.CountBadge
import solutions.maham.designsystem.component.DayPickerDialog
import solutions.maham.designsystem.component.DecisionButtons
import solutions.maham.designsystem.component.DetailRow
import solutions.maham.designsystem.component.EmptyState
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
import solutions.maham.designsystem.component.StackedButtons
import solutions.maham.designsystem.component.TabLabel
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** "Leave List" of the company and its roles, with the employees' and site supervisors' tabs. */
@Composable
internal fun CompanyLeaveScreen(viewModel: LeaveListViewModel, links: LeaveListLinks, onBack: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    LeaveListEvents(viewModel, links)
    MahamScreen(
        title = stringResource(R.string.leave_list),
        onBack = onBack,
        actions = { if (state.canView && state.list.items.isNotEmpty()) ExportMenuButton(state.isExporting, viewModel::export) },
        bottomBar = { if (state.canView && state.canAdd) AddLeaveButton(viewModel::add) },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        if (!state.canView) {
            AccessDeniedState(onGoBack = onBack, modifier = area)
        } else {
            LeaveListContent(state, viewModel, modifier = area)
        }
    }
    LeaveListDialogs(state, viewModel)
}

/**
 * "Leave" of a site supervisor: the leave of the employees on their sites, which they answer
 * for the site and apply for on their behalf, and their own leave.
 */
@Composable
internal fun SupervisorLeaveScreen(
    list: LeaveListViewModel,
    own: OwnLeaveViewModel,
    listLinks: LeaveListLinks,
    ownLinks: OwnLeaveLinks,
    onBack: () -> Unit,
) {
    val state by list.state.collectAsStateWithLifecycle()
    var tab by rememberSaveable { mutableIntStateOf(EMPLOYEE_TAB) }
    LeaveListEvents(list, listLinks)
    val onEmployees = tab == EMPLOYEE_TAB
    MahamScreen(
        title = stringResource(R.string.leave),
        onBack = onBack,
        actions = { if (onEmployees && state.list.items.isNotEmpty()) ExportMenuButton(state.isExporting, list::export) },
        bottomBar = { if (onEmployees && state.canAdd) AddLeaveButton(list::add) },
    ) { padding ->
        Column(modifier = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)) {
            PrimaryTabRow(selectedTabIndex = tab, containerColor = MaterialTheme.colorScheme.surface) {
                BadgedTab(
                    label = "${stringResource(R.string.employee)} ${stringResource(R.string.leave)}",
                    count = state.counts?.pendingLeaveRequests ?: 0,
                    selected = onEmployees,
                    onClick = { tab = EMPLOYEE_TAB },
                )
                BadgedTab(
                    label = "${stringResource(R.string.site_supervisor)} ${stringResource(R.string.leave)}",
                    count = state.counts?.pendingLeaveRequestsSiteSupervisors ?: 0,
                    selected = !onEmployees,
                    onClick = { tab = OWN_TAB },
                )
            }
            if (onEmployees) {
                LeaveListContent(state, list, modifier = Modifier.fillMaxSize())
            } else {
                OwnLeaveContent(viewModel = own, links = ownLinks, modifier = Modifier.fillMaxSize())
            }
        }
    }
    LeaveListDialogs(state, list)
    OwnLeaveDialogs(own)
}

private const val EMPLOYEE_TAB = 0
private const val OWN_TAB = 1

@Composable
private fun LeaveListEvents(viewModel: LeaveListViewModel, links: LeaveListLinks) {
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                is LeaveListEvent.OpenForm -> links.onOpenForm(event)
                is LeaveListEvent.OpenDetails -> links.onOpenLeave(event.leaveId)
            }
        }
    }
}

@Composable
private fun AddLeaveButton(onClick: () -> Unit) {
    AddButtonBar(text = stringResource(R.string.apply_leave), onClick = onClick, size = ButtonSize.KEY)
}

@Composable
internal fun BadgedTab(label: String, count: Int, selected: Boolean, onClick: () -> Unit) {
    Tab(
        selected = selected,
        onClick = onClick,
        text = {
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.xSmall), verticalAlignment = Alignment.CenterVertically) {
                TabLabel(label, Modifier.weight(1f, fill = false))
                CountBadge(count)
            }
        },
    )
}

@Composable
private fun LeaveListContent(state: LeaveListUiState, viewModel: LeaveListViewModel, modifier: Modifier = Modifier) {
    val formats = rememberLeaveFormats(state.zone)
    Column(modifier = modifier) {
        if (state.showsWorkforceTabs) {
            PrimaryTabRow(selectedTabIndex = state.workforce.ordinal, containerColor = MaterialTheme.colorScheme.surface) {
                BadgedTab(
                    label = stringResource(R.string.employees),
                    count = state.counts?.pendingLeaveRequests ?: 0,
                    selected = state.workforce == LeaveWorkforce.EMPLOYEES,
                    onClick = { viewModel.selectWorkforce(LeaveWorkforce.EMPLOYEES) },
                )
                BadgedTab(
                    label = stringResource(R.string.site_supervisors),
                    count = state.counts?.pendingLeaveRequestsSiteSupervisors ?: 0,
                    selected = state.workforce == LeaveWorkforce.SITE_SUPERVISORS,
                    onClick = { viewModel.selectWorkforce(LeaveWorkforce.SITE_SUPERVISORS) },
                )
            }
        }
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
                label = statusWord(status.labelRes),
                onClear = viewModel::clearFilter,
                modifier = Modifier.padding(horizontal = Spacing.normal).padding(top = Spacing.small),
            )
        }
        PaginatedList(
            list = state.list,
            onRefresh = viewModel::refresh,
            onLoadMore = viewModel::loadMore,
            onRetry = viewModel::retry,
            modifier = Modifier.fillMaxSize(),
            key = { leave -> leave.id ?: leave.hashCode() },
            contentPadding = PaddingValues(start = Spacing.normal, end = Spacing.normal, top = Spacing.normal, bottom = 88.dp),
            itemSpacing = Spacing.normal,
            onClearFilters = (viewModel::clearFilterAndSearch).takeIf { state.filter.isApplied || viewModel.search.text.isNotEmpty() },
            empty = {
                EmptyState(
                    title = stringResource(R.string.no_leave_list_found),
                    icon = painterResource(R.drawable.ic_leave),
                )
            },
        ) { leave ->
            Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
                LeaveCard(
                    leave = leave,
                    rights = state.rightsOf(leave),
                    supervisorLeave = state.isSupervisorLeave(leave),
                    formats = formats,
                    avatarUrl = viewModel.avatarUrl(leave.userId?.profileImage),
                    onOpen = { viewModel.open(leave) }.takeIf { state.canOpenDetails },
                    onEdit = { viewModel.edit(leave) },
                    onCancel = { viewModel.askToCancel(leave) },
                    onReject = { viewModel.askToReject(leave) },
                    onApprove = { viewModel.askToApprove(leave) },
                    modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                )
            }
        }
    }
}

@Composable
private fun LeaveListDialogs(state: LeaveListUiState, viewModel: LeaveListViewModel) {
    state.filterSheet?.let { LeaveFilterSheetView(it, rememberLeaveFormats(state.zone), viewModel) }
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
}

/**
 * A leave of the company's or the site supervisor's list: the person, the steps (one badge once
 * cancelled, the company's step alone for a site supervisor), the leave type, site, days, reason
 * and who acted, and the actions the viewer may take.
 */
@Composable
private fun LeaveCard(
    leave: Leave,
    rights: LeaveCardRights,
    supervisorLeave: Boolean,
    formats: LeaveFormats,
    avatarUrl: String?,
    onOpen: (() -> Unit)?,
    onEdit: () -> Unit,
    onCancel: () -> Unit,
    onReject: () -> Unit,
    onApprove: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val status = leave.overallStatus
    val single = leave.firstDay(formats.zone) == leave.lastDay(formats.zone)
    val duration = leave.leaveDate.firstOrNull()?.durationType?.let { LeaveDuration.of(it) }?.takeIf { single }
    MahamCard(modifier = modifier.fillMaxWidth(), onClick = onOpen) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium), verticalAlignment = Alignment.CenterVertically) {
                Avatar(name = null, imageUrl = avatarUrl)
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = leave.userId?.name?.takeIf { it.isNotBlank() } ?: stringResource(R.string.unknown),
                        modifier = Modifier.semantics { heading() },
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                    )
                    leave.userId?.email?.takeIf { it.isNotBlank() }?.let {
                        Text(it, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    }
                }
            }
            when {
                leave.isCancelledLeave -> LeaveStatusChip(LeaveStatus.CANCELLED)
                supervisorLeave -> StepTile(stringResource(R.string.company_status), leave.companyStep ?: LeaveStepStatus.PENDING, Modifier.fillMaxWidth())
                else -> Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small)) {
                    StepTile(stringResource(R.string.site_status), leave.siteStep ?: LeaveStepStatus.PENDING, Modifier.weight(1f))
                    StepTile(stringResource(R.string.company_status), leave.companyStep ?: LeaveStepStatus.PENDING, Modifier.weight(1f))
                }
            }
            Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                DetailRow(stringResource(R.string.leave_type), leaveTypeWithCode(leave))
                leave.siteName?.trim()?.takeIf { it.isNotEmpty() }?.let { DetailRow(stringResource(R.string.site_name), it) }
                DetailRow(stringResource(R.string.date_range), formats.cardRange(leave))
            }
            LeaveFactChips(leave.totalDays, duration?.let { stringResource(it.labelRes) }, leave.attachments.size)
            leave.reason?.trim()?.takeIf { it.isNotEmpty() }?.let { NoteBox("${stringResource(R.string.reason)}: $it", maxLines = 2) }
            ActedBy(leave, status)
            if (rights.hasActions) {
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                Column(verticalArrangement = Arrangement.spacedBy(Spacing.betweenButtons)) {
                    if (rights.canEdit || rights.canCancel) {
                        ButtonRow(arrangement = ButtonRowArrangement.APART) {
                            if (rights.canCancel) MahamTextButton(text = stringResource(R.string.cancel), onClick = onCancel, destructive = true)
                            if (rights.canEdit) MahamTextButton(text = stringResource(R.string.edit), onClick = onEdit)
                        }
                    }
                    if (rights.canDecide) {
                        StackedButtons(modifier = Modifier.fillMaxWidth()) { DecisionButtons(onApprove = onApprove, onReject = onReject) }
                    }
                }
            }
        }
    }
}

/**
 * Why it was rejected, who raised it while it waits (on the company's cards only), and who
 * decided it.
 */
@Composable
internal fun ActedBy(leave: Leave, status: LeaveStatus, showsRaisedBy: Boolean = true) {
    val rejection = (leave.companyRejectionReason ?: leave.rejectionReason)?.trim()
    if (status == LeaveStatus.REJECTED && !rejection.isNullOrEmpty()) {
        NoteBox(stringResource(R.string.reason_rejection, rejection), error = true)
    }
    val appliedBy = leave.appliedBy?.name?.trim()
    if (showsRaisedBy && status == LeaveStatus.PENDING && !appliedBy.isNullOrEmpty()) {
        Text(
            "${stringResource(R.string.leave_request_raised)} · $appliedBy",
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
    }
    val actor = (leave.companyActionBy?.name ?: leave.approvedBy?.name)?.trim()
    if (!actor.isNullOrEmpty() && (status == LeaveStatus.APPROVED || status == LeaveStatus.REJECTED)) {
        Text(
            stringResource(if (status == LeaveStatus.REJECTED) R.string.rejected_by else R.string.approved_by, actor),
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
    }
}

private enum class LeaveFilterPage { FORM, STATUS, CATEGORY }

private enum class LeaveDateField { FROM, TO }

@Composable
private fun LeaveFilterSheetView(sheet: LeaveListFilterSheet, formats: LeaveFormats, viewModel: LeaveListViewModel) {
    var page by rememberSaveable { mutableStateOf(LeaveFilterPage.FORM) }
    var pickingDate by rememberSaveable { mutableStateOf<LeaveDateField?>(null) }
    val draft = sheet.draft
    val all = stringResource(R.string.all)
    val empty = stringResource(R.string.no_data_found)
    MahamBottomSheet(onDismiss = viewModel::dismissFilter, scrollsContent = false) {
        when (page) {
            LeaveFilterPage.FORM -> Column(
                modifier = Modifier.verticalScroll(rememberScrollState()).padding(horizontal = Spacing.normal),
                verticalArrangement = Arrangement.spacedBy(Spacing.medium),
            ) {
                FilterHeading(subtitle = "${stringResource(R.string.leave)} ${stringResource(R.string.filter)}")
                PickerField(
                    label = stringResource(R.string.select_status),
                    value = draft.status?.let { statusWord(it.labelRes) } ?: all,
                    onClick = { page = LeaveFilterPage.STATUS },
                    onClear = null,
                )
                PickerField(
                    label = stringResource(R.string.select_leave_type),
                    value = draft.category?.let { stringResource(it.labelRes) } ?: all,
                    onClick = { page = LeaveFilterPage.CATEGORY },
                    onClear = null,
                )
                FilterDateRow(
                    from = draft.fromDate?.let(formats::filter),
                    to = draft.toDate?.let(formats::filter),
                    onPickFrom = { pickingDate = LeaveDateField.FROM },
                    onPickTo = { pickingDate = LeaveDateField.TO },
                    onClearFrom = { viewModel.chooseFromDate(null) },
                    onClearTo = { viewModel.chooseToDate(null) },
                )
                FilterButtons(canClear = sheet.canClear, onClear = viewModel::clearFilter, onApply = viewModel::applyFilter)
            }
            LeaveFilterPage.STATUS -> {
                val labels = LeaveStatus.entries.associateWith { statusWord(it.labelRes) }
                OptionPage(
                    title = stringResource(R.string.select_status),
                    options = listOf(null) + LeaveStatus.entries,
                    label = { it?.let(labels::getValue) ?: all },
                    isSelected = { it == draft.status },
                    emptyText = empty,
                    searchable = false,
                    onPick = {
                        viewModel.chooseStatus(it)
                        page = LeaveFilterPage.FORM
                    },
                    onBack = { page = LeaveFilterPage.FORM },
                )
            }
            LeaveFilterPage.CATEGORY -> {
                val labels = LeaveCategory.entries.associateWith { stringResource(it.labelRes) }
                OptionPage(
                    title = stringResource(R.string.select_leave_type),
                    options = listOf(null) + LeaveCategory.entries,
                    label = { it?.let(labels::getValue) ?: all },
                    isSelected = { it == draft.category },
                    emptyText = empty,
                    searchable = false,
                    onPick = {
                        viewModel.chooseCategory(it)
                        page = LeaveFilterPage.FORM
                    },
                    onBack = { page = LeaveFilterPage.FORM },
                )
            }
        }
    }
    when (pickingDate) {
        LeaveDateField.FROM -> DayPickerDialog(
            selected = draft.fromDate,
            earliest = sheet.earliestDay,
            latest = draft.toDate ?: sheet.latestDay,
            onPick = {
                viewModel.chooseFromDate(it)
                pickingDate = null
            },
            onDismiss = { pickingDate = null },
            initial = minOf(sheet.today, draft.toDate ?: sheet.latestDay),
        )
        LeaveDateField.TO -> DayPickerDialog(
            selected = draft.toDate,
            earliest = draft.fromDate ?: sheet.earliestDay,
            latest = sheet.latestDay,
            onPick = {
                viewModel.chooseToDate(it)
                pickingDate = null
            },
            onDismiss = { pickingDate = null },
            initial = maxOf(sheet.today, draft.fromDate ?: sheet.earliestDay),
        )
        null -> Unit
    }
}
