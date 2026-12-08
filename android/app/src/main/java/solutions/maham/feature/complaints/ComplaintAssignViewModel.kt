package solutions.maham.feature.complaints

import androidx.compose.foundation.text.input.TextFieldState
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
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.complaint.ComplaintAssignType
import solutions.maham.core.complaint.ComplaintAssignmentDraft
import solutions.maham.core.complaint.ComplaintRecords
import solutions.maham.core.complaint.ComplaintType
import solutions.maham.core.dashboard.PendingCounts
import solutions.maham.core.model.AssignableRole
import solutions.maham.core.model.Complaint
import solutions.maham.core.model.ComplaintAssigneeOption
import solutions.maham.core.repository.ComplaintRepository
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText

/** Which pick list of the approve form is open. */
enum class ComplaintAssignPicker { KIND, ROLE, SITE, SUPERVISOR }

/**
 * @property reassign the complaint is assigned again rather than approved.
 * @property missing the complaint is no longer known, for example after the app was restored.
 */
data class ComplaintAssignUiState(
    val draft: ComplaintAssignmentDraft,
    val reassign: Boolean,
    val missing: Boolean = false,
    val picker: ComplaintAssignPicker? = null,
    val isSaving: Boolean = false,
) {
    /** An employee's complaint has its own helper text, which mentions site supervisors. */
    val isEmployeeComplaint: Boolean
        get() = draft.complainType == ComplaintType.EMPLOYEE

    val canSubmit: Boolean
        get() = draft.canSubmit && !isSaving
}

sealed interface ComplaintAssignEvent {
    data object Done : ComplaintAssignEvent
}

/**
 * "Approve Complaint" and "Assign Complaint": hands a complaint to the members of a role, a
 * site supervisor or a site management, with a note.
 */
@HiltViewModel(assistedFactory = ComplaintAssignViewModel.Factory::class)
class ComplaintAssignViewModel @AssistedInject constructor(
    @Assisted complaintId: String,
    @Assisted private val reassign: Boolean,
    private val repository: ComplaintRepository,
    private val records: ComplaintRecords,
    private val pendingCounts: PendingCounts,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(complaintId: String, reassign: Boolean): ComplaintAssignViewModel
    }

    private val complaint: Complaint? = records.complaint(complaintId)

    /** The note; it takes at most [ComplaintAssignmentDraft.NOTES_LIMIT] characters. */
    val notes = TextFieldState(complaint?.assignmentNotes?.trim().orEmpty())

    private val form = MutableStateFlow(
        Local(draft = complaint?.let(ComplaintAssignmentDraft::of) ?: ComplaintAssignmentDraft(complaintId, complainType = null)),
    )

    private val eventChannel = Channel<ComplaintAssignEvent>(Channel.BUFFERED)

    val events: Flow<ComplaintAssignEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<ComplaintAssignUiState> = form.map(::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(form.value))

    init {
        if (complaint != null) loadRoles(pickOriginal = true)
    }

    private fun describe(local: Local) = ComplaintAssignUiState(
        draft = local.draft,
        reassign = reassign,
        missing = complaint == null,
        picker = local.picker,
        isSaving = local.isSaving,
    )

    private fun edit(change: (ComplaintAssignmentDraft) -> ComplaintAssignmentDraft) = form.update { it.copy(draft = change(it.draft)) }

    private fun loadRoles(pickOriginal: Boolean) {
        edit { it.copy(rolesLoading = true) }
        viewModelScope.launch {
            val roles = try {
                repository.roles()
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (_: Exception) {
                // As the Flutter form: the role picker then offers nothing.
                edit { it.copy(rolesLoading = false) }
                return@launch
            }
            val original = complaint
            edit { draft -> if (pickOriginal && original != null) draft.withOriginalRole(original, roles) else draft.copy(roles = roles, rolesLoading = false) }
            form.value.draft.role?.takeIf { it.canHandleComplaints }?.let(::loadMembers)
        }
    }

    private fun loadMembers(role: AssignableRole) {
        val roleId = role.id.orEmpty()
        if (roleId.isEmpty()) return
        edit { it.copy(membersLoading = true) }
        viewModelScope.launch {
            val members = try {
                repository.members(roleId)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (_: Exception) {
                emptyList()
            }
            edit { draft -> if (draft.role?.id == roleId) draft.copy(members = members, membersLoading = false) else draft }
        }
    }

    private fun loadDefaultSites() {
        val complaintId = form.value.draft.complaintId
        edit { it.copy(sitesLoading = true) }
        viewModelScope.launch {
            val sites = try {
                repository.defaultSites(complaintId)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (_: Exception) {
                edit { it.copy(sitesLoading = false) }
                return@launch
            }
            edit { it.withDefaultSites(sites.sites, sites.supervisors) }
        }
    }

    // Pickers

    fun openPicker(picker: ComplaintAssignPicker) {
        if (picker == ComplaintAssignPicker.ROLE && form.value.draft.rolesLoading) return
        form.update { it.copy(picker = picker) }
    }

    fun closePicker() = form.update { it.copy(picker = null) }

    fun chooseKind(kind: ComplaintAssignType) {
        closePicker()
        edit { it.withKind(kind) }
        when (kind) {
            ComplaintAssignType.SITE_SUPERVISOR, ComplaintAssignType.SITE_MANAGEMENT -> loadDefaultSites()
            ComplaintAssignType.ROLE -> {
                val draft = form.value.draft
                if (draft.roles.isEmpty() && !draft.rolesLoading) loadRoles(pickOriginal = false)
            }
        }
    }

    fun chooseRole(role: AssignableRole) {
        closePicker()
        edit { it.withRole(role) }
        if (role.canHandleComplaints) loadMembers(role)
    }

    fun toggleMember(memberId: String) = edit { it.toggleMember(memberId) }

    fun chooseSite(option: ComplaintAssigneeOption) {
        closePicker()
        edit { it.copy(siteId = option.id, error = null) }
    }

    fun chooseSupervisor(option: ComplaintAssigneeOption) {
        closePicker()
        edit { it.copy(supervisorId = option.id, error = null) }
    }

    /**
     * A tap on the button while the chosen role cannot take the complaint: the role's message is
     * on screen already; anything else missing says so too.
     */
    fun showAllErrors() = edit { it.copy(error = it.missing()) }

    // Save

    fun submit() {
        if (!state.value.canSubmit || complaint == null) return
        val draft = form.value.draft.copy(notes = notes.text.toString())
        val missing = draft.missing()
        if (missing != null) {
            edit { it.copy(error = missing) }
            return
        }
        form.update { it.copy(isSaving = true, draft = it.draft.copy(error = null)) }
        viewModelScope.launch {
            try {
                val body = draft.request()
                if (reassign) repository.reassign(body) else repository.approve(body)
                records.markChanged()
                pendingCounts.refresh()
                messenger.showSuccess(uiText(if (reassign) R.string.assign_complaint_success else R.string.approve_complaint_success))
                eventChannel.trySend(ComplaintAssignEvent.Done)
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
        val draft: ComplaintAssignmentDraft,
        val picker: ComplaintAssignPicker? = null,
        val isSaving: Boolean = false,
    )
}
