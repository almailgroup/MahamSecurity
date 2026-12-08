package solutions.maham.feature.complaints

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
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
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.complaint.COMPLAINT_FILE_RULES
import solutions.maham.core.complaint.COMPLAINT_TEXT_LIMIT
import solutions.maham.core.complaint.ComplaintPriority
import solutions.maham.designsystem.component.AttachmentItem
import solutions.maham.designsystem.component.AttachmentViewer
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

/** "Complaints" (a new complaint) and "Update Complaint". */
@Composable
internal fun ComplaintFormScreen(viewModel: ComplaintFormViewModel, messenger: AppMessenger, onBack: () -> Unit, onSaved: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    var shownFile by remember { mutableStateOf<AttachmentItem?>(null) }
    val picker = rememberRecordFilePicker(messenger, viewModel::onFilesPicked)

    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                ComplaintFormEvent.Saved -> onSaved()
            }
        }
    }

    MahamScreen(
        title = stringResource(if (state.isEdit) R.string.update_complaint else R.string.complaints),
        onBack = onBack,
        bottomBar = {
            if (!state.missing) {
                FormSubmitBar(
                    text = stringResource(if (state.isEdit) R.string.update else R.string.create),
                    enabled = state.canSave,
                    loading = state.isSaving,
                    onClick = viewModel::save,
                    // While the roles are read the button waits, as it does while saving.
                    onIncomplete = (viewModel::showAllErrors).takeIf { !state.rolesLoading },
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
            ComplaintFormFields(
                state = state,
                viewModel = viewModel,
                onOpenFile = { shownFile = it },
                modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(Spacing.normal),
            )
        }
    }

    state.picker?.let { ComplaintFormPickerSheet(it, state, viewModel) }
    if (state.choosingFileSource) RecordFileSourceSheet(picker, COMPLAINT_FILE_RULES, onDismiss = viewModel::closeFileSource)
    shownFile?.let { file ->
        AttachmentViewer(
            item = file,
            onDismiss = { shownFile = null },
            onUnavailable = { messenger.show(uiText(R.string.export_open_unavailable), MessageKind.ERROR) },
        )
    }
}

@Composable
private fun ComplaintFormFields(state: ComplaintFormUiState, viewModel: ComplaintFormViewModel, onOpenFile: (AttachmentItem) -> Unit, modifier: Modifier) {
    val draft = state.draft
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
        MahamTextField(
            state = viewModel.title,
            label = stringResource(R.string.title),
            placeholder = stringResource(R.string.please_enter_title),
            error = draft.titleError?.takeIf { draft.titleTouched }?.message(draft.titleRule),
            maxLength = COMPLAINT_TEXT_LIMIT,
        )
        MahamTextField(
            state = viewModel.description,
            label = stringResource(R.string.description),
            placeholder = stringResource(R.string.please_enter_description),
            error = draft.descriptionError?.takeIf { draft.descriptionTouched }?.message(draft.descriptionRule),
            lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 3, maxHeightInLines = 5),
            maxLength = COMPLAINT_TEXT_LIMIT,
        )
        if (state.rolesLoading) {
            LoadingField(stringResource(R.string.assign_to))
        } else {
            PickerField(
                label = stringResource(R.string.assign_to),
                value = draft.roleName.takeIf { it.isNotEmpty() },
                onClick = { viewModel.openPicker(ComplaintFormPicker.ROLE) },
                onClear = null,
                error = stringResource(R.string.error_extra_input_required).takeIf { state.roleMissing },
                isOnlyOption = state.hasOnlyRole,
            )
        }
        PickerField(
            label = stringResource(R.string.priority),
            value = stringResource(draft.priority.labelRes),
            onClick = { viewModel.openPicker(ComplaintFormPicker.PRIORITY) },
            onClear = null,
        )
        RecordFilesField(
            label = stringResource(R.string.documents),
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
private fun ComplaintFormPickerSheet(picker: ComplaintFormPicker, state: ComplaintFormUiState, viewModel: ComplaintFormViewModel) {
    MahamBottomSheet(onDismiss = viewModel::closePicker, scrollsContent = false) {
        when (picker) {
            ComplaintFormPicker.ROLE -> OptionPage(
                title = stringResource(R.string.select_role),
                options = state.roleNames,
                label = { it },
                isSelected = { it == state.draft.roleName },
                emptyText = stringResource(R.string.no_data_found),
                searchable = true,
                onPick = viewModel::chooseRole,
                onBack = viewModel::closePicker,
            )
            ComplaintFormPicker.PRIORITY -> {
                val labels = ComplaintPriority.entries.associateWith { stringResource(it.labelRes) }
                OptionPage(
                    title = stringResource(R.string.select_priority),
                    options = ComplaintPriority.entries,
                    label = labels::getValue,
                    isSelected = { it == state.draft.priority },
                    emptyText = stringResource(R.string.no_data_found),
                    searchable = false,
                    onPick = viewModel::choosePriority,
                    onBack = viewModel::closePicker,
                )
            }
        }
    }
}
