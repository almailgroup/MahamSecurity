package solutions.maham.feature.tasks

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
import kotlin.time.Instant
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.flow.filterNotNull
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.TaskDay
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.repository.HomeRepository
import solutions.maham.core.repository.TaskRepository
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.task.AssignedTaskFilter
import solutions.maham.core.task.TaskApprovalView
import solutions.maham.core.task.TaskDayStatusView
import solutions.maham.core.task.TaskFilter
import solutions.maham.core.task.TaskRecords
import solutions.maham.core.task.TaskStatus
import solutions.maham.core.task.TaskType
import solutions.maham.core.task.TaskViewer
import solutions.maham.core.task.isCheckedIn
import solutions.maham.core.task.latestAttemptIndex
import solutions.maham.core.task.mergedInto
import solutions.maham.core.task.taskSearchTerm
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.core.time.dayAt
import solutions.maham.designsystem.component.onSearchSettled

/**
 * The filter sheet of the assigned days while it is open.
 *
 * @property earliestDay the day the account was created; [latestDay] five years ahead.
 */
data class AssignedTaskFilterSheet(
    val draft: AssignedTaskFilter,
    val earliestDay: LocalDate,
    val latestDay: LocalDate,
    val today: LocalDate,
    val canClear: Boolean,
)

/**
 * @property now the moment the rows were last drawn for, which overdue days depend on.
 * @property needsCheckIn the user is known not to be checked in, which is why an empty list is
 *   empty: the days of a check-in appear with it.
 */
data class AssignedTasksUiState(
    val list: PagedList<TaskDay> = PagedList(),
    val viewer: TaskViewer = TaskViewer(null, null),
    val filter: AssignedTaskFilter = AssignedTaskFilter(),
    val filterSheet: AssignedTaskFilterSheet? = null,
    val zone: ZoneId = ZoneId.systemDefault(),
    val now: Instant = Instant.fromEpochMilliseconds(0),
    val needsCheckIn: Boolean = false,
) {
    fun statusOf(day: TaskDay): TaskDayStatusView = TaskDayStatusView.of(day, day.latestAttemptIndex, viewer, now, zone)

    fun approvalOf(day: TaskDay): TaskApprovalView = TaskApprovalView.of(day, day.latestAttemptIndex)
}

sealed interface AssignedTasksEvent {
    data class OpenDay(val dayId: String) : AssignedTasksEvent
}

/**
 * The task days assigned to a guard or a site supervisor ("Tasks and Logs", and the "Site" tab of
 * a site supervisor's task list): newest first, each shown once the user has checked in on it.
 * The "Site" tab also searches and filters; the server reads the filter but not the search,
 * which the Flutter app sends all the same.
 *
 * @param remembersFilters true for a site supervisor's "Site" tab, the one place this list has a
 *   filter; the list without a filter button must not start on a filter kept there.
 */
@HiltViewModel(assistedFactory = AssignedTasksViewModel.Factory::class)
class AssignedTasksViewModel @AssistedInject constructor(
    private val repository: TaskRepository,
    private val home: HomeRepository,
    private val records: TaskRecords,
    private val sessionManager: SessionManager,
    private val time: TimeSource,
    private val mediaUrls: MediaUrls,
    @Assisted remembersFilters: Boolean,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(remembersFilters: Boolean): AssignedTasksViewModel
    }

    val search = TextFieldState()

    private val remembered = sessionManager.filterMemory.forList(
        AssignedTasksViewModel::class,
        AssignedTaskFilter(),
        isUsed = remembersFilters,
    )

    private val choices = MutableStateFlow(Choices(filter = remembered.initial))

    // Null while unknown: only a known "not checked in" changes the empty text.
    private val checkedIn = MutableStateFlow<Boolean?>(null)

    private val pager = Pager { page, pageSize ->
        repository.assignedDays(page, pageSize, taskSearchTerm(search.text), choices.value.filter)
    }

    private val eventChannel = Channel<AssignedTasksEvent>(Channel.BUFFERED)

    val events: Flow<AssignedTasksEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<AssignedTasksUiState> = combine(pager.state, sessionManager.state, choices, checkedIn, ::describe)
        .stateIn(
            viewModelScope,
            SharingStarted.Eagerly,
            describe(pager.state.value, sessionManager.state.value, choices.value, checkedIn.value),
        )

    init {
        viewModelScope.launch { search.onSearchSettled { pager.refresh() } }
        // A day the user updated on its own screen is shown as it is now when they come back.
        viewModelScope.launch {
            records.updatedDay.drop(1).filterNotNull().collect { updated ->
                pager.edit { days -> days.map { day -> if (day.id == updated.id) updated.mergedInto(day) else day } }
            }
        }
    }

    private fun describe(list: PagedList<TaskDay>, session: SessionState, choices: Choices, checkedIn: Boolean?): AssignedTasksUiState {
        val user = session.user
        val zone = CompanyTime.zoneOf(user)
        val now = time.now()
        val today = now.dayAt(zone)
        return AssignedTasksUiState(
            list = list,
            viewer = TaskViewer(user?.accountType, user?.id),
            filter = choices.filter,
            filterSheet = choices.draft?.let { draft ->
                AssignedTaskFilterSheet(
                    draft = draft,
                    earliestDay = TaskFilter.earliestDay(user?.createdAt, today, zone),
                    latestDay = today.plusYears(TaskFilter.YEARS_AHEAD),
                    today = today,
                    canClear = choices.filter.isApplied,
                )
            },
            zone = zone,
            now = now,
            needsCheckIn = checkedIn == false,
        )
    }

    /**
     * Loads the first page, and whether the user is checked in. The screen calls it each time it
     * is shown, so that days that became visible with a check-in made meanwhile show up.
     */
    fun refresh() {
        viewModelScope.launch { pager.refresh() }
        viewModelScope.launch { lookUpCheckIn() }
    }

    // A failure leaves the plain empty text.
    private suspend fun lookUpCheckIn() {
        val user = sessionManager.state.value.user
        if (user?.accountType != AccountType.GUARD && user?.accountType != AccountType.SITE_SUPERVISOR) return
        checkedIn.value = try {
            home.isCheckedIn(time.now(), CompanyTime.zoneOf(user))
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (_: Exception) {
            null
        }
    }

    fun loadMore() {
        viewModelScope.launch { pager.loadMore() }
    }

    fun retry() {
        viewModelScope.launch { pager.retry() }
    }

    fun fileUrl(path: String): String? = mediaUrls.fileUrl(path)

    fun open(day: TaskDay) {
        val id = day.id?.takeIf { it.isNotEmpty() } ?: return
        records.rememberDay(day)
        eventChannel.trySend(AssignedTasksEvent.OpenDay(id))
    }

    fun openFilter() = choices.update { it.copy(draft = it.filter) }

    fun dismissFilter() = choices.update { it.copy(draft = null) }

    fun chooseType(type: TaskType?) = editDraft { it.copy(type = type) }

    fun chooseStatus(status: TaskStatus?) = editDraft { it.copy(status = status) }

    fun chooseAwaitingApproval(awaiting: Boolean) = editDraft { it.copy(awaitingApproval = awaiting) }

    fun chooseFromDate(date: LocalDate?) = editDraft { it.withFromDate(date) }

    fun chooseToDate(date: LocalDate?) = editDraft { it.withToDate(date) }

    fun applyFilter() {
        val draft = choices.value.draft ?: return
        choices.update { it.copy(filter = draft, draft = null) }
        remembered.keep(choices.value.filter)
        refresh()
    }

    fun clearFilter() {
        choices.update { it.copy(filter = AssignedTaskFilter(), draft = null) }
        remembered.keep(choices.value.filter)
        refresh()
    }

    /** "Clear" on a list that nothing matches: the filter and the search come out, and the list loads once. */
    fun clearFilterAndSearch() {
        choices.update { it.copy(filter = AssignedTaskFilter(), draft = null) }
        remembered.keep(choices.value.filter)
        if (search.text.isNotEmpty()) search.clearText() else refresh()
    }

    private fun editDraft(change: (AssignedTaskFilter) -> AssignedTaskFilter) {
        choices.update { now -> now.copy(draft = now.draft?.let(change)) }
    }

    private data class Choices(val filter: AssignedTaskFilter = AssignedTaskFilter(), val draft: AssignedTaskFilter? = null)
}
