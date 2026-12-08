package solutions.maham.feature.leavepolicies

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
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
import solutions.maham.core.leavepolicy.CompanyLeavePolicy
import solutions.maham.core.leavepolicy.LeavePolicyChanges
import solutions.maham.core.leavepolicy.LeavePolicyQuery
import solutions.maham.core.leavepolicy.LeavePolicyRules
import solutions.maham.core.leavepolicy.LeaveYearType
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.repository.CompanyLeavePolicyRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.designsystem.component.onSearchSettled

sealed interface LeavePolicyListEvent {
    data object OpenForm : LeavePolicyListEvent

    data class OpenDetails(val policy: CompanyLeavePolicy) : LeavePolicyListEvent
}

/**
 * @property yearFilter the leave year the list shows; null for every year.
 * @property yearDraft the filter sheet's choice while it is open, nothing reaching the list until "Apply".
 */
data class LeavePolicyListUiState(
    val canView: Boolean = false,
    val canManage: Boolean = false,
    val list: PagedList<CompanyLeavePolicy> = PagedList(),
    val yearFilter: LeaveYearType? = null,
    val isFiltering: Boolean = false,
    val yearDraft: LeaveYearType? = null,
)

/**
 * "Leave Policy" under the profile menu (Flutter `LeavePolicyView`): the company's leave
 * policies, newest first, searched by name and filtered by leave year. A card opens the policy;
 * "Add Leave Policy" creates one, for those who may change policies.
 */
@HiltViewModel
class LeavePolicyListViewModel @Inject constructor(
    private val repository: CompanyLeavePolicyRepository,
    private val changes: LeavePolicyChanges,
    private val sessionManager: SessionManager,
) : ViewModel() {

    val search = TextFieldState()

    // The year type chosen last in this session.
    private val memory = sessionManager.filterMemory

    private val local = MutableStateFlow(Local(yearFilter = memory.recall(LeavePolicyListViewModel::class, LeaveYearType::class)))

    private val eventChannel = Channel<LeavePolicyListEvent>(Channel.BUFFERED)

    val events: Flow<LeavePolicyListEvent> = eventChannel.receiveAsFlow()

    private val pager = Pager { page, pageSize ->
        repository.policies(page, pageSize, LeavePolicyQuery(search = search.text.toString(), yearType = local.value.yearFilter))
    }

    val state: StateFlow<LeavePolicyListUiState> = combine(pager.state, sessionManager.state, local, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(pager.state.value, sessionManager.state.value, local.value))

    init {
        viewModelScope.launch {
            sessionManager.state.map { Access.of(it).allows(LeavePolicyRules.VIEW) }.distinctUntilChanged().collect { allowed ->
                if (allowed) pager.refresh()
            }
        }
        viewModelScope.launch { search.onSearchSettled { if (state.value.canView) pager.refresh() } }
        // A policy added, or a type added, changed or switched on another screen shows when the list comes back.
        viewModelScope.launch { changes.version.drop(1).collect { refresh() } }
    }

    private fun describe(list: PagedList<CompanyLeavePolicy>, session: SessionState, local: Local): LeavePolicyListUiState {
        val access = Access.of(session)
        return LeavePolicyListUiState(
            canView = access.allows(LeavePolicyRules.VIEW),
            canManage = access.allows(LeavePolicyRules.MANAGE),
            list = list,
            yearFilter = local.yearFilter,
            isFiltering = local.isFiltering,
            yearDraft = local.yearDraft,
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

    fun add() {
        if (state.value.canManage) eventChannel.trySend(LeavePolicyListEvent.OpenForm)
    }

    fun open(policy: CompanyLeavePolicy) {
        if (state.value.canView && !policy.id.isNullOrEmpty()) eventChannel.trySend(LeavePolicyListEvent.OpenDetails(policy))
    }

    // Filter

    fun openFilter() = local.update { it.copy(isFiltering = true, yearDraft = it.yearFilter) }

    fun dismissFilter() = local.update { it.copy(isFiltering = false) }

    fun chooseYear(yearType: LeaveYearType?) = local.update { it.copy(yearDraft = yearType) }

    fun applyFilter() {
        local.update { it.copy(yearFilter = it.yearDraft, isFiltering = false) }
        keepFilter()
        refresh()
    }

    fun clearFilter() {
        local.update { it.copy(yearFilter = null, yearDraft = null, isFiltering = false) }
        keepFilter()
        refresh()
    }

    /** "Clear" on a list that nothing matches: the filter and the search come out, and the list loads once. */
    fun clearFilterAndSearch() {
        local.update { it.copy(yearFilter = null, yearDraft = null, isFiltering = false) }
        keepFilter()
        if (search.text.isNotEmpty()) search.clearText() else refresh()
    }

    private fun keepFilter() = memory.remember(LeavePolicyListViewModel::class, LeaveYearType::class, local.value.yearFilter, unfiltered = null)

    private data class Local(
        val yearFilter: LeaveYearType? = null,
        val isFiltering: Boolean = false,
        val yearDraft: LeaveYearType? = null,
    )
}
