package solutions.maham.feature.incidents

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
import solutions.maham.core.incident.INCIDENT_FILE_RULES
import solutions.maham.core.incident.INCIDENT_TEXT_LIMIT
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
import solutions.maham.feature.complaints.FormSubmitBar
import solutions.maham.feature.complaints.RecordFileSourceSheet
import solutions.maham.feature.complaints.RecordFilesField
import solutions.maham.feature.complaints.rememberRecordFilePicker

/** "Incident Report Response Details": the company's or the site's answer to a report. */
@Composable
internal fun IncidentResponseScreen(viewModel: IncidentResponseViewModel, messenger: AppMessenger, onBack: () -> Unit, onDone: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    var shownFile by remember { mutableStateOf<AttachmentItem?>(null) }
    val picker = rememberRecordFilePicker(messenger, viewModel::onFilesPicked)

    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                IncidentResponseEvent.Done -> onDone()
            }
        }
    }

    val draft = state.draft
    MahamScreen(
        title = stringResource(R.string.incident_report_response_details),
        onBack = onBack,
        bottomBar = {
            if (!state.missing) {
                FormSubmitBar(
                    text = stringResource(if (draft.isEdit) R.string.update_incident_report_response else R.string.add_incident_report_response),
                    enabled = state.canSave,
                    loading = state.isSaving,
                    onClick = viewModel::save,
                    onIncomplete = viewModel::showAllErrors,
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
            Column(
                modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(Spacing.normal),
                verticalArrangement = Arrangement.spacedBy(Spacing.medium),
            ) {
                // The Flutter label is the first half of "Action/Status".
                PickerField(
                    label = requiredLabel(stringResource(R.string.action_status).substringBefore('/')),
                    value = draft.action.label(),
                    onClick = viewModel::openActions,
                    onClear = null,
                )
                MahamTextField(
                    state = viewModel.response,
                    label = requiredLabel(stringResource(R.string.response_label)),
                    placeholder = stringResource(R.string.please_enter_description),
                    error = draft.responseError?.takeIf { draft.responseTouched }?.message(draft.responseRule),
                    lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 3, maxHeightInLines = 5),
                    maxLength = INCIDENT_TEXT_LIMIT,
                )
                RecordFilesField(
                    label = stringResource(R.string.documents),
                    stored = draft.keptFiles,
                    picked = draft.newFiles,
                    fileUrl = viewModel::fileUrl,
                    canAdd = state.canAddFiles,
                    onAdd = viewModel::addFiles,
                    onOpen = { shownFile = it },
                    onRemoveStored = viewModel::removeKeptFile,
                    onRemovePicked = viewModel::removeNewFile,
                )
            }
        }
    }

    if (state.choosingAction) {
        MahamBottomSheet(onDismiss = viewModel::closeActions, scrollsContent = false) {
            val labels = draft.actions.associateWith { it.label() }
            OptionPage(
                title = stringResource(R.string.action_status).substringBefore('/'),
                options = draft.actions,
                label = labels::getValue,
                isSelected = { it == draft.action },
                emptyText = stringResource(R.string.no_data_found),
                searchable = false,
                onPick = viewModel::chooseAction,
                onBack = viewModel::closeActions,
            )
        }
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
