package solutions.maham.feature.support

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
import solutions.maham.core.dashboard.PendingCounts
import solutions.maham.core.model.AssignableRole
import solutions.maham.core.model.ComplaintAssigneeOption
import solutions.maham.core.model.SupportTicket
import solutions.maham.core.repository.SupportTicketRepository
import solutions.maham.core.support.SupportAssignType
import solutions.maham.core.support.SupportAssignmentDraft
import solutions.maham.core.support.SupportTicketUpdates
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText

/** Which pick list of the approve form is open. */
enum class SupportAssignPicker { KIND, ROLE, SITE, SUPERVISOR }

/**
 * @property missing the ticket is no longer known, for example after the app was restored.
 */
data class SupportAssignUiState(
    val draft: SupportAssignmentDraft,
    val missing: Boolean = false,
    val picker: SupportAssignPicker? = null,
    val isSaving: Boolean = false,
) {
    /** An escalated ticket is assigned rather than approved. */
    val assigns: Boolean
        get() = draft.escalated

    val canSubmit: Boolean
        get() = draft.canSubmit && !isSaving
}

sealed interface SupportAssignEvent {
    data object Done : SupportAssignEvent
}

/**
 * "Approve Ticket" and "Assign Ticket": hands a ticket to the members of a role, a site
 * supervisor or a site management, with a note (`_ApproveTicketDialog`).
 */
@HiltViewModel(assistedFactory = SupportTicketAssignViewModel.Factory::class)
class SupportTicketAssignViewModel @AssistedInject constructor(
    @Assisted ticketId: String,
    private val repository: SupportTicketRepository,
    private val updates: SupportTicketUpdates,
    private val pendingCounts: PendingCounts,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(ticketId: String): SupportTicketAssignViewModel
    }

    private val ticket: SupportTicket? = updates.ticket(ticketId)

    /** The note; it takes at most [SupportAssignmentDraft.NOTES_LIMIT] characters. */
    val notes = TextFieldState(ticket?.assignmentNotes?.trim().orEmpty())

    private val form = MutableStateFlow(
        Local(draft = ticket?.let(SupportAssignmentDraft::of) ?: SupportAssignmentDraft(ticketId, writerType = null, escalated = false)),
    )

    private val eventChannel = Channel<SupportAssignEvent>(Channel.BUFFERED)

    val events: Flow<SupportAssignEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<SupportAssignUiState> = form.map(::describe).stateIn(viewModelScope, SharingStarted.Eagerly, describe(form.value))

    init {
        if (ticket != null) loadRoles(pickOriginal = true)
    }

    private fun describe(local: Local) = SupportAssignUiState(
        draft = local.draft,
        missing = ticket == null,
        picker = local.picker,
        isSaving = local.isSaving,
    )

    private fun edit(change: (SupportAssignmentDraft) -> SupportAssignmentDraft) = form.update { it.copy(draft = change(it.draft)) }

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
            val original = ticket
            edit { draft -> if (pickOriginal && original != null) draft.withOriginalRole(original, roles) else draft.copy(roles = roles, rolesLoading = false) }
            form.value.draft.role?.takeIf { !it.id.isNullOrEmpty() && it.canHandleSupportTickets }?.let(::loadMembers)
        }
    }

    private fun loadMembers(role: AssignableRole) {
        val roleId = role.id.orEmpty()
        if (roleId.isEmpty()) return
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
        val ticketId = form.value.draft.ticketId
        viewModelScope.launch {
            val sites = try {
                repository.defaultSites(ticketId)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (_: Exception) {
                edit { it.copy(sitesLoading = false, sitesFailed = true) }
                return@launch
            }
            edit { draft -> if (draft.kind != SupportAssignType.ROLE) draft.withDefaultSites(sites.sites, sites.supervisors) else draft }
        }
    }

    // Pickers

    fun openPicker(picker: SupportAssignPicker) {
        if (picker == SupportAssignPicker.ROLE && form.value.draft.rolesLoading) return
        form.update { it.copy(picker = picker) }
    }

    fun closePicker() = form.update { it.copy(picker = null) }

    fun chooseKind(kind: SupportAssignType) {
        closePicker()
        edit { it.withKind(kind) }
        when (kind) {
            SupportAssignType.SITE_SUPERVISOR, SupportAssignType.SITE_MANAGEMENT -> loadDefaultSites()
            SupportAssignType.ROLE -> {
                val draft = form.value.draft
                if (draft.roles.isEmpty() && !draft.rolesLoading) loadRoles(pickOriginal = false)
            }
        }
    }

    fun chooseRole(role: AssignableRole) {
        closePicker()
        edit { it.withRole(role) }
        if (!role.id.isNullOrEmpty() && role.canHandleSupportTickets) loadMembers(role)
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
     * A tap on the button while the chosen role cannot take the ticket: the role's message is on
     * screen already; anything else missing says so too.
     */
    fun showAllErrors() = edit { it.copy(error = it.missing()) }

    // Save

    fun submit() {
        if (!state.value.canSubmit || ticket == null) return
        val draft = form.value.draft
        val missing = draft.missing()
        if (missing != null) {
            edit { it.copy(error = missing) }
            return
        }
        form.update { it.copy(isSaving = true, draft = it.draft.copy(error = null)) }
        viewModelScope.launch {
            try {
                val body = draft.request(notes.text.toString())
                if (draft.escalated) repository.assign(body) else repository.approve(body)
                updates.markChanged()
                pendingCounts.refresh()
                messenger.showSuccess(uiText(if (draft.escalated) R.string.assign_ticket_success else R.string.approve_ticket_success))
                eventChannel.trySend(SupportAssignEvent.Done)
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
        val draft: SupportAssignmentDraft,
        val picker: SupportAssignPicker? = null,
        val isSaving: Boolean = false,
    )
}
