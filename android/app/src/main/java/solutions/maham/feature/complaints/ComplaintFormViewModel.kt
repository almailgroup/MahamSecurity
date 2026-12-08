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
import solutions.maham.core.complaint.ComplaintDraft
import solutions.maham.core.complaint.ComplaintPriority
import solutions.maham.core.complaint.ComplaintRecords
import solutions.maham.core.dashboard.PendingCounts
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.AssignableRole
import solutions.maham.core.model.AttachedFile
import solutions.maham.core.model.Complaint
import solutions.maham.core.model.FileBody
import solutions.maham.core.repository.ComplaintRepository
import solutions.maham.core.repository.UploadRepository
import solutions.maham.core.repository.uploadTaskFiles
import solutions.maham.core.task.LocalFile
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.message.reportPick
import solutions.maham.designsystem.text.uiText

/** Which pick list of the complaint form is open. */
enum class ComplaintFormPicker { ROLE, PRIORITY }

/**
 * @property missing the complaint being changed is no longer known, for example after the app
 *   was restored; the form then cannot be filled in.
 * @property roles the roles the complaint can go to, picked by their names.
 * @property showsAllErrors "Create" was tapped before the form was finished: every missing
 *   field says so, not only the ones the user changed.
 */
data class ComplaintFormUiState(
    val draft: ComplaintDraft,
    val missing: Boolean = false,
    val roles: List<AssignableRole> = emptyList(),
    val rolesLoading: Boolean = false,
    val picker: ComplaintFormPicker? = null,
    val choosingFileSource: Boolean = false,
    val isSaving: Boolean = false,
    val showsAllErrors: Boolean = false,
) {
    val isEdit: Boolean
        get() = draft.isEdit

    /** Shown under the role field once every missing field is to say so. */
    val roleMissing: Boolean
        get() = showsAllErrors && !rolesLoading && draft.roleIdIn(roles) == null

    val roleNames: List<String>
        get() = roles.mapNotNull { it.roleName?.takeIf(String::isNotEmpty) }

    /** There is one role to send the complaint to, and it was chosen by itself. */
    val hasOnlyRole: Boolean
        get() = roleNames.size == 1 && draft.roleName == roleNames.single()

    val canSave: Boolean
        get() = draft.isValid(roles) && !isSaving && !rolesLoading

    val canAddFiles: Boolean
        get() = COMPLAINT_FILE_RULES.hasRoom(draft.fileCount)
}

sealed interface ComplaintFormEvent {
    /** The complaint was saved; the screens behind the form load again. */
    data object Saved : ComplaintFormEvent
}

/**
 * The form a guard or a site supervisor writes a complaint in, or changes one while it waits
 * for review: the subject, the description, the role it goes to, the priority and files.
 */
@HiltViewModel(assistedFactory = ComplaintFormViewModel.Factory::class)
class ComplaintFormViewModel @AssistedInject constructor(
    @Assisted complaintId: String?,
    private val repository: ComplaintRepository,
    private val uploads: UploadRepository,
    private val records: ComplaintRecords,
    private val pendingCounts: PendingCounts,
    private val mediaUrls: MediaUrls,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(complaintId: String?): ComplaintFormViewModel
    }

    private val original: Complaint? = complaintId?.let(records::complaint)
    private val initial: ComplaintDraft? = if (complaintId == null) ComplaintDraft.add() else original?.let(ComplaintDraft::edit)

    /** The subject field. */
    val title = TextFieldState(initial?.title.orEmpty())

    /** The description field; it takes at most 500 characters. */
    val description = TextFieldState(initial?.description.orEmpty())

    private val form = MutableStateFlow(Local(draft = initial ?: ComplaintDraft.add()))

    private val texts = snapshotFlow { title.text.toString() to description.text.toString() }

    private val eventChannel = Channel<ComplaintFormEvent>(Channel.BUFFERED)

    val events: Flow<ComplaintFormEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<ComplaintFormUiState> = combine(form, texts, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(form.value, title.text.toString() to description.text.toString()))

    init {
        viewModelScope.launch { snapshotFlow { title.text.toString() }.drop(1).collect { touch { it.copy(titleTouched = true) } } }
        viewModelScope.launch { snapshotFlow { description.text.toString() }.drop(1).collect { touch { it.copy(descriptionTouched = true) } } }
        if (initial != null) loadRoles()
    }

    private fun describe(local: Local, texts: Pair<String, String>) = ComplaintFormUiState(
        draft = local.draft.copy(title = texts.first, description = texts.second),
        missing = initial == null,
        roles = local.roles,
        rolesLoading = local.rolesLoading,
        picker = local.picker,
        choosingFileSource = local.choosingFileSource,
        isSaving = local.isSaving,
        showsAllErrors = local.showsAllErrors,
    )

    private fun touch(change: (ComplaintDraft) -> ComplaintDraft) = form.update { it.copy(draft = change(it.draft)) }

    // The role a stored complaint was made for, or else the only role there is, is picked once
    // the roles are known.
    private fun loadRoles() {
        form.update { it.copy(rolesLoading = true) }
        viewModelScope.launch {
            try {
                val roles = repository.roles()
                form.update { now ->
                    val roleName = original?.let { ComplaintDraft.originalRoleName(it, roles) }
                        ?: roles.mapNotNull { it.roleName?.takeIf(String::isNotEmpty) }.singleOrNull()
                    val draft = if (now.draft.roleName.isEmpty() && roleName != null) now.draft.copy(roleName = roleName) else now.draft
                    now.copy(roles = roles, draft = draft)
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                form.update { it.copy(rolesLoading = false) }
            }
        }
    }

    fun openPicker(picker: ComplaintFormPicker) {
        if (picker == ComplaintFormPicker.ROLE && form.value.rolesLoading) return
        form.update { it.copy(picker = picker) }
    }

    fun closePicker() = form.update { it.copy(picker = null) }

    /** A tap on "Create" before the form is finished: every missing field says what it needs. */
    fun showAllErrors() = form.update {
        it.copy(showsAllErrors = true, draft = it.draft.copy(titleTouched = true, descriptionTouched = true))
    }

    fun chooseRole(roleName: String) {
        touch { it.copy(roleName = roleName) }
        closePicker()
    }

    fun choosePriority(priority: ComplaintPriority) {
        touch { it.copy(priority = priority) }
        closePicker()
    }

    // Files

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

    // Save

    fun save() {
        val local = form.value
        val draft = local.draft.copy(title = title.text.toString(), description = description.text.toString())
        if (local.isSaving || local.rolesLoading || !draft.isValid(local.roles)) return
        val roleId = draft.roleIdIn(local.roles) ?: return
        val original = original
        if (original != null && !draft.differsFrom(original, ComplaintDraft.originalRoleName(original, local.roles))) {
            // As the Flutter form: a change without a difference reads as saved.
            messenger.showSuccess(uiText(R.string.complaint_updated_successfully))
            eventChannel.trySend(ComplaintFormEvent.Saved)
            return
        }
        form.update { it.copy(isSaving = true) }
        viewModelScope.launch {
            try {
                val stored = uploads.uploadTaskFiles(draft.newFiles) { DOCUMENT_TYPE }
                    .map { FileBody.uploaded(it.path, it.name, it.size, it.type) }
                val body = draft.request(roleId, stored)
                if (draft.isEdit) repository.update(body) else repository.add(body)
                records.markChanged()
                pendingCounts.refresh()
                messenger.showSuccess(uiText(if (draft.isEdit) R.string.complaint_updated_successfully else R.string.complaint_added))
                eventChannel.trySend(ComplaintFormEvent.Saved)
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
        val draft: ComplaintDraft,
        val roles: List<AssignableRole> = emptyList(),
        val rolesLoading: Boolean = false,
        val picker: ComplaintFormPicker? = null,
        val choosingFileSource: Boolean = false,
        val isSaving: Boolean = false,
        val showsAllErrors: Boolean = false,
    )

    private companion object {
        // What the Flutter complaint form calls every uploaded file.
        const val DOCUMENT_TYPE = "document"
    }
}
