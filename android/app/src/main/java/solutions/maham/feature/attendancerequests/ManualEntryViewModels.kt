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
import java.time.LocalTime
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
import solutions.maham.core.attendance.AttendanceRequestChanges
import solutions.maham.core.attendance.AttendanceRequestRecords
import solutions.maham.core.attendance.ManualAttendanceInput
import solutions.maham.core.attendance.ManualAttendanceRules
import solutions.maham.core.attendance.ManualAttendanceSubmission
import solutions.maham.core.attendance.ManualDayNotice
import solutions.maham.core.attendance.ManualEntryAction
import solutions.maham.core.attendance.ManualEntryFilter
import solutions.maham.core.attendance.ManualEntryQuery
import solutions.maham.core.attendance.ManualEntryRights
import solutions.maham.core.attendance.ManualEntryStatus
import solutions.maham.core.attendance.OpenedAttendanceDay
import solutions.maham.core.attendance.RequestAmountProblem
import solutions.maham.core.attendance.RequestReasonProblem
import solutions.maham.core.attendance.earliestRequestDay
import solutions.maham.core.dashboard.PendingCounts
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.DailyAttendance
import solutions.maham.core.model.DashboardSummary
import solutions.maham.core.model.ManualDayRequest
import solutions.maham.core.model.ManualEntryDetail
import solutions.maham.core.model.ManualEntryRequest
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.repository.AttendanceApprovalRepository
import solutions.maham.core.repository.AttendanceRepository
import solutions.maham.core.repository.Workforce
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
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.attendance.records.pictureUrl
import solutions.maham.navigation.ManualAttendanceRoute
import solutions.maham.navigation.ManualEntryRoute

internal fun ManualEntryRequest.revokeChoices(): RevokeChoices =
    RevokeChoices.of(hasPreviousDayFinalAction, previousDayFinalRejectionActionType, previousDayFinalPenaltyAmount, previousDayFinalActionLabel)

/** The filter sheet of the manual entry list while it is open. */
data class ManualFilterSheet(
    val draft: ManualEntryFilter,
    val earliestDay: LocalDate,
    val today: LocalDate,
    val canClear: Boolean,
)

data class ManualEntriesUiState(
    val rights: ManualEntryRights = ManualEntryRights.of(Access(null, emptySet())),
    val workforce: Workforce = Workforce.EMPLOYEES,
    val list: PagedList<ManualEntryRequest> = PagedList(),
    val filter: ManualEntryFilter = ManualEntryFilter(),
    val filterSheet: ManualFilterSheet? = null,
    val counts: DashboardSummary? = null,
    val zone: ZoneId = ZoneId.systemDefault(),
)

sealed interface ManualEntriesEvent {
    data class OpenDetails(val requestId: String) : ManualEntriesEvent
}

/**
 * "Manual entry": the requests of site supervisors to change a past day, in a tab for
 * employees and one for site supervisors. The company approves and rejects them; the site
 * supervisor who filed one withdraws it while it is pending; a request that decides the day
 * can be revoked.
 *
 * Opened from a day of attendance, the list starts on the person's tab, searched for their
 * name and narrowed to what is pending.
 */
@HiltViewModel(assistedFactory = ManualEntriesViewModel.Factory::class)
class ManualEntriesViewModel @AssistedInject constructor(
    @Assisted route: ManualEntryRoute,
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
        fun create(route: ManualEntryRoute): ManualEntriesViewModel
    }

    val search = TextFieldState(route.initialSearch.orEmpty().trim())

    // A list opened from a day's review starts on that person and status; the general list on the filter used last.
    private val remembered = sessionManager.filterMemory.forList(
        ManualEntriesViewModel::class,
        ManualEntryFilter(),
        isUsed = route == ManualEntryRoute(),
    )

    private val local = MutableStateFlow(
        Local(
            workforce = if (route.accountType == AccountType.SITE_SUPERVISOR.value) Workforce.SITE_SUPERVISORS else Workforce.EMPLOYEES,
            filter = if (remembered.isUsed) remembered.initial else ManualEntryFilter(status = ManualEntryStatus.of(route.status)),
        ),
    )

    private val pager = Pager { page, pageSize -> repository.manualEntries(page, pageSize, query()) }

    private val eventChannel = Channel<ManualEntriesEvent>(Channel.BUFFERED)

    val events: Flow<ManualEntriesEvent> = eventChannel.receiveAsFlow()

    // The list loads again through the records' version once a change went through.
    val approve = ManualApproveForm(repository, changes, messenger, viewModelScope, onDone = {})

    val reject = ManualRejectForm(repository, changes, messenger, sessionManager.recentReasons, viewModelScope, onDone = {})

    val cancel = ManualCancelForm(repository, changes, messenger, viewModelScope, onDone = {})

    val revoke = RequestRevokeForm(changes, messenger, viewModelScope, send = repository::revokeManualEntry, onDone = {})

    val state: StateFlow<ManualEntriesUiState> = combine(pager.state, sessionManager.state, local, pendingCounts.summary, ::describe)
        .stateIn(
            viewModelScope,
            SharingStarted.Eagerly,
            describe(pager.state.value, sessionManager.state.value, local.value, pendingCounts.summary.value),
        )

    init {
        viewModelScope.launch {
            sessionManager.state.map { ManualEntryRights.of(Access.of(it)).canView }.distinctUntilChanged().collect { allowed ->
                if (allowed) {
                    refresh()
                    pendingCounts.refresh()
                }
            }
        }
        viewModelScope.launch { search.onSearchSettled { if (state.value.rights.canView) pager.refresh() } }
        viewModelScope.launch { records.version.drop(1).collect { refresh() } }
    }

    private fun query() = ManualEntryQuery(
        workforce = local.value.workforce.takeIf { state.value.rights.showsWorkforceTabs },
        search = searchTerm(search),
        filter = local.value.filter,
    )

    private fun describe(list: PagedList<ManualEntryRequest>, session: SessionState, local: Local, counts: DashboardSummary?): ManualEntriesUiState {
        val zone = CompanyTime.zoneOf(session.user)
        val today = time.now().dayAt(zone)
        return ManualEntriesUiState(
            rights = ManualEntryRights.of(Access.of(session)),
            workforce = local.workforce,
            list = list,
            filter = local.filter,
            filterSheet = local.draft?.let { draft ->
                ManualFilterSheet(draft = draft, earliestDay = earliestRequestDay(today), today = today, canClear = local.filter.isApplied)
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

    fun open(row: ManualEntryRequest) {
        val id = row.id ?: return
        records.remember(row)
        eventChannel.trySend(ManualEntriesEvent.OpenDetails(id))
    }

    fun approve(row: ManualEntryRequest) {
        if (state.value.rights.canAnswer(row)) approve.open(row)
    }

    fun reject(row: ManualEntryRequest) {
        if (state.value.rights.canAnswer(row)) reject.open(row)
    }

    fun askToCancel(row: ManualEntryRequest) {
        if (state.value.rights.canCancel(row)) cancel.ask(row)
    }

    fun askToRevoke(row: ManualEntryRequest) {
        val id = row.id ?: return
        if (state.value.rights.canRevoke(row)) revoke.open(id, row.revokeChoices())
    }

    // Filter

    fun openFilter() = local.update { it.copy(draft = it.filter) }

    fun dismissFilter() = local.update { it.copy(draft = null) }

    fun chooseStatus(status: ManualEntryStatus?) = editDraft { it.copy(status = status) }

    fun chooseFromDate(date: LocalDate?) = editDraft { it.withFromDate(date) }

    fun chooseToDate(date: LocalDate?) = editDraft { it.withToDate(date) }

    fun applyFilter() {
        val draft = local.value.draft ?: return
        local.update { it.copy(filter = draft, draft = null) }
        remembered.keep(local.value.filter)
        refresh()
    }

    fun clearFilter() {
        local.update { it.copy(filter = ManualEntryFilter(), draft = null) }
        remembered.keep(local.value.filter)
        refresh()
    }

    /** "Clear" on a list that nothing matches: the filter and the search come out, and the list loads once. */
    fun clearFilterAndSearch() {
        local.update { it.copy(filter = ManualEntryFilter(), draft = null) }
        remembered.keep(local.value.filter)
        if (search.text.isNotEmpty()) search.clearText() else refresh()
    }

    private fun editDraft(change: (ManualEntryFilter) -> ManualEntryFilter) = local.update { it.copy(draft = it.draft?.let(change)) }

    private data class Local(
        val workforce: Workforce = Workforce.EMPLOYEES,
        val filter: ManualEntryFilter = ManualEntryFilter(),
        val draft: ManualEntryFilter? = null,
    )
}

data class ManualEntryDetailsUiState(
    val request: ManualEntryRequest? = null,
    val detail: ManualEntryDetail? = null,
    val isLoading: Boolean = true,
    val error: Throwable? = null,
    val rights: ManualEntryRights = ManualEntryRights.of(Access(null, emptySet())),
    val zone: ZoneId = ZoneId.systemDefault(),
) {
    val canAnswer: Boolean
        get() = request != null && rights.canAnswer(request)

    val canCancel: Boolean
        get() = request != null && rights.canCancel(request)

    val canRevoke: Boolean
        get() = request != null && rights.canRevoke(request)
}

/**
 * One manual entry request in full: the request, the site's request against the company's
 * decision with the reason, then the day's other manual requests or the history of the shift's
 * requests. Every answer, withdrawal and revoke closes the screen, and the list loads again.
 */
@HiltViewModel(assistedFactory = ManualEntryDetailsViewModel.Factory::class)
class ManualEntryDetailsViewModel @AssistedInject constructor(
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
        fun create(requestId: String): ManualEntryDetailsViewModel
    }

    private val local = MutableStateFlow(Local(request = records.manualEntry(requestId)))

    private val eventChannel = Channel<RequestDetailsEvent>(Channel.BUFFERED)

    val events: Flow<RequestDetailsEvent> = eventChannel.receiveAsFlow()

    private val close: () -> Unit = { eventChannel.trySend(RequestDetailsEvent.Close) }

    val approve = ManualApproveForm(repository, changes, messenger, viewModelScope, onDone = close)

    val reject = ManualRejectForm(repository, changes, messenger, sessionManager.recentReasons, viewModelScope, onDone = close)

    val cancel = ManualCancelForm(repository, changes, messenger, viewModelScope, onDone = close)

    val revoke = RequestRevokeForm(changes, messenger, viewModelScope, send = repository::revokeManualEntry, onDone = close)

    val state: StateFlow<ManualEntryDetailsUiState> = combine(sessionManager.state, local, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(sessionManager.state.value, local.value))

    init {
        load()
    }

    private fun describe(session: SessionState, local: Local) = ManualEntryDetailsUiState(
        request = local.request,
        detail = local.detail,
        isLoading = local.isLoading,
        error = local.error,
        rights = ManualEntryRights.of(Access.of(session)),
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
                val detail = repository.manualEntryDetail(requestId)
                local.update { it.copy(request = detail.request.keepingListFields(it.request), detail = detail, isLoading = false) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                local.update { it.copy(isLoading = false, error = failure) }
            }
        }
    }

    fun imageUrl(path: String?): String? = mediaUrls.fileUrl(path.filled())

    fun approve() {
        val request = state.value.request ?: return
        if (state.value.canAnswer) approve.open(request)
    }

    fun reject() {
        val request = state.value.request ?: return
        if (state.value.canAnswer) reject.open(request)
    }

    fun askToCancel() {
        val request = state.value.request ?: return
        if (state.value.canCancel) cancel.ask(request)
    }

    fun askToRevoke() {
        val request = state.value.request ?: return
        if (state.value.canRevoke) revoke.open(requestId, request.revokeChoices())
    }

    private data class Local(
        val request: ManualEntryRequest? = null,
        val detail: ManualEntryDetail? = null,
        val isLoading: Boolean = true,
        val error: Throwable? = null,
    )
}

/**
 * @property day the day the entry is for; null while it loads.
 * @property dayRequests the manual requests already filed for the person's shift that day,
 *   shown while adding so that nobody files the same thing twice.
 * @property showsErrors "Create" or "Update" was pressed; problems show under the fields.
 */
data class ManualAttendanceUiState(
    val canSubmit: Boolean = false,
    val isEditing: Boolean = false,
    val day: DailyAttendance? = null,
    val isLoadingDay: Boolean = true,
    val dayError: Throwable? = null,
    val notice: ManualDayNotice? = null,
    val dayRequests: List<ManualDayRequest> = emptyList(),
    val isLoadingContext: Boolean = false,
    val action: ManualEntryAction? = null,
    val checkIn: LocalTime? = null,
    val checkOut: LocalTime? = null,
    val showsErrors: Boolean = false,
    val isSubmitting: Boolean = false,
    val zone: ZoneId = ZoneId.systemDefault(),
) {
    val showsTimes: Boolean
        get() = action != ManualEntryAction.ABSENT

    val showsPenalty: Boolean
        get() = action == ManualEntryAction.PENALTY

    val showsReason: Boolean
        get() = action != null

    /** An action also reaches the requests already filed for the day. */
    val showsScopeNote: Boolean
        get() = dayRequests.isNotEmpty()

    val timesMissing: Boolean
        get() = showsErrors && showsTimes && (checkIn == null || checkOut == null)
}

sealed interface ManualAttendanceEvent {
    data object Close : ManualAttendanceEvent
}

/**
 * "Add Attendance" and "Edit Attendance" of a past day: a visit added by hand, or the times of
 * the tapped visit changed, either on their own or with an action on the day and its reason.
 * The company's entries apply at once; a site supervisor's wait for the company.
 */
@HiltViewModel(assistedFactory = ManualAttendanceViewModel.Factory::class)
class ManualAttendanceViewModel @AssistedInject constructor(
    @Assisted private val route: ManualAttendanceRoute,
    private val repository: AttendanceApprovalRepository,
    private val attendance: AttendanceRepository,
    opened: OpenedAttendanceDay,
    private val changes: AttendanceRequestChanges,
    sessionManager: SessionManager,
    private val mediaUrls: MediaUrls,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(route: ManualAttendanceRoute): ManualAttendanceViewModel
    }

    val amount = TextFieldState()

    val reason = TextFieldState()

    private val local = MutableStateFlow(Local(day = opened.find(route.attendanceId)))

    private val eventChannel = Channel<ManualAttendanceEvent>(Channel.BUFFERED)

    val events: Flow<ManualAttendanceEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<ManualAttendanceUiState> = combine(sessionManager.state, local, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(sessionManager.state.value, local.value))

    val actionChoices: List<ManualEntryAction?> = ManualAttendanceRules.ACTION_CHOICES

    init {
        if (state.value.canSubmit) {
            local.value.day?.let(::start) ?: loadDay()
        }
    }

    private fun describe(session: SessionState, local: Local): ManualAttendanceUiState {
        val day = local.day
        return ManualAttendanceUiState(
            canSubmit = ManualAttendanceRules.canSubmit(Access.of(session)),
            isEditing = route.editsRecords,
            day = day,
            isLoadingDay = day == null && local.dayError == null,
            dayError = local.dayError,
            notice = day?.let { ManualAttendanceRules.dayNotice(session.user?.accountType, it) },
            dayRequests = local.dayRequests,
            isLoadingContext = local.isLoadingContext,
            action = local.action,
            checkIn = local.checkIn,
            checkOut = local.checkOut,
            showsErrors = local.showsErrors,
            isSubmitting = local.isSubmitting,
            zone = CompanyTime.zoneOf(session.user),
        )
    }

    fun retry() {
        if (local.value.day != null) return
        local.update { it.copy(dayError = null) }
        loadDay()
    }

    private fun loadDay() {
        viewModelScope.launch {
            try {
                val day = attendance.day(route.attendanceId)
                local.update { it.copy(day = day) }
                start(day)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                local.update { it.copy(dayError = failure) }
            }
        }
    }

    /** An edit starts from the tapped visit's times; an addition shows what was already filed. */
    private fun start(day: DailyAttendance) {
        val zone = state.value.zone
        if (route.editsRecords) {
            val (checkIn, checkOut) = ManualAttendanceRules.prefill(ManualAttendanceRules.editedVisit(day, route.recordId), zone)
            local.update { it.copy(checkIn = checkIn, checkOut = checkOut) }
            return
        }
        val guardId = day.guard?.id.filled() ?: return
        val scheduleId = day.schedule?.id.filled() ?: return
        val date = day.date?.dayAt(zone)?.toString() ?: return
        local.update { it.copy(isLoadingContext = true) }
        viewModelScope.launch {
            try {
                val context = repository.manualShiftContext(guardId, scheduleId, date)
                local.update { it.copy(dayRequests = context?.dayRequests.orEmpty()) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(isLoadingContext = false) }
            }
        }
    }

    fun mediaUrl(path: String?): String? = mediaUrls.pictureUrl(path)

    fun choose(action: ManualEntryAction?) {
        if (action in actionChoices) local.update { it.copy(action = action) }
    }

    fun setCheckIn(time: LocalTime) = local.update { it.copy(checkIn = time) }

    fun setCheckOut(time: LocalTime) = local.update { it.copy(checkOut = time) }

    private fun input(): ManualAttendanceInput = local.value.let {
        ManualAttendanceInput(action = it.action, checkIn = it.checkIn, checkOut = it.checkOut, amount = amount.text.toString(), reason = reason.text.toString())
    }

    fun amountProblem(state: ManualAttendanceUiState): RequestAmountProblem? = if (state.showsErrors) input().amountProblem else null

    fun reasonProblem(state: ManualAttendanceUiState): RequestReasonProblem? = if (state.showsErrors) input().reasonProblem else null

    fun submit() {
        val current = state.value
        val day = current.day ?: return
        if (!current.canSubmit || current.isSubmitting) return
        val input = input()
        if (!input.isComplete) {
            local.update { it.copy(showsErrors = true) }
            return
        }
        val editedVisitId = if (route.editsRecords) ManualAttendanceRules.editedVisit(day, route.recordId)?.id else null
        val submission = ManualAttendanceRules.submission(day, current.zone, editedVisitId, route.editsRecords, input)
        if (submission == null) {
            messenger.show(uiText(R.string.select_employee_first), MessageKind.ERROR)
            return
        }
        local.update { it.copy(showsErrors = false, isSubmitting = true) }
        viewModelScope.launch {
            try {
                when (submission) {
                    is ManualAttendanceSubmission.Visit -> repository.addManualVisit(submission.body)
                    // The check-out is not sent once the check-in was refused.
                    is ManualAttendanceSubmission.Times -> submission.changes.forEach { repository.changeManualTime(it) }
                    is ManualAttendanceSubmission.Request -> repository.createManualEntry(submission.body)
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
                local.update { it.copy(isSubmitting = false) }
                return@launch
            }
            val message = if (submission is ManualAttendanceSubmission.Times) R.string.attendance_updated_successfully else R.string.manual_attendance_created_successfully
            messenger.showSuccess(uiText(message))
            changes.record()
            eventChannel.trySend(ManualAttendanceEvent.Close)
        }
    }

    private data class Local(
        val day: DailyAttendance? = null,
        val dayError: Throwable? = null,
        val dayRequests: List<ManualDayRequest> = emptyList(),
        val isLoadingContext: Boolean = false,
        val action: ManualEntryAction? = null,
        val checkIn: LocalTime? = null,
        val checkOut: LocalTime? = null,
        val showsErrors: Boolean = false,
        val isSubmitting: Boolean = false,
    )
}
