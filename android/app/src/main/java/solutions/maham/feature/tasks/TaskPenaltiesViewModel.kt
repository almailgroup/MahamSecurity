package solutions.maham.feature.tasks

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import java.time.LocalDate
import java.time.ZoneId
import javax.inject.Inject
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.channels.Channel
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
import solutions.maham.R
import solutions.maham.core.dashboard.PendingCounts
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Permission
import solutions.maham.core.model.TaskPenaltyRecord
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.repository.TaskRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.task.RevokeReasonError
import solutions.maham.core.task.TaskPenaltyDecision
import solutions.maham.core.task.TaskPenaltyFilter
import solutions.maham.core.task.TaskPenaltyQuery
import solutions.maham.core.task.TaskPenaltyRules
import solutions.maham.core.task.TaskWorkforce
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.core.time.dayAt
import solutions.maham.designsystem.component.onSearchSettled
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText

/** The filter sheet of the task penalties while it is open: from two years back to today. */
data class TaskPenaltyFilterSheet(val draft: TaskPenaltyFilter, val earliestDay: LocalDate, val today: LocalDate, val canClear: Boolean)

/**
 * The revoke dialog of an applied task penalty.
 *
 * @property error why the reason is refused, once "Revoke" was pressed.
 */
data class RevokeTaskPenaltyDialog(val record: TaskPenaltyRecord, val error: RevokeReasonError? = null)

/**
 * @property canView false for a company role without `penalty_list`.
 * @property canRevoke the company, and a company role with `penalty_review`.
 * @property showsWorkforceTabs the company, its roles and a site supervisor switch between
 *   employees and site supervisors.
 */
data class TaskPenaltiesUiState(
    val canView: Boolean = true,
    val canRevoke: Boolean = false,
    val list: PagedList<TaskPenaltyRecord> = PagedList(),
    val showsWorkforceTabs: Boolean = false,
    val workforce: TaskWorkforce = TaskWorkforce.EMPLOYEES,
    val filter: TaskPenaltyFilter = TaskPenaltyFilter(),
    val filterSheet: TaskPenaltyFilterSheet? = null,
    val revoke: RevokeTaskPenaltyDialog? = null,
    val isWorking: Boolean = false,
    val zone: ZoneId = ZoneId.systemDefault(),
) {
    fun canRevoke(record: TaskPenaltyRecord): Boolean =
        canRevoke && record.incompletePenaltyDecision == TaskPenaltyDecision.APPLIED.value
}

sealed interface TaskPenaltiesEvent {
    data class OpenTask(val taskId: String) : TaskPenaltiesEvent
}

/**
 * "Task Penalties": the decisions on incomplete task days, stored on the days rather than in the
 * list of penalties. A reviewer can revoke an applied penalty; a row opens its task's days.
 */
@HiltViewModel
class TaskPenaltiesViewModel @Inject constructor(
    private val repository: TaskRepository,
    private val sessionManager: SessionManager,
    private val pendingCounts: PendingCounts,
    private val time: TimeSource,
    private val messenger: AppMessenger,
) : ViewModel() {

    val search = TextFieldState()

    /** The reason field of the revoke dialog. */
    val revokeReason = TextFieldState()

    private val remembered = sessionManager.filterMemory.forList(TaskPenaltiesViewModel::class, TaskPenaltyFilter())

    private val local = MutableStateFlow(Local(filter = remembered.initial))

    private val pager = Pager { page, pageSize ->
        repository.taskPenalties(
            page,
            pageSize,
            TaskPenaltyQuery(
                workforce = local.value.workforce,
                search = search.text.toString().trim().takeIf { it.isNotEmpty() },
                filter = local.value.filter,
            ),
        )
    }

    private val eventChannel = Channel<TaskPenaltiesEvent>(Channel.BUFFERED)

    val events: Flow<TaskPenaltiesEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<TaskPenaltiesUiState> = combine(pager.state, sessionManager.state, local, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(pager.state.value, sessionManager.state.value, local.value))

    init {
        viewModelScope.launch {
            sessionManager.state.map { Access.of(it).allows(Permission.PENALTY_LIST) }.distinctUntilChanged().collect { allowed ->
                if (allowed) refresh()
            }
        }
        viewModelScope.launch { search.onSearchSettled { if (state.value.canView) pager.refresh() } }
    }

    private fun describe(list: PagedList<TaskPenaltyRecord>, session: SessionState, local: Local): TaskPenaltiesUiState {
        val user = session.user
        val type = user?.accountType
        val access = Access.of(session)
        val zone = CompanyTime.zoneOf(user)
        val today = time.now().dayAt(zone)
        return TaskPenaltiesUiState(
            canView = access.allows(Permission.PENALTY_LIST),
            canRevoke = type == AccountType.COMPANY || (type == AccountType.COMPANY_ROLE && access.allows(Permission.PENALTY_REVIEW)),
            list = list,
            showsWorkforceTabs = type == AccountType.COMPANY || type == AccountType.COMPANY_ROLE || type == AccountType.SITE_SUPERVISOR,
            workforce = local.workforce ?: TaskWorkforce.EMPLOYEES,
            filter = local.filter,
            filterSheet = local.draft?.let { TaskPenaltyFilterSheet(it, TaskPenaltyFilter.earliestDay(today), today, local.filter.isApplied) },
            revoke = local.revoke,
            isWorking = local.isWorking,
            zone = zone,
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

    /**
     * Switches the tab. Until the user picks one, no workforce is sent and the server answers
     * with the employees, as for the Flutter list.
     */
    fun selectWorkforce(workforce: TaskWorkforce) {
        if (!state.value.showsWorkforceTabs || local.value.workforce == workforce) return
        local.update { it.copy(workforce = workforce) }
        refresh()
    }

    fun open(record: TaskPenaltyRecord) {
        val taskId = record.task?.id?.takeIf { it.isNotEmpty() } ?: return
        eventChannel.trySend(TaskPenaltiesEvent.OpenTask(taskId))
    }

    // Filter

    fun openFilter() = local.update { it.copy(draft = it.filter) }

    fun dismissFilter() = local.update { it.copy(draft = null) }

    fun chooseDecision(decision: TaskPenaltyDecision?) = editDraft { it.copy(decision = decision) }

    fun chooseFromDate(date: LocalDate?) = editDraft { it.withFromDate(date) }

    fun chooseToDate(date: LocalDate?) = editDraft { it.withToDate(date) }

    fun applyFilter() {
        val draft = local.value.draft ?: return
        local.update { it.copy(filter = draft, draft = null) }
        remembered.keep(local.value.filter)
        refresh()
    }

    fun clearFilter() {
        local.update { it.copy(filter = TaskPenaltyFilter(), draft = null) }
        remembered.keep(local.value.filter)
        refresh()
    }

    /** "Clear" on a list that nothing matches: the filter and the search come out, and the list loads once. */
    fun clearFilterAndSearch() {
        local.update { it.copy(filter = TaskPenaltyFilter(), draft = null) }
        remembered.keep(local.value.filter)
        if (search.text.isNotEmpty()) search.clearText() else refresh()
    }

    private fun editDraft(change: (TaskPenaltyFilter) -> TaskPenaltyFilter) = local.update { it.copy(draft = it.draft?.let(change)) }

    // Revoke

    fun askToRevoke(record: TaskPenaltyRecord) {
        if (!state.value.canRevoke(record)) return
        revokeReason.clearText()
        local.update { it.copy(revoke = RevokeTaskPenaltyDialog(record)) }
    }

    fun dismissRevoke() {
        if (!local.value.isWorking) local.update { it.copy(revoke = null) }
    }

    /**
     * Revokes the penalty and shows the row as revoked without loading the list again; a row
     * that no longer matches the decision filter leaves the list.
     */
    fun confirmRevoke() {
        val dialog = local.value.revoke ?: return
        val id = dialog.record.id ?: return
        val reason = revokeReason.text.toString()
        val error = TaskPenaltyRules.revokeReasonError(reason)
        if (error != null) {
            local.update { it.copy(revoke = dialog.copy(error = error)) }
            return
        }
        if (local.value.isWorking) return
        local.update { it.copy(isWorking = true) }
        viewModelScope.launch {
            try {
                val trimmed = reason.trim()
                repository.revokeTaskPenalty(id, trimmed)
                val decision = local.value.filter.decision
                pager.edit { rows ->
                    if (decision != null && decision != TaskPenaltyDecision.REVOKED) {
                        rows.filterNot { it.id == id }
                    } else {
                        rows.map { row ->
                            if (row.id != id) {
                                row
                            } else {
                                row.copy(
                                    incompletePenaltyDecision = TaskPenaltyDecision.REVOKED.value,
                                    incompletePenaltyComments = trimmed,
                                    incompletePenaltyDecidedAt = time.now(),
                                )
                            }
                        }
                    }
                }
                messenger.showSuccess(uiText(R.string.penalty_revoked_successfully))
                local.update { it.copy(revoke = null) }
                pendingCounts.refresh()
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(isWorking = false) }
            }
        }
    }

    private data class Local(
        val workforce: TaskWorkforce? = null,
        val filter: TaskPenaltyFilter = TaskPenaltyFilter(),
        val draft: TaskPenaltyFilter? = null,
        val revoke: RevokeTaskPenaltyDialog? = null,
        val isWorking: Boolean = false,
    )
}
