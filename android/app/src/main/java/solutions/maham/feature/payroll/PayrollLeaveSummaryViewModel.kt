package solutions.maham.feature.payroll

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import java.time.ZoneId
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.dashboard.PendingCounts
import solutions.maham.core.leave.LeaveDecision
import solutions.maham.core.leave.LeaveListFilter
import solutions.maham.core.leave.LeaveListQuery
import solutions.maham.core.leave.LeaveListScope
import solutions.maham.core.leave.LeaveRecords
import solutions.maham.core.leave.LeaveStatus
import solutions.maham.core.leave.LeaveWorkforce
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.Leave
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.payroll.PayrollAccess
import solutions.maham.core.payroll.PayrollLeaveRules
import solutions.maham.core.payroll.PayrollMonth
import solutions.maham.core.payroll.PayrollRecords
import solutions.maham.core.repository.LeaveBulkDecision
import solutions.maham.core.repository.LeaveRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.user
import solutions.maham.core.time.CompanyTime
import solutions.maham.designsystem.component.onSearchSettled
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText

/** The question asked before a decision. */
sealed interface LeaveSummaryConfirmation {
    val approve: Boolean

    data class One(val leaveId: String, override val approve: Boolean) : LeaveSummaryConfirmation

    /** The ticked leaves, decided together. */
    data class Ticked(override val approve: Boolean) : LeaveSummaryConfirmation
}

/**
 * @property canDecide the owner, or staff with `leave_status_update`, which both of the
 *   server's decision routes need.
 * @property reasonErrors the rows whose reason is too short for the rejection asked for, with
 *   the length it needs; the mark goes once the reason is long enough.
 */
data class PayrollLeaveSummaryUiState(
    val canUse: Boolean = false,
    val canDecide: Boolean = false,
    val period: PayrollMonth,
    val status: LeaveStatus? = null,
    val list: PagedList<Leave> = PagedList(),
    val selectedIds: Set<String> = emptySet(),
    val reasonErrors: Map<String, Int> = emptyMap(),
    val confirmation: LeaveSummaryConfirmation? = null,
    val isWorking: Boolean = false,
    val zone: ZoneId = ZoneId.systemDefault(),
) {
    /** A pending leave the viewer may approve or reject: the tick box, the reason and the two buttons. */
    fun isDecidable(leave: Leave): Boolean = canDecide && leave.status == LeaveStatus.PENDING.value && leave.id != null

    private val pendingIds: List<String>
        get() = list.items.filter(::isDecidable).mapNotNull { it.id }

    val canSelectAll: Boolean
        get() = pendingIds.isNotEmpty()

    val isAllSelected: Boolean
        get() = pendingIds.let { ids -> ids.isNotEmpty() && ids.all { it in selectedIds } }

    /** The ticked leaves still listed and pending, in the list's order. */
    val chosen: List<Leave>
        get() = list.items.filter { isDecidable(it) && it.id in selectedIds }

    val showsBulkActions: Boolean
        get() = chosen.isNotEmpty()

    /** A row's own buttons are off while it is ticked. */
    fun canDecideAlone(leave: Leave): Boolean = isDecidable(leave) && leave.id !in selectedIds && !isWorking
}

/**
 * "Leave Summary" of a payroll month (Flutter `LeaveSummaryView`): the month's leaves of the
 * dashboard's workforce, searched and filtered by status. A pending leave is approved or
 * rejected with its own buttons, or ticked with others and decided together; a rejection needs
 * a reason. The Flutter screen looks at the account type only, so its buttons fail on the
 * server for staff without `leave_status_update`; here they are offered only with it.
 */
@HiltViewModel(assistedFactory = PayrollLeaveSummaryViewModel.Factory::class)
class PayrollLeaveSummaryViewModel @AssistedInject constructor(
    @Assisted route: PayrollLeaveSummaryRoute,
    private val repository: LeaveRepository,
    private val leaveRecords: LeaveRecords,
    private val payrollRecords: PayrollRecords,
    private val pendingCounts: PendingCounts,
    private val sessionManager: SessionManager,
    private val mediaUrls: MediaUrls,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(route: PayrollLeaveSummaryRoute): PayrollLeaveSummaryViewModel
    }

    private val period = payrollMonth(route.month, route.year, route.userType)

    val search = TextFieldState()

    private val reasons = HashMap<String, TextFieldState>()

    private val local = MutableStateFlow(Local())

    private val pager = Pager { page, size ->
        val query = LeaveListQuery(
            scope = LeaveListScope.COMPANY,
            workforce = LeaveWorkforce.of(period.workforce.userType),
            search = search.text.toString().trim().takeIf { it.isNotEmpty() },
            filter = LeaveListFilter(status = local.value.status, fromDate = period.firstDay, toDate = period.lastDay),
        )
        repository.leaves(page, size, query)
    }

    val state: StateFlow<PayrollLeaveSummaryUiState> = combine(pager.state, sessionManager.state, local) { list, session, local ->
        val access = Access.of(session)
        PayrollLeaveSummaryUiState(
            canUse = access.allows(PayrollAccess.MANAGE),
            canDecide = access.allows(PayrollAccess.DECIDE_LEAVE),
            period = period,
            status = local.status,
            list = list,
            selectedIds = local.selectedIds,
            reasonErrors = local.reasonErrors,
            confirmation = local.confirmation,
            isWorking = local.isWorking,
            zone = CompanyTime.zoneOf(session.user),
        )
    }.stateIn(viewModelScope, SharingStarted.Eagerly, PayrollLeaveSummaryUiState(period = period))

    init {
        refresh()
        viewModelScope.launch { search.onSearchSettled { refresh() } }
    }

    fun imageUrl(path: String?): String? = mediaUrls.url(path?.trim())

    fun reason(leave: Leave): TextFieldState = reasons.getOrPut(leave.id.orEmpty()) { TextFieldState() }

    private fun reasonText(id: String): String = reasons[id]?.text?.toString().orEmpty()

    fun refresh() {
        if (!Access.of(sessionManager.state.value).allows(PayrollAccess.MANAGE)) return
        viewModelScope.launch { pager.refresh() }
    }

    fun loadMore() {
        viewModelScope.launch { pager.loadMore() }
    }

    fun retry() {
        viewModelScope.launch { pager.retry() }
    }

    fun selectStatus(status: LeaveStatus?) {
        if (local.value.status == status) return
        local.update { it.copy(status = status) }
        refresh()
    }

    /** "Clear" on a list that nothing matches: every status again, the search out, and the list loads once. */
    fun clearFilterAndSearch() {
        local.update { it.copy(status = null) }
        if (search.text.isNotEmpty()) search.clearText() else refresh()
    }

    // Selection

    fun toggle(leave: Leave) {
        val id = leave.id ?: return
        if (!state.value.isDecidable(leave)) return
        local.update {
            if (id in it.selectedIds) {
                it.copy(selectedIds = it.selectedIds - id, reasonErrors = it.reasonErrors - id)
            } else {
                it.copy(selectedIds = it.selectedIds + id)
            }
        }
    }

    fun toggleAll() {
        val state = state.value
        val ids = state.list.items.filter(state::isDecidable).mapNotNull { it.id }.toSet()
        local.update { it.copy(selectedIds = if (state.isAllSelected) it.selectedIds - ids else it.selectedIds + ids) }
    }

    // Questions

    fun askApprove(leave: Leave) {
        val id = leave.id ?: return
        if (!state.value.canDecideAlone(leave)) return
        local.update { it.copy(confirmation = LeaveSummaryConfirmation.One(id, approve = true)) }
    }

    /** "Reject" asks its question only with a reason; an empty one is marked on the row. */
    fun askReject(leave: Leave) {
        val id = leave.id ?: return
        if (!state.value.canDecideAlone(leave)) return
        if (reasonText(id).isBlank()) {
            local.update { it.copy(reasonErrors = it.reasonErrors + (id to 1)) }
            return
        }
        local.update { it.copy(confirmation = LeaveSummaryConfirmation.One(id, approve = false)) }
    }

    /**
     * Approve or reject for the ticked leaves. A rejection needs a reason of two characters or
     * more on each; the rows without one are marked and the user is told.
     */
    fun askTicked(approve: Boolean) {
        val state = state.value
        if (!state.canDecide || state.isWorking || state.chosen.isEmpty()) return
        if (!approve) {
            val missing = state.chosen.mapNotNull { it.id }.filter { PayrollLeaveRules.bulkReason(reasonText(it)) == null }
            if (missing.isNotEmpty()) {
                local.update { now -> now.copy(reasonErrors = now.reasonErrors + missing.associateWith { PayrollLeaveRules.MINIMUM_BULK_REASON_LENGTH }) }
                messenger.show(uiText(R.string.rejection_reason_empty_error), MessageKind.ERROR)
                return
            }
        }
        local.update { it.copy(confirmation = LeaveSummaryConfirmation.Ticked(approve)) }
    }

    fun dismissConfirmation() {
        if (!local.value.isWorking) local.update { it.copy(confirmation = null) }
    }

    fun confirm() {
        val confirmation = local.value.confirmation ?: return
        val state = state.value
        if (state.isWorking || !state.canDecide) return
        val approve = confirmation.approve
        val decided: List<Pair<String, String?>> = when (confirmation) {
            is LeaveSummaryConfirmation.One -> {
                val reason = if (approve) null else reasonText(confirmation.leaveId).trim().takeIf { it.isNotEmpty() } ?: return
                listOf(confirmation.leaveId to reason)
            }
            is LeaveSummaryConfirmation.Ticked -> state.chosen.mapNotNull { leave ->
                val id = leave.id ?: return@mapNotNull null
                id to if (approve) null else (PayrollLeaveRules.bulkReason(reasonText(id)) ?: return)
            }
        }
        if (decided.isEmpty()) return
        val decision = if (approve) LeaveDecision.APPROVE else LeaveDecision.REJECT
        local.update { it.copy(isWorking = true) }
        viewModelScope.launch {
            try {
                if (confirmation is LeaveSummaryConfirmation.One) {
                    val (id, reason) = decided.single()
                    repository.decide(id, decision, reason)
                } else {
                    repository.decideAll(decided.map { (id, reason) -> LeaveBulkDecision(id, decision, reason) })
                }
                val reasonsById = decided.toMap()
                pager.edit { list ->
                    list.map { leave ->
                        val id = leave.id
                        if (id != null && id in reasonsById) PayrollLeaveRules.applying(approve, reasonsById[id], leave) else leave
                    }
                }
                decided.forEach { (id, _) -> reasons.remove(id) }
                local.update { now ->
                    now.copy(
                        confirmation = null,
                        selectedIds = now.selectedIds - reasonsById.keys,
                        reasonErrors = now.reasonErrors - reasonsById.keys,
                    )
                }
                messenger.showSuccess(uiText(if (approve) R.string.leave_approved_successfully else R.string.leave_rejected_successfully))
                leaveRecords.markChanged()
                payrollRecords.markChanged()
                pendingCounts.refresh()
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                local.update { it.copy(confirmation = null) }
                messenger.showError(failure)
            } finally {
                local.update { it.copy(isWorking = false) }
            }
        }
    }

    private data class Local(
        val status: LeaveStatus? = null,
        val selectedIds: Set<String> = emptySet(),
        val reasonErrors: Map<String, Int> = emptyMap(),
        val confirmation: LeaveSummaryConfirmation? = null,
        val isWorking: Boolean = false,
    )
}
