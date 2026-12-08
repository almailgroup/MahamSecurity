package solutions.maham.feature.tasks

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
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
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.task.AttachmentRules
import solutions.maham.core.task.TaskChoice
import solutions.maham.core.task.TaskFormMode
import solutions.maham.core.task.TaskPriority
import solutions.maham.core.task.TaskTextRule
import solutions.maham.core.task.TaskType
import solutions.maham.core.task.TaskWorkforce
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.AttachmentItem
import solutions.maham.designsystem.component.AttachmentViewer
import solutions.maham.designsystem.component.BottomActionBar
import solutions.maham.designsystem.component.ButtonSize
import solutions.maham.designsystem.component.CheckboxRow
import solutions.maham.designsystem.component.DayPickerDialog
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.FileField
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.OptionPage
import solutions.maham.designsystem.component.PickSourceSheet
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.errorAnchor
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.message
import solutions.maham.designsystem.text.uiText
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.platform.rememberFilePicker

/** "Add Task" and "Edit Task". */
@Composable
fun TaskFormScreen(viewModel: TaskFormViewModel, messenger: AppMessenger, onBack: () -> Unit, onSaved: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val formats = rememberTaskFormats(state.zone)
    var shownFile by remember { mutableStateOf<AttachmentItem?>(null) }
    val taskWord = stringResource(R.string.task).lowercase()
    val cameraLabel = stringResource(R.string.camera_permission_label)
    val picker = rememberFilePicker(
        onPicked = viewModel::onFilesPicked,
        onCameraDenied = { messenger.show(uiText(R.string.permission_denied_description, cameraLabel), MessageKind.ERROR) },
        onUnavailable = { messenger.show(uiText(R.string.export_open_unavailable), MessageKind.ERROR) },
    )

    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                TaskFormEvent.Saved -> onSaved()
                TaskFormEvent.StartCannotMove -> messenger.show(uiText(R.string.date_not_change_text, taskWord), MessageKind.ERROR)
            }
        }
    }

    val isEdit = state.mode == TaskFormMode.EDIT
    MahamScreen(
        title = stringResource(if (isEdit) R.string.edit_task else R.string.add_task),
        onBack = onBack,
        bottomBar = {
            if (state.canOpen && !state.missing) {
                BottomActionBar {
                    PrimaryButton(
                        text = stringResource(if (isEdit) R.string.update else R.string.create),
                        onClick = viewModel::save,
                        enabled = state.canSave || state.isSaving,
                        loading = state.isSaving,
                        onIncomplete = (viewModel::showAllErrors).takeIf { state.canAskForMissing },
                        leadingIcon = painterResource(R.drawable.ic_tick),
                        size = ButtonSize.KEY,
                    )
                }
            }
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        when {
            !state.canOpen -> AccessDeniedState(onGoBack = onBack, modifier = area)
            state.missing -> EmptyState(title = stringResource(R.string.no_data_found), modifier = area)
            else -> Box(modifier = area.verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
                TaskFormFields(
                    state = state,
                    viewModel = viewModel,
                    formats = formats,
                    onOpenFile = { shownFile = it },
                    modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(Spacing.normal),
                )
            }
        }
    }

    state.picker?.let { TaskFormPickerSheet(it, state, viewModel) }
    state.pickingDate?.let { field ->
        val range = viewModel.dateRange(field)
        val draft = state.draft
        DayPickerDialog(
            selected = if (field == TaskFormDate.START) draft.startDate else draft.endDate,
            earliest = range.start,
            latest = range.endInclusive,
            onPick = { day -> if (field == TaskFormDate.START) viewModel.chooseStartDate(day) else viewModel.chooseEndDate(day) },
            onDismiss = viewModel::closeDatePicker,
            initial = range.start,
        )
    }
    if (state.choosingFileSource) {
        PickSourceSheet(
            onCamera = {
                viewModel.closeFileSource()
                picker.capturePhoto()
            },
            onFiles = {
                viewModel.closeFileSource()
                picker.pickFiles(AttachmentRules.TASK.mimeTypes)
            },
            onDismiss = viewModel::closeFileSource,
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
private fun TaskFormFields(
    state: TaskFormUiState,
    viewModel: TaskFormViewModel,
    formats: TaskFormats,
    onOpenFile: (AttachmentItem) -> Unit,
    modifier: Modifier = Modifier,
) {
    val draft = state.draft
    val forSupervisor = draft.workforce == TaskWorkforce.SITE_SUPERVISORS
    val missing = state.missingChoices
    val chooseOne = stringResource(R.string.error_extra_input_required)
    val chooseDate = stringResource(R.string.please_select_date)
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
        PickerField(
            label = stringResource(R.string.task_type),
            value = draft.type?.let { stringResource(it.labelRes) },
            onClick = { viewModel.openPicker(TaskFormPicker.TYPE) },
            onClear = null,
            error = stringResource(R.string.please_select_task_type).takeIf { TaskChoice.TYPE in missing },
        )
        val titleRule = if (draft.titleTouched) TaskTextRule.TITLE else TaskTextRule.UNTOUCHED
        MahamTextField(
            state = viewModel.title,
            label = stringResource(R.string.title),
            placeholder = stringResource(R.string.task_title_desc),
            error = draft.titleError?.takeIf { draft.titleTouched || state.showsAllErrors }?.message(titleRule),
            maxLength = TaskTextRule.TITLE_INPUT_LIMIT,
        )
        if (state.showsAssigneeType) {
            PickerField(
                label = stringResource(R.string.assignee_type),
                value = stringResource(if (forSupervisor) R.string.site_supervisor else R.string.employee),
                onClick = {},
                onClear = null,
            )
        }
        AssigneeField(state, viewModel)
        if (draft.showsSchedule) ScheduleField(state, viewModel)
        PickerField(
            label = stringResource(R.string.start_date),
            value = draft.startDate?.let(formats::day),
            onClick = viewModel::pickStartDate,
            onClear = null,
            iconRes = R.drawable.ic_calendar,
            error = chooseDate.takeIf { TaskChoice.START_DATE in missing },
        )
        if (draft.showsEndDate) {
            PickerField(
                label = stringResource(R.string.end_date),
                value = draft.endDate?.let(formats::day),
                onClick = viewModel::pickEndDate,
                onClear = null,
                iconRes = R.drawable.ic_calendar,
                error = chooseDate.takeIf { TaskChoice.END_DATE in missing },
            )
        }
        if (draft.showsWeekdays) WeekdaysField(draft.daysOfWeek, viewModel)
        PickerField(
            label = stringResource(R.string.priority),
            value = draft.priority?.let { stringResource(it.labelRes) },
            onClick = { viewModel.openPicker(TaskFormPicker.PRIORITY) },
            onClear = null,
            error = chooseOne.takeIf { TaskChoice.PRIORITY in missing },
        )
        val descriptionRule = if (draft.descriptionTouched) TaskTextRule.DESCRIPTION else TaskTextRule.UNTOUCHED
        MahamTextField(
            state = viewModel.description,
            label = stringResource(R.string.description),
            placeholder = stringResource(R.string.please_enter_task_description),
            error = draft.descriptionError?.takeIf { draft.descriptionTouched || state.showsAllErrors }?.message(descriptionRule),
            lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 3, maxHeightInLines = 5),
            maxLength = TaskTextRule.DESCRIPTION_INPUT_LIMIT,
        )
        val existing = draft.existingFiles.mapNotNull { document ->
            document.fileUrl?.let { path -> viewModel.fileUrl(path)?.let { AttachmentItem.of(it, document.name) } }
        }
        val picked = draft.newFiles.map { AttachmentItem(location = it.path, name = it.name) }
        FileField(
            label = stringResource(R.string.task_documents),
            items = existing + picked,
            onOpen = onOpenFile,
            onRemove = { item ->
                draft.newFiles.firstOrNull { it.path == item.location }?.let(viewModel::removeNewFile)
                    ?: draft.existingFiles.firstOrNull { it.fileUrl != null && viewModel.fileUrl(it.fileUrl.orEmpty()) == item.location }
                        ?.let(viewModel::removeExistingFile)
            },
            onAdd = viewModel::addFiles,
            canAdd = state.canAddFiles,
        )
    }
}

@Composable
private fun AssigneeField(state: TaskFormUiState, viewModel: TaskFormViewModel) {
    val draft = state.draft
    val forSupervisor = draft.workforce == TaskWorkforce.SITE_SUPERVISORS
    val label = stringResource(if (forSupervisor) R.string.site_supervisor else R.string.employee)
    when {
        state.assigneesLoading -> LoadingRow(label)
        state.mode == TaskFormMode.ADD && state.assignees.isEmpty() && draft.assignee == null -> FieldNote(
            label = label,
            note = stringResource(if (forSupervisor) R.string.no_site_supervisor_list_found else R.string.no_employees_found),
        )
        else -> PickerField(
            label = label,
            value = draft.assignee?.label,
            onClick = { viewModel.openPicker(TaskFormPicker.ASSIGNEE) },
            onClear = null,
            error = stringResource(R.string.error_extra_input_required).takeIf { TaskChoice.ASSIGNEE in state.missingChoices },
        )
    }
}

@Composable
private fun ScheduleField(state: TaskFormUiState, viewModel: TaskFormViewModel) {
    val label = stringResource(R.string.schedule)
    when {
        state.schedulesLoading -> LoadingRow(label)
        state.schedules.isEmpty() -> FieldNote(label = label, note = stringResource(R.string.no_schedule_list_found))
        else -> PickerField(
            label = label,
            value = state.draft.schedule?.label,
            onClick = { viewModel.openPicker(TaskFormPicker.SCHEDULE) },
            onClear = null,
            error = stringResource(R.string.error_extra_input_required).takeIf { TaskChoice.SCHEDULE in state.missingChoices },
            isOnlyOption = state.schedules.singleOrNull()?.let { it == state.draft.schedule } == true,
        )
    }
}

@Composable
private fun LoadingRow(label: String) {
    Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
        Text(label, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Box(modifier = Modifier.fillMaxWidth().heightIn(min = 56.dp), contentAlignment = Alignment.Center) {
            CircularProgressIndicator(modifier = Modifier.size(24.dp), strokeWidth = 2.dp)
        }
    }
}

@Composable
private fun FieldNote(label: String, note: String) {
    // The note says why the field cannot be filled, so a tap on the unfinished form scrolls here.
    Column(modifier = errorAnchor(true), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
        Text(label, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(note, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.error)
    }
}

private val WEEKDAYS = listOf(
    0 to R.string.sunday,
    1 to R.string.monday,
    2 to R.string.tuesday,
    3 to R.string.wednesday,
    4 to R.string.thursday,
    5 to R.string.friday,
    6 to R.string.saturday,
)

/** "Repeat On" of a weekly task, with "Select All". */
@Composable
private fun WeekdaysField(selected: Set<Int>, viewModel: TaskFormViewModel) {
    Column {
        Text(stringResource(R.string.repeat_on), style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        CheckboxRow(label = stringResource(R.string.select_all), checked = selected.size == WEEKDAYS.size, onCheckedChange = viewModel::selectAllDays)
        WEEKDAYS.forEach { (day, label) ->
            CheckboxRow(label = stringResource(label), checked = day in selected, onCheckedChange = { viewModel.toggleDay(day) })
        }
        if (selected.isEmpty()) {
            Text(
                stringResource(R.string.task_select_one_day),
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.error,
                modifier = errorAnchor(true),
            )
        }
    }
}

@Composable
private fun TaskFormPickerSheet(picker: TaskFormPicker, state: TaskFormUiState, viewModel: TaskFormViewModel) {
    val draft = state.draft
    MahamBottomSheet(onDismiss = viewModel::closePicker, scrollsContent = false) {
        val empty = stringResource(R.string.no_data_found)
        when (picker) {
            TaskFormPicker.TYPE -> {
                val labels = TaskType.entries.associateWith { stringResource(it.labelRes) }
                OptionPage(
                    title = stringResource(R.string.task_type),
                    options = TaskType.entries,
                    label = labels::getValue,
                    isSelected = { it == draft.type },
                    emptyText = empty,
                    searchable = false,
                    onPick = viewModel::chooseType,
                    onBack = viewModel::closePicker,
                )
            }
            TaskFormPicker.ASSIGNEE -> OptionPage(
                title = stringResource(if (draft.workforce == TaskWorkforce.SITE_SUPERVISORS) R.string.site_supervisor_list else R.string.employee_list_title),
                options = state.assignees,
                label = { it.label },
                isSelected = { it.id == draft.assignee?.id },
                emptyText = stringResource(if (draft.workforce == TaskWorkforce.SITE_SUPERVISORS) R.string.no_site_supervisor_list_found else R.string.no_employees_found),
                searchable = true,
                onPick = viewModel::chooseAssignee,
                onBack = viewModel::closePicker,
            )
            TaskFormPicker.SCHEDULE -> OptionPage(
                title = stringResource(R.string.schedule),
                options = state.schedules,
                label = { it.label ?: "-" },
                isSelected = { it.scheduleId == draft.schedule?.scheduleId },
                emptyText = stringResource(R.string.no_schedule_list_found),
                searchable = false,
                onPick = viewModel::chooseSchedule,
                onBack = viewModel::closePicker,
            )
            TaskFormPicker.PRIORITY -> {
                val labels = TaskPriority.entries.associateWith { stringResource(it.labelRes) }
                OptionPage(
                    title = stringResource(R.string.priority),
                    options = TaskPriority.entries,
                    label = labels::getValue,
                    isSelected = { it == draft.priority },
                    emptyText = empty,
                    searchable = false,
                    onPick = viewModel::choosePriority,
                    onBack = viewModel::closePicker,
                )
            }
        }
    }
}
