package solutions.maham.feature.incidents

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.compose.runtime.snapshotFlow
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import java.time.LocalDate
import java.time.ZoneId
import kotlin.coroutines.cancellation.CancellationException
import kotlin.time.Instant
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
import solutions.maham.core.dashboard.PendingCounts
import solutions.maham.core.export.ExportFileStore
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.incident.IncidentAction
import solutions.maham.core.incident.IncidentCardActions
import solutions.maham.core.incident.IncidentFilter
import solutions.maham.core.incident.IncidentListSpec
import solutions.maham.core.incident.IncidentReportRecords
import solutions.maham.core.incident.IncidentReportTab
import solutions.maham.core.incident.IncidentViewer
import solutions.maham.core.model.DashboardSummary
import solutions.maham.core.model.EmployeeOption
import solutions.maham.core.model.IncidentReport
import solutions.maham.core.model.SiteOption
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.repository.IncidentReportRepository
import solutions.maham.core.repository.LookupRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.core.time.dayAt
import solutions.maham.designsystem.component.onSearchSettled
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.navigation.IncidentReportsRoute
import solutions.maham.designsystem.message.saveExport
import solutions.maham.designsystem.text.uiText

/** The filter sheet of the incident report list while it is open. */
data class IncidentFilterSheet(
    val draft: IncidentFilter,
    val showsSite: Boolean,
    val showsEmployee: Boolean,
    val sites: List<SiteOption>,
    val employees: List<EmployeeOption>,
    val earliestDay: LocalDate,
    val latestDay: LocalDate,
    val canClear: Boolean,
)

/**
 * @property counts the dashboard's numbers, for the badges of the tabs.
 * @property deleting the report whose deletion waits for confirmation.
 */
data class IncidentReportListUiState(
    val spec: IncidentListSpec,
    val list: PagedList<IncidentReport> = PagedList(),
    val filter: IncidentFilter = IncidentFilter(),
    val filterSheet: IncidentFilterSheet? = null,
    val counts: DashboardSummary? = null,
    val isExporting: Boolean = false,
    val deleting: IncidentReport? = null,
    val isDeleting: Boolean = false,
    val zone: ZoneId = ZoneId.systemDefault(),
    val now: Instant = Instant.fromEpochMilliseconds(0),
) {
    val viewer: IncidentViewer
        get() = spec.viewer

    val canExport: Boolean
        get() = viewer.canView && viewer.canExport && list.items.isNotEmpty()

    /** The number waiting on [tab]. */
    fun badgeOf(tab: IncidentReportTab): Int = when (tab) {
        IncidentReportTab.SITE_MANAGEMENT -> counts?.pendingSiteManagementIncidentReports
        IncidentReportTab.SITE_SUPERVISOR -> counts?.pendingSiteSupervisorIncidentReports
        IncidentReportTab.EMPLOYEE -> counts?.pendingGuardIncidentReports
    } ?: 0
}

sealed interface IncidentReportListEvent {
    data class OpenDetails(val reportId: String) : IncidentReportListEvent

    /** The writer's form: a new report without [reportId], else a change of it. */
    data class OpenForm(val reportId: String? = null) : IncidentReportListEvent

    data class OpenResponse(val reportId: String) : IncidentReportListEvent

    data class OpenAssign(val reportId: String) : IncidentReportListEvent

    data class OpenHistory(val reportId: String) : IncidentReportListEvent
}

/**
 * The incident reports: a guard's own; the company's and its roles' on three tabs (Site
 * Management, site supervisors, employees); a site supervisor's own and the employees' on two.
 * Searched, filtered by state, days, site and employee, exported as filtered.
 */
@HiltViewModel(assistedFactory = IncidentReportListViewModel.Factory::class)
class IncidentReportListViewModel @AssistedInject constructor(
    @Assisted route: IncidentReportsRoute,
    private val repository: IncidentReportRepository,
    private val lookups: LookupRepository,
    private val records: IncidentReportRecords,
    private val pendingCounts: PendingCounts,
    private val sessionManager: SessionManager,
    private val time: TimeSource,
    private val messenger: AppMessenger,
    private val files: ExportFileStore,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(route: IncidentReportsRoute): IncidentReportListViewModel
    }

    // A list opened for one site stays on that site: the filter cannot change it and "clear" keeps it.
    private val fixedSiteId: String? = route.siteId?.takeIf { it.isNotEmpty() }

    val search = TextFieldState()

    // A list opened for one site starts on that site, one opened from a count on the pending
    // reports; the general list on the filter used last.
    private val remembered = sessionManager.filterMemory.forList(
        IncidentReportListViewModel::class,
        IncidentFilter(),
        isUsed = fixedSiteId == null && !route.pending,
    )

    private val local = MutableStateFlow(
        Local(filter = if (route.pending) IncidentFilter(status = IncidentAction.PENDING) else remembered.initial),
    )

    private val pager = Pager { page, pageSize ->
        repository.reports(page, pageSize, specOf(sessionManager.state.value).query(search.text.toString(), local.value.filter))
    }

    private val eventChannel = Channel<IncidentReportListEvent>(Channel.BUFFERED)

    val events: Flow<IncidentReportListEvent> = eventChannel.receiveAsFlow()

    private val searching = snapshotFlow { search.text.isNotEmpty() }

    val state: StateFlow<IncidentReportListUiState> =
        combine(pager.state, sessionManager.state, local, pendingCounts.summary, searching) { list, session, local, counts, searching ->
            describe(list, session, local, counts, searching)
        }.stateIn(
            viewModelScope,
            SharingStarted.Eagerly,
            describe(pager.state.value, sessionManager.state.value, local.value, pendingCounts.summary.value, false),
        )

    init {
        viewModelScope.launch {
            sessionManager.state.map { specOf(it).viewer.canView }.distinctUntilChanged().collect { allowed -> if (allowed) refresh() }
        }
        viewModelScope.launch { search.onSearchSettled { if (state.value.viewer.canView) pager.refresh() } }
        // A report added, changed, answered, assigned or deleted on another screen shows here at once.
        viewModelScope.launch { records.version.drop(1).collect { refresh() } }
        viewModelScope.launch { pendingCounts.refresh() }
    }

    private fun specOf(session: SessionState): IncidentListSpec {
        val user = session.user
        return IncidentListSpec(IncidentViewer(Access.of(session), user?.id, user?.roleId), local.value.tab, fixedSiteId)
    }

    private fun describe(
        list: PagedList<IncidentReport>,
        session: SessionState,
        local: Local,
        counts: DashboardSummary?,
        searching: Boolean,
    ): IncidentReportListUiState {
        val user = session.user
        val spec = IncidentListSpec(IncidentViewer(Access.of(session), user?.id, user?.roleId), local.tab, fixedSiteId)
        val zone = CompanyTime.zoneOf(user)
        val now = time.now()
        val today = now.dayAt(zone)
        return IncidentReportListUiState(
            spec = spec,
            list = list,
            filter = local.filter,
            filterSheet = local.draft?.let { draft ->
                IncidentFilterSheet(
                    draft = draft,
                    showsSite = spec.showsSiteFilter,
                    showsEmployee = spec.showsEmployeeFilter,
                    sites = local.sites,
                    employees = IncidentFilter.employeesOf(local.employees),
                    earliestDay = LocalDate.of(today.year - IncidentFilter.YEARS_BACK.toInt(), 1, 1),
                    latestDay = today,
                    canClear = local.filter.isApplied || searching,
                )
            },
            counts = counts,
            isExporting = local.isExporting,
            deleting = local.deleting,
            isDeleting = local.isDeleting,
            zone = zone,
            now = now,
        )
    }

    fun refresh() {
        if (!state.value.viewer.canView) return
        viewModelScope.launch { pager.refresh() }
    }

    fun loadMore() {
        viewModelScope.launch { pager.loadMore() }
    }

    fun retry() {
        viewModelScope.launch { pager.retry() }
    }

    /** Another tab: the filter that does not belong there is dropped, and the list loads again. */
    fun selectTab(tab: IncidentReportTab) {
        if (tab == state.value.spec.effectiveTab) return
        local.update { it.copy(tab = tab, filter = it.filter.forTab(tab, fixedSiteId != null)) }
        keepFilter()
        refresh()
    }

    fun open(report: IncidentReport) {
        val id = report.id ?: return
        records.remember(report)
        eventChannel.trySend(IncidentReportListEvent.OpenDetails(id))
    }

    fun add() {
        if (state.value.spec.canAdd) eventChannel.trySend(IncidentReportListEvent.OpenForm())
    }

    fun edit(report: IncidentReport) = sendFor(report, { it.canEditOrDelete }) { IncidentReportListEvent.OpenForm(it) }

    fun respond(report: IncidentReport) = sendFor(report, { it.canRespond }) { IncidentReportListEvent.OpenResponse(it) }

    fun assign(report: IncidentReport) = sendFor(report, { it.canAssign }) { IncidentReportListEvent.OpenAssign(it) }

    fun history(report: IncidentReport) = sendFor(report, { it.canReadHistory }) { IncidentReportListEvent.OpenHistory(it) }

    private fun sendFor(
        report: IncidentReport,
        allowed: (IncidentCardActions) -> Boolean,
        event: (String) -> IncidentReportListEvent,
    ) {
        val id = report.id ?: return
        if (!allowed(state.value.spec.actionsFor(report))) return
        records.remember(report)
        eventChannel.trySend(event(id))
    }

    fun askToDelete(report: IncidentReport) {
        if (state.value.spec.actionsFor(report).canEditOrDelete) local.update { it.copy(deleting = report) }
    }

    fun dismissDelete() {
        if (!local.value.isDeleting) local.update { it.copy(deleting = null) }
    }

    fun confirmDelete() {
        val report = local.value.deleting ?: return
        val id = report.id ?: return
        if (local.value.isDeleting) return
        local.update { it.copy(isDeleting = true) }
        viewModelScope.launch {
            try {
                repository.delete(id)
                pager.edit { rows -> rows.filterNot { it.id == id } }
                pendingCounts.refresh()
                messenger.showSuccess(uiText(R.string.incident_report_deleted_successfully))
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
        if (!state.value.canExport || local.value.isExporting) return
        val query = state.value.spec.exportQuery(search.text.toString(), local.value.filter)
        local.update { it.copy(isExporting = true) }
        viewModelScope.launch {
            try {
                saveExport(files, messenger, time, EXPORT_PREFIX, format) { repository.exportReports(query, format) }
            } finally {
                local.update { it.copy(isExporting = false) }
            }
        }
    }

    // Filter

    /** Opens the sheet; the sites and employees it offers are loaded the first time. */
    fun openFilter() {
        val viewer = state.value.viewer
        if (!viewer.showsSearchAndFilter) return
        local.update { it.copy(draft = it.filter) }
        if (local.value.optionsLoaded) return
        local.update { it.copy(optionsLoaded = true) }
        viewModelScope.launch {
            if (viewer.isCompanyView) attempt { lookups.sites() }?.let { sites -> local.update { it.copy(sites = sites) } }
            attempt { lookups.employees() }?.let { people -> local.update { it.copy(employees = people) } }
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

    fun chooseStatus(status: IncidentAction?) = editDraft { it.copy(status = status) }

    fun chooseSite(site: SiteOption?) = editDraft { it.copy(site = site) }

    fun chooseEmployee(employee: EmployeeOption?) = editDraft { it.copy(employee = employee) }

    fun chooseFromDate(date: LocalDate?) = editDraft { it.withFromDate(date) }

    fun chooseToDate(date: LocalDate?) = editDraft { it.withToDate(date) }

    fun applyFilter() {
        val draft = local.value.draft ?: return
        local.update { it.copy(filter = draft, draft = null) }
        keepFilter()
        refresh()
    }

    /** "Clear" empties the search too, as in the Flutter list. */
    fun clearFilter() {
        local.update { it.copy(filter = IncidentFilter(), draft = null) }
        keepFilter()
        if (search.text.isNotEmpty()) search.clearText() else refresh()
    }

    // The list reopens on its first tab, where no employee is chosen.
    private fun keepFilter() = remembered.keep(local.value.filter.copy(employee = null))

    private fun editDraft(change: (IncidentFilter) -> IncidentFilter) = local.update { it.copy(draft = it.draft?.let(change)) }

    private data class Local(
        val tab: IncidentReportTab? = null,
        val filter: IncidentFilter = IncidentFilter(),
        val draft: IncidentFilter? = null,
        val sites: List<SiteOption> = emptyList(),
        val employees: List<EmployeeOption> = emptyList(),
        val optionsLoaded: Boolean = false,
        val isExporting: Boolean = false,
        val deleting: IncidentReport? = null,
        val isDeleting: Boolean = false,
    )

    private companion object {
        // The Flutter app's name for the file.
        const val EXPORT_PREFIX = "incident-report-list"
    }
}
