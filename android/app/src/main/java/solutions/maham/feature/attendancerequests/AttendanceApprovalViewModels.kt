package solutions.maham.feature.attendancerequests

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
import solutions.maham.core.attendance.AttendanceApprovalFilter
import solutions.maham.core.attendance.AttendanceApprovalQuery
import solutions.maham.core.attendance.AttendanceApprovalRights
import solutions.maham.core.attendance.AttendanceApprovalType
import solutions.maham.core.attendance.AttendanceRequestChanges
import solutions.maham.core.attendance.AttendanceRequestRecords
import solutions.maham.core.attendance.earliestRequestDay
import solutions.maham.core.dashboard.PendingCounts
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.AttendanceApproval
import solutions.maham.core.model.AttendanceApprovalDetail
import solutions.maham.core.model.DashboardSummary
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.repository.AttendanceApprovalRepository
import solutions.maham.core.repository.Workforce
import solutions.maham.core.selfie.ApprovalStep
import solutions.maham.core.selfie.RevokeChoices
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.core.time.dayAt
import solutions.maham.designsystem.component.onSearchSettled
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.navigation.AttendanceApprovalRoute

/** The typed search as the lists send it: trimmed, and left out when empty. */
internal fun searchTerm(state: TextFieldState): String? = state.text.toString().trim().ifEmpty { null }

/** The choices of a revoke of a request that decides the day. */
internal fun AttendanceApproval.revokeChoices(): RevokeChoices =
    RevokeChoices.of(hasPreviousDayFinalAction, previousDayFinalRejectionActionType, previousDayFinalPenaltyAmount, previousDayFinalActionLabel)

/** The filter sheet of the approval list while it is open. */
data class ApprovalFilterSheet(
    val draft: AttendanceApprovalFilter,
    val siteStatusChoices: List<ApprovalStep>,
    val companyStatusChoices: List<ApprovalStep>,
    val earliestDay: LocalDate,
    val today: LocalDate,
    val canClear: Boolean,
)

/**
 * @property counts the pending counts of the two tabs.
 */
data class AttendanceApprovalsUiState(
    val rights: AttendanceApprovalRights = AttendanceApprovalRights.of(Access(null, emptySet())),
    val workforce: Workforce = Workforce.EMPLOYEES,
    val list: PagedList<AttendanceApproval> = PagedList(),
    val filter: AttendanceApprovalFilter = AttendanceApprovalFilter(),
    val filterSheet: ApprovalFilterSheet? = null,
    val counts: DashboardSummary? = null,
    val zone: ZoneId = ZoneId.systemDefault(),
)

sealed interface AttendanceApprovalsEvent {
    data class OpenDetails(val requestId: String) : AttendanceApprovalsEvent
}

/**
 * "Attendance Approval": late check-ins and early check-outs waiting for the site supervisor
 * and then the company, in a tab for employees and one for site supervisors. Requests are
 * answered here or on their own screen; a rejection that decides the day can be revoked.
 */
@HiltViewModel(assistedFactory = AttendanceApprovalsViewModel.Factory::class)
class AttendanceApprovalsViewModel @AssistedInject constructor(
    @Assisted route: AttendanceApprovalRoute,
    private val repository: AttendanceApprovalRepository,
    private val records: AttendanceRequestRecords,
    changes: AttendanceRequestChanges,
    private val sessionManager: SessionManager,
    private val pendingCounts: PendingCounts,
    private val time: TimeSource,
    private val mediaUrls: MediaUrls,
    messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(route: AttendanceApprovalRoute): AttendanceApprovalsViewModel
    }

    val search = TextFieldState()

    // A list opened from a count starts on what waits for the viewer's own step; the general
    // list on the filter used last.
    private val remembered = sessionManager.filterMemory.forList(
        AttendanceApprovalsViewModel::class,
        AttendanceApprovalFilter(),
        isUsed = !route.pending,
    )

    private val local = MutableStateFlow(
        Local(
            filter = if (route.pending) {
                AttendanceApprovalFilter.pendingFor(AttendanceApprovalRights.of(Access.of(sessionManager.state.value)).isSiteSide)
            } else {
                remembered.initial
            },
        ),
    )

    private val pager = Pager { page, pageSize -> repository.approvals(page, pageSize, query()) }

    private val eventChannel = Channel<AttendanceApprovalsEvent>(Channel.BUFFERED)

    val events: Flow<AttendanceApprovalsEvent> = eventChannel.receiveAsFlow()

    // The list loads again through the records' version once an answer went through.
    val decision = ApprovalDecisionForm(
        repository, changes, messenger, sessionManager.recentReasons, viewModelScope, canAnswer = { state.value.rights.canAnswer(it) }, onDone = {},
    )

    val revoke = RequestRevokeForm(changes, messenger, viewModelScope, send = repository::revokeApproval, onDone = {})

    val state: StateFlow<AttendanceApprovalsUiState> = combine(pager.state, sessionManager.state, local, pendingCounts.summary, ::describe)
        .stateIn(
            viewModelScope,
            SharingStarted.Eagerly,
            describe(pager.state.value, sessionManager.state.value, local.value, pendingCounts.summary.value),
        )

    init {
        viewModelScope.launch {
            sessionManager.state.map { AttendanceApprovalRights.of(Access.of(it)).canView }.distinctUntilChanged().collect { allowed ->
                if (allowed) {
                    refresh()
                    pendingCounts.refresh()
                }
            }
        }
        viewModelScope.launch { search.onSearchSettled { if (state.value.rights.canView) pager.refresh() } }
        viewModelScope.launch { records.version.drop(1).collect { refresh() } }
    }

    private fun query(): AttendanceApprovalQuery {
        val rights = state.value.rights
        return AttendanceApprovalQuery(
            workforce = local.value.workforce.takeIf { rights.showsWorkforceTabs },
            search = searchTerm(search),
            filter = local.value.filter,
            isSiteSide = rights.isSiteSide,
        )
    }

    private fun describe(list: PagedList<AttendanceApproval>, session: SessionState, local: Local, counts: DashboardSummary?): AttendanceApprovalsUiState {
        val rights = AttendanceApprovalRights.of(Access.of(session))
        val zone = CompanyTime.zoneOf(session.user)
        val today = time.now().dayAt(zone)
        return AttendanceApprovalsUiState(
            rights = rights,
            workforce = local.workforce,
            list = list,
            filter = local.filter,
            filterSheet = local.draft?.let { draft ->
                ApprovalFilterSheet(
                    draft = draft,
                    siteStatusChoices = rights.siteStatusChoices,
                    companyStatusChoices = rights.companyStatusChoices,
                    earliestDay = earliestRequestDay(today),
                    today = today,
                    canClear = local.filter.isApplied,
                )
            },
            counts = counts,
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

    fun selectWorkforce(workforce: Workforce) {
        if (!state.value.rights.showsWorkforceTabs || local.value.workforce == workforce) return
        local.update { it.copy(workforce = workforce) }
        refresh()
    }

    fun imageUrl(path: String?): String? = mediaUrls.fileUrl(path.filled())

    fun open(row: AttendanceApproval) {
        val id = row.id ?: return
        records.remember(row)
        eventChannel.trySend(AttendanceApprovalsEvent.OpenDetails(id))
    }

    fun approve(row: AttendanceApproval) = answer(row, approves = true)

    fun reject(row: AttendanceApproval) = answer(row, approves = false)

    private fun answer(row: AttendanceApproval, approves: Boolean) {
        val id = row.id ?: return
        if (state.value.rights.canAnswer(row)) decision.open(id, approves, row)
    }

    fun askToRevoke(row: AttendanceApproval) {
        val id = row.id ?: return
        if (state.value.rights.canRevoke(row)) revoke.open(id, row.revokeChoices())
    }

    // Filter

    fun openFilter() = local.update { it.copy(draft = it.filter) }

    fun dismissFilter() = local.update { it.copy(draft = null) }

    fun chooseType(type: AttendanceApprovalType?) = editDraft { it.copy(type = type) }

    fun chooseSiteStatus(status: ApprovalStep?) = editDraft { it.copy(siteStatus = status) }

    fun chooseCompanyStatus(status: ApprovalStep?) = editDraft { it.copy(companyStatus = status) }

    fun chooseFromDate(date: LocalDate?) = editDraft { it.withFromDate(date) }

    fun chooseToDate(date: LocalDate?) = editDraft { it.withToDate(date) }

    fun applyFilter() {
        val draft = local.value.draft ?: return
        local.update { it.copy(filter = draft, draft = null) }
        remembered.keep(local.value.filter)
        refresh()
    }

    fun clearFilter() {
        local.update { it.copy(filter = AttendanceApprovalFilter(), draft = null) }
        remembered.keep(local.value.filter)
        refresh()
    }

    /** "Clear" on a list that nothing matches: the filter and the search come out, and the list loads once. */
    fun clearFilterAndSearch() {
        local.update { it.copy(filter = AttendanceApprovalFilter(), draft = null) }
        remembered.keep(local.value.filter)
        if (search.text.isNotEmpty()) search.clearText() else refresh()
    }

    private fun editDraft(change: (AttendanceApprovalFilter) -> AttendanceApprovalFilter) = local.update { it.copy(draft = it.draft?.let(change)) }

    private data class Local(
        val workforce: Workforce = Workforce.EMPLOYEES,
        val filter: AttendanceApprovalFilter = AttendanceApprovalFilter(),
        val draft: AttendanceApprovalFilter? = null,
    )
}

/**
 * @property detail the request with its shift's other actions and history; null while it loads
 *   and when it could not be loaded.
 */
data class AttendanceApprovalDetailsUiState(
    val approval: AttendanceApproval? = null,
    val detail: AttendanceApprovalDetail? = null,
    val isLoading: Boolean = true,
    val error: Throwable? = null,
    val rights: AttendanceApprovalRights = AttendanceApprovalRights.of(Access(null, emptySet())),
    val zone: ZoneId = ZoneId.systemDefault(),
) {
    val canAnswer: Boolean
        get() = approval != null && rights.canAnswer(approval)

    val canRevoke: Boolean
        get() = approval != null && rights.canRevoke(approval)
}

sealed interface RequestDetailsEvent {
    data object Close : RequestDetailsEvent
}

/**
 * One approval request in full: the request, then the other actions of its shift or the
 * history of the shift's requests. Approve and reject while it is the viewer's turn; revoke a
 * rejection that decides the day. Any of them closes the screen, and the list loads again.
 */
@HiltViewModel(assistedFactory = AttendanceApprovalDetailsViewModel.Factory::class)
class AttendanceApprovalDetailsViewModel @AssistedInject constructor(
    @Assisted private val requestId: String,
    private val repository: AttendanceApprovalRepository,
    records: AttendanceRequestRecords,
    changes: AttendanceRequestChanges,
    sessionManager: SessionManager,
    private val mediaUrls: MediaUrls,
    messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(requestId: String): AttendanceApprovalDetailsViewModel
    }

    private val local = MutableStateFlow(Local(approval = records.approval(requestId)))

    private val eventChannel = Channel<RequestDetailsEvent>(Channel.BUFFERED)

    val events: Flow<RequestDetailsEvent> = eventChannel.receiveAsFlow()

    private val close: () -> Unit = { eventChannel.trySend(RequestDetailsEvent.Close) }

    val decision = ApprovalDecisionForm(
        repository, changes, messenger, sessionManager.recentReasons, viewModelScope, canAnswer = { state.value.rights.canAnswer(it) }, onDone = close,
    )

    val revoke = RequestRevokeForm(changes, messenger, viewModelScope, send = repository::revokeApproval, onDone = close)

    val state: StateFlow<AttendanceApprovalDetailsUiState> = combine(sessionManager.state, local, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(sessionManager.state.value, local.value))

    init {
        load()
    }

    private fun describe(session: SessionState, local: Local) = AttendanceApprovalDetailsUiState(
        approval = local.approval,
        detail = local.detail,
        isLoading = local.isLoading,
        error = local.error,
        rights = AttendanceApprovalRights.of(Access.of(session)),
        zone = CompanyTime.zoneOf(session.user),
    )

    fun retry() {
        if (local.value.isLoading) return
        load()
    }

    private fun load() {
        if (!state.value.rights.canView) return
        local.update { it.copy(isLoading = true, error = null) }
        viewModelScope.launch {
            try {
                val detail = repository.approvalDetail(requestId)
                local.update { current ->
                    val approval = detail.approval.copy(person = detail.approval.person ?: current.approval?.person)
                    current.copy(approval = approval, detail = detail, isLoading = false)
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                local.update { it.copy(isLoading = false, error = failure) }
            }
        }
    }

    fun imageUrl(path: String?): String? = mediaUrls.fileUrl(path.filled())

    fun approve() = answer(approves = true)

    fun reject() = answer(approves = false)

    private fun answer(approves: Boolean) {
        val approval = state.value.approval ?: return
        if (state.value.canAnswer) decision.open(requestId, approves, approval)
    }

    fun askToRevoke() {
        val approval = state.value.approval ?: return
        if (state.value.canRevoke) revoke.open(requestId, approval.revokeChoices())
    }

    private data class Local(
        val approval: AttendanceApproval? = null,
        val detail: AttendanceApprovalDetail? = null,
        val isLoading: Boolean = true,
        val error: Throwable? = null,
    )
}

data class ApprovalDecisionUiState(val canView: Boolean = false, val zone: ZoneId = ZoneId.systemDefault())

/**
 * "Approve Attendance" or "Rejection Reason" as a screen of its own, opened from a day of
 * attendance. It closes once the answer was taken, and the day loads again.
 */
@HiltViewModel(assistedFactory = AttendanceApprovalDecisionViewModel.Factory::class)
class AttendanceApprovalDecisionViewModel @AssistedInject constructor(
    @Assisted requestId: String,
    @Assisted approves: Boolean,
    repository: AttendanceApprovalRepository,
    changes: AttendanceRequestChanges,
    sessionManager: SessionManager,
    messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(requestId: String, approves: Boolean): AttendanceApprovalDecisionViewModel
    }

    private val eventChannel = Channel<RequestDetailsEvent>(Channel.BUFFERED)

    val events: Flow<RequestDetailsEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<ApprovalDecisionUiState> = sessionManager.state
        .map(::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(sessionManager.state.value))

    val form = ApprovalDecisionForm(
        repository,
        changes,
        messenger,
        sessionManager.recentReasons,
        viewModelScope,
        canAnswer = { AttendanceApprovalRights.of(Access.of(sessionManager.state.value)).canAnswer(it) },
        onDone = { eventChannel.trySend(RequestDetailsEvent.Close) },
    )

    init {
        if (state.value.canView) form.open(requestId, approves)
    }

    private fun describe(session: SessionState) = ApprovalDecisionUiState(
        canView = AttendanceApprovalRights.of(Access.of(session)).canView,
        zone = CompanyTime.zoneOf(session.user),
    )
}
