package solutions.maham.feature.leave

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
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
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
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
import androidx.compose.ui.draw.clip
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import java.time.LocalDate
import solutions.maham.R
import solutions.maham.core.leave.LeaveDraft
import solutions.maham.core.leave.LeaveDuration
import solutions.maham.core.leave.LeaveRangeEntry
import solutions.maham.core.leave.LeaveWorkforce
import solutions.maham.core.leave.NonWorkingReason
import solutions.maham.core.leave.isUnlimited
import solutions.maham.core.leave.leaveRangeEntries
import solutions.maham.core.model.LeaveTypeOption
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.AttachmentItem
import solutions.maham.designsystem.component.AttachmentViewer
import solutions.maham.designsystem.component.DayRangePickerDialog
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.FileField
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.OptionPage
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.component.SegmentedChoice
import solutions.maham.designsystem.component.StatusChip
import solutions.maham.designsystem.component.StatusTone
import solutions.maham.designsystem.component.errorAnchor
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.text.message
import solutions.maham.designsystem.text.uiText
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.complaints.FormSubmitBar
import solutions.maham.platform.rememberFilePicker

/** "Apply Leave" and "Edit leave". */
@Composable
internal fun LeaveFormScreen(viewModel: LeaveFormViewModel, messenger: AppMessenger, onBack: () -> Unit, onSaved: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val formats = rememberLeaveFormats(state.zone)
    var shownFile by remember { mutableStateOf<AttachmentItem?>(null) }
    val cameraLabel = stringResource(R.string.camera_permission_label)
    val picker = rememberFilePicker(
        onPicked = viewModel::onFilesPicked,
        onCameraDenied = { messenger.show(uiText(R.string.permission_denied_description, cameraLabel), MessageKind.ERROR) },
        onUnavailable = { messenger.show(uiText(R.string.export_open_unavailable), MessageKind.ERROR) },
    )
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                LeaveFormEvent.Saved -> onSaved()
            }
        }
    }

    MahamScreen(
        title = stringResource(if (state.isEdit) R.string.edit_leave else R.string.apply_leave),
        onBack = onBack,
        bottomBar = {
            if (state.canOpen && !state.missing) {
                FormSubmitBar(
                    text = stringResource(if (state.isEdit) R.string.update else R.string.apply),
                    enabled = state.canSave,
                    loading = state.isSaving,
                    onClick = viewModel::save,
                    leadingIcon = painterResource(R.drawable.ic_leave),
                    // While the person's leave types are read the button waits, as it does while saving.
                    onIncomplete = (viewModel::showAllErrors).takeIf { !state.facts.typesLoading && !state.peopleLoading },
                )
            }
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        when {
            !state.canOpen -> AccessDeniedState(onGoBack = onBack, modifier = area)
            state.missing -> EmptyState(title = stringResource(R.string.no_data_found), modifier = area)
            else -> Box(modifier = area.verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
                LeaveFormFields(
                    state = state,
                    viewModel = viewModel,
                    formats = formats,
                    onOpenFile = { shownFile = it },
                    onAddFiles = { if (viewModel.canPickFiles()) picker.pickFiles(LeaveDraft.FILE_RULES.mimeTypes) },
                    modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(Spacing.normal),
                )
            }
        }
    }

    state.picker?.let { LeaveFormPickerSheet(it, state, viewModel) }
    if (state.pickingDates) {
        val window = state.check.dateWindow
        DayRangePickerDialog(
            start = state.draft.start?.takeIf { it in window },
            end = state.draft.end?.takeIf { it in window },
            earliest = window.start,
            latest = window.endInclusive,
            onPick = viewModel::chooseDates,
            onDismiss = viewModel::closeDatePicker,
            title = balanceSummary(state.check.selectedType, state),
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
private fun LeaveFormFields(
    state: LeaveFormUiState,
    viewModel: LeaveFormViewModel,
    formats: LeaveFormats,
    onOpenFile: (AttachmentItem) -> Unit,
    onAddFiles: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val draft = state.draft
    val check = state.check
    val forSupervisor = draft.workforce == LeaveWorkforce.SITE_SUPERVISORS
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
        if (check.showsNoPolicyNotice) {
            WarningBox(stringResource(R.string.no_leave_policy_assigned), MaterialTheme.colorScheme.error)
        }
        if (state.showsWorkforce) {
            PickerField(
                label = stringResource(R.string.assignee_type),
                value = stringResource(if (forSupervisor) R.string.site_supervisor else R.string.employee),
                onClick = { viewModel.openPicker(LeaveFormPicker.WORKFORCE) },
                onClear = null,
            )
        }
        if (draft.onBehalf) {
            val label = stringResource(if (forSupervisor) R.string.site_supervisor else R.string.employee)
            if (state.peopleLoading) {
                LoadingField(label)
            } else {
                PickerField(
                    label = label,
                    value = draft.subject?.label,
                    onClick = { viewModel.openPicker(LeaveFormPicker.PERSON) },
                    onClear = null,
                    error = stringResource(R.string.error_extra_input_required).takeIf { state.showsAllErrors && draft.subject == null },
                )
            }
        }
        DateCard(state, formats, onClick = viewModel::pickDates)
        check.scheduleConflict?.let { conflict ->
            val dates = conflict.days.joinToString(", ") { formats.numeric(it) }
            FormNote(stringResource(if (conflict.noActiveSchedule) R.string.no_active_schedule_for_leave_dates else R.string.leave_dates_not_in_schedule, dates))
        }
        check.advanceNotice?.let { rule ->
            FormNote(stringResource(R.string.advance_notice_rule_hint, formatDays(rule.leaveDays), rule.applyBeforeDays))
        }
        LeaveTypeField(state, viewModel)
        if (draft.hasRange) {
            DurationsSection(state, viewModel, formats)
        }
        MahamTextField(
            state = viewModel.note,
            label = stringResource(R.string.note_to_approver),
            placeholder = stringResource(R.string.ex_need_to_attend_a_family_function),
            error = draft.noteError?.takeIf { draft.noteTouched }?.message(draft.noteRule),
            lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 3, maxHeightInLines = 5),
            maxLength = LeaveDraft.NOTE_INPUT_LIMIT,
            readOnly = draft.isReadOnly,
        )
        val existing = draft.existingFiles.mapNotNull { document -> viewModel.fileUrl(document.fileUrl)?.let { AttachmentItem.of(it, document.name) } }
        val picked = draft.newFiles.map { AttachmentItem(location = it.path, name = it.name) }
        val documentsLabel = stringResource(R.string.leave_documents)
        FileField(
            label = if (check.requiresDocument) "$documentsLabel *" else documentsLabel,
            items = existing + picked,
            onOpen = onOpenFile,
            onRemove = if (draft.isReadOnly) {
                null
            } else {
                { item ->
                    draft.newFiles.firstOrNull { it.path == item.location }?.let(viewModel::removeNewFile)
                        ?: draft.existingFiles.firstOrNull { viewModel.fileUrl(it.fileUrl) == item.location }?.let(viewModel::removeExistingFile)
                }
            },
            onAdd = if (draft.isReadOnly) null else onAddFiles,
            canAdd = state.canAddFiles,
            error = stringResource(R.string.please_select_document).takeIf { check.documentMissing },
        )
    }
}

@Composable
private fun LoadingField(label: String) {
    Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
        Text(label, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Box(modifier = Modifier.fillMaxWidth().heightIn(min = 56.dp), contentAlignment = Alignment.Center) {
            CircularProgressIndicator(modifier = Modifier.size(24.dp), strokeWidth = 2.dp)
        }
    }
}

/** A rule the chosen days break, under the field it belongs to. */
@Composable
private fun FormNote(text: String) {
    Text(text, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.error)
}

/** "Select Date": the first and last day and the days they count; it opens the calendar. */
@Composable
private fun DateCard(state: LeaveFormUiState, formats: LeaveFormats, onClick: () -> Unit) {
    val draft = state.draft
    val colors = MaterialTheme.colorScheme
    val missing = state.showsAllErrors && !draft.hasRange
    Column(modifier = errorAnchor(missing), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
        Text(stringResource(R.string.select_date), style = MaterialTheme.typography.labelMedium, color = colors.onSurfaceVariant)
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clip(MaterialTheme.shapes.medium)
                .border(BorderStroke(1.dp, if (missing) colors.error else colors.outline), MaterialTheme.shapes.medium)
                .clickable(enabled = !draft.isReadOnly, role = Role.Button, onClick = onClick)
                .padding(horizontal = Spacing.normal, vertical = Spacing.normal),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            DateEnd(stringResource(R.string.start_date), formats.short(draft.start), Modifier.weight(1f), alignEnd = false)
            if (draft.hasRange) StatusChip(label = dayCount(draft.leaveDays), tone = StatusTone.INFO)
            DateEnd(stringResource(R.string.end_date), formats.short(draft.end), Modifier.weight(1f), alignEnd = true)
        }
        if (missing) {
            Text(
                text = stringResource(R.string.please_select_date),
                modifier = Modifier.padding(start = Spacing.normal),
                style = MaterialTheme.typography.bodySmall,
                color = colors.error,
            )
        }
    }
}

@Composable
private fun DateEnd(label: String, value: String, modifier: Modifier, alignEnd: Boolean) {
    Column(
        modifier = modifier.semantics(mergeDescendants = true) {},
        horizontalAlignment = if (alignEnd) Alignment.End else Alignment.Start,
    ) {
        Text(label, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(value, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
    }
}

/** The leave type with the days left of it, or why none can be chosen. */
@Composable
private fun LeaveTypeField(state: LeaveFormUiState, viewModel: LeaveFormViewModel) {
    val draft = state.draft
    val check = state.check
    val label = stringResource(R.string.leave_type_title)
    if (state.facts.typesLoading) {
        LoadingField(label)
        return
    }
    val selected = check.selectedType
    val error = when {
        check.hasNoBalance -> stringResource(R.string.zero_leave_balance)
        (draft.leaveTypeTouched || state.showsAllErrors) && draft.leaveTypeId == null -> stringResource(R.string.error_extra_input_required)
        else -> null
    }
    Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
        PickerField(
            label = label,
            value = selected?.leaveName ?: draft.leaveTypeLabel,
            onClick = { viewModel.openPicker(LeaveFormPicker.LEAVE_TYPE) },
            onClear = null,
            error = error,
            isOnlyOption = state.hasOnlyLeaveType,
        )
        if (selected != null) {
            val balance = state.facts.balances?.balanceOf(selected.id)
            val available = stringResource(R.string.available)
            val days = stringResource(R.string.days)
            val text = when {
                balance != null -> "$available: ${formatDays(balance.left)} $days"
                selected.isUnlimited -> "$available: $UNLIMITED"
                else -> "$available: ${formatDays(selected.numberOfDaysPerYear)} $days (${typeCategoryLabel(selected).orEmpty()})"
            }
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.xSmall), verticalAlignment = Alignment.CenterVertically) {
                Icon(painterResource(R.drawable.ic_info), contentDescription = null, modifier = Modifier.size(16.dp))
                Text(text, style = MaterialTheme.typography.bodySmall, fontWeight = FontWeight.SemiBold)
            }
        }
    }
}

/** The days of the range: whole days, or each working day's half or whole; the days off as notices. */
@Composable
private fun DurationsSection(state: LeaveFormUiState, viewModel: LeaveFormViewModel, formats: LeaveFormats) {
    val draft = state.draft
    val start = draft.start ?: return
    val end = draft.end ?: return
    val entries = remember(start, end, state.facts.weekOffDays, state.facts.holidays) {
        leaveRangeEntries(start, end, state.facts.weekOffDays, state.facts.holidays)
    }
    Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
        SegmentedChoice(
            options = listOf(false, true),
            selected = draft.custom,
            label = { custom -> stringResource(if (custom) R.string.custom else R.string.full_day) },
            onSelect = viewModel::chooseCustom,
            enabled = !draft.isReadOnly,
        )
        entries.forEach { entry ->
            when (entry) {
                is LeaveRangeEntry.NonWorking -> NonWorkingBanner(entry, formats)
                is LeaveRangeEntry.Working -> if (draft.custom) {
                    DurationRow(
                        day = entry.day,
                        duration = draft.durations[entry.day] ?: LeaveDuration.FULL_DAY,
                        enabled = !draft.isReadOnly,
                        formats = formats,
                        onSelect = { viewModel.chooseDuration(entry.day, it) },
                    )
                }
            }
        }
        Text(
            text = "${stringResource(R.string.you_are_requesting_for).trim()} ${dayCount(draft.leaveDays)} ${stringResource(R.string.leave)}",
            style = MaterialTheme.typography.bodyMedium,
            fontWeight = FontWeight.SemiBold,
        )
        if (state.check.onlyWeekOffs) FormNote(stringResource(R.string.leave_request_includes_non_working_days))
    }
}

@Composable
private fun NonWorkingBanner(entry: LeaveRangeEntry.NonWorking, formats: LeaveFormats) {
    val label = reasonLabel(entry.reason)
    val days = if (entry.start == entry.end) formats.numeric(entry.start) else "${formats.numeric(entry.start)} - ${formats.numeric(entry.end)}"
    val accent = MahamTheme.status.pending
    Text(
        text = "$days $label",
        modifier = Modifier
            .fillMaxWidth()
            .background(accent.copy(alpha = 0.1f), MaterialTheme.shapes.medium)
            .border(BorderStroke(1.dp, accent.copy(alpha = 0.6f)), MaterialTheme.shapes.medium)
            .padding(horizontal = Spacing.medium, vertical = Spacing.normal),
        style = MaterialTheme.typography.bodyMedium,
        fontWeight = FontWeight.SemiBold,
    )
}

/** "Week Off", the holiday's title (or "Holidays"), or both. */
@Composable
private fun reasonLabel(reason: NonWorkingReason): String {
    val holiday = reason.holiday?.let { it.ifBlank { stringResource(R.string.holidays) } }
    val weekOff = stringResource(R.string.week_off)
    return when {
        reason.weekOff && holiday != null -> "$weekOff · $holiday"
        holiday != null -> holiday
        else -> weekOff
    }
}

/** One working day of a custom range and how much of it is taken. */
@Composable
private fun DurationRow(day: LocalDate, duration: LeaveDuration, enabled: Boolean, formats: LeaveFormats, onSelect: (LeaveDuration) -> Unit) {
    var expanded by rememberSaveable { mutableStateOf(false) }
    Box(modifier = Modifier.fillMaxWidth()) {
        PickerField(
            label = formats.numeric(day),
            value = stringResource(duration.labelRes),
            onClick = { if (enabled) expanded = true },
            onClear = null,
        )
        DropdownMenu(expanded = expanded, onDismissRequest = { expanded = false }) {
            listOf(LeaveDuration.FULL_DAY, LeaveDuration.FIRST_HALF, LeaveDuration.SECOND_HALF).forEach { option ->
                DropdownMenuItem(
                    text = { Text(stringResource(option.labelRes)) },
                    onClick = {
                        expanded = false
                        onSelect(option)
                    },
                )
            }
        }
    }
}

/** What the range picker says about the chosen leave type: the days left of it. */
@Composable
private fun balanceSummary(type: LeaveTypeOption?, state: LeaveFormUiState): String? {
    type ?: return null
    val locale = currentLocale
    val days = stringResource(R.string.days)
    val available = stringResource(R.string.available).lowercase(locale)
    val balance = state.facts.balances?.balanceOf(type.id)
    val part = when {
        type.isUnlimited -> UNLIMITED
        balance != null -> "${formatDays(balance.left)} $days $available"
        else -> "${formatDays(type.numberOfDaysPerYear)} $days $available"
    }
    return "${stringResource(R.string.leave_balance)}: $part"
}

private const val UNLIMITED = "∞"

@Composable
private fun LeaveFormPickerSheet(picker: LeaveFormPicker, state: LeaveFormUiState, viewModel: LeaveFormViewModel) {
    val draft = state.draft
    when (picker) {
        LeaveFormPicker.WORKFORCE -> MahamBottomSheet(onDismiss = viewModel::closePicker, scrollsContent = false) {
            val labels = mapOf(
                LeaveWorkforce.EMPLOYEES to stringResource(R.string.employee),
                LeaveWorkforce.SITE_SUPERVISORS to stringResource(R.string.site_supervisor),
            )
            OptionPage(
                title = stringResource(R.string.select_assignee_type),
                options = LeaveWorkforce.entries,
                label = labels::getValue,
                isSelected = { it == draft.workforce },
                emptyText = stringResource(R.string.no_data_found),
                searchable = false,
                onPick = viewModel::chooseWorkforce,
                onBack = viewModel::closePicker,
            )
        }
        LeaveFormPicker.PERSON -> MahamBottomSheet(onDismiss = viewModel::closePicker, scrollsContent = false) {
            val supervisors = draft.workforce == LeaveWorkforce.SITE_SUPERVISORS
            OptionPage(
                title = stringResource(if (supervisors) R.string.site_supervisor_list else R.string.employee_list),
                options = state.people,
                label = { it.label },
                isSelected = { it.id == draft.subject?.id },
                emptyText = stringResource(if (supervisors) R.string.no_site_supervisor_list_found else R.string.no_employees_found),
                searchable = true,
                onPick = viewModel::choosePerson,
                onBack = viewModel::closePicker,
            )
        }
        LeaveFormPicker.LEAVE_TYPE -> LeaveTypeSheet(state, viewModel)
    }
}

/** "Select leave type": each type of the person's policy with what is left of it. */
@Composable
private fun LeaveTypeSheet(state: LeaveFormUiState, viewModel: LeaveFormViewModel) {
    val types = state.facts.types
    MahamBottomSheet(onDismiss = viewModel::closePicker, title = stringResource(R.string.select_leave_type)) {
        Column(
            modifier = Modifier.padding(horizontal = Spacing.normal),
            verticalArrangement = Arrangement.spacedBy(Spacing.small),
        ) {
            if (types.isEmpty()) {
                EmptyState(title = stringResource(R.string.no_leave_types_found), icon = painterResource(R.drawable.ic_leave))
            }
            types.forEach { type ->
                LeaveTypeTile(type, state, selected = type.id == state.draft.leaveTypeId, onClick = { viewModel.chooseLeaveType(type) })
            }
            SecondaryButton(text = stringResource(R.string.cancel), onClick = viewModel::closePicker, modifier = Modifier.fillMaxWidth())
        }
    }
}

@Composable
private fun LeaveTypeTile(type: LeaveTypeOption, state: LeaveFormUiState, selected: Boolean, onClick: () -> Unit) {
    val locale = currentLocale
    val balance = state.facts.balances?.balanceOf(type.id)
    val quota = balance?.quota ?: type.numberOfDaysPerYear
    val used = balance?.used ?: 0.0
    val left = balance?.left ?: type.numberOfDaysPerYear
    val days = stringResource(R.string.days)
    val category = typeCategoryLabel(type)
    MahamCard(
        modifier = Modifier
            .fillMaxWidth()
            .then(if (selected) Modifier.border(BorderStroke(2.dp, MaterialTheme.colorScheme.primary), MaterialTheme.shapes.medium) else Modifier),
        onClick = onClick,
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            Text(type.leaveName.orEmpty(), style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
            if (category != null) Text(category, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            StatusChip(
                label = if (type.isUnlimited) UNLIMITED else "${formatDays(left)} $days ${stringResource(R.string.available).lowercase(locale)}",
                tone = if (selected) StatusTone.SUCCESS else StatusTone.NEUTRAL,
            )
            if (!type.isUnlimited) {
                Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small)) {
                    Text(
                        "${formatDays(used)} $days ${stringResource(R.string.consumed_title).lowercase(locale)}",
                        modifier = Modifier.weight(1f),
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    Text(
                        "${stringResource(R.string.annual_quota)}: ${formatDays(quota)} $days",
                        modifier = Modifier.weight(1f),
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }
        }
    }
}
