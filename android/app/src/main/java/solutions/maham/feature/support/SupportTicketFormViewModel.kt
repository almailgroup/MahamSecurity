package solutions.maham.feature.support

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.runtime.snapshotFlow
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import java.io.File
import javax.inject.Inject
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
import solutions.maham.core.model.AssignableRole
import solutions.maham.core.repository.SupportTicketRepository
import solutions.maham.core.repository.UploadRepository
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.user
import solutions.maham.core.support.SUPPORT_TICKET_FILE_RULES
import solutions.maham.core.support.SupportTicketDraft
import solutions.maham.core.support.SupportTicketUpdates
import solutions.maham.core.task.LocalFile
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.message.reportPick
import solutions.maham.designsystem.text.uiText

/**
 * @property rolesFailed the roles could not be read; the picker then offers nothing.
 * @property showsAllErrors "Submit" was tapped before the form was finished: every missing
 *   field says so.
 */
data class SupportTicketFormUiState(
    val draft: SupportTicketDraft,
    val roles: List<AssignableRole> = emptyList(),
    val rolesLoading: Boolean = false,
    val choosingRole: Boolean = false,
    val choosingFileSource: Boolean = false,
    val isSaving: Boolean = false,
    val showsAllErrors: Boolean = false,
) {
    /** Shown under the role field once every missing field is to say so. */
    val roleMissing: Boolean
        get() = showsAllErrors && draft.needsRole && !rolesLoading && draft.roleIdIn(roles) == null

    val canSubmit: Boolean
        get() = draft.isValid(roles) && !isSaving && !rolesLoading

    val canAddFiles: Boolean
        get() = SUPPORT_TICKET_FILE_RULES.hasRoom(draft.files.size)

    /** There is one role to send the ticket to, and it was chosen by itself. */
    val hasOnlyRole: Boolean
        get() = roles.mapNotNull { it.roleName?.takeIf(String::isNotEmpty) }.singleOrNull()?.let { it == draft.roleName } == true
}

sealed interface SupportTicketFormEvent {
    data object Saved : SupportTicketFormEvent
}

/**
 * "Create New Ticket": the subject, the first message, up to five files, and for a guard or a
 * site supervisor the company role the ticket goes to (`CreateTicketView`).
 */
@HiltViewModel
class SupportTicketFormViewModel @Inject constructor(
    sessionManager: SessionManager,
    private val repository: SupportTicketRepository,
    private val uploads: UploadRepository,
    private val updates: SupportTicketUpdates,
    private val pendingCounts: PendingCounts,
    private val messenger: AppMessenger,
) : ViewModel() {

    /** The subject; it takes at most 100 characters. */
    val title = TextFieldState()

    /** The first message. */
    val message = TextFieldState()

    private val form = MutableStateFlow(Local(SupportTicketDraft.forAccount(sessionManager.state.value.user?.accountType)))

    private val texts = snapshotFlow { title.text.toString() to message.text.toString() }

    private val eventChannel = Channel<SupportTicketFormEvent>(Channel.BUFFERED)

    val events: Flow<SupportTicketFormEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<SupportTicketFormUiState> = combine(form, texts, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(form.value, "" to ""))

    init {
        viewModelScope.launch { snapshotFlow { title.text.toString() }.drop(1).collect { edit { it.copy(titleTouched = true) } } }
        viewModelScope.launch { snapshotFlow { message.text.toString() }.drop(1).collect { edit { it.copy(messageTouched = true) } } }
        if (form.value.draft.needsRole) loadRoles()
    }

    private fun describe(local: Local, texts: Pair<String, String>) = SupportTicketFormUiState(
        draft = local.draft.copy(title = texts.first, message = texts.second),
        roles = local.roles,
        rolesLoading = local.rolesLoading,
        choosingRole = local.choosingRole,
        choosingFileSource = local.choosingFileSource,
        isSaving = local.isSaving,
        showsAllErrors = local.showsAllErrors,
    )

    private fun edit(change: (SupportTicketDraft) -> SupportTicketDraft) = form.update { it.copy(draft = change(it.draft)) }

    private fun loadRoles() {
        form.update { it.copy(rolesLoading = true) }
        viewModelScope.launch {
            try {
                val roles = repository.roles()
                val onlyRole = roles.mapNotNull { it.roleName?.takeIf(String::isNotEmpty) }.singleOrNull()
                form.update { now ->
                    val draft = if (now.draft.roleName.isEmpty() && onlyRole != null) now.draft.copy(roleName = onlyRole) else now.draft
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

    /** A tap on "Submit" before the form is finished: every missing field says what it needs. */
    fun showAllErrors() {
        form.update { it.copy(showsAllErrors = true) }
        edit { it.copy(titleTouched = true, messageTouched = true) }
    }

    fun openRolePicker() {
        if (!form.value.rolesLoading) form.update { it.copy(choosingRole = true) }
    }

    fun closeRolePicker() = form.update { it.copy(choosingRole = false) }

    fun chooseRole(role: AssignableRole) {
        edit { it.copy(roleName = role.roleName.orEmpty()) }
        closeRolePicker()
    }

    // Files

    fun addFiles() {
        if (!state.value.canAddFiles) {
            messenger.show(uiText(R.string.file_count_limit, SUPPORT_TICKET_FILE_RULES.maxCount), MessageKind.ERROR)
            return
        }
        form.update { it.copy(choosingFileSource = true) }
    }

    fun closeFileSource() = form.update { it.copy(choosingFileSource = false) }

    fun onFilesPicked(picked: List<LocalFile>) {
        val result = SUPPORT_TICKET_FILE_RULES.check(picked, form.value.draft.files.size)
        reportPick(messenger, result, SUPPORT_TICKET_FILE_RULES)
        if (result.accepted.isNotEmpty()) edit { it.copy(files = it.files + result.accepted) }
    }

    fun removeFile(file: LocalFile) = edit { it.copy(files = it.files - file) }

    // Save

    /** Stores the files, then writes the ticket. A file that cannot be stored stops it. */
    fun submit() {
        val current = state.value
        if (!current.canSubmit) return
        val draft = current.draft
        val roleId = draft.roleIdIn(current.roles)
        form.update { it.copy(isSaving = true) }
        viewModelScope.launch {
            try {
                val keys = draft.files.map { uploads.uploadFile(File(it.path), it.mimeType, UPLOAD_FOLDER) }
                repository.create(draft.request(roleId, keys))
                updates.markChanged()
                pendingCounts.refresh()
                eventChannel.trySend(SupportTicketFormEvent.Saved)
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
        val draft: SupportTicketDraft,
        val roles: List<AssignableRole> = emptyList(),
        val rolesLoading: Boolean = false,
        val choosingRole: Boolean = false,
        val choosingFileSource: Boolean = false,
        val isSaving: Boolean = false,
        val showsAllErrors: Boolean = false,
    )

    companion object {
        /** The storage folder of support files. */
        const val UPLOAD_FOLDER = "support"
    }
}
