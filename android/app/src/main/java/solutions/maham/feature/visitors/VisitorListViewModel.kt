package solutions.maham.feature.visitors

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import java.time.LocalDate
import java.time.ZoneId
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
import solutions.maham.core.export.ExportFileStore
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.model.EmployeeOption
import solutions.maham.core.model.SiteOption
import solutions.maham.core.model.Visitor
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.repository.HomeRepository
import solutions.maham.core.repository.LookupRepository
import solutions.maham.core.repository.VisitorCheckOut
import solutions.maham.core.repository.VisitorRepository
import solutions.maham.core.repository.checkOut
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.task.isCheckedIn
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.core.time.dayAt
import solutions.maham.core.visitor.VisitorFilter
import solutions.maham.core.visitor.VisitorListQuery
import solutions.maham.core.visitor.VisitorRecords
import solutions.maham.core.visitor.VisitorRights
import solutions.maham.designsystem.component.onSearchSettled
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.message.saveExport
import solutions.maham.designsystem.text.uiText
import solutions.maham.navigation.VisitorLogRoute

/**
 * The filter sheet of the visitor log while it is open.
 *
 * @property showsSite for the company and its roles, unless the log was opened for one site.
 * @property showsEmployee for everybody but a guard, whose own log has the days only.
 */
data class VisitorFilterSheet(
    val draft: VisitorFilter,
    val sites: List<SiteOption>,
    val employees: List<EmployeeOption>,
    val showsSite: Boolean,
    val showsEmployee: Boolean,
    val earliestDay: LocalDate,
    val latestDay: LocalDate,
    val canClear: Boolean,
)

/**
 * @property preparingAdd the guard's running schedule and check-in are being read before the
 *   form opens.
 * @property deleting the visitor whose deletion waits for confirmation.
 * @property checkingOut the visitor whose check-out is being saved.
 */
data class VisitorListUiState(
    val rights: VisitorRights = VisitorRights(isGuard = false, canView = false, canDelete = false, showsSiteFilter = false),
    val list: PagedList<Visitor> = PagedList(),
    val filter: VisitorFilter = VisitorFilter(),
    val filterSheet: VisitorFilterSheet? = null,
    val isExporting: Boolean = false,
    val preparingAdd: Boolean = false,
    val deleting: Visitor? = null,
    val isDeleting: Boolean = false,
    val checkingOut: String? = null,
    val zone: ZoneId = ZoneId.systemDefault(),
)

sealed interface VisitorListEvent {
    data class OpenDetails(val visitorId: String) : VisitorListEvent

    /**
     * The entry form: [siteId] for a new visitor, [visitorId] for a change, with the check-out set
     * to now when [checkOutNow] (a check-out that needs the civil ID or passport completed first).
     */
    data class OpenForm(val siteId: String? = null, val visitorId: String? = null, val checkOutNow: Boolean = false) : VisitorListEvent

    data object OpenScanner : VisitorListEvent
}

/**
 * The visitor log ("Visitor"): page by page, searched by name, number, vehicle and notes,
 * narrowed by site, employee and check-in days, exported as narrowed. A guard adds visitors at
 * the site of the running schedule while checked in, scans passes, changes and deletes them.
 */
@HiltViewModel(assistedFactory = VisitorListViewModel.Factory::class)
class VisitorListViewModel @AssistedInject constructor(
    @Assisted route: VisitorLogRoute,
    private val repository: VisitorRepository,
    private val lookups: LookupRepository,
    private val home: HomeRepository,
    private val records: VisitorRecords,
    private val sessionManager: SessionManager,
    private val time: TimeSource,
    private val messenger: AppMessenger,
    private val files: ExportFileStore,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(route: VisitorLogRoute): VisitorListViewModel
    }

    // A log opened for one site stays on that site: the filter cannot change it and "clear" keeps it.
    private val fixedSiteId: String? = route.siteId?.takeIf { it.isNotEmpty() }

    val search = TextFieldState()

    // A list opened for one site starts unfiltered; the general list on the filter used last.
    private val remembered = sessionManager.filterMemory.forList(VisitorListViewModel::class, VisitorFilter(), isUsed = fixedSiteId == null)

    private val local = MutableStateFlow(Local(filter = remembered.initial))

    private val pager = Pager { page, pageSize -> repository.visitors(page, pageSize, query()) }

    private val eventChannel = Channel<VisitorListEvent>(Channel.BUFFERED)

    val events: Flow<VisitorListEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<VisitorListUiState> = combine(pager.state, sessionManager.state, local, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(pager.state.value, sessionManager.state.value, local.value))

    init {
        viewModelScope.launch {
            sessionManager.state.map { rightsOf(it).canView }.distinctUntilChanged().collect { allowed -> if (allowed) refresh() }
        }
        viewModelScope.launch { search.onSearchSettled { if (state.value.rights.canView) pager.refresh() } }
        // A visitor added, changed, scanned or deleted on another screen shows here at once.
        viewModelScope.launch { records.version.drop(1).collect { refresh() } }
    }

    private fun rightsOf(session: SessionState) = VisitorRights.of(Access.of(session), opensForOneSite = fixedSiteId != null)

    private fun query() = VisitorListQuery(
        search = search.text.toString().trim().takeIf { it.isNotEmpty() },
        filter = local.value.filter,
        fixedSiteId = fixedSiteId,
    )

    private fun describe(list: PagedList<Visitor>, session: SessionState, local: Local): VisitorListUiState {
        val rights = rightsOf(session)
        val zone = CompanyTime.zoneOf(session.user)
        val today = time.now().dayAt(zone)
        return VisitorListUiState(
            rights = rights,
            list = list,
            filter = local.filter,
            filterSheet = local.draft?.let { draft ->
                VisitorFilterSheet(
                    draft = draft,
                    sites = if (rights.showsSiteFilter) local.sites else emptyList(),
                    employees = if (rights.showsEmployeeFilter) draft.employeesOf(local.employees) else emptyList(),
                    showsSite = rights.showsSiteFilter,
                    showsEmployee = rights.showsEmployeeFilter,
                    earliestDay = today.minusYears(VisitorFilter.YEARS_BACK),
                    latestDay = today,
                    canClear = local.filter.isApplied,
                )
            },
            isExporting = local.isExporting,
            preparingAdd = local.preparingAdd,
            deleting = local.deleting,
            isDeleting = local.isDeleting,
            checkingOut = local.checkingOut,
            zone = zone,
        )
    }

    fun refresh() {
        if (!state.value.rights.canView) return
        viewModelScope.launch { pager.refresh() }
    }

    fun loadMore() {
        viewModelScope.launch { pager.loadMore() }
    }

    fun retry() {
        viewModelScope.launch { pager.retry() }
    }

    fun open(visitor: Visitor) {
        records.remember(visitor)
        eventChannel.trySend(VisitorListEvent.OpenDetails(visitor.id))
    }

    fun edit(visitor: Visitor) {
        if (!state.value.rights.canEdit) return
        records.remember(visitor)
        eventChannel.trySend(VisitorListEvent.OpenForm(visitorId = visitor.id))
    }

    fun scan() {
        if (state.value.rights.canScan) eventChannel.trySend(VisitorListEvent.OpenScanner)
    }

    /**
     * Opens the form for a new visitor at the site of the guard's running schedule. The guard
     * must be checked in, and have a schedule running now.
     */
    fun add() {
        if (!state.value.rights.canAdd || local.value.preparingAdd) return
        local.update { it.copy(preparingAdd = true) }
        viewModelScope.launch {
            try {
                val running = home.runningSchedule()
                val checkedIn = home.isCheckedIn(time.now(), state.value.zone)
                val siteId = running.site?.id?.takeIf { it.isNotEmpty() }
                when {
                    checkedIn && siteId != null -> eventChannel.trySend(VisitorListEvent.OpenForm(siteId = siteId))
                    !checkedIn -> messenger.show(uiText(R.string.you_must_check_in_first_before_you_can_add_a), MessageKind.ERROR)
                    else -> messenger.show(uiText(R.string.please_schedule_your_assignment_before_adding_a_visitor), MessageKind.ERROR)
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(preparingAdd = false) }
            }
        }
    }

    /**
     * "Check-out" on a visitor still inside: saved at once, with no question. The check-out goes
     * with the visitor's stored civil ID or passport and its pages, which the server asks for on
     * every change; the rest stays as stored. Without a usable one nothing is sent, and the edit
     * form opens with the check-out set to now, to complete the visitor there.
     */
    fun checkOut(visitor: Visitor) {
        if (!state.value.rights.canEdit || !visitor.isCheckedIn || local.value.checkingOut != null) return
        local.update { it.copy(checkingOut = visitor.id) }
        viewModelScope.launch {
            try {
                when (val result = repository.checkOut(visitor.id, time.now(), state.value.zone)) {
                    VisitorCheckOut.Saved -> {
                        messenger.showSuccess(uiText(R.string.visitor_updated_successfully))
                        records.markChanged()
                    }
                    VisitorCheckOut.Gone -> messenger.show(uiText(R.string.no_data_found), MessageKind.ERROR)
                    is VisitorCheckOut.Incomplete -> {
                        records.remember(result.visitor)
                        eventChannel.trySend(VisitorListEvent.OpenForm(visitorId = result.visitor.id, checkOutNow = true))
                        messenger.show(uiText(R.string.visitor_check_out_needs_identity), MessageKind.INFO)
                    }
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(checkingOut = null) }
            }
        }
    }

    fun askToDelete(visitor: Visitor) {
        if (state.value.rights.canDelete) local.update { it.copy(deleting = visitor) }
    }

    fun dismissDelete() {
        if (!local.value.isDeleting) local.update { it.copy(deleting = null) }
    }

    fun confirmDelete() {
        val visitor = local.value.deleting ?: return
        if (local.value.isDeleting) return
        local.update { it.copy(isDeleting = true) }
        viewModelScope.launch {
            try {
                repository.delete(visitor.id)
                pager.edit { visitors -> visitors.filterNot { it.id == visitor.id } }
                messenger.showSuccess(uiText(R.string.visitor_deleted_successfully))
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(isDeleting = false, deleting = null) }
            }
        }
    }

    fun export(format: ExportFormat) {
        if (!state.value.rights.canExport || local.value.isExporting) return
        val query = query()
        local.update { it.copy(isExporting = true) }
        viewModelScope.launch {
            try {
                saveExport(files, messenger, time, EXPORT_PREFIX, format) { repository.exportVisitors(query, format) }
            } finally {
                local.update { it.copy(isExporting = false) }
            }
        }
    }

    // Filter

    /** Opens the sheet; the sites and employees it offers are loaded the first time. */
    fun openFilter() {
        local.update { it.copy(draft = it.filter) }
        if (local.value.optionsLoaded) return
        local.update { it.copy(optionsLoaded = true) }
        val rights = state.value.rights
        viewModelScope.launch {
            if (rights.showsSiteFilter) attempt { lookups.sites() }?.let { sites -> local.update { it.copy(sites = sites) } }
            if (rights.showsEmployeeFilter) attempt { lookups.employees() }?.let { people -> local.update { it.copy(employees = people) } }
        }
    }

    private suspend fun <T> attempt(call: suspend () -> T): T? = try {
        call()
    } catch (cancelled: CancellationException) {
        throw cancelled
    } catch (failure: Exception) {
        messenger.showError(failure)
        null
    }

    fun dismissFilter() = local.update { it.copy(draft = null) }

    fun chooseSite(site: SiteOption?) = editDraft { it.withSite(site) }

    fun chooseEmployee(employee: EmployeeOption?) = editDraft { draft ->
        draft.withEmployee(employee, sites = if (state.value.rights.showsSiteFilter) local.value.sites else emptyList())
    }

    fun chooseFromDate(date: LocalDate?) = editDraft { it.withFromDate(date) }

    fun chooseToDate(date: LocalDate?) = editDraft { it.withToDate(date) }

    fun applyFilter() {
        val draft = local.value.draft ?: return
        local.update { it.copy(filter = draft, draft = null) }
        remembered.keep(draft)
        refresh()
    }

    fun clearFilter() {
        local.update { it.copy(filter = VisitorFilter(), draft = null) }
        remembered.keep(VisitorFilter())
        refresh()
    }

    /** "Clear" on a list that nothing matches: the filter and the search come out, and the list loads once. */
    fun clearFilterAndSearch() {
        local.update { it.copy(filter = VisitorFilter(), draft = null) }
        remembered.keep(VisitorFilter())
        if (search.text.isNotEmpty()) search.clearText() else refresh()
    }

    private fun editDraft(change: (VisitorFilter) -> VisitorFilter) = local.update { it.copy(draft = it.draft?.let(change)) }

    private data class Local(
        val filter: VisitorFilter = VisitorFilter(),
        val draft: VisitorFilter? = null,
        val sites: List<SiteOption> = emptyList(),
        val employees: List<EmployeeOption> = emptyList(),
        val optionsLoaded: Boolean = false,
        val isExporting: Boolean = false,
        val preparingAdd: Boolean = false,
        val deleting: Visitor? = null,
        val isDeleting: Boolean = false,
        val checkingOut: String? = null,
    )

    private companion object {
        // The Flutter app's name for the file.
        const val EXPORT_PREFIX = "visitor-report"
    }
}
