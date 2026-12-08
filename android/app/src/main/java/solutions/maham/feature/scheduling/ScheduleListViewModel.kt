package solutions.maham.feature.scheduling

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
import kotlinx.coroutines.async
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.coroutineScope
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
import solutions.maham.core.employee.EmployeeSite
import solutions.maham.core.model.AccountType
import solutions.maham.core.paging.Page
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.repository.CompanyScheduleRepository
import solutions.maham.core.repository.EmployeeRepository
import solutions.maham.core.repository.LookupRepository
import solutions.maham.core.repository.Workforce
import solutions.maham.core.scheduling.CompanySchedule
import solutions.maham.core.scheduling.CompanyScheduleQuery
import solutions.maham.core.scheduling.ScheduleAction
import solutions.maham.core.scheduling.ScheduleChanges
import solutions.maham.core.scheduling.ScheduleClock
import solutions.maham.core.scheduling.SchedulePerson
import solutions.maham.core.scheduling.ScheduleRules
import solutions.maham.core.scheduling.ScheduleStatusFilter
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.shifting.ShiftTime
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.core.time.dayAt
import solutions.maham.designsystem.component.onSearchSettled
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText

/** The applied filters of the schedule list. Days are on the company's calendar. */
data class ScheduleFilters(
    val status: ScheduleStatusFilter = ScheduleStatusFilter.ALL,
    val siteId: String? = null,
    val personId: String? = null,
    val fromDate: LocalDate? = null,
    val toDate: LocalDate? = null,
)

/** The page of the filter sheet in front. */
enum class ScheduleFilterPage { FORM, STATUS, SITE, PERSON }

/** The two day fields of the filter. */
enum class ScheduleDayField { FROM, TO }

/**
 * The open filter sheet: a copy of the filters with what they are chosen from.
 *
 * @property showsStatus a site supervisor sees active schedules only, so their sheet has no status.
 * @property people everyone of the list's kind; [choices] narrows them to the chosen site.
 * @property earliestDay the day the account was created, as far back as the filter reaches.
 */
data class ScheduleFilterSheet(
    val draft: ScheduleFilters,
    val showsStatus: Boolean,
    val showsSiteFilter: Boolean,
    val workforce: Workforce,
    val canClear: Boolean,
    val today: LocalDate,
    val earliestDay: LocalDate,
    val latestDay: LocalDate,
    val sites: List<EmployeeSite> = emptyList(),
    val people: List<SchedulePerson> = emptyList(),
    val loading: Boolean = false,
    val page: ScheduleFilterPage = ScheduleFilterPage.FORM,
    val pickingDay: ScheduleDayField? = null,
) {
    val siteLabel: String?
        get() = draft.siteId?.let { id -> sites.firstOrNull { it.id == id }?.label?.ifEmpty { null } }

    val personLabel: String?
        get() = draft.personId?.let { id -> people.firstOrNull { it.id == id }?.label?.ifEmpty { null } }

    /** The people at the chosen site, or everyone. */
    val choices: List<SchedulePerson>
        get() = draft.siteId?.let { site -> people.filter { site in it.siteIds } } ?: people

    /** The "from" day reaches up to the chosen "to" day, and the "to" day back to the "from" day. */
    val fromRange: ClosedRange<LocalDate>
        get() = earliestDay..(draft.toDate ?: latestDay)

    val toRange: ClosedRange<LocalDate>
        get() = (draft.fromDate ?: earliestDay)..latestDay
}

/** A question the list asks before it cancels or deletes a schedule. */
data class ScheduleQuestion(val action: ScheduleAction, val schedule: CompanySchedule)

sealed interface ScheduleListEvent {
    /** The form, for a new schedule or for [schedule]. */
    data class OpenForm(val schedule: CompanySchedule?) : ScheduleListEvent

    /** "Change Period" for any schedule of [workforce], or locked to [schedule]. */
    data class OpenPeriodChange(
        val workforce: Workforce,
        val siteId: String?,
        val siteName: String?,
        val schedule: CompanySchedule?,
    ) : ScheduleListEvent
}

/**
 * @property showsTabs the company's accounts see employees and site supervisors apart; a site
 *   supervisor sees the employees at their sites only.
 * @property clock the company's day and time, which the buttons of a card are decided on.
 */
data class ScheduleListUiState(
    val canView: Boolean = false,
    val canAdd: Boolean = false,
    val canChangePeriods: Boolean = false,
    val showsTabs: Boolean = false,
    val workforce: Workforce = Workforce.EMPLOYEES,
    val access: Access = Access.of(SessionState.SignedOut),
    val clock: ScheduleClock = ScheduleClock(LocalDate.MIN, ShiftTime(0, 0)),
    val zone: ZoneId = ZoneId.systemDefault(),
    val list: PagedList<CompanySchedule> = PagedList(),
    val filters: ScheduleFilters = ScheduleFilters(),
    val isFilterApplied: Boolean = false,
    val siteName: String? = null,
    val filterSheet: ScheduleFilterSheet? = null,
    val question: ScheduleQuestion? = null,
    val busyScheduleId: String? = null,
) {
    fun actions(schedule: CompanySchedule): List<ScheduleAction> = ScheduleRules.actions(access, schedule, clock, zone)
}

/**
 * "Schedule List" (Flutter `ScheduleListScreen`): who works where and when, searched and
 * filtered, with the actions the role may take on each schedule. The company's accounts see
 * employees and site supervisors on two tabs; a site supervisor reads the employees' schedules
 * at their sites (`scheduling/assigned-schedules`), which are always active.
 */
@HiltViewModel(assistedFactory = ScheduleListViewModel.Factory::class)
class ScheduleListViewModel @AssistedInject constructor(
    @Assisted("siteId") private val initialSiteId: String?,
    @Assisted("siteName") private val initialSiteName: String?,
    private val repository: CompanyScheduleRepository,
    private val employees: EmployeeRepository,
    private val lookups: LookupRepository,
    private val changes: ScheduleChanges,
    private val sessionManager: SessionManager,
    private val time: TimeSource,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(@Assisted("siteId") siteId: String?, @Assisted("siteName") siteName: String?): ScheduleListViewModel
    }

    val search = TextFieldState()

    // A list opened for one site starts on that site; the general list on the filter used last.
    private val remembered = sessionManager.filterMemory.forList(
        ScheduleListViewModel::class,
        ScheduleFilters(siteId = initialSiteId),
        isUsed = initialSiteId.isNullOrEmpty(),
    )

    private val local = MutableStateFlow(Local(filters = remembered.initial))

    private val eventChannel = Channel<ScheduleListEvent>(Channel.BUFFERED)

    val events: Flow<ScheduleListEvent> = eventChannel.receiveAsFlow()

    // What the filter offers, read once.
    private var sites: List<EmployeeSite>? = null
    private var people: Map<Workforce, List<SchedulePerson>>? = null

    private val pager = Pager { page, pageSize -> load(page, pageSize) }

    val state: StateFlow<ScheduleListUiState> = combine(pager.state, sessionManager.state, local, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(pager.state.value, sessionManager.state.value, local.value))

    init {
        viewModelScope.launch {
            sessionManager.state.map { Access.of(it).allows(ScheduleRules.LIST) }.distinctUntilChanged().collect { allowed ->
                if (allowed) pager.refresh()
            }
        }
        viewModelScope.launch { search.onSearchSettled { if (state.value.canView) pager.refresh() } }
        // A schedule saved on the form or a changed period shows when the list comes back.
        viewModelScope.launch { changes.version.drop(1).collect { refresh() } }
    }

    private fun isSupervisor(): Boolean = sessionManager.state.value.user?.accountType == AccountType.SITE_SUPERVISOR

    private fun zone(): ZoneId = CompanyTime.zoneOf(sessionManager.state.value.user)

    private suspend fun load(page: Int, pageSize: Int): Page<CompanySchedule> {
        // The Flutter list trims and lower-cases what is typed.
        val text = search.text.toString().trim().lowercase().takeIf { it.isNotEmpty() }
        val current = local.value
        val filters = current.filters
        return if (isSupervisor()) {
            val query = CompanyScheduleQuery(
                search = text,
                assigneeId = filters.personId,
                fromDate = filters.fromDate?.toString(),
                toDate = filters.toDate?.toString(),
                workforce = Workforce.EMPLOYEES,
            )
            val result = repository.supervisedSchedules(page, pageSize, query)
            // The supervisor's own schedules belong on their own screen, as in the Flutter list.
            result.copy(items = result.items.filter { it.workforce == Workforce.EMPLOYEES })
        } else {
            val query = CompanyScheduleQuery(
                search = text,
                isCancel = filters.status.isCancel,
                siteId = filters.siteId,
                assigneeId = filters.personId,
                fromDate = filters.fromDate?.toString(),
                toDate = filters.toDate?.toString(),
                workforce = current.workforce,
            )
            repository.schedules(page, pageSize, query)
        }
    }

    private fun describe(list: PagedList<CompanySchedule>, session: SessionState, local: Local): ScheduleListUiState {
        val access = Access.of(session)
        val user = session.user
        val supervisor = user?.accountType == AccountType.SITE_SUPERVISOR
        val zone = CompanyTime.zoneOf(user)
        val filters = local.filters
        val applied = (!supervisor && filters.status != ScheduleStatusFilter.ALL) ||
            (!supervisor && filters.siteId != initialSiteId) ||
            filters.personId != null || filters.fromDate != null || filters.toDate != null
        return ScheduleListUiState(
            canView = access.allows(ScheduleRules.LIST),
            canAdd = access.allows(ScheduleRules.ADD),
            canChangePeriods = access.allows(ScheduleRules.UPDATE),
            showsTabs = user != null && !supervisor,
            workforce = local.workforce,
            access = access,
            clock = ScheduleClock.of(time.now(), zone),
            zone = zone,
            list = list,
            filters = filters,
            isFilterApplied = applied,
            siteName = initialSiteName,
            filterSheet = local.filterSheet,
            question = local.question,
            busyScheduleId = local.busyScheduleId,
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

    /** Another tab keeps the other filters but not the chosen person, who is of the other kind. */
    fun chooseWorkforce(workforce: Workforce) {
        if (!state.value.showsTabs || local.value.workforce == workforce) return
        local.update { it.copy(workforce = workforce, filters = it.filters.copy(personId = null)) }
        keepFilter()
        refresh()
    }

    // Filter

    fun openFilter() {
        val current = state.value
        if (!current.canView) return
        val supervisor = isSupervisor()
        val showsSites = initialSiteId == null && sessionManager.state.value.user?.accountType?.showsSiteFilterInLists == true
        val workforce = if (supervisor) Workforce.EMPLOYEES else current.workforce
        val today = current.clock.today
        val joined = sessionManager.state.value.user?.createdAt?.dayAt(zone())?.takeIf { !it.isAfter(today) }
        val needsLoading = people == null || (showsSites && sites == null)
        local.update {
            it.copy(
                filterSheet = ScheduleFilterSheet(
                    draft = it.filters,
                    showsStatus = !supervisor,
                    showsSiteFilter = showsSites,
                    workforce = workforce,
                    canClear = current.isFilterApplied,
                    today = today,
                    earliestDay = joined ?: today.minusYears(FILTER_YEARS),
                    latestDay = today.plusYears(FILTER_YEARS),
                    sites = sites.orEmpty(),
                    people = people?.get(workforce).orEmpty(),
                    loading = needsLoading,
                ),
            )
        }
        if (needsLoading) {
            viewModelScope.launch {
                loadFilterLists(showsSites = showsSites, withSupervisors = !supervisor)
                local.update { state ->
                    state.copy(
                        filterSheet = state.filterSheet?.let { sheet ->
                            sheet.copy(sites = sites.orEmpty(), people = people?.get(sheet.workforce).orEmpty(), loading = false)
                        },
                    )
                }
            }
        }
    }

    // A list that cannot be read leaves its field empty; it is read again when the sheet opens next.
    private suspend fun loadFilterLists(showsSites: Boolean, withSupervisors: Boolean) = coroutineScope {
        val siteJob = if (showsSites && sites == null) async { quietly { employees.sites() } } else null
        val employeeJob = if (people == null) async { quietly { lookups.employees().mapNotNull(SchedulePerson::of) } } else null
        val supervisorJob = if (people == null && withSupervisors) {
            async { quietly { repository.activeSupervisors().mapNotNull(SchedulePerson::of) } }
        } else {
            null
        }
        siteJob?.await()?.let { sites = it }
        if (employeeJob != null) {
            val staff = employeeJob.await()
            val supervisors = if (supervisorJob != null) supervisorJob.await() else emptyList()
            if (staff != null && supervisors != null) {
                people = mapOf(Workforce.EMPLOYEES to staff, Workforce.SITE_SUPERVISORS to supervisors)
            }
        }
    }

    private suspend fun <T> quietly(read: suspend () -> T): T? = try {
        read()
    } catch (cancelled: CancellationException) {
        throw cancelled
    } catch (_: Exception) {
        null
    }

    fun showFilterPage(page: ScheduleFilterPage) = local.update { it.copy(filterSheet = it.filterSheet?.copy(page = page)) }

    fun chooseStatus(status: ScheduleStatusFilter) {
        updateDraft { it.copy(status = status) }
        showFilterPage(ScheduleFilterPage.FORM)
    }

    /** A person who does not work at the new site is taken out. */
    fun chooseSite(site: EmployeeSite?) {
        val sheet = local.value.filterSheet ?: return
        val siteId = site?.id
        val person = sheet.draft.personId?.let { id -> sheet.people.firstOrNull { it.id == id } }
        val keepsPerson = siteId == null || person == null || siteId in person.siteIds
        updateDraft { it.copy(siteId = siteId, personId = if (keepsPerson) it.personId else null) }
        showFilterPage(ScheduleFilterPage.FORM)
    }

    /** Choosing a person brings their site, unless they work at the one already chosen. */
    fun choosePerson(person: SchedulePerson?) {
        val sheet = local.value.filterSheet ?: return
        updateDraft { draft ->
            val keepsSite = person == null || !sheet.showsSiteFilter || draft.siteId in person.siteIds
            val personSite = person?.siteIds?.firstOrNull()?.takeIf { id -> sheet.sites.any { it.id == id } }
            draft.copy(personId = person?.id, siteId = if (keepsSite || personSite == null) draft.siteId else personSite)
        }
        showFilterPage(ScheduleFilterPage.FORM)
    }

    fun pickDay(field: ScheduleDayField?) = local.update { it.copy(filterSheet = it.filterSheet?.copy(pickingDay = field)) }

    /** A "from" day after the "to" day takes the "to" day out, and the other way round. */
    fun chooseDay(field: ScheduleDayField, day: LocalDate?) {
        updateDraft { draft ->
            when (field) {
                ScheduleDayField.FROM -> draft.copy(fromDate = day, toDate = draft.toDate?.takeUnless { day != null && it.isBefore(day) })
                ScheduleDayField.TO -> draft.copy(toDate = day, fromDate = draft.fromDate?.takeUnless { day != null && it.isAfter(day) })
            }
        }
        pickDay(null)
    }

    private fun updateDraft(change: (ScheduleFilters) -> ScheduleFilters) =
        local.update { it.copy(filterSheet = it.filterSheet?.let { sheet -> sheet.copy(draft = change(sheet.draft)) }) }

    fun dismissFilter() = local.update { it.copy(filterSheet = null) }

    fun applyFilter() {
        val sheet = local.value.filterSheet ?: return
        var chosen = sheet.draft
        if (!sheet.showsSiteFilter) chosen = chosen.copy(siteId = initialSiteId)
        if (!sheet.showsStatus) chosen = chosen.copy(status = ScheduleStatusFilter.ALL)
        local.update { it.copy(filters = chosen, filterSheet = null) }
        keepFilter()
        refresh()
    }

    fun clearFilter() {
        local.update { it.copy(filters = ScheduleFilters(siteId = initialSiteId), filterSheet = null) }
        keepFilter()
        refresh()
    }

    /** "Clear" on a list that nothing matches: the filter and the search come out, and the list loads once. */
    fun clearFilterAndSearch() {
        local.update { it.copy(filters = ScheduleFilters(siteId = initialSiteId), filterSheet = null) }
        keepFilter()
        if (search.text.isNotEmpty()) search.clearText() else refresh()
    }

    // The list reopens on the employees' tab, so a site supervisor chosen on the other tab is not kept.
    private fun keepFilter() {
        val now = local.value
        remembered.keep(if (now.workforce == Workforce.EMPLOYEES) now.filters else now.filters.copy(personId = null))
    }

    // Opening

    fun add() {
        if (state.value.canAdd) eventChannel.trySend(ScheduleListEvent.OpenForm(null))
    }

    /** "Change Period" over the list: any schedule of the tab's people, at the list's site if it has one. */
    fun changePeriods() {
        val current = state.value
        if (!current.canChangePeriods) return
        eventChannel.trySend(ScheduleListEvent.OpenPeriodChange(current.workforce, initialSiteId, initialSiteName, null))
    }

    /** A button of a card. The day may have moved on since the card was drawn, so it is checked again. */
    fun act(schedule: CompanySchedule, action: ScheduleAction) {
        val current = state.value
        if (schedule.id.isNullOrEmpty() || action !in current.actions(schedule) || local.value.busyScheduleId != null) return
        val clock = ScheduleClock.of(time.now(), current.zone)
        when (action) {
            ScheduleAction.EDIT -> {
                val to = schedule.toDay(current.zone)
                if (to == null || !to.isAfter(clock.today)) {
                    messenger.show(uiText(R.string.you_cannot_edit_running_or_past_schedules), MessageKind.ERROR)
                } else {
                    eventChannel.trySend(ScheduleListEvent.OpenForm(schedule))
                }
            }
            ScheduleAction.CHANGE_PERIOD -> {
                val to = schedule.toDay(current.zone)
                val earliest = ScheduleRules.earliestChangeDay(clock, schedule.fromDay(current.zone), schedule.shift?.startTime)
                if (to == null || earliest.isAfter(to)) {
                    messenger.show(uiText(R.string.cannot_change_started_scheduling), MessageKind.ERROR)
                } else {
                    eventChannel.trySend(
                        ScheduleListEvent.OpenPeriodChange(schedule.workforce, schedule.siteId, schedule.site?.name, schedule),
                    )
                }
            }
            ScheduleAction.DELETE, ScheduleAction.CANCEL -> local.update { it.copy(question = ScheduleQuestion(action, schedule)) }
        }
    }

    fun dismissQuestion() {
        if (local.value.busyScheduleId == null) local.update { it.copy(question = null) }
    }

    fun confirmQuestion() {
        val question = local.value.question ?: return
        val id = question.schedule.id ?: return
        if (local.value.busyScheduleId != null) return
        local.update { it.copy(busyScheduleId = id) }
        viewModelScope.launch {
            try {
                when (question.action) {
                    ScheduleAction.CANCEL -> {
                        repository.cancel(id)
                        pager.edit { rows -> rows.map { if (it.id == id) it.copy(isCancel = CompanySchedule.CANCELLED_SCHEDULE) else it } }
                        messenger.showSuccess(uiText(R.string.cancel_schedule_successfully))
                    }
                    ScheduleAction.DELETE -> {
                        repository.delete(id)
                        pager.edit { rows -> rows.filterNot { it.id == id } }
                        messenger.showSuccess(uiText(R.string.delete_schedule_successfully))
                    }
                    ScheduleAction.EDIT, ScheduleAction.CHANGE_PERIOD -> Unit
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(busyScheduleId = null, question = null) }
            }
        }
    }

    private data class Local(
        val filters: ScheduleFilters,
        val workforce: Workforce = Workforce.EMPLOYEES,
        val filterSheet: ScheduleFilterSheet? = null,
        val question: ScheduleQuestion? = null,
        val busyScheduleId: String? = null,
    )

    private companion object {
        // The Flutter filter reaches five years past today.
        const val FILTER_YEARS = 5L
    }
}
