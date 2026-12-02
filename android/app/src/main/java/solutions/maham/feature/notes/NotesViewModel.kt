package solutions.maham.feature.notes

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.setTextAndPlaceCursorAtEnd
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import java.io.File
import java.time.ZoneId
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.AttachedFile
import solutions.maham.core.model.Note
import solutions.maham.core.note.NOTE_FILE_RULES
import solutions.maham.core.note.NoteDraft
import solutions.maham.core.note.NoteFileBody
import solutions.maham.core.note.NoteRules
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.repository.NoteRepository
import solutions.maham.core.repository.UploadRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.task.LocalFile
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.designsystem.component.onSearchSettled
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.message.reportFileUnavailable
import solutions.maham.designsystem.message.reportPick
import solutions.maham.designsystem.text.uiText

/**
 * The add or edit sheet while it is open.
 *
 * @property storedFiles the files of the note being edited that are kept; [newFiles] the picked ones.
 * @property showsErrors true once a save was tried: a missing title or description then says so.
 */
data class NoteSheet(
    val note: Note? = null,
    val storedFiles: List<AttachedFile> = emptyList(),
    val newFiles: List<LocalFile> = emptyList(),
    val showsErrors: Boolean = false,
    val isSaving: Boolean = false,
) {
    val isEditing: Boolean
        get() = note != null

    val fileCount: Int
        get() = storedFiles.size + newFiles.size
}

/**
 * @property tabs the account types of who wrote the notes, one tab each; one tab draws no tab bar.
 * @property deleting the note whose deletion waits for the user's answer; [isDeleting] while it is sent.
 */
data class NotesUiState(
    val rules: NoteRules,
    val tabs: List<AccountType>,
    val tab: AccountType,
    val list: PagedList<Note> = PagedList(),
    val sheet: NoteSheet? = null,
    val deleting: Note? = null,
    val isDeleting: Boolean = false,
    val zone: ZoneId = ZoneId.systemDefault(),
) {
    val canAdd: Boolean
        get() = rules.canAdd(tab)
}

/**
 * "Notes" ("Mark or Note" for an employee): the notes the viewer may read, one tab per account
 * type of who wrote them, searched by title and description; and the viewer's own notes, which
 * they write, change and delete.
 */
@HiltViewModel(assistedFactory = NotesViewModel.Factory::class)
class NotesViewModel @AssistedInject constructor(
    @Assisted private val siteId: String?,
    private val repository: NoteRepository,
    private val uploads: UploadRepository,
    private val sessionManager: SessionManager,
    private val mediaUrls: MediaUrls,
    private val messenger: AppMessenger,
    private val time: TimeSource,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(siteId: String?): NotesViewModel
    }

    /** The search box; the list follows it once the user stops typing. */
    val search = TextFieldState()

    /** The title and description fields of the sheet. */
    val title = TextFieldState()
    val description = TextFieldState()

    private val local = MutableStateFlow(Local())

    private val pager = Pager { page, pageSize ->
        val state = state.value
        repository.notes(page, pageSize, state.rules.query(state.tab, search.text.toString().trim().takeIf { it.isNotEmpty() }))
    }

    val state: StateFlow<NotesUiState> = combine(pager.state, sessionManager.state, local, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(pager.state.value, sessionManager.state.value, local.value))

    init {
        // Also when the permission arrives while the screen is open.
        viewModelScope.launch {
            sessionManager.state.map { rulesOf(it).canView }.distinctUntilChanged().collect { allowed -> if (allowed) refresh() }
        }
        viewModelScope.launch { search.onSearchSettled { if (state.value.rules.canView) pager.refresh() } }
    }

    private fun rulesOf(session: SessionState) = NoteRules(Access.of(session), session.user?.id, siteId)

    private fun describe(list: PagedList<Note>, session: SessionState, local: Local): NotesUiState {
        val rules = rulesOf(session)
        val tabs = rules.tabs
        return NotesUiState(
            rules = rules,
            tabs = tabs,
            tab = tabs.getOrElse(local.tabIndex) { tabs.first() },
            list = list,
            sheet = local.sheet,
            deleting = local.deleting,
            isDeleting = local.isDeleting,
            zone = CompanyTime.zoneOf(session.user),
        )
    }

    fun refresh() {
        if (!state.value.rules.canView) return
        viewModelScope.launch { pager.refresh() }
    }

    fun loadMore() {
        viewModelScope.launch { pager.loadMore() }
    }

    fun retry() {
        viewModelScope.launch { pager.retry() }
    }

    /** Another tab: its list replaces the last one. */
    fun selectTab(index: Int) {
        if (index == local.value.tabIndex) return
        local.update { it.copy(tabIndex = index) }
        pager.edit { emptyList() }
        refresh()
    }

    fun fileUrl(path: String?): String? = mediaUrls.fileUrl(path)

    fun fileUnavailable() = messenger.reportFileUnavailable()

    // The sheet

    fun add() {
        if (!state.value.canAdd) return
        openSheet(null)
    }

    fun edit(note: Note) {
        if (!state.value.rules.canChange(note) || note.id.isNullOrEmpty()) return
        openSheet(note)
    }

    private fun openSheet(note: Note?) {
        val draft = note?.let(NoteDraft::of) ?: NoteDraft()
        title.setTextAndPlaceCursorAtEnd(draft.title)
        description.setTextAndPlaceCursorAtEnd(draft.description)
        local.update { it.copy(sheet = NoteSheet(note = note, storedFiles = draft.storedFiles)) }
    }

    fun dismissSheet() {
        if (local.value.sheet?.isSaving == true) return
        local.update { it.copy(sheet = null) }
    }

    /** Whether the picker may add another file; says why not when it may not. */
    fun canPickFiles(): Boolean {
        val sheet = local.value.sheet ?: return false
        if (sheet.isSaving) return false
        if (!NOTE_FILE_RULES.hasRoom(sheet.fileCount)) {
            messenger.show(uiText(R.string.file_count_limit, NOTE_FILE_RULES.maxCount), MessageKind.ERROR)
            return false
        }
        return true
    }

    fun onFilesPicked(picked: List<LocalFile>) {
        val sheet = local.value.sheet ?: return
        val result = NOTE_FILE_RULES.check(picked, sheet.fileCount)
        reportPick(messenger, result, NOTE_FILE_RULES)
        if (result.accepted.isNotEmpty()) editSheet { it.copy(newFiles = it.newFiles + result.accepted) }
    }

    fun removeNewFile(file: LocalFile) = editSheet { if (it.isSaving) it else it.copy(newFiles = it.newFiles - file) }

    fun removeStoredFile(file: AttachedFile) = editSheet { if (it.isSaving) it else it.copy(storedFiles = it.storedFiles - file) }

    /**
     * Uploads the picked files and saves the note. The sheet closes once the note is saved; when
     * saving fails it stays open with what was typed.
     */
    fun save() {
        val sheet = local.value.sheet ?: return
        if (sheet.isSaving) return
        val draft = (sheet.note?.let(NoteDraft::of) ?: NoteDraft()).copy(
            title = title.text.toString(),
            description = description.text.toString(),
            storedFiles = sheet.storedFiles,
            newFiles = sheet.newFiles,
        )
        if (!draft.isValid) {
            editSheet { it.copy(showsErrors = true) }
            return
        }
        editSheet { it.copy(showsErrors = true, isSaving = true) }
        viewModelScope.launch {
            try {
                val uploaded = draft.newFiles.map { file ->
                    NoteFileBody.uploaded(uploads.uploadFile(File(file.path), file.mimeType, UPLOAD_FOLDER), file)
                }
                repository.save(draft.request(time.now(), uploaded))
                local.update { it.copy(sheet = null) }
                pager.refresh()
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
                editSheet { it.copy(isSaving = false) }
            }
        }
    }

    // Deleting

    fun askToDelete(note: Note) {
        if (!state.value.rules.canChange(note) || note.id.isNullOrEmpty()) return
        local.update { it.copy(deleting = note) }
    }

    fun dismissDelete() {
        if (!local.value.isDeleting) local.update { it.copy(deleting = null) }
    }

    fun confirmDelete() {
        val id = local.value.deleting?.id ?: return
        if (local.value.isDeleting) return
        local.update { it.copy(isDeleting = true) }
        viewModelScope.launch {
            try {
                repository.delete(id)
                local.update { it.copy(deleting = null) }
                pager.refresh()
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(isDeleting = false) }
            }
        }
    }

    private fun editSheet(change: (NoteSheet) -> NoteSheet) = local.update { now -> now.copy(sheet = now.sheet?.let(change)) }

    private data class Local(
        val tabIndex: Int = 0,
        val sheet: NoteSheet? = null,
        val deleting: Note? = null,
        val isDeleting: Boolean = false,
    )

    private companion object {
        /** The folder the Flutter notes store their files under. */
        const val UPLOAD_FOLDER = "document"
    }
}
