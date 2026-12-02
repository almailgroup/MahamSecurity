package solutions.maham.feature.tasks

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
import androidx.compose.material3.BadgedBox
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.PrimaryTabRow
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Tab
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.model.Task
import solutions.maham.core.task.TaskActiveStatus
import solutions.maham.core.task.TaskCardRights
import solutions.maham.core.task.TaskScheduleLine
import solutions.maham.core.task.TaskType
import solutions.maham.core.task.TaskWorkforce
import solutions.maham.core.task.isSiteAssignee
import solutions.maham.core.task.taskPriority
import solutions.maham.core.task.taskType
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.AttachmentItem
import solutions.maham.designsystem.component.AttachmentTiles
import solutions.maham.designsystem.component.AttachmentViewer
import solutions.maham.designsystem.component.ConfirmationDialog
import solutions.maham.designsystem.component.CountBadge
import solutions.maham.designsystem.component.DayPickerDialog
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.ExportMenuButton
import solutions.maham.designsystem.component.FilterButton
import solutions.maham.designsystem.component.FilterButtons
import solutions.maham.designsystem.component.FilterDateRow
import solutions.maham.designsystem.component.FilterHeading
import solutions.maham.designsystem.component.FlowButtons
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextButton
import solutions.maham.designsystem.component.OptionPage
import solutions.maham.designsystem.component.PaginatedList
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.SearchField
import solutions.maham.designsystem.component.StatusChip
import solutions.maham.designsystem.component.StatusTone
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** What the list of tasks leads to. */
internal class TaskListLinks(
    val onOpenForm: (TaskListEvent.OpenForm) -> Unit,
    val onOpenDays: (taskId: String) -> Unit,
    val onOpenAssignedDay: (dayId: String) -> Unit,
)

/**
 * "Task List". The company and its roles switch between employees' and site supervisors'
 * tasks; a site supervisor has the "Site" tab of their own task days and the "Employee" tab of
 * the tasks they manage.
 *
 * @param assigned the site supervisor's own days, for the "Site" tab.
 */
@Composable
internal fun TaskListScreen(
    viewModel: TaskListViewModel,
    assigned: AssignedTasksViewModel,
    messenger: AppMessenger,
    links: TaskListLinks,
    onBack: () -> Unit,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val formats = rememberTaskFormats(state.zone)
    var tab by rememberSaveable { mutableIntStateOf(SITE_TAB) }
    var shownFile by remember { mutableStateOf<AttachmentItem?>(null) }
    val onTasksTab = !state.isSiteSupervisor || tab == EMPLOYEE_TAB

    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                is TaskListEvent.OpenForm -> links.onOpenForm(event)
                is TaskListEvent.OpenDays -> links.onOpenDays(event.taskId)
            }
        }
    }
    if (state.isSiteSupervisor) {
        LaunchedEffect(assigned) { assigned.refresh() }
    }

    MahamScreen(
        title = stringResource(R.string.task_list),
        onBack = onBack,
        actions = {
            if (state.canView && onTasksTab && state.list.items.isNotEmpty()) {
                ExportMenuButton(isExporting = state.isExporting, onExport = viewModel::export)
            }
        },
        floatingActionButton = {
            if (state.canView && state.canAdd && onTasksTab) {
                FloatingActionButton(onClick = viewModel::add) {
                    Icon(painterResource(R.drawable.ic_add), contentDescription = stringResource(R.string.add_task))
                }
            }
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        if (!state.canView) {
            AccessDeniedState(onGoBack = onBack, modifier = area)
            return@MahamScreen
        }
        Column(modifier = area) {
            if (state.isSiteSupervisor) {
                PrimaryTabRow(selectedTabIndex = tab, containerColor = MaterialTheme.colorScheme.surface) {
                    TabWithBadge(stringResource(R.string.site), state.counts?.pendingSiteTasks ?: 0, tab == SITE_TAB) { tab = SITE_TAB }
                    TabWithBadge(stringResource(R.string.employee), state.counts?.pendingEmployeeTasks ?: 0, tab == EMPLOYEE_TAB) { tab = EMPLOYEE_TAB }
                }
            } else if (state.showsWorkforceTabs) {
                WorkforceSwitch(selected = state.workforce, onSelect = viewModel::selectWorkforce)
            }
            if (onTasksTab) {
                TasksContent(state, viewModel, formats, onOpenFile = { shownFile = it })
            } else {
                AssignedTasksContent(viewModel = assigned, onOpenDay = links.onOpenAssignedDay, searchable = true, modifier = Modifier.fillMaxSize())
            }
        }
    }

    state.filterSheet?.let { TaskListFilterSheetView(it, formats, viewModel) }
    state.deleting?.let {
        ConfirmationDialog(
            title = stringResource(R.string.delete),
            message = stringResource(R.string.delete_desc),
            confirmLabel = stringResource(R.string.delete),
            onConfirm = viewModel::confirmDelete,
            onDismiss = viewModel::dismissDelete,
            destructive = true,
            confirmLoading = state.isWorking,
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

private const val SITE_TAB = 0
private const val EMPLOYEE_TAB = 1

@Composable
private fun TabWithBadge(label: String, count: Int, selected: Boolean, onClick: () -> Unit) {
    Tab(
        selected = selected,
        onClick = onClick,
        text = {
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.xSmall), verticalAlignment = Alignment.CenterVertically) {
                Text(label, maxLines = 1, overflow = TextOverflow.Ellipsis)
                CountBadge(count)
            }
        },
    )
}

@Composable
private fun WorkforceSwitch(selected: TaskWorkforce, onSelect: (TaskWorkforce) -> Unit) {
    SingleChoiceSegmentedButtonRow(
        modifier = Modifier.fillMaxWidth().padding(horizontal = Spacing.normal).padding(top = Spacing.small),
    ) {
        TaskWorkforce.entries.forEachIndexed { index, workforce ->
            SegmentedButton(
                selected = selected == workforce,
                onClick = { onSelect(workforce) },
                shape = SegmentedButtonDefaults.itemShape(index = index, count = TaskWorkforce.entries.size),
            ) {
                Text(
                    text = stringResource(if (workforce == TaskWorkforce.EMPLOYEES) R.string.employees else R.string.site_supervisors),
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
    }
}

@Composable
private fun TasksContent(state: TaskListUiState, viewModel: TaskListViewModel, formats: TaskFormats, onOpenFile: (AttachmentItem) -> Unit) {
    Column(modifier = Modifier.fillMaxSize()) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(horizontal = Spacing.normal).padding(top = Spacing.small),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            SearchField(state = viewModel.search, modifier = Modifier.weight(1f))
            FilterButton(isApplied = state.filter.isApplied, onClick = viewModel::openFilter)
        }
        PaginatedList(
            list = state.list,
            onRefresh = viewModel::refresh,
            onLoadMore = viewModel::loadMore,
            onRetry = viewModel::retry,
            modifier = Modifier.fillMaxSize(),
            key = { task -> task.id ?: task.hashCode() },
            contentPadding = PaddingValues(start = Spacing.normal, end = Spacing.normal, top = Spacing.normal, bottom = 88.dp),
            itemSpacing = Spacing.normal,
            empty = {
                EmptyState(
                    title = stringResource(R.string.no_task_list_found),
                    message = stringResource(R.string.add_task_desc).takeIf { state.canAdd },
                    icon = painterResource(R.drawable.ic_task),
                )
            },
        ) { task ->
            Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
                TaskCard(
                    task = task,
                    rights = state.rightsOf(task),
                    schedule = state.scheduleOf(task),
                    formats = formats,
                    fileUrl = viewModel::fileUrl,
                    onOpenFile = onOpenFile,
                    onOpenDays = { viewModel.openDays(task) },
                    onEdit = { viewModel.edit(task) },
                    onDelete = { viewModel.askToDelete(task) },
                    modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                )
            }
        }
    }
}

/** A task of the list: who it is for, its type, priority and state, its days, schedule and files. */
@Composable
private fun TaskCard(
    task: Task,
    rights: TaskCardRights,
    schedule: TaskScheduleLine?,
    formats: TaskFormats,
    fileUrl: (String) -> String?,
    onOpenFile: (AttachmentItem) -> Unit,
    onOpenDays: () -> Unit,
    onEdit: () -> Unit,
    onDelete: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val assignee = task.assignee
    val inactiveAssignee = assignee != null && assignee.isActive != TaskActiveStatus.ACTIVE.value
    val scheduleDeleted = task.scheduleObj?.isDeleted == 1
    MahamCard(modifier = modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small)) {
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
                    TaskHeading(task.title, assignee?.name, task.isSiteAssignee)
                    TaskBadges(task.taskType, task.taskPriority) {
                        TaskActiveStatus.of(task.status)?.let { active ->
                            StatusChip(
                                label = stringResource(if (active == TaskActiveStatus.ACTIVE) R.string.active else R.string.inactive),
                                tone = if (active == TaskActiveStatus.ACTIVE) StatusTone.SUCCESS else StatusTone.DANGER,
                            )
                        }
                    }
                }
                if (rights.canOpenDays) {
                    IconButton(onClick = onOpenDays) {
                        BadgedBox(badge = { CountBadge(rights.pendingApprovals) }) {
                            Icon(painterResource(R.drawable.ic_info), contentDescription = stringResource(R.string.task_details))
                        }
                    }
                }
            }
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            TaskDateRange(formats.day(task.startDate), formats.day(task.endDate))
            if (schedule != null || scheduleDeleted || inactiveAssignee) {
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                if (schedule != null) LabelledValue(stringResource(R.string.schedule), scheduleText(schedule, formats))
                if (scheduleDeleted || inactiveAssignee) {
                    Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small)) {
                        if (scheduleDeleted) {
                            StatusChip(label = "${stringResource(R.string.delete)} ${stringResource(R.string.schedule)}", tone = StatusTone.DANGER)
                        }
                        if (inactiveAssignee) StatusChip(label = stringResource(R.string.inactive_employee), tone = StatusTone.DANGER)
                    }
                }
            }
            val documents = task.documents.mapNotNull { document ->
                document.fileUrl?.let(fileUrl)?.let { AttachmentItem.of(it, document.name) }
            }
            if (documents.isNotEmpty()) {
                Text(stringResource(R.string.documents), style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                AttachmentTiles(items = documents, onOpen = onOpenFile)
            }
            if (rights.canEdit || rights.canDelete) {
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                FlowButtons {
                    if (rights.canDelete) MahamTextButton(text = stringResource(R.string.delete), onClick = onDelete, destructive = true)
                    if (rights.canEdit) MahamTextButton(text = stringResource(R.string.edit), onClick = onEdit)
                }
            }
        }
    }
}

@Composable
private fun scheduleText(schedule: TaskScheduleLine, formats: TaskFormats): String {
    val from = schedule.from
    val to = schedule.to
    if (from == null || to == null) return schedule.fallback.orEmpty()
    val range = stringResource(R.string.time_range, formats.day(from), formats.day(to))
    return schedule.site?.let { "$it | $range" } ?: range
}

private enum class TaskFilterPage { FORM, TYPES, SITES, EMPLOYEES, ACTIVE, APPROVAL }

private enum class TaskDateField { FROM, TO }

@Composable
private fun TaskListFilterSheetView(sheet: TaskListFilterSheet, formats: TaskFormats, viewModel: TaskListViewModel) {
    var page by rememberSaveable { mutableStateOf(TaskFilterPage.FORM) }
    var pickingDate by rememberSaveable { mutableStateOf<TaskDateField?>(null) }
    val draft = sheet.draft
    val all = stringResource(R.string.all)
    val empty = stringResource(R.string.no_data_found)
    MahamBottomSheet(onDismiss = viewModel::dismissFilter, scrollsContent = false) {
        when (page) {
            TaskFilterPage.FORM -> Column(
                modifier = Modifier.verticalScroll(rememberScrollState()).padding(horizontal = Spacing.normal),
                verticalArrangement = Arrangement.spacedBy(Spacing.medium),
            ) {
                FilterHeading(subtitle = "${stringResource(R.string.employee)} ${stringResource(R.string.tasks_title)}")
                PickerField(
                    label = stringResource(R.string.task_type),
                    value = draft.type?.let { stringResource(it.labelRes) } ?: all,
                    onClick = { page = TaskFilterPage.TYPES },
                    onClear = null,
                )
                if (sheet.showsSite) {
                    PickerField(
                        label = stringResource(R.string.select_site),
                        value = draft.site?.label,
                        onClick = { page = TaskFilterPage.SITES },
                        onClear = { viewModel.chooseSite(null) },
                    )
                }
                if (sheet.showsEmployee) {
                    PickerField(
                        label = stringResource(R.string.select_employee),
                        value = draft.employee?.label,
                        onClick = { page = TaskFilterPage.EMPLOYEES },
                        onClear = { viewModel.chooseEmployee(null) },
                    )
                }
                PickerField(
                    label = stringResource(R.string.status),
                    value = draft.active?.let { stringResource(if (it == TaskActiveStatus.ACTIVE) R.string.active else R.string.inactive) } ?: all,
                    onClick = { page = TaskFilterPage.ACTIVE },
                    onClear = null,
                )
                PickerField(
                    label = stringResource(R.string.approval_status),
                    value = if (draft.awaitingApproval) stringResource(R.string.pending) else all,
                    onClick = { page = TaskFilterPage.APPROVAL },
                    onClear = null,
                )
                FilterDateRow(
                    from = draft.fromDate?.let(formats::day),
                    to = draft.toDate?.let(formats::day),
                    onPickFrom = { pickingDate = TaskDateField.FROM },
                    onPickTo = { pickingDate = TaskDateField.TO },
                    onClearFrom = { viewModel.chooseFromDate(null) },
                    onClearTo = { viewModel.chooseToDate(null) },
                )
                FilterButtons(canClear = sheet.canClear, onClear = viewModel::clearFilter, onApply = viewModel::applyFilter)
            }
            TaskFilterPage.TYPES -> {
                val labels = TaskType.entries.associateWith { stringResource(it.labelRes) }
                OptionPage(
                    title = stringResource(R.string.task_type),
                    options = listOf(null) + TaskType.entries,
                    label = { it?.let(labels::getValue) ?: all },
                    isSelected = { it == draft.type },
                    emptyText = empty,
                    searchable = false,
                    onPick = {
                        viewModel.chooseType(it)
                        page = TaskFilterPage.FORM
                    },
                    onBack = { page = TaskFilterPage.FORM },
                )
            }
            TaskFilterPage.SITES -> OptionPage(
                title = stringResource(R.string.select_site),
                options = sheet.sites,
                label = { it.label },
                isSelected = { it.id == draft.site?.id },
                emptyText = stringResource(R.string.no_site_available),
                searchable = true,
                onPick = {
                    viewModel.chooseSite(it)
                    page = TaskFilterPage.FORM
                },
                onBack = { page = TaskFilterPage.FORM },
            )
            TaskFilterPage.EMPLOYEES -> OptionPage(
                title = stringResource(R.string.select_employee),
                options = sheet.employees,
                label = { it.label },
                isSelected = { it.id == draft.employee?.id },
                emptyText = stringResource(R.string.no_employee_available),
                searchable = true,
                onPick = {
                    viewModel.chooseEmployee(it)
                    page = TaskFilterPage.FORM
                },
                onBack = { page = TaskFilterPage.FORM },
            )
            TaskFilterPage.ACTIVE -> {
                val active = stringResource(R.string.active)
                val inactive = stringResource(R.string.inactive)
                OptionPage(
                    title = stringResource(R.string.status),
                    options = listOf(null, TaskActiveStatus.ACTIVE, TaskActiveStatus.INACTIVE),
                    label = { option -> when (option) { null -> all; TaskActiveStatus.ACTIVE -> active; TaskActiveStatus.INACTIVE -> inactive } },
                    isSelected = { it == draft.active },
                    emptyText = empty,
                    searchable = false,
                    onPick = {
                        viewModel.chooseActive(it)
                        page = TaskFilterPage.FORM
                    },
                    onBack = { page = TaskFilterPage.FORM },
                )
            }
            TaskFilterPage.APPROVAL -> {
                val pending = stringResource(R.string.pending)
                OptionPage(
                    title = stringResource(R.string.approval_status),
                    options = listOf(false, true),
                    label = { if (it) pending else all },
                    isSelected = { it == draft.awaitingApproval },
                    emptyText = empty,
                    searchable = false,
                    onPick = {
                        viewModel.chooseAwaitingApproval(it)
                        page = TaskFilterPage.FORM
                    },
                    onBack = { page = TaskFilterPage.FORM },
                )
            }
        }
    }
    when (pickingDate) {
        TaskDateField.FROM -> DayPickerDialog(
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
        TaskDateField.TO -> DayPickerDialog(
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
