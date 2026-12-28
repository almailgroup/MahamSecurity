package solutions.maham.feature.incidents

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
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
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.incident.INCIDENT_FILE_RULES
import solutions.maham.core.incident.INCIDENT_TEXT_LIMIT
import solutions.maham.core.incident.IncidentMomentError
import solutions.maham.designsystem.component.AttachmentItem
import solutions.maham.designsystem.component.AttachmentViewer
import solutions.maham.designsystem.component.ClockPickerDialog
import solutions.maham.designsystem.component.DayPickerDialog
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.OptionPage
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.message
import solutions.maham.designsystem.text.uiText
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.complaints.FieldNote
import solutions.maham.feature.complaints.FormSubmitBar
import solutions.maham.feature.complaints.LoadingField
import solutions.maham.feature.complaints.NoticeBox
import solutions.maham.feature.complaints.RecordFileSourceSheet
import solutions.maham.feature.complaints.RecordFilesField
import solutions.maham.feature.complaints.rememberRecordFilePicker
import solutions.maham.platform.FusedDeviceLocator

/** "Add Incident Report" and "Update Incident Report". */
@Composable
internal fun IncidentReportFormScreen(viewModel: IncidentReportFormViewModel, messenger: AppMessenger, onBack: () -> Unit, onSaved: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val formats = rememberIncidentFormats(state.zone)
    var shownFile by remember { mutableStateOf<AttachmentItem?>(null) }
    val picker = rememberRecordFilePicker(messenger, viewModel::onFilesPicked)
    val askLocation = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { answers ->
        viewModel.onLocationPermission(answers.values.any { it })
    }

    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                IncidentReportFormEvent.AskLocationPermission -> askLocation.launch(FusedDeviceLocator.LOCATION_PERMISSIONS)
                IncidentReportFormEvent.Saved -> onSaved()
            }
        }
    }

    MahamScreen(
        title = stringResource(if (state.isEdit) R.string.update_incident_report else R.string.add_incident_report),
        onBack = onBack,
        bottomBar = {
            if (!state.missing) {
                FormSubmitBar(
                    text = stringResource(if (state.isEdit) R.string.update else R.string.create),
                    enabled = state.canSave,
                    loading = state.isSaving,
                    onClick = viewModel::save,
                    // While the types and sites are read the button waits, as it does while saving.
                    onIncomplete = (viewModel::showAllErrors).takeIf { !state.typesLoading && !state.sitesLoading },
                )
            }
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        if (state.missing) {
            EmptyState(title = stringResource(R.string.no_data_found), modifier = area)
            return@MahamScreen
        }
        Box(modifier = area.verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
            IncidentFormFields(
                state = state,
                formats = formats,
                viewModel = viewModel,
                onOpenFile = { shownFile = it },
                modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(Spacing.normal),
            )
        }
    }

    state.picker?.let { IncidentFormPickerSheet(it, state, viewModel) }
    when (state.dateStep) {
        IncidentDateStep.DAY -> DayPickerDialog(
            selected = state.calendarDay,
            earliest = state.earliestDay,
            latest = state.today,
            onPick = viewModel::chooseDay,
            onDismiss = viewModel::closeDatePicker,
        )
        IncidentDateStep.TIME -> ClockPickerDialog(initial = state.clockTime, onPick = viewModel::chooseTime, onDismiss = viewModel::closeDatePicker)
        null -> Unit
    }
    if (state.choosingFileSource) RecordFileSourceSheet(picker, INCIDENT_FILE_RULES, onDismiss = viewModel::closeFileSource)
    shownFile?.let { file ->
        AttachmentViewer(
            item = file,
            onDismiss = { shownFile = null },
            onUnavailable = { messenger.show(uiText(R.string.export_open_unavailable), MessageKind.ERROR) },
        )
    }
}

/** A required field's label, marked as the Flutter form marks it. */
internal fun requiredLabel(label: String): String = "$label *"

private val IncidentMomentError.messageRes: Int
    get() = when (this) {
        IncidentMomentError.INVALID -> R.string.incident_date_time_invalid
        IncidentMomentError.FUTURE -> R.string.incident_date_time_future
    }

@Composable
private fun IncidentFormFields(
    state: IncidentReportFormUiState,
    formats: IncidentFormats,
    viewModel: IncidentReportFormViewModel,
    onOpenFile: (AttachmentItem) -> Unit,
    modifier: Modifier,
) {
    val draft = state.draft
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
        if (state.locationDenied) NoticeBox(stringResource(R.string.incident_report_location_warning), isError = true)
        if (state.locating) {
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small), verticalAlignment = Alignment.CenterVertically) {
                CircularProgressIndicator(modifier = Modifier.size(18.dp), strokeWidth = 2.dp)
                Text(stringResource(R.string.loading), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
        draft.location?.fullAddress?.let { address ->
            FieldNote(label = stringResource(R.string.location_information), note = address, isError = false)
        }
        // The web portal's Date and Time fields, read on the company's clock.
        PickerField(
            label = requiredLabel(stringResource(R.string.date)),
            value = draft.incidentDay?.let(formats::day),
            onClick = viewModel::pickDay,
            onClear = null,
            iconRes = R.drawable.ic_calendar,
        )
        PickerField(
            label = requiredLabel(stringResource(R.string.incident_time)),
            value = draft.incidentTime?.let(formats::clock),
            onClick = viewModel::pickTime,
            onClear = null,
            error = state.shownMomentError?.let { stringResource(it.messageRes) },
            iconRes = R.drawable.ic_clock,
        )
        if (draft.requiresSite) {
            val siteLabel = requiredLabel(stringResource(R.string.site))
            if (state.sitesLoading) {
                LoadingField(siteLabel)
            } else {
                PickerField(
                    label = siteLabel,
                    value = state.selectedSite?.name,
                    onClick = { viewModel.openPicker(IncidentFormPicker.SITE) },
                    onClear = null,
                    error = stringResource(R.string.error_extra_input_required).takeIf { draft.siteTouched && draft.siteMissing },
                    isOnlyOption = state.sites.singleOrNull()?.let { it == state.selectedSite } == true,
                )
            }
        }
        val typeLabel = requiredLabel(stringResource(R.string.incident_type))
        if (state.typesLoading) {
            LoadingField(typeLabel)
        } else {
            PickerField(
                label = typeLabel,
                value = state.selectedType?.pickerName(),
                onClick = { viewModel.openPicker(IncidentFormPicker.TYPE) },
                onClear = null,
                error = stringResource(R.string.error_extra_input_required).takeIf { state.showsAllErrors && draft.incidentTypeId.isBlank() },
            )
        }
        MahamTextField(
            state = viewModel.subject,
            label = requiredLabel(stringResource(R.string.subject)),
            placeholder = stringResource(R.string.please_enter_title),
            error = draft.subjectError?.takeIf { draft.subjectTouched }?.message(draft.subjectRule),
            maxLength = INCIDENT_TEXT_LIMIT,
        )
        MahamTextField(
            state = viewModel.description,
            label = requiredLabel(stringResource(R.string.description)),
            placeholder = stringResource(R.string.please_enter_description),
            error = draft.descriptionError?.takeIf { draft.descriptionTouched }?.message(draft.descriptionRule),
            lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 3, maxHeightInLines = 5),
            maxLength = INCIDENT_TEXT_LIMIT,
        )
        RecordFilesField(
            label = stringResource(R.string.upload_documents),
            stored = draft.existingFiles,
            picked = draft.newFiles,
            fileUrl = viewModel::fileUrl,
            canAdd = state.canAddFiles,
            onAdd = viewModel::addFiles,
            onOpen = onOpenFile,
            onRemoveStored = viewModel::removeExistingFile,
            onRemovePicked = viewModel::removeNewFile,
        )
    }
}

@Composable
private fun IncidentFormPickerSheet(picker: IncidentFormPicker, state: IncidentReportFormUiState, viewModel: IncidentReportFormViewModel) {
    MahamBottomSheet(onDismiss = viewModel::closePicker, scrollsContent = false) {
        when (picker) {
            IncidentFormPicker.TYPE -> {
                val names = state.types.associateWith { it.pickerName() }
                OptionPage(
                    title = stringResource(R.string.select_incident_type),
                    options = state.types,
                    label = names::getValue,
                    isSelected = { it.id == state.draft.incidentTypeId },
                    emptyText = stringResource(R.string.no_incident_types_available),
                    searchable = true,
                    onPick = viewModel::chooseType,
                    onBack = viewModel::closePicker,
                )
            }
            IncidentFormPicker.SITE -> OptionPage(
                title = stringResource(R.string.select_site),
                options = state.sites,
                label = { it.name.orEmpty() },
                isSelected = { it.id == state.draft.siteId },
                emptyText = stringResource(R.string.no_data_found),
                searchable = true,
                onPick = viewModel::chooseSite,
                onBack = viewModel::closePicker,
            )
        }
    }
}
