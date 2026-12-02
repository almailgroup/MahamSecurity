package solutions.maham.feature.tasks

import android.Manifest
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.InputTransformation
import androidx.compose.foundation.text.input.TextFieldBuffer
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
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
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.task.PenaltyAmountError
import solutions.maham.core.task.PenaltyCommentError
import solutions.maham.core.task.RescheduleError
import solutions.maham.core.task.TaskApprovalFilter
import solutions.maham.core.task.TaskDayAction
import solutions.maham.core.task.TaskDayFilter
import solutions.maham.core.task.TaskDayStatusFilter
import solutions.maham.core.task.TaskPenaltyRules
import solutions.maham.core.task.TaskReschedule
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.AttachmentItem
import solutions.maham.designsystem.component.AttachmentViewer
import solutions.maham.designsystem.component.ConfirmationDialog
import solutions.maham.designsystem.component.DayPickerDialog
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.FilterButton
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextButton
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.OptionPage
import solutions.maham.designsystem.component.PaginatedList
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.text.uiText
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.platform.FusedDeviceLocator

/** "Task Details": the days of one task, with what the reviewer may do with each. */
@Composable
fun TaskDaysScreen(viewModel: TaskDaysViewModel, messenger: AppMessenger, onBack: () -> Unit, onAddTask: (dayId: String) -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val formats = rememberTaskFormats(state.zone)
    var shownFile by remember { mutableStateOf<AttachmentItem?>(null) }
    val askLocation = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { answers ->
        viewModel.onLocationPermission(answers.values.any { it })
    }

    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                is TaskDaysEvent.AddTask -> onAddTask(event.dayId)
                TaskDaysEvent.AskLocationPermission -> askLocation.launch(FusedDeviceLocator.LOCATION_PERMISSIONS)
            }
        }
    }

    MahamScreen(
        title = stringResource(R.string.task_details),
        onBack = onBack,
        actions = {
            if (state.canView) {
                FilterButton(isApplied = state.filter.isApplied, onClick = viewModel::openFilter)
                if (state.list.items.isNotEmpty()) TaskExportButton(isExporting = state.isExporting, onExport = viewModel::export)
            }
        },
    ) { padding ->
        if (!state.canView) {
            AccessDeniedState(onGoBack = onBack, modifier = Modifier.padding(padding))
            return@MahamScreen
        }
        PaginatedList(
            list = state.list,
            onRefresh = viewModel::refresh,
            onLoadMore = viewModel::loadMore,
            onRetry = viewModel::retry,
            modifier = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding),
            key = { day -> day.id ?: day.hashCode() },
            contentPadding = PaddingValues(Spacing.normal),
            itemSpacing = Spacing.normal,
            empty = { EmptyState(title = stringResource(R.string.no_task_details_found), icon = painterResource(R.drawable.ic_task)) },
        ) { day ->
            val actions = state.actionsOf(day)
            Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
                TaskDayCard(
                    day = day,
                    status = state.statusOf(day),
                    approval = state.approvalOf(day),
                    formats = formats,
                    showsHistory = true,
                    attemptIndex = state.attemptOf(day),
                    onSelectAttempt = { viewModel.selectAttempt(day, it) },
                    fileUrl = viewModel::fileUrl,
                    onOpenFile = { shownFile = it },
                    modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                    footer = if (actions.isEmpty()) {
                        null
                    } else {
                        {
                            actions.forEach { action ->
                                MahamTextButton(
                                    text = stringResource(action.labelRes),
                                    onClick = { viewModel.perform(action, day) },
                                    destructive = action.isDestructive,
                                )
                            }
                        }
                    },
                )
            }
        }
    }

    state.filterSheet?.let { TaskDayFilterSheetView(it, formats, viewModel) }
    state.confirmation?.let { DayConfirmationDialog(it, state.isWorking, viewModel) }
    state.reschedule?.let { RescheduleDialog(it, state.isWorking, formats, viewModel) }
    state.penalty?.let { TaskPenaltySheet(it, viewModel) }
    shownFile?.let { file ->
        AttachmentViewer(
            item = file,
            onDismiss = { shownFile = null },
            onUnavailable = { messenger.show(uiText(R.string.export_open_unavailable), MessageKind.ERROR) },
        )
    }
}

private val TaskDayAction.labelRes: Int
    get() = when (this) {
        TaskDayAction.RESCHEDULE -> R.string.reschedule
        TaskDayAction.CANCEL_DAY -> R.string.task_cancel_day
        TaskDayAction.APPLY_PENALTY -> R.string.apply_penalty
        TaskDayAction.ADD_TASK -> R.string.add_task
        TaskDayAction.APPROVE -> R.string.approve
        TaskDayAction.DELETE -> R.string.delete
    }

private val TaskDayAction.isDestructive: Boolean
    get() = this == TaskDayAction.CANCEL_DAY || this == TaskDayAction.APPLY_PENALTY || this == TaskDayAction.DELETE

@Composable
private fun DayConfirmationDialog(confirmation: TaskDayConfirmation, isWorking: Boolean, viewModel: TaskDaysViewModel) {
    when (confirmation) {
        is TaskDayConfirmation.Approve -> ConfirmationDialog(
            title = stringResource(R.string.approve_task_title),
            message = stringResource(R.string.approve_task_confirm),
            confirmLabel = stringResource(R.string.approve),
            onConfirm = viewModel::confirm,
            onDismiss = viewModel::dismissConfirmation,
            confirmLoading = isWorking,
        )
        is TaskDayConfirmation.CancelDay -> ConfirmationDialog(
            title = stringResource(R.string.task_cancel_day),
            message = stringResource(R.string.task_cancel_skipped_confirm),
            confirmLabel = stringResource(R.string.task_cancel_day),
            onConfirm = viewModel::confirm,
            onDismiss = viewModel::dismissConfirmation,
            destructive = true,
            confirmLoading = isWorking,
        )
        is TaskDayConfirmation.Delete -> ConfirmationDialog(
            title = stringResource(R.string.delete),
            message = stringResource(R.string.delete_desc),
            confirmLabel = stringResource(R.string.delete),
            onConfirm = viewModel::confirm,
            onDismiss = viewModel::dismissConfirmation,
            destructive = true,
            confirmLoading = isWorking,
        )
    }
}

/** A reason of 10 to 250 characters and the new day of the task day. */
@Composable
private fun RescheduleDialog(dialog: RescheduleDialogState, isWorking: Boolean, formats: TaskFormats, viewModel: TaskDaysViewModel) {
    var pickingDate by rememberSaveable { mutableStateOf(false) }
    AlertDialog(
        onDismissRequest = { if (!isWorking) viewModel.dismissReschedule() },
        title = { Text("${stringResource(R.string.rescheduled_reason)} *") },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(Spacing.medium),
            ) {
                MahamTextField(
                    state = viewModel.rescheduleReason,
                    label = stringResource(R.string.rescheduled_reason),
                    error = dialog.reasonError?.takeIf { dialog.showsErrors }?.message(),
                    lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 2, maxHeightInLines = 5),
                    maxLength = TaskReschedule.MAX_REASON,
                )
                PickerField(
                    label = stringResource(R.string.select_date),
                    value = dialog.date?.let(formats::day),
                    onClick = { pickingDate = true },
                    onClear = null,
                    iconRes = R.drawable.ic_calendar,
                    error = stringResource(R.string.required).takeIf { dialog.dateMissing },
                )
            }
        },
        confirmButton = {
            MahamTextButton(text = stringResource(R.string.reschedule), onClick = viewModel::submitReschedule, loading = isWorking)
        },
        dismissButton = {
            MahamTextButton(text = stringResource(R.string.cancel), onClick = viewModel::dismissReschedule, enabled = !isWorking)
        },
        shape = MaterialTheme.shapes.large,
        containerColor = MaterialTheme.colorScheme.surfaceContainerLow,
    )
    if (pickingDate) {
        DayPickerDialog(
            selected = dialog.date,
            earliest = dialog.today,
            latest = dialog.latestDay,
            onPick = {
                viewModel.chooseRescheduleDate(it)
                pickingDate = false
            },
            onDismiss = { pickingDate = false },
            initial = dialog.today,
        )
    }
}

@Composable
private fun RescheduleError.message(): String = when (this) {
    RescheduleError.REASON_REQUIRED -> stringResource(R.string.please_enter_rescheduled_reason)
    RescheduleError.REASON_TOO_SHORT -> stringResource(R.string.minimum_minlength_characters_required, 10)
    RescheduleError.REASON_TOO_LONG -> stringResource(R.string.maximum_maxlength_characters_only_allowed, TaskReschedule.MAX_REASON)
    RescheduleError.DATE_REQUIRED -> stringResource(R.string.required)
}

private enum class DayFilterPage { FORM, STATUSES, APPROVALS }

private enum class DayDateField { FROM, TO }

@Composable
private fun TaskDayFilterSheetView(sheet: TaskDayFilterSheet, formats: TaskFormats, viewModel: TaskDaysViewModel) {
    var page by rememberSaveable { mutableStateOf(DayFilterPage.FORM) }
    var pickingDate by rememberSaveable { mutableStateOf<DayDateField?>(null) }
    val draft = sheet.draft
    MahamBottomSheet(onDismiss = viewModel::dismissFilter, scrollsContent = false) {
        when (page) {
            DayFilterPage.FORM -> Column(
                modifier = Modifier.verticalScroll(rememberScrollState()).padding(horizontal = Spacing.normal),
                verticalArrangement = Arrangement.spacedBy(Spacing.medium),
            ) {
                FilterHeading(subtitle = stringResource(R.string.task_details))
                PickerField(
                    label = plainLabel(R.string.status_title),
                    value = stringResource(draft.status.labelRes),
                    onClick = { page = DayFilterPage.STATUSES },
                    onClear = null,
                )
                PickerField(
                    label = stringResource(R.string.approval_status),
                    value = stringResource(draft.approval.labelRes),
                    onClick = { page = DayFilterPage.APPROVALS },
                    onClear = null,
                )
                FilterDateRow(
                    from = draft.fromDate?.let(formats::day),
                    to = draft.toDate?.let(formats::day),
                    onPickFrom = { pickingDate = DayDateField.FROM },
                    onPickTo = { pickingDate = DayDateField.TO },
                    onClearFrom = { viewModel.chooseFromDate(null) },
                    onClearTo = { viewModel.chooseToDate(null) },
                )
                FilterButtons(canClear = sheet.canClear, onClear = viewModel::clearFilter, onApply = viewModel::applyFilter)
            }
            DayFilterPage.STATUSES -> {
                val labels = TaskDayStatusFilter.entries.associateWith { stringResource(it.labelRes) }
                OptionPage(
                    title = plainLabel(R.string.status_title),
                    options = TaskDayStatusFilter.entries,
                    label = labels::getValue,
                    isSelected = { it == draft.status },
                    emptyText = stringResource(R.string.no_data_found),
                    searchable = false,
                    onPick = {
                        viewModel.chooseStatus(it)
                        page = DayFilterPage.FORM
                    },
                    onBack = { page = DayFilterPage.FORM },
                )
            }
            DayFilterPage.APPROVALS -> {
                val labels = TaskApprovalFilter.entries.associateWith { stringResource(it.labelRes) }
                OptionPage(
                    title = stringResource(R.string.approval_status),
                    options = TaskApprovalFilter.entries,
                    label = labels::getValue,
                    isSelected = { it == draft.approval },
                    emptyText = stringResource(R.string.no_data_found),
                    searchable = false,
                    onPick = {
                        viewModel.chooseApproval(it)
                        page = DayFilterPage.FORM
                    },
                    onBack = { page = DayFilterPage.FORM },
                )
            }
        }
    }
    when (pickingDate) {
        DayDateField.FROM -> DayPickerDialog(
            selected = draft.fromDate,
            earliest = TaskDayFilter.EARLIEST,
            latest = draft.toDate ?: sheet.today,
            onPick = {
                viewModel.chooseFromDate(it)
                pickingDate = null
            },
            onDismiss = { pickingDate = null },
        )
        DayDateField.TO -> DayPickerDialog(
            selected = draft.toDate,
            earliest = draft.fromDate ?: TaskDayFilter.EARLIEST,
            latest = sheet.today,
            onPick = {
                viewModel.chooseToDate(it)
                pickingDate = null
            },
            onDismiss = { pickingDate = null },
        )
        null -> Unit
    }
}

private val TaskDayStatusFilter.labelRes: Int
    get() = when (this) {
        TaskDayStatusFilter.ALL -> R.string.all
        TaskDayStatusFilter.INCOMPLETE -> R.string.incomplete
        else -> requireNotNull(status).labelRes
    }

private val TaskApprovalFilter.labelRes: Int
    get() = when (this) {
        TaskApprovalFilter.ALL -> R.string.all
        TaskApprovalFilter.PENDING -> R.string.pending
        TaskApprovalFilter.APPROVED -> R.string.approved
    }

private enum class PenaltyPage { FORM, OPTIONS }

/** Lets only what the amount field accepts be typed: digits, one point, two decimals. */
private object AmountInput : InputTransformation {
    override fun TextFieldBuffer.transformInput() {
        if (!TaskPenaltyRules.acceptsAmountInput(asCharSequence().toString())) revertAllChanges()
    }
}

/** "Add Penalty" for an incomplete employee's day: the option, the amount and a comment. */
@Composable
private fun TaskPenaltySheet(sheet: TaskPenaltySheetState, viewModel: TaskDaysViewModel) {
    var page by rememberSaveable { mutableStateOf(PenaltyPage.FORM) }
    val language = currentLocale.language
    val optionLabel: (solutions.maham.core.model.PenaltyOption) -> String = { option ->
        val name = option.displayName(language).ifEmpty { "-" }
        option.amount?.let { "$name (${TaskPenaltyRules.formatAmount(it)})" } ?: name
    }
    MahamBottomSheet(onDismiss = viewModel::dismissPenalty, scrollsContent = false) {
        when (page) {
            PenaltyPage.FORM -> Column(
                modifier = Modifier.verticalScroll(rememberScrollState()).padding(horizontal = Spacing.normal),
                verticalArrangement = Arrangement.spacedBy(Spacing.medium),
            ) {
                Text(stringResource(R.string.add_penalty), style = MaterialTheme.typography.titleLarge)
                PenaltyLocation(sheet)
                PickerField(
                    label = "${stringResource(R.string.select_employee)} *",
                    value = sheet.employeeName,
                    onClick = {},
                    onClear = null,
                )
                PickerField(
                    label = "${stringResource(R.string.penalty_option)} *",
                    value = sheet.option?.let(optionLabel),
                    onClick = { page = PenaltyPage.OPTIONS },
                    onClear = null,
                    error = stringResource(R.string.penalty_please_select_option).takeIf { sheet.showsErrors && sheet.option == null },
                )
                MahamTextField(
                    state = viewModel.penaltyAmount,
                    label = "${stringResource(R.string.penalty_amount_label)} *",
                    error = TaskPenaltyRules.amountError(viewModel.penaltyAmount.text.toString()).takeIf { sheet.showsErrors }?.message(),
                    inputTransformation = AmountInput,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                )
                MahamTextField(
                    state = viewModel.penaltyComments,
                    label = "${stringResource(R.string.penalty_comments)} *",
                    error = TaskPenaltyRules.commentError(viewModel.penaltyComments.text.toString()).takeIf { sheet.showsErrors }?.message(),
                    lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 3, maxHeightInLines = 4),
                )
                PrimaryButton(
                    text = stringResource(R.string.submit),
                    onClick = viewModel::submitPenalty,
                    loading = sheet.isSaving,
                    modifier = Modifier.fillMaxWidth(),
                )
            }
            PenaltyPage.OPTIONS -> if (sheet.optionsLoading) {
                Box(modifier = Modifier.fillMaxWidth().padding(Spacing.xLarge), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator()
                }
            } else {
                OptionPage(
                    title = stringResource(R.string.penalty_option),
                    options = sheet.options,
                    label = optionLabel,
                    isSelected = { it.id == sheet.option?.id },
                    emptyText = stringResource(R.string.no_data_found),
                    searchable = true,
                    onPick = {
                        viewModel.choosePenaltyOption(it)
                        page = PenaltyPage.FORM
                    },
                    onBack = { page = PenaltyPage.FORM },
                )
            }
        }
    }
}

@Composable
private fun PenaltyLocation(sheet: TaskPenaltySheetState) {
    when (sheet.location) {
        LocationPhase.NOT_NEEDED, LocationPhase.NEEDS_PERMISSION -> Unit
        LocationPhase.LOCATING -> Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small), verticalAlignment = Alignment.CenterVertically) {
            CircularProgressIndicator(modifier = Modifier.size(18.dp), strokeWidth = 2.dp)
            Text(stringResource(R.string.attendance_locating), style = MaterialTheme.typography.bodySmall)
        }
        LocationPhase.DENIED -> Text(
            text = stringResource(R.string.incident_report_location_warning),
            modifier = Modifier
                .fillMaxWidth()
                .padding(vertical = Spacing.xSmall),
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.error,
        )
        LocationPhase.FOUND, LocationPhase.UNAVAILABLE -> {
            val address = sheet.address
            if (!address.isNullOrBlank()) {
                Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                    Text(stringResource(R.string.location_information), style = MaterialTheme.typography.labelMedium)
                    Text(address, style = MaterialTheme.typography.bodyMedium)
                }
            }
        }
    }
}

@Composable
private fun PenaltyAmountError.message(): String = when (this) {
    PenaltyAmountError.REQUIRED -> stringResource(R.string.penalty_please_enter_amount)
    PenaltyAmountError.INVALID -> stringResource(R.string.penalty_enter_valid_amount)
    PenaltyAmountError.OUT_OF_RANGE -> stringResource(R.string.task_penalty_amount_range)
}

@Composable
private fun PenaltyCommentError.message(): String = when (this) {
    PenaltyCommentError.REQUIRED -> stringResource(R.string.penalty_please_enter_comments)
    PenaltyCommentError.TOO_SHORT -> stringResource(R.string.penalty_comments_min_length)
}

/** Offers a list as an Excel or a PDF file; while one is being downloaded, shows that instead. */
@Composable
internal fun TaskExportButton(isExporting: Boolean, onExport: (ExportFormat) -> Unit) {
    if (isExporting) {
        val downloading = stringResource(R.string.loading)
        Box(modifier = Modifier.size(Sizes.touchTarget).semantics { contentDescription = downloading }, contentAlignment = Alignment.Center) {
            CircularProgressIndicator(modifier = Modifier.size(20.dp), strokeWidth = 2.dp)
        }
        return
    }
    var expanded by rememberSaveable { mutableStateOf(false) }
    Box {
        IconButton(onClick = { expanded = true }) {
            Icon(painterResource(R.drawable.ic_download), contentDescription = stringResource(R.string.download))
        }
        DropdownMenu(expanded = expanded, onDismissRequest = { expanded = false }) {
            ExportFormat.entries.forEach { format ->
                DropdownMenuItem(
                    text = { Text(stringResource(if (format == ExportFormat.EXCEL) R.string.export_format_excel else R.string.export_format_pdf)) },
                    onClick = {
                        expanded = false
                        onExport(format)
                    },
                )
            }
        }
    }
}
