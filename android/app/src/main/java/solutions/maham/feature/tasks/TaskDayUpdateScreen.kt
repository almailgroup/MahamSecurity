package solutions.maham.feature.tasks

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
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.task.TaskStatus
import solutions.maham.core.task.TaskTextRule
import solutions.maham.designsystem.component.AttachmentItem
import solutions.maham.designsystem.component.AttachmentViewer
import solutions.maham.designsystem.component.BottomActionBar
import solutions.maham.designsystem.component.ErrorState
import solutions.maham.designsystem.component.FileField
import solutions.maham.designsystem.component.KeyActionButton
import solutions.maham.designsystem.component.LoadingState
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
import solutions.maham.platform.rememberFilePicker

/** "Update Task": the status, a note and files for one of the user's task days. */
@Composable
fun TaskDayUpdateScreen(
    viewModel: TaskDayUpdateViewModel,
    messenger: AppMessenger,
    onBack: () -> Unit,
    onDone: (refreshed: Boolean) -> Unit,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    var pickingStatus by rememberSaveable { mutableStateOf(false) }
    var shownFile by remember { mutableStateOf<AttachmentItem?>(null) }
    val cameraLabel = stringResource(R.string.camera_permission_label)
    val picker = rememberFilePicker(
        onPicked = viewModel::addFiles,
        onCameraDenied = { messenger.show(uiText(R.string.permission_denied_description, cameraLabel), MessageKind.ERROR) },
        onUnavailable = { messenger.show(uiText(R.string.export_open_unavailable), MessageKind.ERROR) },
    )

    // Opened from "Complete": the photo is the first step, so the camera opens by itself.
    LaunchedEffect(state.takesPhotoNow) {
        if (state.takesPhotoNow) {
            viewModel.photoTaken()
            picker.capturePhoto()
        }
    }

    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                is TaskDayUpdateEvent.Done -> onDone(event.refreshed)
            }
        }
    }

    MahamScreen(
        title = stringResource(R.string.update_task),
        onBack = onBack,
        bottomBar = {
            if (state.draft != null) {
                BottomActionBar {
                    KeyActionButton(
                        text = stringResource(R.string.submit),
                        icon = painterResource(R.drawable.ic_tick),
                        onClick = viewModel::submit,
                        loading = state.isSaving,
                    )
                }
            }
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        val draft = state.draft
        val loadError = state.loadError
        when {
            draft != null -> Box(modifier = area.verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
                Column(
                    modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(Spacing.normal),
                    verticalArrangement = Arrangement.spacedBy(Spacing.medium),
                ) {
                    PickerField(
                        label = stringResource(R.string.status),
                        value = draft.status?.let { stringResource(it.labelRes) },
                        onClick = { if (!draft.isStatusLocked) pickingStatus = true },
                        onClear = null,
                    )
                    val noteRule = TaskTextRule.note(required = draft.completes)
                    val noteField = @Composable {
                        MahamTextField(
                            state = viewModel.note,
                            label = if (draft.completes) "${stringResource(R.string.notes)} *" else stringResource(R.string.notes),
                            placeholder = stringResource(R.string.please_add_notes),
                            error = draft.shownNoteError?.message(noteRule),
                            lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 3, maxHeightInLines = 5),
                            maxLength = TaskDayUpdateViewModel.NOTE_LIMIT,
                        )
                    }
                    val filesField = @Composable {
                        FileField(
                            label = if (draft.completes) "${stringResource(R.string.task_documents)} *" else stringResource(R.string.task_documents),
                            items = draft.files.map { AttachmentItem(location = it.path, name = it.name) },
                            onOpen = { shownFile = it },
                            onRemove = { item -> draft.files.firstOrNull { it.path == item.location }?.let(viewModel::removeFile) },
                            onAdd = { if (viewModel.canAddFiles()) picker.pickFiles(state.pickRules.mimeTypes) },
                            canAdd = state.pickRules.hasRoom(draft.files.size),
                            error = stringResource(R.string.please_select_document).takeIf { draft.missesFiles },
                        )
                    }
                    // Opened from "Complete" the photo comes first, as it is taken first.
                    if (state.photoFirst) {
                        filesField()
                        noteField()
                    } else {
                        noteField()
                        filesField()
                    }
                }
            }
            loadError != null -> ErrorState(error = loadError, onRetry = viewModel::load, modifier = area)
            else -> LoadingState(modifier = area)
        }
    }

    val draft = state.draft
    if (pickingStatus && draft != null) {
        MahamBottomSheet(onDismiss = { pickingStatus = false }, scrollsContent = false) {
            val labels = TaskStatus.entries.associateWith { stringResource(it.labelRes) }
            OptionPage(
                title = stringResource(R.string.status),
                options = draft.allowedStatuses,
                label = labels::getValue,
                isSelected = { it == draft.status },
                emptyText = stringResource(R.string.no_data_found),
                searchable = false,
                onPick = {
                    viewModel.chooseStatus(it)
                    pickingStatus = false
                },
                onBack = { pickingStatus = false },
            )
        }
    }

    shownFile?.let { file ->
        AttachmentViewer(
            item = file,
            onDismiss = { shownFile = null },
            onUnavailable = { messenger.show(uiText(R.string.export_open_unavailable), MessageKind.ERROR) },
        )
    }
}
