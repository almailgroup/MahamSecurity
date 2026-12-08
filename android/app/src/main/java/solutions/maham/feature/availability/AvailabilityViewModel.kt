package solutions.maham.feature.availability

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import java.time.ZoneId
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.core.model.EmployeeAvailability
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.repository.CompanyScheduleRepository
import solutions.maham.core.repository.Workforce
import solutions.maham.core.scheduling.AvailabilityRules
import solutions.maham.core.scheduling.AvailabilityTab
import solutions.maham.core.scheduling.AvailabilityWindow
import solutions.maham.core.scheduling.UnstaffedSite
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.time.CompanyTime
import solutions.maham.designsystem.component.onSearchSettled

/**
 * @property people the list of the employees' or the site supervisors' tab.
 * @property sites the list of one of the two site tabs.
 * @property filterDraft the window chosen in the open filter sheet; null while it is closed.
 */
data class AvailabilityUiState(
    val canView: Boolean = false,
    val tab: AvailabilityTab = AvailabilityTab.EMPLOYEES,
    val window: AvailabilityWindow = AvailabilityWindow.ALL,
    val people: PagedList<EmployeeAvailability> = PagedList(),
    val sites: PagedList<UnstaffedSite> = PagedList(),
    val zone: ZoneId = ZoneId.systemDefault(),
    val filterDraft: AvailabilityWindow? = null,
) {
    val showsPeople: Boolean
        get() = tab.workforce != null

    /** The window filter belongs to the two tabs of people. */
    val showsFilter: Boolean
        get() = showsPeople

    val isFilterApplied: Boolean
        get() = window != AvailabilityWindow.ALL
}

/**
 * "Employee Availability" (Flutter `EmployeeAvailabilityView`): who is free or soon free, of the
 * employees and of the site supervisors, and the active sites without an employee today or
 * without a supervisor. Each tab has its own list; a tab starts again without search or filter.
 */
@HiltViewModel(assistedFactory = AvailabilityViewModel.Factory::class)
class AvailabilityViewModel @AssistedInject constructor(
    @Assisted siteSupervisors: Boolean,
    private val repository: CompanyScheduleRepository,
    private val sessionManager: SessionManager,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(siteSupervisors: Boolean): AvailabilityViewModel
    }

    val search = TextFieldState()

    // Both lists of people start on the window chosen last in this session.
    private val remembered = sessionManager.filterMemory.forList(AvailabilityViewModel::class, AvailabilityWindow.ALL)

    private val local = MutableStateFlow(
        Local(tab = if (siteSupervisors) AvailabilityTab.SITE_SUPERVISORS else AvailabilityTab.EMPLOYEES, window = remembered.initial),
    )

    // The server matches the search as typed; it is only trimmed.
    private fun searchText(): String? = search.text.toString().trim().takeIf { it.isNotEmpty() }

    // The search the lists were last loaded with. A tab change empties the field and loads at
    // once, so the settled empty field does not load the tab a second time.
    private var loadedSearch = ""

    private val employeePager = Pager { page, size ->
        repository.availability(page, size, searchText(), local.value.window.daysLeft, Workforce.EMPLOYEES)
    }

    private val supervisorPager = Pager { page, size ->
        repository.availability(page, size, searchText(), local.value.window.daysLeft, Workforce.SITE_SUPERVISORS)
    }

    private val noEmployeePager = Pager { page, size -> repository.sitesWithoutEmployee(page, size, searchText()) }

    private val noSupervisorPager = Pager { page, size -> repository.sitesWithoutSupervisor(page, size, searchText()) }

    private val lists = combine(employeePager.state, supervisorPager.state, noEmployeePager.state, noSupervisorPager.state) {
            employees, supervisors, noEmployee, noSupervisor ->
        Lists(employees, supervisors, noEmployee, noSupervisor)
    }

    val state: StateFlow<AvailabilityUiState> = combine(lists, sessionManager.state, local, ::describe)
        .stateIn(
            viewModelScope,
            SharingStarted.Eagerly,
            describe(
                Lists(employeePager.state.value, supervisorPager.state.value, noEmployeePager.state.value, noSupervisorPager.state.value),
                sessionManager.state.value,
                local.value,
            ),
        )

    init {
        viewModelScope.launch {
            sessionManager.state.map { Access.of(it).allows(AvailabilityRules.LIST) }.distinctUntilChanged().collect { allowed ->
                if (allowed) refresh()
            }
        }
        viewModelScope.launch {
            search.onSearchSettled { text ->
                val trimmed = text.trim()
                if (trimmed != loadedSearch) {
                    loadedSearch = trimmed
                    refresh()
                }
            }
        }
    }

    private fun describe(lists: Lists, session: SessionState, local: Local): AvailabilityUiState = AvailabilityUiState(
        canView = Access.of(session).allows(AvailabilityRules.LIST),
        tab = local.tab,
        window = local.window,
        people = if (local.tab == AvailabilityTab.SITE_SUPERVISORS) lists.supervisors else lists.employees,
        sites = if (local.tab == AvailabilityTab.SITES_WITHOUT_SUPERVISOR) lists.noSupervisor else lists.noEmployee,
        zone = CompanyTime.zoneOf(session.user),
        filterDraft = local.filterDraft,
    )

    private fun pager(tab: AvailabilityTab): Pager<*> = when (tab) {
        AvailabilityTab.EMPLOYEES -> employeePager
        AvailabilityTab.SITE_SUPERVISORS -> supervisorPager
        AvailabilityTab.SITES_WITHOUT_EMPLOYEE -> noEmployeePager
        AvailabilityTab.SITES_WITHOUT_SUPERVISOR -> noSupervisorPager
    }

    fun refresh() {
        if (!state.value.canView) return
        val pager = pager(local.value.tab)
        viewModelScope.launch { pager.refresh() }
    }

    fun loadMore() {
        val pager = pager(local.value.tab)
        viewModelScope.launch { pager.loadMore() }
    }

    fun retry() {
        val pager = pager(local.value.tab)
        viewModelScope.launch { pager.retry() }
    }

    /** Another tab starts without the search and the window of the last one. */
    fun chooseTab(tab: AvailabilityTab) {
        if (tab == local.value.tab) return
        local.update { it.copy(tab = tab, window = AvailabilityWindow.ALL, filterDraft = null) }
        loadedSearch = ""
        if (search.text.isNotEmpty()) search.clearText()
        refresh()
    }

    // Filter

    fun openFilter() {
        if (state.value.showsFilter) local.update { it.copy(filterDraft = it.window) }
    }

    fun chooseWindow(window: AvailabilityWindow) = local.update { if (it.filterDraft == null) it else it.copy(filterDraft = window) }

    fun dismissFilter() = local.update { it.copy(filterDraft = null) }

    fun applyFilter() {
        val draft = local.value.filterDraft ?: return
        local.update { it.copy(window = draft, filterDraft = null) }
        remembered.keep(draft)
        refresh()
    }

    fun clearFilter() {
        local.update { it.copy(window = AvailabilityWindow.ALL, filterDraft = null) }
        remembered.keep(AvailabilityWindow.ALL)
        refresh()
    }

    /** "Clear" on a list that nothing matches: the window and the search come out, and the list loads once. */
    fun clearFilterAndSearch() {
        local.update { it.copy(window = AvailabilityWindow.ALL, filterDraft = null) }
        remembered.keep(AvailabilityWindow.ALL)
        if (search.text.isNotEmpty()) search.clearText() else refresh()
    }

    private data class Lists(
        val employees: PagedList<EmployeeAvailability>,
        val supervisors: PagedList<EmployeeAvailability>,
        val noEmployee: PagedList<UnstaffedSite>,
        val noSupervisor: PagedList<UnstaffedSite>,
    )

    private data class Local(
        val tab: AvailabilityTab,
        val window: AvailabilityWindow = AvailabilityWindow.ALL,
        val filterDraft: AvailabilityWindow? = null,
    )
}
