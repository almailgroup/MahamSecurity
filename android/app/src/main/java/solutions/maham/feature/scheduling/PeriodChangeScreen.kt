package solutions.maham.feature.scheduling

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.repository.Workforce
import solutions.maham.core.scheduling.PeriodChangeField
import solutions.maham.core.scheduling.ShiftPickMode
import solutions.maham.core.shifting.ShiftHoursText
import solutions.maham.core.shifting.ShiftName
import solutions.maham.core.shifting.ShiftTime
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.ClockPickerDialog
import solutions.maham.designsystem.component.DayPickerDialog
import solutions.maham.designsystem.component.ErrorState
import solutions.maham.designsystem.component.LoadingState
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.OptionPage
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.SegmentedChoice
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.complaints.FormSubmitBar
import solutions.maham.feature.employees.LockedField
import solutions.maham.feature.shifting.FieldHint
import solutions.maham.feature.shifting.labelRes

/** "Change Period". */
@Composable
internal fun PeriodChangeScreen(viewModel: PeriodChangeViewModel, onBack: () -> Unit, onDone: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val done by rememberUpdatedState(onDone)
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                PeriodChangeEvent.Done -> done()
            }
        }
    }
    MahamScreen(
        title = stringResource(R.string.change_period),
        onBack = onBack,
        bottomBar = {
            if (state.canUse && !state.loading && state.loadError == null) {
                FormSubmitBar(
                    text = stringResource(R.string.submit),
                    enabled = state.canSubmit && state.isComplete,
                    loading = state.isSubmitting,
                    onClick = viewModel::submit,
                    onIncomplete = (viewModel::showAllErrors).takeIf { state.canSubmit },
                )
            }
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        val error = state.loadError
        when {
            !state.canUse -> AccessDeniedState(onGoBack = onBack, modifier = area)
            state.loading -> LoadingState(modifier = area)
            error != null -> ErrorState(error = error, onRetry = viewModel::load, modifier = area)
            else -> Box(modifier = area.verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
                PeriodFields(
                    state = state,
                    viewModel = viewModel,
                    modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(Spacing.normal),
                )
            }
        }
    }
    state.picker?.let { PeriodPickerSheet(it, state, viewModel) }
    state.pickingDay?.let { field ->
        val range = if (field == ScheduleDayField.FROM) state.fromRange else state.toRange
        DayPickerDialog(
            selected = if (field == ScheduleDayField.FROM) state.fromDate else state.toDate,
            earliest = range.start,
            latest = range.endInclusive,
            initial = range.start,
            onPick = viewModel::chooseDay,
            onDismiss = viewModel::closeDay,
        )
    }
    state.pickingTime?.let { field ->
        ClockPickerDialog(
            initial = (if (field == PeriodTimeField.START) state.startTime else state.endTime)?.localTime,
            onPick = { viewModel.chooseTime(ShiftTime.of(it)) },
            onDismiss = viewModel::closeTime,
        )
    }
}

@Composable
private fun PeriodFields(state: PeriodChangeUiState, viewModel: PeriodChangeViewModel, modifier: Modifier = Modifier) {
    val locale = currentLocale
    val formats = remember(locale) { ScheduleFormats(locale) }
    val errors = state.errors
    val errorText: @Composable (PeriodChangeField) -> String? = { field -> errors[field]?.let { stringResource(it.messageRes) } }
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
        if (state.isLocked) Text(stringResource(R.string.change_period_within_hint), style = MaterialTheme.typography.bodyMedium)
        PickerField(
            label = stringResource(R.string.sites_management),
            value = state.siteLabel,
            onClick = { viewModel.openPicker(PeriodChangePicker.SITE) },
            onClear = null,
            error = errorText(PeriodChangeField.SITE),
        )
        val personLabel = stringResource(state.workforce.singularRes)
        if (state.isLocked) {
            LockedField(label = personLabel, value = state.peopleLabel)
        } else {
            PickerField(
                label = stringResource(R.string.assignee_type),
                value = stringResource(state.workforce.singularRes),
                onClick = { viewModel.openPicker(PeriodChangePicker.ASSIGNEE_TYPE) },
                onClear = null,
            )
            PickerField(
                label = personLabel,
                value = state.peopleLabel,
                onClick = { viewModel.openPicker(PeriodChangePicker.PEOPLE) },
                onClear = null,
                error = errorText(PeriodChangeField.PEOPLE),
            )
        }
        PickerField(
            label = stringResource(R.string.from_date),
            value = state.fromDate?.let(formats::day),
            onClick = { viewModel.openDay(ScheduleDayField.FROM) },
            onClear = null,
            iconRes = R.drawable.ic_calendar,
            error = errorText(PeriodChangeField.FROM_DATE),
        )
        PickerField(
            label = stringResource(R.string.to_date),
            value = state.toDate?.let(formats::day),
            onClick = { viewModel.openDay(ScheduleDayField.TO) },
            onClear = null,
            iconRes = R.drawable.ic_calendar,
            error = errorText(PeriodChangeField.TO_DATE),
        )
        if (state.loadingSchedules) LinearProgressIndicator(modifier = Modifier.fillMaxWidth())
        if (state.showsSchedulePicker) {
            PickerField(
                label = stringResource(R.string.select_schedule),
                value = state.overlapping.firstOrNull { it.id == state.scheduleId }?.label,
                onClick = { viewModel.openPicker(PeriodChangePicker.SCHEDULE) },
                onClear = null,
                error = errorText(PeriodChangeField.SCHEDULE),
            )
            FieldHint(stringResource(R.string.multiple_schedules_select_hint))
        }
        SectionHeading(stringResource(R.string.shifting))
        SegmentedChoice(
            options = ShiftPickMode.entries,
            selected = state.mode,
            label = { stringResource(if (it == ShiftPickMode.EXISTING) R.string.old_shift else R.string.add_new_shift) },
            onSelect = viewModel::chooseMode,
        )
        when (state.mode) {
            ShiftPickMode.EXISTING -> ExistingShiftField(state, viewModel, errorText)
            ShiftPickMode.NEW -> NewHoursFields(state, viewModel, errorText)
        }
    }
}

@Composable
private fun ExistingShiftField(
    state: PeriodChangeUiState,
    viewModel: PeriodChangeViewModel,
    errorText: @Composable (PeriodChangeField) -> String?,
) {
    if (state.loadingShifts) {
        Box(modifier = Modifier.fillMaxWidth().padding(Spacing.small), contentAlignment = Alignment.Center) { CircularProgressIndicator() }
        return
    }
    val locale = currentLocale
    val chosen = state.shifts.firstOrNull { it.id == state.shiftId }
    PickerField(
        label = stringResource(R.string.select_shift),
        value = chosen?.let { ShiftHoursText.label(it.name, it.startTime, it.endTime, locale) },
        onClick = { viewModel.openPicker(PeriodChangePicker.SHIFT) },
        onClear = null,
        // The hours come with the shift, so their errors stand under it.
        error = errorText(PeriodChangeField.SHIFT) ?: errorText(PeriodChangeField.START_TIME) ?: errorText(PeriodChangeField.END_TIME),
    )
    if (state.siteId == null) FieldHint(stringResource(R.string.please_select_site_first))
}

@Composable
private fun NewHoursFields(
    state: PeriodChangeUiState,
    viewModel: PeriodChangeViewModel,
    errorText: @Composable (PeriodChangeField) -> String?,
) {
    val locale = currentLocale
    PickerField(
        label = stringResource(R.string.shift_name),
        value = state.shiftName?.let { stringResource(it.labelRes) },
        onClick = { viewModel.openPicker(PeriodChangePicker.SHIFT_NAME) },
        onClear = null,
        error = errorText(PeriodChangeField.SHIFT_NAME),
    )
    PickerField(
        label = stringResource(R.string.start_time),
        value = state.startTime?.twelveHour(locale),
        onClick = { viewModel.openTime(PeriodTimeField.START) },
        onClear = null,
        iconRes = R.drawable.ic_clock,
        error = errorText(PeriodChangeField.START_TIME),
    )
    PickerField(
        label = stringResource(R.string.end_time),
        value = state.endTime?.twelveHour(locale),
        onClick = { viewModel.openTime(PeriodTimeField.END) },
        onClear = null,
        iconRes = R.drawable.ic_clock,
        error = errorText(PeriodChangeField.END_TIME),
    )
}

@Composable
private fun PeriodPickerSheet(picker: PeriodChangePicker, state: PeriodChangeUiState, viewModel: PeriodChangeViewModel) {
    val locale = currentLocale
    if (picker == PeriodChangePicker.PEOPLE) {
        ChecklistSheet(
            title = stringResource(if (state.workforce == Workforce.SITE_SUPERVISORS) R.string.site_supervisor else R.string.employee_list_title),
            options = state.people,
            label = { it.label.ifEmpty { "-" } },
            key = { it.id },
            isChecked = { it.id in state.personIds },
            emptyText = stringResource(state.workforce.noneRes),
            onToggle = viewModel::togglePerson,
            onDismiss = viewModel::closePeople,
        )
        return
    }
    MahamBottomSheet(onDismiss = viewModel::closePicker, scrollsContent = false) {
        when (picker) {
            PeriodChangePicker.SITE -> OptionPage(
                title = stringResource(R.string.select_site_management),
                options = state.sites,
                label = { it.label.ifEmpty { "-" } },
                isSelected = { it.id == state.siteId },
                emptyText = stringResource(R.string.no_site_available),
                searchable = true,
                onPick = viewModel::chooseSite,
                onBack = viewModel::closePicker,
            )
            PeriodChangePicker.ASSIGNEE_TYPE -> {
                val labels = Workforce.entries.associateWith { stringResource(it.singularRes) }
                OptionPage(
                    title = stringResource(R.string.select_assignee_type),
                    options = Workforce.entries,
                    label = labels::getValue,
                    isSelected = { it == state.workforce },
                    emptyText = stringResource(R.string.no_data_found),
                    searchable = false,
                    onPick = viewModel::chooseWorkforce,
                    onBack = viewModel::closePicker,
                )
            }
            PeriodChangePicker.SCHEDULE -> OptionPage(
                title = stringResource(R.string.select_schedule),
                options = state.overlapping,
                label = { it.label },
                isSelected = { it.id == state.scheduleId },
                emptyText = stringResource(R.string.no_schedule_to_change),
                searchable = false,
                onPick = viewModel::chooseSchedule,
                onBack = viewModel::closePicker,
            )
            PeriodChangePicker.SHIFT -> OptionPage(
                title = stringResource(R.string.select_shift),
                options = uniqueShiftLabels(state.shifts, locale),
                label = { it.second },
                isSelected = { it.first.id == state.shiftId },
                emptyText = stringResource(R.string.no_shifts_found),
                searchable = true,
                onPick = { viewModel.chooseShift(it.first) },
                onBack = viewModel::closePicker,
            )
            PeriodChangePicker.SHIFT_NAME -> {
                val labels = ShiftName.entries.associateWith { stringResource(it.labelRes) }
                OptionPage(
                    title = stringResource(R.string.select_shift_name),
                    options = ShiftName.entries,
                    label = labels::getValue,
                    isSelected = { it == state.shiftName },
                    emptyText = stringResource(R.string.no_data_found),
                    searchable = false,
                    onPick = viewModel::chooseShiftName,
                    onBack = viewModel::closePicker,
                )
            }
            PeriodChangePicker.PEOPLE -> Unit
        }
    }
}
