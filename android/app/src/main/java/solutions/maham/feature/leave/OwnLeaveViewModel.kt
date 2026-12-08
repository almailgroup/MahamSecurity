package solutions.maham.feature.leave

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
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.dashboard.PendingCounts
import solutions.maham.core.leave.LeaveListFilter
import solutions.maham.core.leave.LeaveListQuery
import solutions.maham.core.leave.LeaveListScope
import solutions.maham.core.leave.LeaveRecords
import solutions.maham.core.leave.LeaveStatus
import solutions.maham.core.leave.afterCancel
import solutions.maham.core.leave.canCancelOwn
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Leave
import solutions.maham.core.model.LeaveBalance
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.repository.LeaveRepository
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.core.time.dayAt
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText

/**
 * @property isSiteSupervisor the list is a site supervisor's own leave, whose apply form is
 *   their own.
 * @property cancelling the leave whose cancel waits for confirmation.
 * @property balances the days left of each leave type, shown above "Apply Leave"; empty until
 *   read, on the history tab, and when they cannot be read.
 */
data class OwnLeaveUiState(
    val list: PagedList<Leave> = PagedList(),
    val balances: List<LeaveBalance> = emptyList(),
    val isSiteSupervisor: Boolean = false,
    val cancelling: String? = null,
    val isWorking: Boolean = false,
    val zone: ZoneId = ZoneId.systemDefault(),
    val today: LocalDate = LocalDate.MIN,
) {
    fun canCancel(leave: Leave): Boolean = leave.canCancelOwn(today, zone)
}

sealed interface OwnLeaveEvent {
    data class OpenDetails(val leaveId: String) : OwnLeaveEvent
}

/**
 * A guard's or a site supervisor's own leave: the days left of each type, then the pending
 * requests under "Apply leave" and "Leave balances", or, with [history], every request of the
 * "Leave history" tab. A request can be cancelled until it starts.
 */
@HiltViewModel(assistedFactory = OwnLeaveViewModel.Factory::class)
class OwnLeaveViewModel @AssistedInject constructor(
    @Assisted private val history: Boolean,
    private val repository: LeaveRepository,
    private val records: LeaveRecords,
    private val sessionManager: SessionManager,
    private val pendingCounts: PendingCounts,
    private val time: TimeSource,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(history: Boolean): OwnLeaveViewModel
    }

    private val query = LeaveListQuery(
        scope = LeaveListScope.OWN,
        filter = LeaveListFilter(status = LeaveStatus.PENDING.takeUnless { history }),
    )

    private val local = MutableStateFlow(Local())

    private val pager = Pager { page, pageSize -> repository.leaves(page, pageSize, query) }

    private val eventChannel = Channel<OwnLeaveEvent>(Channel.BUFFERED)

    val events: Flow<OwnLeaveEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<OwnLeaveUiState> = combine(pager.state, sessionManager.state, local, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(pager.state.value, sessionManager.state.value, local.value))

    init {
        refresh()
        viewModelScope.launch { records.version.drop(1).collect { refresh() } }
    }

    private fun describe(list: PagedList<Leave>, session: SessionState, local: Local): OwnLeaveUiState {
        val user = session.user
        val zone = CompanyTime.zoneOf(user)
        return OwnLeaveUiState(
            list = list,
            balances = local.balances,
            isSiteSupervisor = user?.accountType == AccountType.SITE_SUPERVISOR,
            cancelling = local.cancelling,
            isWorking = local.isWorking,
            zone = zone,
            today = time.now().dayAt(zone),
        )
    }

    fun refresh() {
        viewModelScope.launch { pager.refresh() }
        if (!history) viewModelScope.launch { loadBalances() }
    }

    // The balances are a summary; "Leave Balances" still has them, so a failure says nothing.
    private suspend fun loadBalances() {
        val personId = ownLeaveSubjectId(sessionManager.state.value.user) ?: return
        try {
            val balances = repository.balances(personId).leaveBalances
            local.update { it.copy(balances = balances) }
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (_: Exception) {
            return
        }
    }

    fun loadMore() {
        viewModelScope.launch { pager.loadMore() }
    }

    fun retry() {
        viewModelScope.launch { pager.retry() }
    }

    fun open(leave: Leave) {
        leave.id?.takeIf { it.isNotEmpty() }?.let { eventChannel.trySend(OwnLeaveEvent.OpenDetails(it)) }
    }

    fun askToCancel(leave: Leave) {
        val id = leave.id?.takeIf { it.isNotEmpty() } ?: return
        if (state.value.canCancel(leave)) local.update { it.copy(cancelling = id) }
    }

    fun dismissCancel() {
        if (!local.value.isWorking) local.update { it.copy(cancelling = null) }
    }

    fun confirmCancel() {
        val id = local.value.cancelling ?: return
        if (local.value.isWorking) return
        local.update { it.copy(isWorking = true) }
        viewModelScope.launch {
            try {
                repository.cancel(id)
                // The pending list loses the leave; the history shows it cancelled.
                pager.edit { list -> if (history) list.map { if (it.id == id) it.afterCancel() else it } else list.filterNot { it.id == id } }
                messenger.showSuccess(uiText(R.string.leave_cancelled_successfully))
                records.markChanged()
                pendingCounts.refresh()
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(isWorking = false, cancelling = null) }
            }
        }
    }

    private data class Local(
        val cancelling: String? = null,
        val isWorking: Boolean = false,
        val balances: List<LeaveBalance> = emptyList(),
    )
}
