package solutions.maham.feature.penalties

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.input.KeyboardType
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.penalty.PENALTY_FILE_RULES
import solutions.maham.core.penalty.pickerLabel
import solutions.maham.core.task.TaskWorkforce
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.AttachmentItem
import solutions.maham.designsystem.component.AttachmentViewer
import solutions.maham.designsystem.component.DayPickerDialog
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.OptionPage
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.text.uiText
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.complaints.FormSubmitBar
import solutions.maham.feature.complaints.RecordFileSourceSheet
import solutions.maham.feature.complaints.RecordFilesField
import solutions.maham.feature.complaints.rememberRecordFilePicker
import solutions.maham.feature.tasks.PenaltyAmountInput
import solutions.maham.feature.tasks.PenaltyLocation
import solutions.maham.feature.tasks.message
import solutions.maham.platform.FusedDeviceLocator

/** "Add Penalty". */
@Composable
internal fun PenaltyFormScreen(viewModel: PenaltyFormViewModel, messenger: AppMessenger, onBack: () -> Unit, onSaved: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val formats = rememberPenaltyFormats(state.zone)
    var shownFile by remember { mutableStateOf<AttachmentItem?>(null) }
    val picker = rememberRecordFilePicker(messenger, viewModel::onFilesPicked)
    val askLocation = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { answers ->
        viewModel.onLocationPermission(answers.values.any { it })
    }
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                PenaltyFormEvent.AskLocationPermission -> askLocation.launch(FusedDeviceLocator.LOCATION_PERMISSIONS)
                PenaltyFormEvent.Saved -> onSaved()
            }
        }
    }
    MahamScreen(
        title = stringResource(R.string.add_penalty),
        onBack = onBack,
        bottomBar = {
            if (state.canAdd) {
                FormSubmitBar(
                    text = stringResource(R.string.submit),
                    enabled = state.draft.fieldsComplete,
                    loading = state.isSaving,
                    onClick = viewModel::submit,
                    onIncomplete = viewModel::showAllErrors,
                )
            }
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        if (!state.canAdd) {
            AccessDeniedState(onGoBack = onBack, modifier = area)
            return@MahamScreen
        }
        Box(modifier = area.verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
            PenaltyFormFields(
                state = state,
                formats = formats,
                viewModel = viewModel,
                onOpenFile = { shownFile = it },
                modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(Spacing.normal),
            )
        }
    }
    state.picker?.let { PenaltyFormPickerSheet(it, state, viewModel) }
    if (state.pickingDate) {
        DayPickerDialog(
            selected = state.draft.date,
            earliest = state.draft.earliestDate,
            latest = state.draft.today,
            onPick = viewModel::chooseDate,
            onDismiss = viewModel::closeDatePicker,
        )
    }
    if (state.choosingFileSource) RecordFileSourceSheet(picker, PENALTY_FILE_RULES, onDismiss = viewModel::closeFileSource)
    shownFile?.let { file ->
        AttachmentViewer(
            item = file,
            onDismiss = { shownFile = null },
            onUnavailable = { messenger.show(uiText(R.string.export_open_unavailable), MessageKind.ERROR) },
        )
    }
}

@Composable
private fun PenaltyFormFields(
    state: PenaltyFormUiState,
    formats: PenaltyFormats,
    viewModel: PenaltyFormViewModel,
    onOpenFile: (AttachmentItem) -> Unit,
    modifier: Modifier,
) {
    val draft = state.draft
    val language = currentLocale.language
    val supervisors = draft.workforce == TaskWorkforce.SITE_SUPERVISORS
    val shows = draft.submitted
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
        PenaltyLocation(state.location, state.address)
        if (draft.canChooseWorkforce) {
            PickerField(
                label = stringResource(R.string.select_assignee_type),
                value = workforceLabel(draft.workforce),
                onClick = { viewModel.openPicker(PenaltyFormPicker.WORKFORCE) },
                onClear = null,
            )
        }
        PickerField(
            label = "${stringResource(R.string.select)} ${stringResource(R.string.sites_management)} *",
            value = draft.site?.let { it.name?.trim()?.ifEmpty { null } ?: it.label },
            onClick = { viewModel.openPicker(PenaltyFormPicker.SITE) },
            onClear = null,
            error = stringResource(R.string.please_select_site).takeIf { shows && draft.siteMissing },
            isOnlyOption = state.hasOnlySite,
        )
        PickerField(
            label = "${stringResource(if (supervisors) R.string.select_site_supervisor else R.string.select_employee)} *",
            value = draft.person?.name?.ifEmpty { "—" },
            onClick = { viewModel.openPicker(PenaltyFormPicker.PERSON) },
            onClear = null,
            placeholder = stringResource(R.string.please_select_site_first).takeIf { draft.site == null },
            error = stringResource(if (supervisors) R.string.please_select_site_supervisor else R.string.penalty_please_select_guard)
                .takeIf { shows && draft.personMissing },
        )
        PickerField(
            label = "${stringResource(R.string.date)} *",
            value = formats.day(draft.date),
            onClick = viewModel::pickDate,
            onClear = null,
            iconRes = R.drawable.ic_calendar,
        )
        PickerField(
            label = "${stringResource(R.string.penalty_option)} *",
            value = draft.option?.pickerLabel(language),
            onClick = { viewModel.openPicker(PenaltyFormPicker.OPTION) },
            onClear = null,
            error = stringResource(R.string.penalty_please_select_option).takeIf { shows && draft.optionMissing },
        )
        MahamTextField(
            state = viewModel.amount,
            label = "${stringResource(R.string.penalty_amount_label)} *",
            error = draft.amountError?.takeIf { shows }?.message(),
            inputTransformation = PenaltyAmountInput,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
        )
        MahamTextField(
            state = viewModel.comments,
            label = "${stringResource(R.string.penalty_comments)} *",
            error = draft.commentError?.takeIf { shows }?.message(),
            lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 3, maxHeightInLines = 5),
        )
        RecordFilesField(
            label = "${stringResource(R.string.documents_attachments)} (${stringResource(R.string.optional)})",
            stored = emptyList(),
            picked = draft.files,
            fileUrl = { null },
            canAdd = draft.canAddFiles,
            onAdd = viewModel::addFiles,
            onOpen = onOpenFile,
            onRemoveStored = {},
            onRemovePicked = viewModel::removeFile,
        )
    }
}

@Composable
private fun workforceLabel(workforce: TaskWorkforce): String =
    stringResource(if (workforce == TaskWorkforce.SITE_SUPERVISORS) R.string.site_supervisor else R.string.employee)

@Composable
private fun PenaltyFormPickerSheet(picker: PenaltyFormPicker, state: PenaltyFormUiState, viewModel: PenaltyFormViewModel) {
    val language = currentLocale.language
    val noData = stringResource(R.string.no_data_found)
    MahamBottomSheet(onDismiss = viewModel::closePicker, scrollsContent = false) {
        if (state.pickerLoading) {
            SheetSpinner()
            return@MahamBottomSheet
        }
        when (picker) {
            PenaltyFormPicker.WORKFORCE -> {
                val labels = TaskWorkforce.entries.associateWith { workforceLabel(it) }
                OptionPage(
                    title = stringResource(R.string.select_assignee_type),
                    options = TaskWorkforce.entries,
                    label = labels::getValue,
                    isSelected = { it == state.draft.workforce },
                    emptyText = noData,
                    searchable = false,
                    onPick = viewModel::chooseWorkforce,
                    onBack = viewModel::closePicker,
                )
            }
            PenaltyFormPicker.SITE -> OptionPage(
                title = stringResource(R.string.sites_management),
                options = state.sites,
                label = { it.name?.trim()?.ifEmpty { null } ?: it.label },
                isSelected = { it.id == state.draft.site?.id },
                emptyText = stringResource(R.string.no_site_available),
                searchable = true,
                onPick = viewModel::chooseSite,
                onBack = viewModel::closePicker,
                serverSearch = viewModel.pickerSearch,
                searching = state.pickerSearching,
            )
            PenaltyFormPicker.PERSON -> OptionPage(
                title = stringResource(
                    if (state.draft.workforce == TaskWorkforce.SITE_SUPERVISORS) R.string.site_supervisor_list else R.string.employee_list_title,
                ),
                options = state.people,
                label = { it.label },
                isSelected = { it.id == state.draft.person?.id },
                emptyText = stringResource(R.string.no_list_found),
                searchable = true,
                onPick = viewModel::choosePerson,
                onBack = viewModel::closePicker,
                serverSearch = viewModel.pickerSearch,
                searching = state.pickerSearching,
            )
            PenaltyFormPicker.OPTION -> {
                val labels = state.options.associateWith { it.pickerLabel(language) }
                OptionPage(
                    title = stringResource(R.string.penalty_option),
                    options = state.options,
                    label = labels::getValue,
                    isSelected = { it.id == state.draft.option?.id },
                    emptyText = noData,
                    searchable = true,
                    onPick = viewModel::chooseOption,
                    onBack = viewModel::closePicker,
                )
            }
        }
    }
}
