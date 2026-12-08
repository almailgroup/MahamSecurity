package solutions.maham.feature.schedule

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import java.time.LocalDate
import java.time.ZoneId
import javax.inject.Inject
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.core.model.AssignedShift
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.repository.ScheduleRepository
import solutions.maham.core.schedule.MyScheduleFilter
import solutions.maham.core.schedule.MyScheduleQuery
import solutions.maham.core.schedule.MySchedules
import solutions.maham.core.schedule.OpenedSchedules
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.user
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.core.time.dayAt
import solutions.maham.designsystem.component.onSearchSettled

/**
 * The filter sheet while it is open.
 *
 * @property draft what the user has chosen so far; nothing is applied before "Apply".
 * @property earliestDay the first day that can be chosen: the day the account was created.
 * @property latestDay the last day that can be chosen, five years ahead.
 * @property canClear whether the list is narrowed at the moment.
 */
data class MyScheduleFilterSheet(
    val draft: MyScheduleFilter,
    val earliestDay: LocalDate,
    val latestDay: LocalDate,
    val today: LocalDate,
    val canClear: Boolean,
) {
    val latestFromDay: LocalDate
        get() = draft.toDate ?: latestDay

    val earliestToDay: LocalDate
        get() = draft.fromDate ?: earliestDay
}

/** @property zone the company's clock, on which the days of a schedule are shown. */
data class MyScheduleUiState(
    val list: PagedList<AssignedShift> = PagedList(),
    val isFilterApplied: Boolean = false,
    val filterSheet: MyScheduleFilterSheet? = null,
    val zone: ZoneId = ZoneId.systemDefault(),
)

sealed interface MyScheduleEvent {
    data class OpenDetails(val schedulingId: String) : MyScheduleEvent
}

/**
 * The schedules assigned to the signed-in guard or site supervisor, page by page, earliest
 * first: searched by site, person or shift name, and narrowed to a range of days.
 */
@HiltViewModel
class MyScheduleViewModel @Inject constructor(
    private val repository: ScheduleRepository,
    sessionManager: SessionManager,
    private val opened: OpenedSchedules,
    private val time: TimeSource,
) : ViewModel() {

    private val user = sessionManager.state.value.user
    private val zone = CompanyTime.zoneOf(user)
    private val assigneeUserType = MySchedules.assigneeUserTypeFor(user?.accountType)

    /** The search box; the list follows it once the user stops typing. */
    val search = TextFieldState()

    private val remembered = sessionManager.filterMemory.forList(MyScheduleViewModel::class, MyScheduleFilter())

    private val choices = MutableStateFlow(Choices(filter = remembered.initial))

    private val pager = Pager { page, pageSize -> repository.mySchedules(page, pageSize, query()) }

    private val eventChannel = Channel<MyScheduleEvent>(Channel.BUFFERED)

    val events: Flow<MyScheduleEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<MyScheduleUiState> = combine(pager.state, choices, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(pager.state.value, choices.value))

    init {
        refresh()
        viewModelScope.launch { search.onSearchSettled { pager.refresh() } }
    }

    private fun query(): MyScheduleQuery {
        val filter = choices.value.filter
        return MyScheduleQuery(
            search = MySchedules.searchTerm(search.text.toString()),
            fromDate = filter.fromDate,
            toDate = filter.toDate,
            assigneeUserType = assigneeUserType,
        )
    }

    private fun describe(list: PagedList<AssignedShift>, choices: Choices): MyScheduleUiState {
        val today = time.now().dayAt(zone)
        return MyScheduleUiState(
            list = list,
            isFilterApplied = choices.filter.isApplied,
            filterSheet = choices.draft?.let { draft ->
                MyScheduleFilterSheet(
                    draft = draft,
                    earliestDay = MySchedules.earliestDay(user, zone, today),
                    latestDay = MySchedules.latestDay(today),
                    today = today,
                    canClear = choices.filter.isApplied,
                )
            },
            zone = zone,
        )
    }

    fun refresh() {
        viewModelScope.launch { pager.refresh() }
    }

    fun loadMore() {
        viewModelScope.launch { pager.loadMore() }
    }

    fun retry() {
        viewModelScope.launch { pager.retry() }
    }

    /** Opens the details of [schedule], which are shown from what the list already holds. */
    fun open(schedule: AssignedShift) {
        val id = schedule.id?.takeIf { it.isNotEmpty() } ?: return
        opened.remember(schedule)
        eventChannel.trySend(MyScheduleEvent.OpenDetails(id))
    }

    fun openFilter() {
        choices.update { it.copy(draft = it.filter) }
    }

    fun dismissFilter() {
        choices.update { it.copy(draft = null) }
    }

    fun chooseFromDate(date: LocalDate?) = editDraft { it.withFromDate(date) }

    fun chooseToDate(date: LocalDate?) = editDraft { it.withToDate(date) }

    /** Closes the sheet and loads the list for the chosen days. */
    fun applyFilter() {
        val draft = choices.value.draft ?: return
        choices.update { it.copy(filter = draft, draft = null) }
        remembered.keep(choices.value.filter)
        refresh()
    }

    fun clearFilter() {
        choices.update { it.copy(filter = MyScheduleFilter(), draft = null) }
        remembered.keep(choices.value.filter)
        refresh()
    }

    /** "Clear" on a list that nothing matches: the filter and the search come out, and the list loads once. */
    fun clearFilterAndSearch() {
        choices.update { it.copy(filter = MyScheduleFilter(), draft = null) }
        remembered.keep(choices.value.filter)
        if (search.text.isNotEmpty()) search.clearText() else refresh()
    }

    private fun editDraft(change: (MyScheduleFilter) -> MyScheduleFilter) {
        choices.update { now -> now.copy(draft = now.draft?.let(change)) }
    }

    private data class Choices(val filter: MyScheduleFilter = MyScheduleFilter(), val draft: MyScheduleFilter? = null)
}
