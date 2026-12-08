package solutions.maham.feature.attendance.records

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import java.io.IOException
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
import solutions.maham.core.attendance.AttendanceChanges
import solutions.maham.core.attendance.AttendanceDayRights
import solutions.maham.core.attendance.AttendanceFilter
import solutions.maham.core.attendance.AttendanceStatusFilter
import solutions.maham.core.attendance.AttendanceWorkforce
import solutions.maham.core.attendance.OpenedAttendanceDay
import solutions.maham.core.export.ExportFileStore
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.export.SavedFile
import solutions.maham.core.export.exportFileName
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.DailyAttendance
import solutions.maham.core.model.EmployeeOption
import solutions.maham.core.model.SiteOption
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.repository.AttendanceRepository
import solutions.maham.core.repository.LookupRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.core.time.at
import solutions.maham.core.time.dayAt
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageAction
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.navigation.AttendanceRoute

/**
 * The filter sheet while it is open.
 *
 * @property draft what the user has chosen so far; nothing is applied before "Apply".
 * @property sites the sites on offer; empty when the site cannot be chosen.
 * @property employees the employees on offer for the chosen site.
 * @property showsSite false for a site supervisor and for a list opened for one site.
 * @property earliestDay the first day that can be chosen: the day the account was created.
 * @property today the last day that can be chosen.
 * @property canClear whether the list is narrowed at the moment, so that there is something to clear.
 */
data class AttendanceFilterSheet(
    val draft: AttendanceFilter,
    val sites: List<SiteOption>,
    val employees: List<EmployeeOption>,
    val showsSite: Boolean,
    val earliestDay: LocalDate,
    val today: LocalDate,
    val canClear: Boolean,
) {
    /** A start can be any day up to the chosen end. */
    val latestFromDay: LocalDate
        get() = draft.toDate ?: today

    /** An end can be any day from the chosen start. */
    val earliestToDay: LocalDate
        get() = draft.fromDate ?: earliestDay
}

/**
 * @property canView false for a company role without the permission to list attendance.
 * @property showsWorkforceTabs the company and its roles switch between employees and site
 *   supervisors.
 * @property employeesOnly a site supervisor sees employees only, and the title says so.
 * @property isFilterApplied marks the filter button.
 * @property appliedStatus the status the list is narrowed to, said above it; null for every status.
 * @property isExporting an export is being downloaded; the export button waits for it.
 * @property zone the company's clock, on which days and times are shown.
 */
data class EmployeeAttendanceUiState(
    val canView: Boolean = true,
    val list: PagedList<DailyAttendance> = PagedList(),
    val showsWorkforceTabs: Boolean = false,
    val employeesOnly: Boolean = false,
    val workforce: AttendanceWorkforce = AttendanceWorkforce.EMPLOYEES,
    val isFilterApplied: Boolean = false,
    val appliedStatus: AttendanceStatusFilter? = null,
    val filterSheet: AttendanceFilterSheet? = null,
    val isExporting: Boolean = false,
    val zone: ZoneId = ZoneId.systemDefault(),
)

sealed interface EmployeeAttendanceEvent {
    data class OpenDay(val attendanceId: String) : EmployeeAttendanceEvent
}

/**
 * The attendance of the employees and site supervisors for a company, a company role and a
 * site supervisor: page by page, newest day first, narrowed by site, person, status and dates,
 * and exported as it is narrowed.
 */
@HiltViewModel(assistedFactory = EmployeeAttendanceViewModel.Factory::class)
class EmployeeAttendanceViewModel @AssistedInject constructor(
    @Assisted route: AttendanceRoute,
    private val repository: AttendanceRepository,
    private val lookups: LookupRepository,
    private val sessionManager: SessionManager,
    private val opened: OpenedAttendanceDay,
    private val time: TimeSource,
    private val mediaUrls: MediaUrls,
    private val messenger: AppMessenger,
    private val files: ExportFileStore,
    changes: AttendanceChanges,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(route: AttendanceRoute): EmployeeAttendanceViewModel
    }

    // A list opened for one site stays on that site: the filter cannot change it and "clear" keeps it.
    private val fixedSite: SiteOption? = route.siteId?.takeIf { it.isNotEmpty() }?.let { SiteOption(id = it) }

    // A list opened from a figure of Home's "Today" card starts on today and that status.
    private val todayStatus: AttendanceStatusFilter? =
        route.todayStatus?.let { name -> AttendanceStatusFilter.entries.firstOrNull { it.name == name } }

    // A list opened for one site starts on that site; the general list on the filter used last.
    private val remembered = sessionManager.filterMemory.forList(
        EmployeeAttendanceViewModel::class,
        AttendanceFilter(site = fixedSite),
        isUsed = fixedSite == null && todayStatus == null,
    )

    private val choices = MutableStateFlow(Choices(filter = todayStatus?.let(::todayFilter) ?: remembered.initial))

    private val pager = Pager { page, pageSize ->
        val now = choices.value
        repository.days(page, pageSize, now.filter, now.workforce)
    }

    private val eventChannel = Channel<EmployeeAttendanceEvent>(Channel.BUFFERED)

    val events: Flow<EmployeeAttendanceEvent> = eventChannel.receiveAsFlow()

    private val exporting = MutableStateFlow(false)

    val state: StateFlow<EmployeeAttendanceUiState> = combine(pager.state, sessionManager.state, choices, exporting, ::describe)
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.Eagerly,
            initialValue = describe(pager.state.value, sessionManager.state.value, choices.value, exporting.value),
        )

    init {
        // Also when the permission arrives while the screen is open: a role that has just been
        // given it sees the list without leaving and coming back.
        viewModelScope.launch {
            sessionManager.state
                .map { rightsOf(it).canViewList }
                .distinctUntilChanged()
                .collect { allowed ->
                    if (allowed) {
                        launch { loadOptions() }
                        refresh()
                    }
                }
        }
        // A day was changed on its own screen: the list is up to date when the user comes back.
        viewModelScope.launch {
            changes.revision.drop(1).collect { refresh() }
        }
    }

    private fun describe(
        list: PagedList<DailyAttendance>,
        session: SessionState,
        choices: Choices,
        isExporting: Boolean,
    ): EmployeeAttendanceUiState {
        val accountType = session.user?.accountType
        val zone = CompanyTime.zoneOf(session.user)
        val today = time.now().dayAt(zone)
        val showsSite = fixedSite == null && accountType?.showsSiteFilterInLists == true
        return EmployeeAttendanceUiState(
            canView = rightsOf(session).canViewList,
            list = list,
            showsWorkforceTabs = accountType.switchesWorkforce,
            employeesOnly = accountType == AccountType.SITE_SUPERVISOR,
            workforce = choices.workforce,
            isFilterApplied = choices.filter.isApplied(fixedSite?.id),
            appliedStatus = choices.filter.status.takeUnless { it == AttendanceStatusFilter.ALL },
            filterSheet = choices.draft?.let { draft ->
                AttendanceFilterSheet(
                    draft = draft,
                    sites = if (showsSite) choices.sites else emptyList(),
                    employees = draft.employeesOf(choices.employees),
                    showsSite = showsSite,
                    earliestDay = session.user?.createdAt?.dayAt(zone) ?: today.minusYears(YEARS_WITHOUT_JOIN_DATE),
                    today = today,
                    canClear = choices.filter.isApplied(fixedSite?.id),
                )
            },
            isExporting = isExporting,
            zone = zone,
        )
    }

    private fun todayFilter(status: AttendanceStatusFilter): AttendanceFilter {
        val today = time.now().dayAt(CompanyTime.zoneOf(sessionManager.state.value.user))
        return AttendanceFilter(site = fixedSite, status = status, fromDate = today, toDate = today)
    }

    private fun rightsOf(session: SessionState): AttendanceDayRights {
        val zone = CompanyTime.zoneOf(session.user)
        return AttendanceDayRights(Access.of(session), time.now().dayAt(zone), zone)
    }

    /** The address of a stored picture (a profile image, a selfie), or null when there is none. */
    fun mediaUrl(path: String?): String? = mediaUrls.pictureUrl(path)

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

    /** Switches between employees and site supervisors. The chosen employee does not carry over. */
    fun selectWorkforce(workforce: AttendanceWorkforce) {
        if (!state.value.showsWorkforceTabs || choices.value.workforce == workforce) return
        choices.update { it.copy(workforce = workforce, filter = it.filter.copy(employee = null)) }
        keepFilter()
        refresh()
    }

    fun open(day: DailyAttendance) {
        val id = day.id?.takeIf { it.isNotEmpty() } ?: return
        opened.remember(day)
        eventChannel.trySend(EmployeeAttendanceEvent.OpenDay(id))
    }

    fun openFilter() {
        choices.update { it.copy(draft = it.filter) }
    }

    fun dismissFilter() {
        choices.update { it.copy(draft = null) }
    }

    fun chooseSite(site: SiteOption?) = editDraft { it.withSite(site) }

    fun chooseEmployee(employee: EmployeeOption?) = editDraft { draft ->
        // The employee's site follows only where the sheet offers the site at all.
        draft.withEmployee(employee, sites = state.value.filterSheet?.sites.orEmpty())
    }

    fun chooseStatus(status: AttendanceStatusFilter) = editDraft { it.copy(status = status) }

    fun chooseFromDate(date: LocalDate?) = editDraft { it.withFromDate(date) }

    fun chooseToDate(date: LocalDate?) = editDraft { it.withToDate(date) }

    /** Closes the sheet and loads the list with what was chosen, also when nothing changed. */
    fun applyFilter() {
        val draft = choices.value.draft ?: return
        choices.update { it.copy(filter = draft, draft = null) }
        keepFilter()
        refresh()
    }

    /** Back to the unfiltered list; a list opened for one site stays on it. */
    fun clearFilter() {
        choices.update { it.copy(filter = AttendanceFilter(site = fixedSite), draft = null) }
        keepFilter()
        refresh()
    }

    // The list reopens on the employees' tab, so a site supervisor chosen on the other tab is not kept.
    private fun keepFilter() {
        val now = choices.value
        remembered.keep(if (now.workforce == AttendanceWorkforce.EMPLOYEES) now.filter else now.filter.copy(employee = null))
    }

    private fun editDraft(change: (AttendanceFilter) -> AttendanceFilter) {
        choices.update { now -> now.copy(draft = now.draft?.let(change)) }
    }

    /**
     * Downloads every page of the list as it is narrowed now and saves it in the phone's
     * Downloads, then offers to open it. One export at a time.
     */
    fun export(format: ExportFormat) {
        if (!state.value.canView || !exporting.compareAndSet(expect = false, update = true)) return
        val now = choices.value
        viewModelScope.launch {
            try {
                val bytes = repository.export(now.filter, now.workforce, format)
                val name = exportFileName(EXPORT_PREFIX, format, time.now().at(ZoneId.systemDefault()))
                val file = try {
                    files.save(bytes, name, format)
                } catch (failure: IOException) {
                    messenger.show(uiText(R.string.download_failed), MessageKind.ERROR)
                    return@launch
                }
                messenger.showSuccess(
                    uiText(R.string.file_downloaded_successfully),
                    MessageAction(uiText(R.string.open)) { openExport(file) },
                )
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                exporting.value = false
            }
        }
    }

    private fun openExport(file: SavedFile) {
        if (!files.open(file)) messenger.show(uiText(R.string.export_open_unavailable), MessageKind.ERROR)
    }

    // What the filter offers. Sites are asked for only by those who may filter by site.
    private suspend fun loadOptions() {
        val accountType = sessionManager.state.value.user?.accountType
        if (accountType?.showsSiteFilterInLists == true) {
            attempt { lookups.sites() }?.let { sites -> choices.update { it.copy(sites = sites) } }
        }
        attempt { lookups.employees() }?.let { employees -> choices.update { it.copy(employees = employees) } }
    }

    private suspend fun <T> attempt(call: suspend () -> T): T? = try {
        call()
    } catch (cancelled: CancellationException) {
        throw cancelled
    } catch (failure: Exception) {
        messenger.showError(failure)
        null
    }

    private data class Choices(
        val filter: AttendanceFilter,
        val workforce: AttendanceWorkforce = AttendanceWorkforce.EMPLOYEES,
        val draft: AttendanceFilter? = null,
        val sites: List<SiteOption> = emptyList(),
        val employees: List<EmployeeOption> = emptyList(),
    )

    private companion object {
        // The date pickers reach this far back for an account whose creation day is unknown.
        const val YEARS_WITHOUT_JOIN_DATE = 5L

        // The Flutter app's name for the file.
        const val EXPORT_PREFIX = "attendance-list-report"
    }
}

/** The company and its roles see both groups; a site supervisor's list stays on employees. */
private val AccountType?.switchesWorkforce: Boolean
    get() = this == AccountType.COMPANY || this == AccountType.COMPANY_ROLE || this == AccountType.SITE_MANAGEMENT
