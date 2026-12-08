package solutions.maham.feature.penalties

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
import solutions.maham.core.model.ACTIVE_STATUS
import solutions.maham.core.model.ActiveStatusFilter
import solutions.maham.core.model.INACTIVE_STATUS
import solutions.maham.core.model.PenaltyOption
import solutions.maham.core.model.Permission
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.penalty.PenaltyOptionRules
import solutions.maham.core.penalty.PenaltyRecords
import solutions.maham.core.penalty.isActiveOption
import solutions.maham.core.repository.PenaltyRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.designsystem.component.onSearchSettled
import solutions.maham.designsystem.message.AppMessenger

/**
 * @property canView a company role needs `penalty_option_list`; [canAdd] `penalty_option_add`;
 *   [canUpdate] (edit, switch on or off) `penalty_option_update`.
 * @property statusDraft the status filter sheet while it is open.
 * @property toggling the option whose switch waits for confirmation.
 */
data class PenaltyOptionsUiState(
    val canView: Boolean = false,
    val canAdd: Boolean = false,
    val canUpdate: Boolean = false,
    val list: PagedList<PenaltyOption> = PagedList(),
    val status: ActiveStatusFilter = ActiveStatusFilter.ALL,
    val statusDraft: ActiveStatusFilter? = null,
    val toggling: PenaltyOption? = null,
    val isToggling: Boolean = false,
) {
    /** A locked option ("Others", a default one) is never edited nor switched. */
    fun canChange(option: PenaltyOption): Boolean = canUpdate && !PenaltyOptionRules.isLocked(option)
}

sealed interface PenaltyOptionsEvent {
    /** The form of [optionId] (null for a new option), read-only when [readOnly]. */
    data class OpenForm(val optionId: String?, val readOnly: Boolean) : PenaltyOptionsEvent
}

/**
 * "Penalty Options": the company's reasons for a penalty, searched and narrowed to active or
 * inactive ones; created, edited and switched on or off.
 */
@HiltViewModel
class PenaltyOptionsViewModel @Inject constructor(
    private val repository: PenaltyRepository,
    private val records: PenaltyRecords,
    private val sessionManager: SessionManager,
    private val messenger: AppMessenger,
) : ViewModel() {

    val search = TextFieldState()

    private val remembered = sessionManager.filterMemory.forList(PenaltyOptionsViewModel::class, ActiveStatusFilter.ALL)

    private val local = MutableStateFlow(Local(status = remembered.initial))

    private val pager = Pager { page, pageSize ->
        repository.options(page, pageSize, search.text.toString().trim().takeIf { it.isNotEmpty() }, local.value.status.isActive)
    }

    private val eventChannel = Channel<PenaltyOptionsEvent>(Channel.BUFFERED)

    val events: Flow<PenaltyOptionsEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<PenaltyOptionsUiState> = combine(pager.state, sessionManager.state, local, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(pager.state.value, sessionManager.state.value, local.value))

    init {
        viewModelScope.launch {
            sessionManager.state.map { Access.of(it).allows(Permission.PENALTY_OPTION_LIST) }.distinctUntilChanged().collect { allowed ->
                if (allowed) refresh()
            }
        }
        viewModelScope.launch { search.onSearchSettled { if (state.value.canView) pager.refresh() } }
        viewModelScope.launch { records.version.drop(1).collect { refresh() } }
    }

    private fun describe(list: PagedList<PenaltyOption>, session: SessionState, local: Local): PenaltyOptionsUiState {
        val access = Access.of(session)
        return PenaltyOptionsUiState(
            canView = access.allows(Permission.PENALTY_OPTION_LIST),
            canAdd = access.allows(Permission.PENALTY_OPTION_ADD),
            canUpdate = access.allows(Permission.PENALTY_OPTION_UPDATE),
            list = list,
            status = local.status,
            statusDraft = local.statusDraft,
            toggling = local.toggling,
            isToggling = local.isToggling,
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

    // Status filter

    fun openStatusFilter() = local.update { it.copy(statusDraft = it.status) }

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

    // The form

    fun add() {
        if (state.value.canAdd) eventChannel.trySend(PenaltyOptionsEvent.OpenForm(optionId = null, readOnly = false))
    }

    /** Opens an option to read; anybody who sees the list may. */
    fun view(option: PenaltyOption) = open(option, readOnly = true)

    /** Opens an option to change it; a locked one opens read-only. */
    fun edit(option: PenaltyOption) {
        if (state.value.canUpdate) open(option, readOnly = PenaltyOptionRules.isLocked(option))
    }

    private fun open(option: PenaltyOption, readOnly: Boolean) {
        val id = option.id ?: return
        records.remember(option)
        eventChannel.trySend(PenaltyOptionsEvent.OpenForm(id, readOnly))
    }

    // On and off

    fun askToToggle(option: PenaltyOption) {
        if (state.value.canChange(option)) local.update { it.copy(toggling = option) }
    }

    fun dismissToggle() {
        if (!local.value.isToggling) local.update { it.copy(toggling = null) }
    }

    fun confirmToggle() {
        val option = local.value.toggling ?: return
        val id = option.id ?: return
        if (local.value.isToggling) return
        local.update { it.copy(isToggling = true) }
        viewModelScope.launch {
            try {
                repository.toggleOption(id)
                val flipped = if (option.isActiveOption) INACTIVE_STATUS else ACTIVE_STATUS
                pager.edit { options -> options.map { if (it.id == id) it.copy(isActive = flipped) else it } }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(isToggling = false, toggling = null) }
            }
        }
    }

    private data class Local(
        val status: ActiveStatusFilter = ActiveStatusFilter.ALL,
        val statusDraft: ActiveStatusFilter? = null,
        val toggling: PenaltyOption? = null,
        val isToggling: Boolean = false,
    )
}
