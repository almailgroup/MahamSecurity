package solutions.maham.feature.shifting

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
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.shifting.ShiftName
import solutions.maham.core.shifting.ShiftTime
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.ClockPickerDialog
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

/** "Add Shifting" and "Edit Shifting". */
@Composable
internal fun ShiftingFormScreen(viewModel: ShiftingFormViewModel, onBack: () -> Unit, onSaved: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val saved by rememberUpdatedState(onSaved)
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                ShiftingFormEvent.Saved -> saved()
            }
        }
    }
    MahamScreen(
        title = stringResource(if (state.isEditing) R.string.edit_shifting else R.string.add_shifting),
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
                ShiftingFields(
                    state = state,
                    viewModel = viewModel,
                    modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(Spacing.normal),
                )
            }
            error != null && !state.loading -> ErrorState(error = error, onRetry = viewModel::load, modifier = area)
            else -> LoadingState(modifier = area)
        }
    }
    state.picker?.let { ShiftingPickerSheet(it, state, viewModel) }
    state.pickingTime?.let { field ->
        ClockPickerDialog(
            initial = (if (field == ShiftTimeField.FROM) state.fromTime else state.toTime ?: state.fromTime)?.localTime,
            onPick = { viewModel.chooseTime(ShiftTime.of(it)) },
            onDismiss = viewModel::closeTime,
        )
    }
}

@Composable
private fun ShiftingFields(state: ShiftingFormUiState, viewModel: ShiftingFormViewModel, modifier: Modifier = Modifier) {
    val locale = currentLocale
    val required = stringResource(R.string.error_extra_input_required)
    val pickTime = stringResource(R.string.please_select_time)
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
        state.missing?.let { missing ->
            PrerequisiteBanner(
                items = listOf(missing.text()),
                intro = stringResource(if (state.isEditing) R.string.shifting_prerequisite_banner_intro_edit else R.string.shifting_prerequisite_banner_intro),
                footer = stringResource(if (state.isEditing) R.string.shifting_prerequisite_banner_footer_edit else R.string.shifting_prerequisite_banner_footer),
            )
        }
        val nameLabel = stringResource(R.string.duty_type)
        val keptName = state.keptName
        if (keptName != null) {
            // A shift with hours of its own keeps the name the server gave it.
            LockedField(label = nameLabel, value = keptName)
        } else {
            PickerField(
                label = nameLabel,
                value = state.shiftName?.let { stringResource(it.labelRes) },
                onClick = { viewModel.openPicker(ShiftingFormPicker.NAME) },
                onClear = null,
                error = required.takeIf { ShiftingFormField.NAME in state.missingFields },
            )
        }
        if (state.canChooseSite) {
            PickerField(
                label = stringResource(R.string.select_site),
                value = state.siteTitle,
                onClick = { viewModel.openPicker(ShiftingFormPicker.SITE) },
                onClear = null,
                error = stringResource(R.string.please_select_site).takeIf { ShiftingFormField.SITE in state.missingFields },
            )
        } else {
            LockedField(label = stringResource(R.string.site), value = state.siteTitle)
        }
        PickerField(
            label = stringResource(R.string.from_time),
            value = state.fromTime?.twelveHour(locale),
            onClick = { viewModel.openTime(ShiftTimeField.FROM) },
            onClear = null,
            iconRes = R.drawable.ic_clock,
            error = pickTime.takeIf { ShiftingFormField.FROM_TIME in state.missingFields },
        )
        if (state.fromTime == null) {
            LockedField(label = stringResource(R.string.to_time), value = null)
        } else {
            PickerField(
                label = stringResource(R.string.to_time),
                value = state.toTime?.twelveHour(locale),
                onClick = { viewModel.openTime(ShiftTimeField.TO) },
                onClear = null,
                iconRes = R.drawable.ic_clock,
                error = if (state.hasTimeError) {
                    stringResource(R.string.from_and_to_time_cannot_be_the_same)
                } else {
                    pickTime.takeIf { ShiftingFormField.TO_TIME in state.missingFields }
                },
            )
        }
    }
}

@Composable
private fun ShiftingPickerSheet(picker: ShiftingFormPicker, state: ShiftingFormUiState, viewModel: ShiftingFormViewModel) {
    MahamBottomSheet(onDismiss = viewModel::closePicker, scrollsContent = false) {
        when (picker) {
            ShiftingFormPicker.NAME -> {
                val labels = ShiftName.entries.associateWith { stringResource(it.labelRes) }
                OptionPage(
                    title = stringResource(R.string.select_duty_type),
                    options = ShiftName.entries,
                    label = labels::getValue,
                    isSelected = { it == state.shiftName },
                    emptyText = stringResource(R.string.no_data_found),
                    searchable = false,
                    onPick = viewModel::chooseName,
                    onBack = viewModel::closePicker,
                )
            }
            ShiftingFormPicker.SITE -> OptionPage(
                title = stringResource(R.string.select_site),
                options = state.activeSites,
                label = { it.label.ifEmpty { "-" } },
                isSelected = { it.id == state.siteId },
                emptyText = stringResource(R.string.no_site_available),
                searchable = true,
                onPick = viewModel::chooseSite,
                onBack = viewModel::closePicker,
            )
        }
    }
}

/** The words of a duty type in the user's language; the server keeps the English name. */
internal val ShiftName.labelRes: Int
    get() = when (this) {
        ShiftName.MORNING -> R.string.morning
        ShiftName.AFTERNOON -> R.string.afternoon
        ShiftName.EVENING -> R.string.evening
    }
