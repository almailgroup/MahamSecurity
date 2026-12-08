package solutions.maham.feature.roles

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.model.ACTIVE_STATUS
import solutions.maham.core.model.ActiveStatusFilter
import solutions.maham.core.model.INACTIVE_STATUS
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.repository.RoleRepository
import solutions.maham.core.role.CompanyRole
import solutions.maham.core.role.RoleAction
import solutions.maham.core.role.RoleChanges
import solutions.maham.core.role.RoleQuery
import solutions.maham.core.role.RoleRules
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.designsystem.component.onSearchSettled
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText

/** A question the list asks before it switches or deletes a role. */
data class RoleQuestion(val action: RoleAction, val role: CompanyRole)

sealed interface RoleListEvent {
    /** The form, to add a role ([role] null) or to change [role]. */
    data class OpenForm(val role: CompanyRole?) : RoleListEvent
}

/**
 * @property access what the signed-in account may do; with [ownRoleId] it decides each card's buttons.
 * @property ownRoleId the role of the signed-in staff account, whose card offers no action.
 * @property statusDraft the status chosen in the open filter sheet; null while it is closed.
 * @property busyRoleId the role an action runs for.
 */
data class RoleListUiState(
    val canView: Boolean = false,
    val canAdd: Boolean = false,
    val access: Access = Access.NONE,
    val ownRoleId: String? = null,
    val list: PagedList<CompanyRole> = PagedList(),
    val status: ActiveStatusFilter = ActiveStatusFilter.ALL,
    val statusDraft: ActiveStatusFilter? = null,
    val question: RoleQuestion? = null,
    val busyRoleId: String? = null,
) {
    val isFilterApplied: Boolean
        get() = status != ActiveStatusFilter.ALL

    fun actions(role: CompanyRole): List<RoleAction> = RoleRules.roleActions(access, role, ownRoleId)
}

/**
 * "Role List" (Flutter `RoleListView`): the company's roles, searched and filtered by status,
 * with the status switch, edit and delete on each card the user may use.
 */
@HiltViewModel
class RoleListViewModel @Inject constructor(
    private val repository: RoleRepository,
    private val changes: RoleChanges,
    private val sessionManager: SessionManager,
    private val messenger: AppMessenger,
) : ViewModel() {

    val search = TextFieldState()

    private val remembered = sessionManager.filterMemory.forList(RoleListViewModel::class, ActiveStatusFilter.ALL)

    private val local = MutableStateFlow(Local(status = remembered.initial))

    private val eventChannel = Channel<RoleListEvent>(Channel.BUFFERED)

    val events: Flow<RoleListEvent> = eventChannel.receiveAsFlow()

    private val pager = Pager { page, pageSize ->
        // The Flutter list trims and lower-cases what is typed.
        val text = search.text.toString().trim().lowercase().takeIf { it.isNotEmpty() }
        repository.roles(page, pageSize, RoleQuery(search = text, status = local.value.status.isActive))
    }

    val state: StateFlow<RoleListUiState> =
        combine(pager.state, sessionManager.state, local, ::describe)
            .stateIn(viewModelScope, SharingStarted.Eagerly, describe(pager.state.value, sessionManager.state.value, local.value))

    init {
        viewModelScope.launch {
            sessionManager.state.map { Access.of(it).allows(RoleRules.ROLE_LIST) }.distinctUntilChanged().collect { allowed ->
                if (allowed) pager.refresh()
            }
        }
        viewModelScope.launch { search.onSearchSettled { if (state.value.canView) pager.refresh() } }
        // A role saved on the form shows when the list comes back.
        viewModelScope.launch { changes.version.drop(1).collect { refresh() } }
    }

    private fun describe(list: PagedList<CompanyRole>, session: SessionState, local: Local): RoleListUiState {
        val access = Access.of(session)
        return RoleListUiState(
            canView = access.allows(RoleRules.ROLE_LIST),
            canAdd = access.allows(RoleRules.ROLE_ADD),
            access = access,
            ownRoleId = session.user?.roleId?.takeIf { it.isNotEmpty() },
            list = list,
            status = local.status,
            statusDraft = local.statusDraft,
            question = local.question,
            busyRoleId = local.busyRoleId,
        )
    }

    fun refresh() {
        if (!state.value.canView) return
        viewModelScope.launch { pager.refresh() }
    }

    fun loadMore() {
        viewModelScope.launch { pager.loadMore() }
    }

    fun retry() {
        viewModelScope.launch { pager.retry() }
    }

    // Filter

    fun openStatusFilter() {
        if (state.value.canView) local.update { it.copy(statusDraft = it.status) }
    }

    fun chooseStatus(status: ActiveStatusFilter) = local.update { it.copy(statusDraft = status) }

    fun dismissStatusFilter() = local.update { it.copy(statusDraft = null) }

    fun applyStatusFilter() {
        val draft = local.value.statusDraft ?: return
        local.update { it.copy(status = draft, statusDraft = null) }
        remembered.keep(draft)
        refresh()
    }

    fun clearStatusFilter() {
        local.update { it.copy(status = ActiveStatusFilter.ALL, statusDraft = null) }
        remembered.keep(ActiveStatusFilter.ALL)
        refresh()
    }

    /** "Clear" on a list that nothing matches: the filter and the search come out, and the list loads once. */
    fun clearFilterAndSearch() {
        local.update { it.copy(status = ActiveStatusFilter.ALL, statusDraft = null) }
        remembered.keep(ActiveStatusFilter.ALL)
        if (search.text.isNotEmpty()) search.clearText() else refresh()
    }

    // Actions

    fun add() {
        if (state.value.canAdd) eventChannel.trySend(RoleListEvent.OpenForm(null))
    }

    /** A button of a card: the status switch and delete ask first. */
    fun act(role: CompanyRole, action: RoleAction) {
        if (role.id == null || action !in state.value.actions(role) || local.value.busyRoleId != null) return
        when (action) {
            RoleAction.EDIT -> eventChannel.trySend(RoleListEvent.OpenForm(role))
            RoleAction.TOGGLE_STATUS, RoleAction.DELETE -> local.update { it.copy(question = RoleQuestion(action, role)) }
        }
    }

    fun dismissQuestion() {
        if (local.value.busyRoleId == null) local.update { it.copy(question = null) }
    }

    fun confirmQuestion() {
        val question = local.value.question ?: return
        val role = question.role
        val id = role.id ?: return
        if (local.value.busyRoleId != null) return
        local.update { it.copy(busyRoleId = id) }
        viewModelScope.launch {
            try {
                when (question.action) {
                    RoleAction.TOGGLE_STATUS -> {
                        repository.toggleRoleStatus(id)
                        val flipped = if (role.isActiveRole) INACTIVE_STATUS else ACTIVE_STATUS
                        pager.edit { rows -> rows.map { if (it.id == id) it.copy(status = flipped) else it } }
                    }
                    RoleAction.DELETE -> {
                        repository.deleteRole(id)
                        pager.edit { rows -> rows.filterNot { it.id == id } }
                        messenger.showSuccess(uiText(R.string.role_deleted_successfully))
                    }
                    RoleAction.EDIT -> Unit
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(busyRoleId = null, question = null) }
            }
        }
    }

    private data class Local(
        val status: ActiveStatusFilter = ActiveStatusFilter.ALL,
        val statusDraft: ActiveStatusFilter? = null,
        val question: RoleQuestion? = null,
        val busyRoleId: String? = null,
    )
}
