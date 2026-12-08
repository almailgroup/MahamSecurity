package solutions.maham.feature.tasks

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.runtime.snapshotFlow
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.model.TaskDay
import solutions.maham.core.repository.TaskRepository
import solutions.maham.core.repository.UploadRepository
import solutions.maham.core.repository.uploadTaskFiles
import solutions.maham.core.task.AttachmentRules
import solutions.maham.core.task.LocalFile
import solutions.maham.core.task.TaskDayUpdateDraft
import solutions.maham.core.task.TaskRecords
import solutions.maham.core.task.TaskStatus
import solutions.maham.core.task.TaskTextRule
import solutions.maham.core.task.mergedInto
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.message.reportPick
import solutions.maham.designsystem.text.uiText

/**
 * @property draft null until the day is known.
 * @property isSaving the update is being sent; the button waits for it.
 * @property photoFirst opened from "Complete": the photo comes before the note, and the camera
 *   opens by itself once ([takesPhotoNow]).
 * @property takesPhotoNow the camera is to open now; the screen says when it has ([photoTaken]).
 */
data class TaskDayUpdateUiState(
    val draft: TaskDayUpdateDraft? = null,
    val isSaving: Boolean = false,
    val loadError: Throwable? = null,
    val photoFirst: Boolean = false,
    val takesPhotoNow: Boolean = false,
) {
    /** The rules of the next pick: photos at first, then also PDF files. */
    val pickRules: AttachmentRules
        get() = if (draft?.files.isNullOrEmpty()) AttachmentRules.DAY_UPDATE_FIRST else AttachmentRules.DAY_UPDATE_MORE
}

sealed interface TaskDayUpdateEvent {
    /**
     * The form is done. [refreshed] when the day was read again after the change, which the
     * details screen then shows; false sends the user back to the list, which loads again.
     */
    data class Done(val refreshed: Boolean) : TaskDayUpdateEvent
}

/**
 * "Update Task": the assignee moves a day to in progress or completes it, with a note and photos
 * or files. Completing needs a note and at least one file. Opened from the day's "Complete"
 * ([completes]), the form starts on "Complete" with the camera.
 */
@HiltViewModel(assistedFactory = TaskDayUpdateViewModel.Factory::class)
class TaskDayUpdateViewModel @AssistedInject constructor(
    @Assisted private val dayId: String,
    private val repository: TaskRepository,
    private val uploads: UploadRepository,
    private val records: TaskRecords,
    private val messenger: AppMessenger,
    @Assisted private val completes: Boolean = false,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(dayId: String, completes: Boolean): TaskDayUpdateViewModel
    }

    /** The note; it takes at most 255 characters. */
    val note = TextFieldState()

    private var shown: TaskDay? = records.day(dayId)

    private val local = MutableStateFlow(Local(draft = shown?.let(::draftOf), takesPhotoNow = completes))

    private val eventChannel = Channel<TaskDayUpdateEvent>(Channel.BUFFERED)

    val events: Flow<TaskDayUpdateEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<TaskDayUpdateUiState> = combine(local, snapshotFlow { note.text.toString() }) { local, text ->
        describe(local, text)
    }.stateIn(viewModelScope, SharingStarted.Eagerly, describe(local.value, note.text.toString()))

    init {
        if (shown == null) load()
        // Typing marks the note, so that its error shows from then on.
        viewModelScope.launch {
            snapshotFlow { note.text.toString() }.drop(1).collect { local.update { it.copy(draft = it.draft?.copy(noteChecked = true)) } }
        }
    }

    /** Reads the day from the server when the details screen did not hand it over. */
    fun load() {
        local.update { it.copy(loadError = null) }
        viewModelScope.launch {
            try {
                val day = repository.assignedDay(dayId)
                shown = day
                local.update { it.copy(draft = draftOf(day)) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                local.update { it.copy(loadError = failure) }
            }
        }
    }

    fun chooseStatus(status: TaskStatus) = local.update { it.copy(draft = it.draft?.withStatus(status)) }

    /** The camera opened by itself has been opened; it does not open again. */
    fun photoTaken() = local.update { it.copy(takesPhotoNow = false) }

    /** True when the field has room for another file; else the user is told the limit. */
    fun canAddFiles(): Boolean {
        val count = local.value.draft?.files?.size ?: return false
        val rules = state.value.pickRules
        if (rules.hasRoom(count)) return true
        messenger.show(uiText(R.string.file_count_limit, rules.maxCount), MessageKind.ERROR)
        return false
    }

    /** Adds what the picker returned, after the checks of the field. */
    fun addFiles(picked: List<LocalFile>) {
        val draft = local.value.draft ?: return
        val rules = state.value.pickRules
        val result = rules.check(picked, draft.files.size)
        reportPick(messenger, result, rules)
        if (result.accepted.isNotEmpty()) local.update { it.copy(draft = it.draft?.copy(files = it.draft.files + result.accepted)) }
    }

    fun removeFile(file: LocalFile) = local.update { it.copy(draft = it.draft?.copy(files = it.draft.files - file)) }

    /** Sends the update, then reads the day again so that the details show it. */
    fun submit() {
        if (local.value.isSaving) return
        val draft = state.value.draft?.copy(noteChecked = true, submitted = true) ?: return
        local.update { it.copy(draft = it.draft?.copy(noteChecked = true, submitted = true)) }
        if (draft.missesFiles) {
            messenger.show(uiText(R.string.please_select_document), MessageKind.ERROR)
            return
        }
        if (draft.noteError != null) return
        if (!draft.isEdited) {
            // As the Flutter form: nothing changed still reads as saved.
            messenger.showSuccess(uiText(R.string.task_updated_successfully))
            eventChannel.trySend(TaskDayUpdateEvent.Done(refreshed = false))
            return
        }
        local.update { it.copy(isSaving = true) }
        viewModelScope.launch {
            try {
                val stored = uploads.uploadTaskFiles(draft.files) { it.mimeType }
                repository.updateDay(draft.request(dayId, stored))
                val refreshed = readAgain()
                messenger.showSuccess(uiText(R.string.task_updated_successfully))
                eventChannel.trySend(TaskDayUpdateEvent.Done(refreshed = refreshed))
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(isSaving = false) }
            }
        }
    }

    // The update has been saved; reading the day again is a courtesy that may fail.
    private suspend fun readAgain(): Boolean = try {
        val fresh = repository.assignedDay(dayId)
        records.recordUpdate(shown?.let(fresh::mergedInto) ?: fresh)
        true
    } catch (cancelled: CancellationException) {
        throw cancelled
    } catch (_: Exception) {
        false
    }

    private fun draftOf(day: TaskDay) = TaskDayUpdateDraft.of(day, completes)

    private fun describe(local: Local, note: String) = TaskDayUpdateUiState(
        draft = local.draft?.copy(note = note),
        isSaving = local.isSaving,
        loadError = local.loadError,
        photoFirst = completes,
        // Only once the form is there: the camera opens over the form, not over a loading screen.
        takesPhotoNow = local.takesPhotoNow && local.draft != null,
    )

    private data class Local(
        val draft: TaskDayUpdateDraft? = null,
        val isSaving: Boolean = false,
        val loadError: Throwable? = null,
        val takesPhotoNow: Boolean = false,
    )

    companion object {
        /** The note field cuts what is typed here. */
        const val NOTE_LIMIT = TaskTextRule.NOTE_INPUT_LIMIT
    }
}

