package solutions.maham.feature.incidents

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
import solutions.maham.core.dashboard.PendingCounts
import solutions.maham.core.incident.INCIDENT_FILE_RULES
import solutions.maham.core.incident.IncidentAction
import solutions.maham.core.incident.IncidentReportRecords
import solutions.maham.core.incident.IncidentResponseDraft
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.AttachedFile
import solutions.maham.core.model.FileBody
import solutions.maham.core.repository.IncidentReportRepository
import solutions.maham.core.repository.UploadRepository
import solutions.maham.core.repository.uploadTaskFiles
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.user
import solutions.maham.core.task.LocalFile
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.message.reportPick
import solutions.maham.designsystem.text.uiText

/** @property missing the report is no longer known, for example after the app was restored. */
data class IncidentResponseUiState(
    val draft: IncidentResponseDraft,
    val missing: Boolean = false,
    val choosingAction: Boolean = false,
    val choosingFileSource: Boolean = false,
    val isSaving: Boolean = false,
) {
    val canSave: Boolean
        get() = draft.isValid && !isSaving

    val canAddFiles: Boolean
        get() = INCIDENT_FILE_RULES.hasRoom(draft.fileCount)
}

sealed interface IncidentResponseEvent {
    data object Done : IncidentResponseEvent
}

/**
 * "Incident Report Response Details": the answer of the viewer's side to a report: its state,
 * the words and files. The site side answers for a site supervisor, the company side otherwise.
 */
@HiltViewModel(assistedFactory = IncidentResponseViewModel.Factory::class)
class IncidentResponseViewModel @AssistedInject constructor(
    @Assisted reportId: String,
    private val repository: IncidentReportRepository,
    private val uploads: UploadRepository,
    private val records: IncidentReportRecords,
    private val pendingCounts: PendingCounts,
    sessionManager: SessionManager,
    private val mediaUrls: MediaUrls,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(reportId: String): IncidentResponseViewModel
    }

    private val forSite = sessionManager.state.value.user?.accountType.let {
        it == AccountType.SITE_SUPERVISOR || it == AccountType.SITE_MANAGEMENT
    }
    private val initial: IncidentResponseDraft? = records.report(reportId)?.let { IncidentResponseDraft.of(it, forSite) }

    /** The answer field; it takes at most 500 characters. */
    val response = TextFieldState(initial?.response.orEmpty())

    private val form = MutableStateFlow(
        Local(draft = initial ?: IncidentResponseDraft(reportId, forSite, isEdit = false, action = IncidentAction.PENDING, response = "")),
    )

    private val eventChannel = Channel<IncidentResponseEvent>(Channel.BUFFERED)

    val events: Flow<IncidentResponseEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<IncidentResponseUiState> = combine(form, snapshotFlow { response.text.toString() }, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(form.value, response.text.toString()))

    init {
        viewModelScope.launch { snapshotFlow { response.text.toString() }.drop(1).collect { touch { it.copy(responseTouched = true) } } }
    }

    private fun describe(local: Local, text: String) = IncidentResponseUiState(
        draft = local.draft.copy(response = text),
        missing = initial == null,
        choosingAction = local.choosingAction,
        choosingFileSource = local.choosingFileSource,
        isSaving = local.isSaving,
    )

    private fun touch(change: (IncidentResponseDraft) -> IncidentResponseDraft) = form.update { it.copy(draft = change(it.draft)) }

    /** A tap on the button before the response is right: the response says what it needs. */
    fun showAllErrors() = touch { it.copy(responseTouched = true) }

    fun openActions() = form.update { it.copy(choosingAction = true) }

    fun closeActions() = form.update { it.copy(choosingAction = false) }

    fun chooseAction(action: IncidentAction) {
        touch { it.copy(action = action) }
        closeActions()
    }

    fun fileUrl(path: String): String? = mediaUrls.fileUrl(path)

    fun addFiles() {
        if (!state.value.canAddFiles) {
            messenger.show(uiText(R.string.file_count_limit, INCIDENT_FILE_RULES.maxCount), MessageKind.ERROR)
            return
        }
        form.update { it.copy(choosingFileSource = true) }
    }

    fun closeFileSource() = form.update { it.copy(choosingFileSource = false) }

    fun onFilesPicked(picked: List<LocalFile>) {
        val result = INCIDENT_FILE_RULES.check(picked, form.value.draft.fileCount)
        reportPick(messenger, result, INCIDENT_FILE_RULES)
        if (result.accepted.isNotEmpty()) touch { it.copy(newFiles = it.newFiles + result.accepted) }
    }

    fun removeNewFile(file: LocalFile) = touch { it.copy(newFiles = it.newFiles - file) }

    fun removeKeptFile(file: AttachedFile) = touch { it.copy(keptFiles = it.keptFiles - file) }

    /** Checks the answer strictly, then sends it for the viewer's side. */
    fun save() {
        if (initial == null || form.value.isSaving) return
        touch { it.copy(responseTouched = true) }
        val draft = form.value.draft.copy(response = response.text.toString())
        if (!draft.isValid) return
        form.update { it.copy(isSaving = true) }
        viewModelScope.launch {
            try {
                val stored = uploads.uploadTaskFiles(draft.newFiles) { DOCUMENT_TYPE }
                    .map { FileBody.uploaded(it.path, it.name, it.size, it.type) }
                repository.respond(draft.request(stored), asSite = draft.forSite)
                records.markChanged()
                pendingCounts.refresh()
                messenger.showSuccess(
                    uiText(if (draft.isEdit) R.string.incident_report_response_updated_successfully else R.string.incident_report_response_added_successfully),
                )
                eventChannel.trySend(IncidentResponseEvent.Done)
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
        val draft: IncidentResponseDraft,
        val choosingAction: Boolean = false,
        val choosingFileSource: Boolean = false,
        val isSaving: Boolean = false,
    )

    private companion object {
        // What the Flutter answer form calls every uploaded file.
        const val DOCUMENT_TYPE = "document"
    }
}
