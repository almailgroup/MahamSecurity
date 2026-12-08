package solutions.maham.feature.penalties

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import java.time.LocalDate
import java.time.ZoneId
import javax.inject.Inject
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.Job
import kotlinx.coroutines.async
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.core.dashboard.PendingCounts
import solutions.maham.core.export.ExportFileStore
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.DashboardSummary
import solutions.maham.core.model.Penalty
import solutions.maham.core.model.Permission
import solutions.maham.core.model.SiteOption
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.penalty.PenaltyFilter
import solutions.maham.core.penalty.PenaltyListQuery
import solutions.maham.core.penalty.PenaltyPerson
import solutions.maham.core.penalty.PenaltyRecords
import solutions.maham.core.penalty.PenaltyRights
import solutions.maham.core.penalty.PenaltyStatus
import solutions.maham.core.penalty.PenaltyTabCounts
import solutions.maham.core.repository.PenaltyRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.task.TaskWorkforce
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.core.time.dayAt
import solutions.maham.designsystem.component.onSearchSettled
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.saveExport

/** Which page of the filter sheet is shown. */
enum class PenaltyFilterPage { FORM, STATUS, SITE, SUPERVISOR }

/**
 * The filter sheet while it is open.
 *
 * @property showsSite the site and the site supervisor are offered to those who may filter by
 *   site; [showsSupervisor] only on the employees tab.
 * @property sites and [supervisors] are read when their page is first opened.
 */
data class PenaltyFilterSheet(
    val draft: PenaltyFilter,
    val page: PenaltyFilterPage = PenaltyFilterPage.FORM,
    val earliestDay: LocalDate,
    val today: LocalDate,
    val canClear: Boolean,
    val showsSite: Boolean,
    val showsSupervisor: Boolean,
    val sites: List<SiteOption> = emptyList(),
    val sitesLoading: Boolean = false,
    val supervisors: List<PenaltyPerson> = emptyList(),
    val supervisorsLoading: Boolean = false,
)

/**
 * @property counts the pending penalties shown on the tabs.
 * @property zone the company's time zone, in which the created dates are written.
 */
data class PenaltiesUiState(
    val rights: PenaltyRights = PenaltyRights(),
    val list: PagedList<Penalty> = PagedList(),
    val workforce: TaskWorkforce = TaskWorkforce.EMPLOYEES,
    val counts: PenaltyTabCounts = PenaltyTabCounts(),
    val filter: PenaltyFilter = PenaltyFilter(),
    val filterSheet: PenaltyFilterSheet? = null,
    val isExporting: Boolean = false,
    val zone: ZoneId = ZoneId.systemDefault(),
) {
    /** The export is offered once there is something to export. */
    val canExport: Boolean
        get() = rights.canView && rights.canExport && list.items.isNotEmpty()

    val canAdd: Boolean
        get() = rights.canAddOn(workforce)
}

sealed interface PenaltiesEvent {
    data class OpenDetails(val penaltyId: String) : PenaltiesEvent

    /** "Add Penalty", for a person of [workforce]. */
    data class Add(val workforce: TaskWorkforce) : PenaltiesEvent
}

/**
 * "Penalties": the standard penalties (not those of missed selfies or task days), with tabs for
 * employees and site supervisors, search, filter and export. A reviewer approves, rejects and
 * revokes from the list; a row opens its details; "Add" raises a new penalty.
 */
@HiltViewModel
class PenaltiesViewModel @Inject constructor(
    private val repository: PenaltyRepository,
    private val records: PenaltyRecords,
    private val sessionManager: SessionManager,
    private val pendingCounts: PendingCounts,
    private val files: ExportFileStore,
    private val time: TimeSource,
    private val mediaUrls: MediaUrls,
    private val messenger: AppMessenger,
) : ViewModel() {

    val search = TextFieldState()

    /** The address of a person's picture. */
    fun imageUrl(path: String?): String? = mediaUrls.url(path?.trim())

    private val remembered = sessionManager.filterMemory.forList(PenaltiesViewModel::class, PenaltyFilter())

    private val local = MutableStateFlow(Local(filter = remembered.initial))

    private val pager = Pager { page, pageSize -> repository.penalties(page, pageSize, query()) }

    private val eventChannel = Channel<PenaltiesEvent>(Channel.BUFFERED)

    val events: Flow<PenaltiesEvent> = eventChannel.receiveAsFlow()

    val review = PenaltyReviewForm(repository, messenger, viewModelScope) { updated ->
        replaceRow(updated)
        pendingCounts.refresh()
    }

    // The version of the penalty records this list reflects.
    private var seenVersion = records.version.value

    val state: StateFlow<PenaltiesUiState> = combine(pager.state, sessionManager.state, local, pendingCounts.summary, ::describe)
        .stateIn(
            viewModelScope,
            SharingStarted.Eagerly,
            describe(pager.state.value, sessionManager.state.value, local.value, pendingCounts.summary.value),
        )

    private var countsJob: Job? = null

    init {
        viewModelScope.launch {
            sessionManager.state.map { Access.of(it).allows(Permission.PENALTY_LIST) }.distinctUntilChanged().collect { allowed ->
                if (allowed) {
                    refresh()
                    pendingCounts.refresh()
                }
            }
        }
        viewModelScope.launch { search.onSearchSettled { if (state.value.rights.canView) pager.refresh() } }
        // A penalty decided on its details screen replaces its row, so the list keeps its place;
        // the tab counts follow through the dashboard summary the details screen refreshes.
        viewModelScope.launch {
            records.version.collect { version ->
                if (version == seenVersion) return@collect
                val changed = records.changesAfter(seenVersion)
                seenVersion = version
                if (changed == null) refresh() else changed.forEach(::replaceRow)
            }
        }
        // The tabs follow the dashboard: every new summary is a moment to count again.
        viewModelScope.launch { pendingCounts.summary.collect { loadCounts() } }
    }

    private fun rights(session: SessionState = sessionManager.state.value) = PenaltyRights.of(Access.of(session))

    // A row the filter no longer keeps, such as an approved one in a list of pending ones, leaves.
    private fun replaceRow(updated: Penalty) {
        val filter = local.value.filter
        pager.edit { rows ->
            if (filter.keeps(updated)) rows.map { if (it.id == updated.id) updated else it } else rows.filterNot { it.id == updated.id }
        }
    }

    private fun query(): PenaltyListQuery {
        val local = local.value
        return PenaltyListQuery(
            workforce = local.workforce.takeIf { rights().showsWorkforceTabs },
            search = search.text.toString().trim().takeIf { it.isNotEmpty() },
            filter = local.filter,
        )
    }

    private fun describe(list: PagedList<Penalty>, session: SessionState, local: Local, summary: DashboardSummary?): PenaltiesUiState {
        val rights = rights(session)
        val zone = CompanyTime.zoneOf(session.user)
        return PenaltiesUiState(
            rights = rights,
            list = list,
            workforce = local.workforce,
            counts = if (rights.countsPending) {
                local.fetchedCounts
            } else {
                PenaltyTabCounts(
                    employees = summary?.pendingPenalties ?: 0,
                    siteSupervisors = summary?.pendingPenaltiesSiteSupervisors ?: 0,
                )
            },
            filter = local.filter,
            filterSheet = local.sheet,
            isExporting = local.isExporting,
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

    /** The company and its roles count both tabs on the list; the newest answer wins. */
    private fun loadCounts() {
        val rights = rights()
        if (!rights.countsPending || !rights.canView) return
        countsJob?.cancel()
        countsJob = viewModelScope.launch {
            val counts = coroutineScope {
                val employees = async { countOrZero(TaskWorkforce.EMPLOYEES) }
                val supervisors = async { countOrZero(TaskWorkforce.SITE_SUPERVISORS) }
                PenaltyTabCounts(employees.await(), supervisors.await())
            }
            local.update { it.copy(fetchedCounts = counts) }
        }
    }

    // A badge is decoration: a count that cannot be had shows nothing.
    private suspend fun countOrZero(workforce: TaskWorkforce): Int = try {
        repository.pendingCount(workforce)
    } catch (cancelled: CancellationException) {
        throw cancelled
    } catch (_: Exception) {
        0
    }

    /** Switches the tab; the site supervisor filter belongs to the employees tab. */
    fun selectWorkforce(workforce: TaskWorkforce) {
        if (!state.value.rights.showsWorkforceTabs || local.value.workforce == workforce) return
        local.update { now ->
            val filter = if (workforce == TaskWorkforce.SITE_SUPERVISORS) now.filter.copy(siteSupervisor = null) else now.filter
            now.copy(workforce = workforce, filter = filter)
        }
        refresh()
    }

    fun open(penalty: Penalty) {
        val id = penalty.id ?: return
        if (!state.value.rights.canOpen) return
        records.remember(penalty)
        eventChannel.trySend(PenaltiesEvent.OpenDetails(id))
    }

    fun add() {
        val state = state.value
        if (state.canAdd) eventChannel.trySend(PenaltiesEvent.Add(state.workforce))
    }

    fun approve(penalty: Penalty) {
        if (state.value.rights.canDecide(penalty)) review.open(penalty, PenaltyDecision.APPROVE)
    }

    fun reject(penalty: Penalty) {
        if (state.value.rights.canDecide(penalty)) review.open(penalty, PenaltyDecision.REJECT)
    }

    fun revoke(penalty: Penalty) {
        if (state.value.rights.canRevoke(penalty)) review.open(penalty, PenaltyDecision.REVOKE)
    }

    fun export(format: ExportFormat) {
        if (!state.value.canExport || local.value.isExporting) return
        val query = query()
        local.update { it.copy(isExporting = true) }
        viewModelScope.launch {
            try {
                saveExport(files, messenger, time, EXPORT_PREFIX, format) { repository.exportPenalties(query, format) }
            } finally {
                local.update { it.copy(isExporting = false) }
            }
        }
    }

    // Filter

    fun openFilter() {
        val state = state.value
        val today = time.now().dayAt(state.zone)
        local.update { now ->
            now.copy(
                sheet = PenaltyFilterSheet(
                    draft = now.filter,
                    earliestDay = PenaltyFilter.earliestDay(today),
                    today = today,
                    canClear = now.filter.isApplied,
                    showsSite = state.rights.canFilterBySite,
                    showsSupervisor = state.rights.filtersBySupervisor(state.workforce.takeIf { state.rights.showsWorkforceTabs }),
                ),
            )
        }
    }

    fun dismissFilter() = local.update { it.copy(sheet = null) }

    fun showFilterPage(page: PenaltyFilterPage) {
        val sheet = local.value.sheet ?: return
        editSheet { it.copy(page = page) }
        when (page) {
            PenaltyFilterPage.SITE -> if (sheet.sites.isEmpty()) loadSites()
            PenaltyFilterPage.SUPERVISOR -> loadSupervisors(sheet.draft.site?.id)
            else -> Unit
        }
    }

    private fun loadSites() {
        editSheet { it.copy(sitesLoading = true) }
        viewModelScope.launch {
            try {
                val sites = repository.sites()
                editSheet { it.copy(sites = sites) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                editSheet { it.copy(sitesLoading = false) }
            }
        }
    }

    // The supervisors of the picked site, or of every site; read again whenever the site changed.
    private fun loadSupervisors(siteId: String?) {
        editSheet { it.copy(supervisorsLoading = true, supervisors = emptyList()) }
        viewModelScope.launch {
            try {
                val people = repository.people(TaskWorkforce.SITE_SUPERVISORS, siteId, forNewPenalty = false)
                editSheet { it.copy(supervisors = people) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                editSheet { it.copy(supervisorsLoading = false) }
            }
        }
    }

    fun chooseStatus(status: PenaltyStatus?) = editDraft { it.copy(status = status) }

    fun chooseSite(site: SiteOption?) = editDraft { it.withSite(site) }

    fun chooseSupervisor(person: PenaltyPerson?) = editDraft { it.copy(siteSupervisor = person) }

    fun chooseFromDate(date: LocalDate?) = editDraft { it.withFromDate(date) }

    fun chooseToDate(date: LocalDate?) = editDraft { it.withToDate(date) }

    private fun editDraft(change: (PenaltyFilter) -> PenaltyFilter) =
        editSheet { it.copy(draft = change(it.draft), page = PenaltyFilterPage.FORM) }

    private fun editSheet(change: (PenaltyFilterSheet) -> PenaltyFilterSheet) = local.update { it.copy(sheet = it.sheet?.let(change)) }

    /** Applies the sheet; the site filters are kept only where they are offered. */
    fun applyFilter() {
        val sheet = local.value.sheet ?: return
        val draft = sheet.draft.let { filter ->
            filter.copy(
                site = filter.site.takeIf { sheet.showsSite },
                siteSupervisor = filter.siteSupervisor.takeIf { sheet.showsSite && sheet.showsSupervisor },
            )
        }
        local.update { it.copy(filter = draft, sheet = null) }
        remembered.keep(local.value.filter)
        refresh()
    }

    fun clearFilter() {
        local.update { it.copy(filter = PenaltyFilter(), sheet = null) }
        remembered.keep(local.value.filter)
        refresh()
    }

    /** "Clear" on a list that nothing matches: the filter and the search come out, and the list loads once. */
    fun clearFilterAndSearch() {
        local.update { it.copy(filter = PenaltyFilter(), sheet = null) }
        remembered.keep(local.value.filter)
        if (search.text.isNotEmpty()) search.clearText() else refresh()
    }

    private data class Local(
        val workforce: TaskWorkforce = TaskWorkforce.EMPLOYEES,
        val filter: PenaltyFilter = PenaltyFilter(),
        val sheet: PenaltyFilterSheet? = null,
        val fetchedCounts: PenaltyTabCounts = PenaltyTabCounts(),
        val isExporting: Boolean = false,
    )

    private companion object {
        // What the Flutter app names the exported file.
        const val EXPORT_PREFIX = "penalties-list"
    }
}
