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
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.attendance.AttendanceRequestChanges
import solutions.maham.core.attendance.AttendanceRequestRecords
import solutions.maham.core.dashboard.PendingCounts
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.AttendanceApproval
import solutions.maham.core.model.ManualEntryRequest
import solutions.maham.core.model.Penalty
import solutions.maham.core.model.TaskPenaltyRecord
import solutions.maham.core.paging.Page
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.payroll.PayrollAccess
import solutions.maham.core.payroll.PayrollMonth
import solutions.maham.core.payroll.PayrollPenaltyAccess
import solutions.maham.core.payroll.PayrollPenaltyCounts
import solutions.maham.core.payroll.PayrollPenaltyRules
import solutions.maham.core.payroll.PayrollPenaltyTab
import solutions.maham.core.payroll.PayrollRecords
import solutions.maham.core.penalty.PenaltyRecords
import solutions.maham.core.penalty.PenaltyStatus
import solutions.maham.core.repository.AttendanceApprovalRepository
import solutions.maham.core.repository.PenaltyRepository
import solutions.maham.core.repository.SelfieReminderRepository
import solutions.maham.core.repository.TaskRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.task.TaskPenaltyDecision
import solutions.maham.core.task.TaskPenaltyRules
import solutions.maham.core.task.TaskWorkforce
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.designsystem.component.onSearchSettled
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.attendancerequests.ApprovalDecisionForm
import solutions.maham.feature.attendancerequests.ManualApproveForm
import solutions.maham.feature.attendancerequests.ManualCancelForm
import solutions.maham.feature.attendancerequests.ManualRejectForm
import solutions.maham.feature.attendancerequests.RequestRevokeForm
import solutions.maham.feature.attendancerequests.revokeChoices
import solutions.maham.feature.penalties.PenaltyDecision
import solutions.maham.feature.penalties.PenaltyReviewForm
import solutions.maham.feature.tasks.RevokeTaskPenaltyDialog

/** The rows of the five tabs. */
data class PayrollPenaltyLists(
    val penalties: PagedList<Penalty> = PagedList(),
    val selfie: PagedList<Penalty> = PagedList(),
    val tasks: PagedList<TaskPenaltyRecord> = PagedList(),
    val approvals: PagedList<AttendanceApproval> = PagedList(),
    val manualEntries: PagedList<ManualEntryRequest> = PagedList(),
)

/**
 * @property counts each workforce's waiting rows, once they were read.
 * @property taskRevoke the revoke dialog of an applied task penalty.
 */
data class PayrollPenaltyListUiState(
    val canUse: Boolean = false,
    val period: PayrollMonth,
    val workforce: TaskWorkforce = period.workforce,
    val tab: PayrollPenaltyTab = PayrollPenaltyTab.PENALTIES,
    val access: PayrollPenaltyAccess = PayrollPenaltyAccess.of(Access(null, emptySet())),
    val lists: PayrollPenaltyLists = PayrollPenaltyLists(),
    val counts: Map<TaskWorkforce, PayrollPenaltyCounts> = emptyMap(),
    val taskRevoke: RevokeTaskPenaltyDialog? = null,
    val isRevokingTask: Boolean = false,
    val zone: ZoneId = ZoneId.systemDefault(),
) {
    val tabs: List<PayrollPenaltyTab>
        get() = PayrollPenaltyRules.tabs(workforce)

    /** The workforce tab's badge. */
    fun count(workforce: TaskWorkforce): Int = counts[workforce]?.total ?: 0

    /** A module tab's badge in the chosen workforce; null for the task penalties. */
    fun count(tab: PayrollPenaltyTab): Int? = (counts[workforce] ?: PayrollPenaltyCounts()).count(tab)

    fun canRevoke(record: TaskPenaltyRecord): Boolean =
        access.canRevokeTaskPenalties && record.incompletePenaltyDecision == TaskPenaltyDecision.APPLIED.value
}

sealed interface PayrollPenaltyListEvent {
    data class OpenPenalty(val penaltyId: String) : PayrollPenaltyListEvent

    data class OpenTask(val taskId: String) : PayrollPenaltyListEvent

    data class OpenApproval(val requestId: String) : PayrollPenaltyListEvent

    data class OpenManualEntry(val requestId: String) : PayrollPenaltyListEvent
}

/**
 * "Penalty List" of a payroll month (Flutter `PayrollPenaltyListScreen`): employees' and site
 * supervisors' tabs with what waits in each, and in each workforce the month's penalties,
 * selfie penalties, task penalties, attendance approvals and manual entries that can still
 * change salaries, to decide or revoke before payslips are released.
 *
 * Only the tab on screen loads; one search narrows all five, and a tab that was loaded with
 * other choices loads again when it is shown. Each tab checks its own list permission, and no
 * count is asked for a list the account cannot open.
 */
@HiltViewModel(assistedFactory = PayrollPenaltyListViewModel.Factory::class)
class PayrollPenaltyListViewModel @AssistedInject constructor(
    @Assisted route: PayrollPenaltyListRoute,
    private val penaltyRepository: PenaltyRepository,
    private val taskRepository: TaskRepository,
    private val approvalRepository: AttendanceApprovalRepository,
    private val selfieRepository: SelfieReminderRepository,
    private val penaltyRecords: PenaltyRecords,
    private val requestRecords: AttendanceRequestRecords,
    requestChanges: AttendanceRequestChanges,
    private val payrollRecords: PayrollRecords,
    private val pendingCounts: PendingCounts,
    private val sessionManager: SessionManager,
    private val time: TimeSource,
    private val mediaUrls: MediaUrls,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(route: PayrollPenaltyListRoute): PayrollPenaltyListViewModel
    }

    private val period = payrollMonth(route.month, route.year, route.userType)

    val search = TextFieldState()

    /** The reason field of the task penalty's revoke dialog. */
    val taskRevokeReason = TextFieldState()

    private val local = MutableStateFlow(Local(workforce = period.workforce))

    /** The workforce and search each tab was last loaded with; read and written on the main thread. */
    private val loadedWith = HashMap<PayrollPenaltyTab, Choices>()

    private var countJob: Job? = null

    private var hasResumed = false

    private val penalties = Pager { page, size ->
        penaltyRepository.penalties(page, size, PayrollPenaltyRules.penaltiesQuery(period, local.value.workforce, searchTerm()))
    }

    private val selfie = Pager { page, size ->
        penaltyRepository.penalties(page, size, PayrollPenaltyRules.selfieQuery(period, local.value.workforce, searchTerm()))
    }

    private val tasks = Pager { page, size ->
        taskRepository.taskPenalties(page, size, PayrollPenaltyRules.tasksQuery(period, local.value.workforce, searchTerm()))
    }

    private val approvals = Pager(PayrollPenaltyRules.REVIEW_LIMIT) { page, size ->
        if (page > 1) {
            Page(emptyList())
        } else {
            val query = PayrollPenaltyRules.approvalsQuery(period, local.value.workforce, searchTerm())
            val rows = approvalRepository.approvals(1, size, query).items.filter { PayrollPenaltyRules.isReviewRow(it) }
            Page(rows, rows.size)
        }
    }

    private val manualEntries = Pager(PayrollPenaltyRules.REVIEW_LIMIT) { page, size ->
        if (page > 1) {
            Page(emptyList())
        } else {
            val query = PayrollPenaltyRules.manualEntriesQuery(period, local.value.workforce, searchTerm())
            val rows = approvalRepository.manualEntries(1, size, query).items.filter { PayrollPenaltyRules.isReviewRow(it) }
            Page(rows, rows.size)
        }
    }

    private val eventChannel = Channel<PayrollPenaltyListEvent>(Channel.BUFFERED)

    val events: Flow<PayrollPenaltyListEvent> = eventChannel.receiveAsFlow()

    /** Approve, reject and revoke of the penalties and the selfie penalties. */
    val review = PenaltyReviewForm(penaltyRepository, messenger, viewModelScope) { updated ->
        penalties.edit { rows -> rows.replacing(updated, PayrollPenaltyRules.PENALTY_STATUSES) }
        selfie.edit { rows -> rows.replacing(updated, PayrollPenaltyRules.SELFIE_STATUSES) }
        // The other penalty screens, the counts and this month's salaries follow the change.
        penaltyRecords.markChanged()
        pendingCounts.refresh()
    }

    // The tabs load again through the request records' version once an answer went through.
    val decision = ApprovalDecisionForm(
        approvalRepository,
        requestChanges,
        messenger,
        sessionManager.recentReasons,
        viewModelScope,
        canAnswer = { state.value.access.approvals.canAnswer(it) },
        onDone = {},
    )

    val approvalRevoke = RequestRevokeForm(requestChanges, messenger, viewModelScope, send = approvalRepository::revokeApproval, onDone = {})

    val manualApprove = ManualApproveForm(approvalRepository, requestChanges, messenger, viewModelScope, onDone = {})

    val manualReject = ManualRejectForm(approvalRepository, requestChanges, messenger, sessionManager.recentReasons, viewModelScope, onDone = {})

    /** A company account never withdraws a request; the form is there because the overlays take one. */
    val manualCancel = ManualCancelForm(approvalRepository, requestChanges, messenger, viewModelScope, onDone = {})

    val manualRevoke = RequestRevokeForm(requestChanges, messenger, viewModelScope, send = approvalRepository::revokeManualEntry, onDone = {})

    private val lists: Flow<PayrollPenaltyLists> =
        combine(penalties.state, selfie.state, tasks.state, approvals.state, manualEntries.state, ::PayrollPenaltyLists)

    val state: StateFlow<PayrollPenaltyListUiState> = combine(lists, sessionManager.state, local, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(PayrollPenaltyLists(), sessionManager.state.value, local.value))

    init {
        viewModelScope.launch {
            sessionManager.state.map { Access.of(it).allows(PayrollAccess.MANAGE) to PayrollPenaltyAccess.of(Access.of(it)) }
                .distinctUntilChanged()
                .collect { (canUse, _) ->
                    if (canUse) {
                        loadedWith.clear()
                        show()
                        refreshCounts()
                    }
                }
        }
        viewModelScope.launch { search.onSearchSettled { show() } }
        viewModelScope.launch { penaltyRecords.version.drop(1).collect { changed(PENALTY_TABS) } }
        viewModelScope.launch { requestRecords.version.drop(1).collect { changed(REQUEST_TABS) } }
    }

    private fun describe(lists: PayrollPenaltyLists, session: SessionState, local: Local): PayrollPenaltyListUiState {
        val access = Access.of(session)
        return PayrollPenaltyListUiState(
            canUse = access.allows(PayrollAccess.MANAGE),
            period = period,
            workforce = local.workforce,
            tab = local.tab,
            access = PayrollPenaltyAccess.of(access),
            lists = lists,
            counts = local.counts,
            taskRevoke = local.taskRevoke,
            isRevokingTask = local.isRevokingTask,
            zone = CompanyTime.zoneOf(session.user),
        )
    }

    private fun searchTerm(): String? = search.text.toString().trim().ifEmpty { null }

    private fun choices() = Choices(local.value.workforce, searchTerm())

    private fun pagerOf(tab: PayrollPenaltyTab): Pager<*> = when (tab) {
        PayrollPenaltyTab.PENALTIES -> penalties
        PayrollPenaltyTab.SELFIE -> selfie
        PayrollPenaltyTab.TASKS -> tasks
        PayrollPenaltyTab.APPROVALS -> approvals
        PayrollPenaltyTab.MANUAL_ENTRIES -> manualEntries
    }

    /** Loads the tab on screen unless it was loaded with the current choices; [force] loads it anyway. */
    private fun show(force: Boolean = false) {
        val current = state.value
        val tab = local.value.tab
        if (!current.canUse || !current.access.canView(tab)) return
        val choices = choices()
        if (!force && loadedWith[tab] == choices) return
        loadedWith[tab] = choices
        viewModelScope.launch { pagerOf(tab).refresh() }
    }

    /** Pull to refresh: the tab on screen and the counts. */
    fun refresh() {
        show(force = true)
        refreshCounts()
    }

    fun loadMore() {
        val pager = pagerOf(local.value.tab)
        viewModelScope.launch { pager.loadMore() }
    }

    fun retry() {
        val pager = pagerOf(local.value.tab)
        viewModelScope.launch { pager.retry() }
    }

    /** Back on the screen: a row may have been decided on its own screen, so the counts are read again. */
    fun resumed() {
        if (!hasResumed) {
            hasResumed = true
            return
        }
        refreshCounts()
    }

    fun selectWorkforce(workforce: TaskWorkforce) {
        if (!state.value.canUse || local.value.workforce == workforce) return
        local.update { it.copy(workforce = workforce, tab = PayrollPenaltyRules.tab(it.tab, workforce)) }
        show()
    }

    fun selectTab(tab: PayrollPenaltyTab) {
        if (!state.value.canUse || tab !in state.value.tabs || local.value.tab == tab) return
        local.update { it.copy(tab = tab) }
        show()
    }

    /** Something in [tabs] changed here or on another screen: they load again, and the month's salaries change. */
    private fun changed(tabs: Set<PayrollPenaltyTab>) {
        if (!state.value.canUse) return
        payrollRecords.markChanged()
        loadedWith.keys.removeAll(tabs)
        if (local.value.tab in tabs) show()
        refreshCounts()
    }

    // Counts

    private fun refreshCounts() {
        val current = state.value
        if (!current.canUse) return
        val access = current.access
        countJob?.cancel()
        countJob = viewModelScope.launch {
            val found = coroutineScope {
                TaskWorkforce.entries.associateWith { workforce -> async { readCounts(workforce, access) } }
                    .mapValues { (_, counted) -> counted.await() }
            }
            local.update { it.copy(counts = found) }
        }
    }

    private suspend fun readCounts(workforce: TaskWorkforce, access: PayrollPenaltyAccess): PayrollPenaltyCounts = coroutineScope {
        val offersSelfie = PayrollPenaltyTab.SELFIE in PayrollPenaltyRules.tabs(workforce)
        val pending = async {
            PayrollPenaltyRules.count(access.canView(PayrollPenaltyTab.PENALTIES)) {
                penaltyRepository.penalties(1, 1, PayrollPenaltyRules.pendingPenaltiesQuery(period, workforce)).total
            }
        }
        val missed = async {
            PayrollPenaltyRules.count(offersSelfie && access.canView(PayrollPenaltyTab.SELFIE)) {
                selfieRepository.reminders(1, 1, PayrollPenaltyRules.missedSelfiesQuery(period, workforce)).total
            }
        }
        val waiting = async {
            PayrollPenaltyRules.count(access.canView(PayrollPenaltyTab.APPROVALS)) {
                approvalRepository.approvals(1, 1, PayrollPenaltyRules.pendingApprovalsQuery(period, workforce)).total
            }
        }
        val manual = async {
            PayrollPenaltyRules.count(access.canView(PayrollPenaltyTab.MANUAL_ENTRIES)) {
                approvalRepository.manualEntries(1, 1, PayrollPenaltyRules.pendingManualEntriesQuery(period, workforce)).total
            }
        }
        PayrollPenaltyCounts(penalties = pending.await(), selfie = missed.await(), approvals = waiting.await(), manualEntries = manual.await())
    }

    fun imageUrl(path: String?): String? = mediaUrls.fileUrl(path?.trim()?.ifEmpty { null })

    // Penalties and selfie penalties

    fun openPenalty(penalty: Penalty) {
        val id = penalty.id ?: return
        if (!state.value.access.penalties.canOpen) return
        penaltyRecords.remember(penalty)
        eventChannel.trySend(PayrollPenaltyListEvent.OpenPenalty(id))
    }

    fun approvePenalty(penalty: Penalty) {
        if (state.value.access.penalties.canDecide(penalty)) review.open(penalty, PenaltyDecision.APPROVE)
    }

    fun rejectPenalty(penalty: Penalty) {
        if (state.value.access.penalties.canDecide(penalty)) review.open(penalty, PenaltyDecision.REJECT)
    }

    fun revokePenalty(penalty: Penalty) {
        if (state.value.access.penalties.canRevoke(penalty)) review.open(penalty, PenaltyDecision.REVOKE)
    }

    // Task penalties

    fun openTask(record: TaskPenaltyRecord) {
        val taskId = record.task?.id?.takeIf { it.isNotEmpty() } ?: return
        eventChannel.trySend(PayrollPenaltyListEvent.OpenTask(taskId))
    }

    fun askToRevokeTask(record: TaskPenaltyRecord) {
        if (!state.value.canRevoke(record)) return
        taskRevokeReason.clearText()
        local.update { it.copy(taskRevoke = RevokeTaskPenaltyDialog(record)) }
    }

    fun dismissTaskRevoke() {
        if (!local.value.isRevokingTask) local.update { it.copy(taskRevoke = null) }
    }

    /** A revoked task penalty is no longer applied, so it leaves the tab. */
    fun confirmTaskRevoke() {
        val dialog = local.value.taskRevoke ?: return
        val id = dialog.record.id ?: return
        val reason = taskRevokeReason.text.toString()
        val error = TaskPenaltyRules.revokeReasonError(reason)
        if (error != null) {
            local.update { it.copy(taskRevoke = dialog.copy(error = error)) }
            return
        }
        if (local.value.isRevokingTask) return
        local.update { it.copy(isRevokingTask = true) }
        viewModelScope.launch {
            try {
                taskRepository.revokeTaskPenalty(id, reason.trim())
                tasks.edit { rows -> rows.filterNot { it.id == id } }
                messenger.showSuccess(uiText(R.string.penalty_revoked_successfully))
                local.update { it.copy(taskRevoke = null) }
                payrollRecords.markChanged()
                pendingCounts.refresh()
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(isRevokingTask = false) }
            }
        }
    }

    // Attendance approvals

    fun openApproval(row: AttendanceApproval) {
        val id = row.id ?: return
        requestRecords.remember(row)
        eventChannel.trySend(PayrollPenaltyListEvent.OpenApproval(id))
    }

    fun approveRequest(row: AttendanceApproval) = answer(row, approves = true)

    fun rejectRequest(row: AttendanceApproval) = answer(row, approves = false)

    private fun answer(row: AttendanceApproval, approves: Boolean) {
        val id = row.id ?: return
        if (state.value.access.approvals.canAnswer(row)) decision.open(id, approves, row)
    }

    fun revokeRequest(row: AttendanceApproval) {
        val id = row.id ?: return
        if (state.value.access.approvals.canRevoke(row)) approvalRevoke.open(id, row.revokeChoices())
    }

    // Manual entries

    fun openManualEntry(row: ManualEntryRequest) {
        val id = row.id ?: return
        requestRecords.remember(row)
        eventChannel.trySend(PayrollPenaltyListEvent.OpenManualEntry(id))
    }

    fun approveManualEntry(row: ManualEntryRequest) {
        if (state.value.access.manualEntries.canAnswer(row)) manualApprove.open(row)
    }

    fun rejectManualEntry(row: ManualEntryRequest) {
        if (state.value.access.manualEntries.canAnswer(row)) manualReject.open(row)
    }

    fun revokeManualEntry(row: ManualEntryRequest) {
        val id = row.id ?: return
        if (state.value.access.manualEntries.canRevoke(row)) manualRevoke.open(id, row.revokeChoices())
    }

    private data class Choices(val workforce: TaskWorkforce, val search: String?)

    private data class Local(
        val workforce: TaskWorkforce,
        val tab: PayrollPenaltyTab = PayrollPenaltyTab.PENALTIES,
        val counts: Map<TaskWorkforce, PayrollPenaltyCounts> = emptyMap(),
        val taskRevoke: RevokeTaskPenaltyDialog? = null,
        val isRevokingTask: Boolean = false,
    )

    private companion object {
        val PENALTY_TABS = setOf(PayrollPenaltyTab.PENALTIES, PayrollPenaltyTab.SELFIE)
        val REQUEST_TABS = setOf(PayrollPenaltyTab.APPROVALS, PayrollPenaltyTab.MANUAL_ENTRIES)
    }
}

/** The decided penalty in place of the old one while the tab still lists its status, else without it. */
private fun List<Penalty>.replacing(updated: Penalty, statuses: List<PenaltyStatus>): List<Penalty> =
    if (PayrollPenaltyRules.keeps(updated, statuses)) map { if (it.id == updated.id) updated else it } else filterNot { it.id == updated.id }
