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
import solutions.maham.core.scheduling.SchedulePrerequisite
import solutions.maham.core.shifting.ShiftHoursText
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.DayPickerDialog
import solutions.maham.designsystem.component.ErrorState
import solutions.maham.designsystem.component.LoadingState
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.OptionPage
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.complaints.FormSubmitBar
import solutions.maham.feature.employees.LockedField
import solutions.maham.feature.employees.PrerequisiteBanner
import solutions.maham.feature.shifting.FieldHint

/** "Add Schedule" and "Edit Schedule". */
@Composable
internal fun ScheduleFormScreen(viewModel: ScheduleFormViewModel, onBack: () -> Unit, onSaved: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val saved by rememberUpdatedState(onSaved)
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                ScheduleFormEvent.Saved -> saved()
            }
        }
    }
    MahamScreen(
        title = stringResource(if (state.isEditing) R.string.update_schedule else R.string.add_schedule),
        onBack = onBack,
        bottomBar = {
            if (state.canUse && state.isLoaded) {
                FormSubmitBar(
                    text = stringResource(if (state.isEditing) R.string.update else R.string.create),
                    enabled = state.canSave,
                    loading = state.isSaving,
                    onClick = viewModel::save,
                    onIncomplete = (viewModel::showAllErrors).takeIf { state.canAskForMissing },
                )
            }
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        val error = state.loadError
        when {
            !state.canUse -> AccessDeniedState(onGoBack = onBack, modifier = area)
            state.isLoaded -> Box(modifier = area.verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
                ScheduleFields(
                    state = state,
                    viewModel = viewModel,
                    modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(Spacing.normal),
                )
            }
            error != null && !state.loading -> ErrorState(error = error, onRetry = viewModel::load, modifier = area)
            else -> LoadingState(modifier = area)
        }
    }
    state.picker?.let { SchedulePickerSheet(it, state, viewModel) }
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
}

@Composable
private fun ScheduleFields(state: ScheduleFormUiState, viewModel: ScheduleFormViewModel, modifier: Modifier = Modifier) {
    val locale = currentLocale
    val formats = remember(locale) { ScheduleFormats(locale) }
    val required = stringResource(R.string.error_extra_input_required)
    val pickDate = stringResource(R.string.please_select_date)
    val missing = state.missingFields
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
        if (state.missing.isNotEmpty()) {
            PrerequisiteBanner(
                items = state.missing.map { stringResource(it.textRes) },
                intro = stringResource(
                    if (state.isEditing) R.string.assign_guard_prerequisite_banner_intro_edit else R.string.assign_guard_prerequisite_banner_intro,
                ),
                footer = stringResource(
                    if (state.isEditing) R.string.assign_guard_prerequisite_banner_footer_edit else R.string.assign_guard_prerequisite_banner_footer,
                ),
            )
        }
        val typeLabel = stringResource(R.string.assignee_type)
        val personLabel = stringResource(state.workforce.singularRes)
        if (state.isStarted) {
            // A schedule that has begun keeps its person.
            LockedField(label = typeLabel, value = stringResource(state.workforce.singularRes))
            LockedField(label = personLabel, value = state.personLabel)
        } else {
            PickerField(
                label = typeLabel,
                value = stringResource(state.workforce.singularRes),
                onClick = { viewModel.openPicker(ScheduleFormPicker.ASSIGNEE_TYPE) },
                onClear = null,
            )
            PickerField(
                label = personLabel,
                value = state.personLabel,
                onClick = { viewModel.openPicker(ScheduleFormPicker.PERSON) },
                onClear = null,
                error = required.takeIf { ScheduleFormField.PERSON in missing },
            )
        }
        PickerField(
            label = stringResource(R.string.site),
            value = state.siteLabel,
            onClick = { viewModel.openPicker(ScheduleFormPicker.SITE) },
            onClear = null,
            error = stringResource(R.string.please_select_site).takeIf { ScheduleFormField.SITE in missing },
        )
        val shiftLabel = stringResource(R.string.shift)
        val instructionLabel = stringResource(R.string.instruction)
        if (state.siteId == null) {
            LockedField(label = shiftLabel, value = null)
            LockedField(label = instructionLabel, value = null)
            FieldHint(stringResource(R.string.please_select_site_first))
        } else {
            PickerField(
                label = shiftLabel,
                value = state.shift?.let { ShiftHoursText.label(it.name, it.startTime, it.endTime, locale) },
                onClick = { viewModel.openPicker(ScheduleFormPicker.SHIFT) },
                onClear = null,
                error = required.takeIf { ScheduleFormField.SHIFT in missing },
                isOnlyOption = state.hasOnlyShift,
            )
            PickerField(
                label = instructionLabel,
                value = state.instructionTitles.takeIf { it.isNotEmpty() }?.joinToString(", "),
                onClick = { viewModel.openPicker(ScheduleFormPicker.INSTRUCTIONS) },
                onClear = null,
            )
        }
        val fromLabel = stringResource(R.string.from_date)
        if (state.isStarted) {
            LockedField(label = fromLabel, value = state.fromDate?.let(formats::day))
            FieldHint(stringResource(R.string.date_not_change_text, stringResource(R.string.schedule).lowercase(locale)))
        } else {
            PickerField(
                label = fromLabel,
                value = state.fromDate?.let(formats::day),
                onClick = { viewModel.openDay(ScheduleDayField.FROM) },
                onClear = null,
                iconRes = R.drawable.ic_calendar,
                error = pickDate.takeIf { ScheduleFormField.FROM_DATE in missing },
            )
        }
        PickerField(
            label = stringResource(R.string.to_date),
            value = state.toDate?.let(formats::day),
            onClick = { viewModel.openDay(ScheduleDayField.TO) },
            onClear = null,
            iconRes = R.drawable.ic_calendar,
            error = pickDate.takeIf { ScheduleFormField.TO_DATE in missing },
        )
    }
}

@Composable
private fun SchedulePickerSheet(picker: ScheduleFormPicker, state: ScheduleFormUiState, viewModel: ScheduleFormViewModel) {
    val locale = currentLocale
    if (picker == ScheduleFormPicker.INSTRUCTIONS) {
        ChecklistSheet(
            title = stringResource(R.string.instruction_list),
            options = state.instructions.filter { !it.id.isNullOrEmpty() },
            label = { it.title?.trim()?.ifEmpty { null } ?: "-" },
            key = { it.id.orEmpty() },
            isChecked = { it.id in state.instructionIds },
            emptyText = stringResource(R.string.no_instruction_text),
            onToggle = viewModel::toggleInstruction,
            onDismiss = viewModel::closePicker,
        )
        return
    }
    MahamBottomSheet(onDismiss = viewModel::closePicker, scrollsContent = false) {
        when (picker) {
            ScheduleFormPicker.ASSIGNEE_TYPE -> {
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
            ScheduleFormPicker.PERSON -> OptionPage(
                title = stringResource(
                    if (state.workforce == Workforce.SITE_SUPERVISORS) R.string.site_supervisor else R.string.employee_list_title,
                ),
                options = state.people,
                label = { it.label.ifEmpty { "-" } },
                isSelected = { it.id == state.personId },
                emptyText = stringResource(state.workforce.noneRes),
                searchable = true,
                onPick = viewModel::choosePerson,
                onBack = viewModel::closePicker,
            )
            ScheduleFormPicker.SITE -> OptionPage(
                title = stringResource(R.string.select_site),
                options = state.sites,
                label = { it.label.ifEmpty { "-" } },
                isSelected = { it.id == state.siteId },
                emptyText = stringResource(R.string.no_site_available),
                searchable = true,
                onPick = viewModel::chooseSite,
                onBack = viewModel::closePicker,
            )
            ScheduleFormPicker.SHIFT -> OptionPage(
                title = stringResource(R.string.select_shift),
                options = uniqueShiftLabels(state.shifts, locale),
                label = { it.second },
                isSelected = { it.first.id == state.shift?.id },
                emptyText = stringResource(
                    if (state.shiftsLoading) R.string.loading else R.string.no_shift_available_for_this_site,
                ),
                searchable = false,
                onPick = { viewModel.chooseShift(it.first) },
                onBack = viewModel::closePicker,
            )
            ScheduleFormPicker.INSTRUCTIONS -> Unit
        }
    }
}

/** The banner's words for what is missing. */
private val SchedulePrerequisite.textRes: Int
    get() = when (this) {
        SchedulePrerequisite.ADD_EMPLOYEE -> R.string.assign_guard_prerequisite_add_employee
        SchedulePrerequisite.ADD_SITE_SUPERVISOR -> R.string.assign_guard_prerequisite_add_site_supervisor
        SchedulePrerequisite.ADD_SITE -> R.string.guard_prerequisite_add_site
        SchedulePrerequisite.INACTIVE_SITE -> R.string.guard_prerequisite_inactive_site
        SchedulePrerequisite.ADD_SHIFT -> R.string.assign_guard_prerequisite_add_shift
    }
