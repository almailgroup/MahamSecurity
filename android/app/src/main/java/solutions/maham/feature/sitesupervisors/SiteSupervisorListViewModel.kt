package solutions.maham.feature.sitesupervisors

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
import solutions.maham.core.employee.EmployeeChanges
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.ACTIVE_STATUS
import solutions.maham.core.model.ActiveStatusFilter
import solutions.maham.core.model.INACTIVE_STATUS
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.repository.AccountRepository
import solutions.maham.core.repository.SiteSupervisorRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.sitesupervisor.SiteSupervisor
import solutions.maham.core.sitesupervisor.SiteSupervisorAction
import solutions.maham.core.sitesupervisor.SiteSupervisorQuery
import solutions.maham.core.sitesupervisor.SiteSupervisorRules
import solutions.maham.designsystem.component.onSearchSettled
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.employees.PasswordCheck
import solutions.maham.feature.employees.PasswordCheckState
import solutions.maham.feature.employees.PasswordTarget

/** A question the list asks before it switches or deletes a supervisor. */
data class SiteSupervisorQuestion(val action: SiteSupervisorAction, val supervisor: SiteSupervisor)

sealed interface SiteSupervisorListEvent {
    data class OpenDetails(val supervisorId: String) : SiteSupervisorListEvent

    data class OpenForm(val supervisorId: String?) : SiteSupervisorListEvent

    data object OpenTwoFactorSetup : SiteSupervisorListEvent

    data class OpenPasswordReset(val target: PasswordTarget) : SiteSupervisorListEvent
}

/**
 * @property actions the buttons every card shows; they depend on the role, not on the supervisor.
 * @property statusDraft the status chosen in the open filter sheet; null while it is closed.
 * @property busySupervisorId the supervisor an action runs for.
 */
data class SiteSupervisorListUiState(
    val canView: Boolean = false,
    val canAdd: Boolean = false,
    val canViewDetails: Boolean = false,
    val actions: List<SiteSupervisorAction> = emptyList(),
    val list: PagedList<SiteSupervisor> = PagedList(),
    val status: ActiveStatusFilter = ActiveStatusFilter.ALL,
    val statusDraft: ActiveStatusFilter? = null,
    val question: SiteSupervisorQuestion? = null,
    val busySupervisorId: String? = null,
    val password: PasswordCheckState = PasswordCheckState(),
) {
    val isFilterApplied: Boolean
        get() = status != ActiveStatusFilter.ALL
}

/**
 * "Site Supervisors" (Flutter `SiteSupervisorListView`): the company's site supervisors,
 * searched and filtered by status, with the actions the role may take on each.
 */
@HiltViewModel
class SiteSupervisorListViewModel @Inject constructor(
    private val repository: SiteSupervisorRepository,
    private val accounts: AccountRepository,
    private val changes: EmployeeChanges,
    private val sessionManager: SessionManager,
    private val messenger: AppMessenger,
    private val mediaUrls: MediaUrls,
) : ViewModel() {

    val search = TextFieldState()

    private val passwordCheck = PasswordCheck(viewModelScope, sessionManager, accounts, messenger)

    /** The code from the authenticator app, before a supervisor's password is changed. */
    val passwordCode: TextFieldState
        get() = passwordCheck.code

    private val remembered = sessionManager.filterMemory.forList(SiteSupervisorListViewModel::class, ActiveStatusFilter.ALL)

    private val local = MutableStateFlow(Local(status = remembered.initial))

    private val eventChannel = Channel<SiteSupervisorListEvent>(Channel.BUFFERED)

    val events: Flow<SiteSupervisorListEvent> = eventChannel.receiveAsFlow()

    private val pager = Pager { page, pageSize ->
        // The Flutter list trims and lower-cases what is typed.
        val text = search.text.toString().trim().lowercase().takeIf { it.isNotEmpty() }
        repository.supervisors(page, pageSize, SiteSupervisorQuery(search = text, isActive = local.value.status.isActive))
    }

    val state: StateFlow<SiteSupervisorListUiState> =
        combine(pager.state, sessionManager.state, local, passwordCheck.state, ::describe)
            .stateIn(viewModelScope, SharingStarted.Eagerly, describe(pager.state.value, sessionManager.state.value, local.value, PasswordCheckState()))

    init {
        viewModelScope.launch {
            sessionManager.state.map { Access.of(it).allows(SiteSupervisorRules.LIST) }.distinctUntilChanged().collect { allowed ->
                if (allowed) pager.refresh()
            }
        }
        viewModelScope.launch { search.onSearchSettled { if (state.value.canView) pager.refresh() } }
        // A supervisor saved on the form, or given a new password, shows when the list comes back.
        viewModelScope.launch { changes.version.drop(1).collect { refresh() } }
    }

    private fun describe(
        list: PagedList<SiteSupervisor>,
        session: SessionState,
        local: Local,
        password: PasswordCheckState,
    ): SiteSupervisorListUiState {
        val access = Access.of(session)
        return SiteSupervisorListUiState(
            canView = access.allows(SiteSupervisorRules.LIST),
            canAdd = access.allows(SiteSupervisorRules.ADD),
            canViewDetails = SiteSupervisorRules.canView(access),
            actions = SiteSupervisorRules.actions(access),
            list = list,
            status = local.status,
            statusDraft = local.statusDraft,
            question = local.question,
            busySupervisorId = local.busySupervisorId,
            password = password,
        )
    }

    fun pictureUrl(path: String?): String? = mediaUrls.fileUrl(path)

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

    // Opening

    fun add() {
        if (state.value.canAdd) eventChannel.trySend(SiteSupervisorListEvent.OpenForm(null))
    }

    fun open(supervisor: SiteSupervisor) {
        val id = supervisor.id ?: return
        if (state.value.canViewDetails) eventChannel.trySend(SiteSupervisorListEvent.OpenDetails(id))
    }

    /** A button of a card: the status switch and delete ask first. */
    fun act(supervisor: SiteSupervisor, action: SiteSupervisorAction) {
        val id = supervisor.id ?: return
        if (action !in state.value.actions || local.value.busySupervisorId != null) return
        when (action) {
            SiteSupervisorAction.EDIT -> eventChannel.trySend(SiteSupervisorListEvent.OpenForm(id))
            SiteSupervisorAction.CHANGE_PASSWORD -> passwordCheck.begin(PasswordTarget(id, supervisor.name.orEmpty()))
            SiteSupervisorAction.TOGGLE_STATUS, SiteSupervisorAction.DELETE ->
                local.update { it.copy(question = SiteSupervisorQuestion(action, supervisor)) }
        }
    }

    fun dismissQuestion() {
        if (local.value.busySupervisorId == null) local.update { it.copy(question = null) }
    }

    fun confirmQuestion() {
        val question = local.value.question ?: return
        val supervisor = question.supervisor
        val id = supervisor.id ?: return
        if (local.value.busySupervisorId != null) return
        local.update { it.copy(busySupervisorId = id) }
        viewModelScope.launch {
            try {
                when (question.action) {
                    SiteSupervisorAction.TOGGLE_STATUS -> {
                        repository.toggleStatus(id)
                        val flipped = if (supervisor.isActiveSupervisor) INACTIVE_STATUS else ACTIVE_STATUS
                        pager.edit { rows -> rows.map { if (it.id == id) it.copy(isActive = flipped) else it } }
                    }
                    SiteSupervisorAction.DELETE -> {
                        repository.delete(id)
                        pager.edit { rows -> rows.filterNot { it.id == id } }
                        messenger.showSuccess(uiText(R.string.site_supervisor_deleted_successfully))
                    }
                    SiteSupervisorAction.EDIT, SiteSupervisorAction.CHANGE_PASSWORD -> Unit
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(busySupervisorId = null, question = null) }
            }
        }
    }

    // Password

    fun openTwoFactorSetup() {
        if (passwordCheck.leaveForTwoFactorSetup()) eventChannel.trySend(SiteSupervisorListEvent.OpenTwoFactorSetup)
    }

    fun cancelPasswordChange() = passwordCheck.cancel()

    fun verifyCode() = passwordCheck.verify { target -> eventChannel.trySend(SiteSupervisorListEvent.OpenPasswordReset(target)) }

    fun showPasswordCodeError() = passwordCheck.showCodeError()

    private data class Local(
        val status: ActiveStatusFilter = ActiveStatusFilter.ALL,
        val statusDraft: ActiveStatusFilter? = null,
        val question: SiteSupervisorQuestion? = null,
        val busySupervisorId: String? = null,
    )
}
