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
import kotlinx.coroutines.flow.merge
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
import solutions.maham.core.repository.RoleRepository
import solutions.maham.core.role.RoleChanges
import solutions.maham.core.role.RoleRules
import solutions.maham.core.role.StaffAction
import solutions.maham.core.role.StaffMember
import solutions.maham.core.role.StaffQuery
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.designsystem.component.onSearchSettled
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.employees.PasswordCheck
import solutions.maham.feature.employees.PasswordCheckState
import solutions.maham.feature.employees.PasswordTarget

/** A question the list asks before it switches or deletes a staff account. */
data class StaffQuestion(val action: StaffAction, val member: StaffMember)

sealed interface StaffListEvent {
    /** The form, to add an account ([member] null) or to change [member]. */
    data class OpenForm(val member: StaffMember?) : StaffListEvent

    data object OpenTwoFactorSetup : StaffListEvent

    data class OpenPasswordReset(val target: PasswordTarget) : StaffListEvent
}

/**
 * @property access what the signed-in account may do; with [ownUserId] it decides each card's buttons.
 * @property statusDraft the status chosen in the open filter sheet; null while it is closed.
 * @property busyMemberId the account an action runs for.
 */
data class StaffListUiState(
    val canView: Boolean = false,
    val canAdd: Boolean = false,
    val access: Access = Access.NONE,
    val ownUserId: String? = null,
    val list: PagedList<StaffMember> = PagedList(),
    val status: ActiveStatusFilter = ActiveStatusFilter.ALL,
    val statusDraft: ActiveStatusFilter? = null,
    val question: StaffQuestion? = null,
    val busyMemberId: String? = null,
    val password: PasswordCheckState = PasswordCheckState(),
) {
    val isFilterApplied: Boolean
        get() = status != ActiveStatusFilter.ALL

    fun actions(member: StaffMember): List<StaffAction> = RoleRules.staffActions(access, member, ownUserId)
}

/**
 * "Member List" (Flutter `SupervisorListView`): the company's staff accounts, searched and
 * filtered by status, with the status switch, edit, a new password and delete.
 */
@HiltViewModel
class StaffListViewModel @Inject constructor(
    private val repository: RoleRepository,
    private val accounts: AccountRepository,
    private val changes: RoleChanges,
    private val passwordChanges: EmployeeChanges,
    private val sessionManager: SessionManager,
    private val messenger: AppMessenger,
    private val mediaUrls: MediaUrls,
) : ViewModel() {

    val search = TextFieldState()

    private val passwordCheck = PasswordCheck(viewModelScope, sessionManager, accounts, messenger)

    /** The code from the authenticator app, before an account's password is changed. */
    val passwordCode: TextFieldState
        get() = passwordCheck.code

    private val remembered = sessionManager.filterMemory.forList(StaffListViewModel::class, ActiveStatusFilter.ALL)

    private val local = MutableStateFlow(Local(status = remembered.initial))

    private val eventChannel = Channel<StaffListEvent>(Channel.BUFFERED)

    val events: Flow<StaffListEvent> = eventChannel.receiveAsFlow()

    private val pager = Pager { page, pageSize ->
        val text = search.text.toString().trim().lowercase().takeIf { it.isNotEmpty() }
        repository.staff(page, pageSize, StaffQuery(search = text, isActive = local.value.status.isActive))
    }

    val state: StateFlow<StaffListUiState> =
        combine(pager.state, sessionManager.state, local, passwordCheck.state, ::describe)
            .stateIn(viewModelScope, SharingStarted.Eagerly, describe(pager.state.value, sessionManager.state.value, local.value, PasswordCheckState()))

    init {
        viewModelScope.launch {
            sessionManager.state.map { Access.of(it).allows(RoleRules.STAFF_LIST) }.distinctUntilChanged().collect { allowed ->
                if (allowed) pager.refresh()
            }
        }
        viewModelScope.launch { search.onSearchSettled { if (state.value.canView) pager.refresh() } }
        // An account saved on the form, or given a new password, shows when the list comes back.
        viewModelScope.launch { merge(changes.version.drop(1), passwordChanges.version.drop(1)).collect { refresh() } }
    }

    private fun describe(list: PagedList<StaffMember>, session: SessionState, local: Local, password: PasswordCheckState): StaffListUiState {
        val access = Access.of(session)
        return StaffListUiState(
            canView = access.allows(RoleRules.STAFF_LIST),
            canAdd = access.allows(RoleRules.STAFF_ADD),
            access = access,
            ownUserId = session.user?.id,
            list = list,
            status = local.status,
            statusDraft = local.statusDraft,
            question = local.question,
            busyMemberId = local.busyMemberId,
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

    // Actions

    fun add() {
        if (state.value.canAdd) eventChannel.trySend(StaffListEvent.OpenForm(null))
    }

    /** A button of a card: the status switch and delete ask first. */
    fun act(member: StaffMember, action: StaffAction) {
        val id = member.id ?: return
        if (action !in state.value.actions(member) || local.value.busyMemberId != null) return
        when (action) {
            StaffAction.EDIT -> eventChannel.trySend(StaffListEvent.OpenForm(member))
            StaffAction.CHANGE_PASSWORD -> passwordCheck.begin(PasswordTarget(id, member.name.orEmpty()))
            StaffAction.TOGGLE_STATUS, StaffAction.DELETE -> local.update { it.copy(question = StaffQuestion(action, member)) }
        }
    }

    fun dismissQuestion() {
        if (local.value.busyMemberId == null) local.update { it.copy(question = null) }
    }

    fun confirmQuestion() {
        val question = local.value.question ?: return
        val member = question.member
        val id = member.id ?: return
        if (local.value.busyMemberId != null) return
        local.update { it.copy(busyMemberId = id) }
        viewModelScope.launch {
            try {
                when (question.action) {
                    StaffAction.TOGGLE_STATUS -> {
                        repository.toggleStaffStatus(id)
                        val flipped = if (member.isActiveMember) INACTIVE_STATUS else ACTIVE_STATUS
                        pager.edit { rows -> rows.map { if (it.id == id) it.copy(isActive = flipped) else it } }
                    }
                    StaffAction.DELETE -> {
                        repository.deleteStaff(id)
                        pager.edit { rows -> rows.filterNot { it.id == id } }
                        messenger.showSuccess(uiText(R.string.supervisor_deleted_successfully))
                    }
                    StaffAction.EDIT, StaffAction.CHANGE_PASSWORD -> Unit
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(busyMemberId = null, question = null) }
            }
        }
    }

    // Password

    fun openTwoFactorSetup() {
        if (passwordCheck.leaveForTwoFactorSetup()) eventChannel.trySend(StaffListEvent.OpenTwoFactorSetup)
    }

    fun cancelPasswordChange() = passwordCheck.cancel()

    fun verifyCode() = passwordCheck.verify { target -> eventChannel.trySend(StaffListEvent.OpenPasswordReset(target)) }

    fun showPasswordCodeError() = passwordCheck.showCodeError()

    private data class Local(
        val status: ActiveStatusFilter = ActiveStatusFilter.ALL,
        val statusDraft: ActiveStatusFilter? = null,
        val question: StaffQuestion? = null,
        val busyMemberId: String? = null,
    )
}
