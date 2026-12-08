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
import solutions.maham.core.complaint.COMPLAINT_REPLY_STATUSES
import solutions.maham.core.complaint.COMPLAINT_TEXT_LIMIT
import solutions.maham.designsystem.component.AccessDeniedState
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

/** "Reply Complaint". */
@Composable
internal fun ComplaintReplyScreen(viewModel: ComplaintReplyViewModel, messenger: AppMessenger, onBack: () -> Unit, onDone: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    var shownFile by remember { mutableStateOf<AttachmentItem?>(null) }
    val picker = rememberRecordFilePicker(messenger, viewModel::onFilesPicked)

    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                ComplaintReplyEvent.Done -> onDone()
            }
        }
    }

    MahamScreen(
        title = stringResource(R.string.reply_complaint),
        onBack = onBack,
        bottomBar = {
            if (state.canOpen && !state.missing) {
                FormSubmitBar(
                    text = stringResource(R.string.update),
                    enabled = state.canSave,
                    loading = state.isSaving,
                    onClick = viewModel::save,
                    onIncomplete = viewModel::showAllErrors,
                )
            }
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        val draft = state.draft
        when {
            !state.canOpen -> AccessDeniedState(onGoBack = onBack, modifier = area)
            state.missing -> EmptyState(title = stringResource(R.string.no_data_found), modifier = area)
            else -> Box(modifier = area.verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
                Column(
                    modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(Spacing.normal),
                    verticalArrangement = Arrangement.spacedBy(Spacing.medium),
                ) {
                    PickerField(
                        label = stringResource(R.string.complaint_status),
                        value = stringResource(draft.status.labelRes),
                        onClick = viewModel::openStatus,
                        onClear = null,
                    )
                    MahamTextField(
                        state = viewModel.reply,
                        label = stringResource(R.string.reply),
                        placeholder = stringResource(R.string.please_enter_your_reply),
                        error = draft.replyError?.takeIf { draft.replyTouched }?.message(draft.replyRule),
                        lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 3, maxHeightInLines = 5),
                        maxLength = COMPLAINT_TEXT_LIMIT,
                    )
                    RecordFilesField(
                        label = stringResource(R.string.documents),
                        stored = draft.existingFiles,
                        picked = draft.newFiles,
                        fileUrl = viewModel::fileUrl,
                        canAdd = state.canAddFiles,
                        onAdd = viewModel::addFiles,
                        onOpen = { shownFile = it },
                        onRemoveStored = viewModel::removeExistingFile,
                        onRemovePicked = viewModel::removeNewFile,
                    )
                }
            }
        }
    }

    if (state.choosingStatus) {
        MahamBottomSheet(onDismiss = viewModel::closeStatus, scrollsContent = false) {
            val labels = COMPLAINT_REPLY_STATUSES.associateWith { stringResource(it.labelRes) }
            OptionPage(
                title = stringResource(R.string.update_status),
                options = COMPLAINT_REPLY_STATUSES,
                label = labels::getValue,
                isSelected = { it == state.draft.status },
                emptyText = stringResource(R.string.no_data_found),
                searchable = false,
                onPick = viewModel::chooseStatus,
                onBack = viewModel::closeStatus,
            )
        }
    }
    if (state.choosingFileSource) RecordFileSourceSheet(picker, COMPLAINT_FILE_RULES, onDismiss = viewModel::closeFileSource)
    shownFile?.let { file ->
        AttachmentViewer(
            item = file,
            onDismiss = { shownFile = null },
            onUnavailable = { messenger.show(uiText(R.string.export_open_unavailable), MessageKind.ERROR) },
        )
    }
}
