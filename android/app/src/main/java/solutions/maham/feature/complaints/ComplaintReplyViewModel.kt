package solutions.maham.feature.complaints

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
import solutions.maham.core.complaint.COMPLAINT_FILE_RULES
import solutions.maham.core.complaint.ComplaintRecords
import solutions.maham.core.complaint.ComplaintReplyDraft
import solutions.maham.core.dashboard.PendingCounts
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.AttachedFile
import solutions.maham.core.model.Complaint
import solutions.maham.core.model.ComplaintStatus
import solutions.maham.core.model.FileBody
import solutions.maham.core.model.Permission
import solutions.maham.core.repository.ComplaintRepository
import solutions.maham.core.repository.UploadRepository
import solutions.maham.core.repository.uploadTaskFiles
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.task.LocalFile
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.message.reportPick
import solutions.maham.designsystem.text.uiText

/**
 * @property canOpen false for a company role without `complaint_reply`.
 * @property missing the complaint is no longer known, for example after the app was restored.
 */
data class ComplaintReplyUiState(
    val draft: ComplaintReplyDraft,
    val canOpen: Boolean = true,
    val missing: Boolean = false,
    val choosingStatus: Boolean = false,
    val choosingFileSource: Boolean = false,
    val isSaving: Boolean = false,
) {
    val canSave: Boolean
        get() = draft.isValid && !isSaving

    val canAddFiles: Boolean
        get() = COMPLAINT_FILE_RULES.hasRoom(draft.fileCount)
}

sealed interface ComplaintReplyEvent {
    /** The reply was sent, or nothing had changed; the form closes. */
    data object Done : ComplaintReplyEvent
}

/** "Reply Complaint": the new state of a complaint, the reply and its files. */
@HiltViewModel(assistedFactory = ComplaintReplyViewModel.Factory::class)
class ComplaintReplyViewModel @AssistedInject constructor(
    @Assisted complaintId: String,
    private val repository: ComplaintRepository,
    private val uploads: UploadRepository,
    private val records: ComplaintRecords,
    private val pendingCounts: PendingCounts,
    private val sessionManager: SessionManager,
    private val mediaUrls: MediaUrls,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(complaintId: String): ComplaintReplyViewModel
    }

    private val original: Complaint? = records.complaint(complaintId)

    /** The reply field; it takes at most 500 characters. */
    val reply = TextFieldState(original?.reply.orEmpty())

    private val form = MutableStateFlow(
        Local(draft = original?.let(ComplaintReplyDraft::of) ?: ComplaintReplyDraft(complaintId, ComplaintStatus.PENDING, "")),
    )

    private val eventChannel = Channel<ComplaintReplyEvent>(Channel.BUFFERED)

    val events: Flow<ComplaintReplyEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<ComplaintReplyUiState> = combine(form, snapshotFlow { reply.text.toString() }, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(form.value, reply.text.toString()))

    init {
        viewModelScope.launch { snapshotFlow { reply.text.toString() }.drop(1).collect { touch { it.copy(replyTouched = true) } } }
    }

    private fun describe(local: Local, text: String) = ComplaintReplyUiState(
        draft = local.draft.copy(reply = text),
        canOpen = Access.of(sessionManager.state.value).allows(Permission.COMPLAINT_REPLY),
        missing = original == null,
        choosingStatus = local.choosingStatus,
        choosingFileSource = local.choosingFileSource,
        isSaving = local.isSaving,
    )

    private fun touch(change: (ComplaintReplyDraft) -> ComplaintReplyDraft) = form.update { it.copy(draft = change(it.draft)) }

    /** A tap on "Update" before the reply is right: the reply says what it needs. */
    fun showAllErrors() = touch { it.copy(replyTouched = true) }

    fun openStatus() = form.update { it.copy(choosingStatus = true) }

    fun closeStatus() = form.update { it.copy(choosingStatus = false) }

    fun chooseStatus(status: ComplaintStatus) {
        touch { it.copy(status = status) }
        closeStatus()
    }

    fun fileUrl(path: String): String? = mediaUrls.fileUrl(path)

    fun addFiles() {
        if (!state.value.canAddFiles) {
            messenger.show(uiText(R.string.file_count_limit, COMPLAINT_FILE_RULES.maxCount), MessageKind.ERROR)
            return
        }
        form.update { it.copy(choosingFileSource = true) }
    }

    fun closeFileSource() = form.update { it.copy(choosingFileSource = false) }

    fun onFilesPicked(picked: List<LocalFile>) {
        val result = COMPLAINT_FILE_RULES.check(picked, form.value.draft.fileCount)
        reportPick(messenger, result, COMPLAINT_FILE_RULES)
        if (result.accepted.isNotEmpty()) touch { it.copy(newFiles = it.newFiles + result.accepted) }
    }

    fun removeNewFile(file: LocalFile) = touch { it.copy(newFiles = it.newFiles - file) }

    fun removeExistingFile(file: AttachedFile) = touch { it.withoutExistingFile(file) }

    fun save() {
        val original = original ?: return
        val draft = form.value.draft.copy(reply = reply.text.toString())
        if (!draft.isValid || form.value.isSaving || !state.value.canOpen) return
        if (!draft.differsFrom(original)) {
            // As the Flutter form: nothing changed, so the form just closes.
            eventChannel.trySend(ComplaintReplyEvent.Done)
            return
        }
        form.update { it.copy(isSaving = true) }
        viewModelScope.launch {
            try {
                val stored = uploads.uploadTaskFiles(draft.newFiles) { DOCUMENT_TYPE }
                    .map { FileBody.uploaded(it.path, it.name, it.size, it.type) }
                repository.reply(draft.request(stored))
                records.markChanged()
                pendingCounts.refresh()
                messenger.showSuccess(uiText(R.string.complaint_updated_successfully))
                eventChannel.trySend(ComplaintReplyEvent.Done)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                form.update { it.copy(isSaving = false) }
            }
        }
    }

    private data class Local(
        val draft: ComplaintReplyDraft,
        val choosingStatus: Boolean = false,
        val choosingFileSource: Boolean = false,
        val isSaving: Boolean = false,
    )

    private companion object {
        // What the Flutter reply form calls every uploaded file.
        const val DOCUMENT_TYPE = "document"
    }
}
