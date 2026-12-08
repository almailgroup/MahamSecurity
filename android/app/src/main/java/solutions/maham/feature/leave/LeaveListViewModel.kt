package solutions.maham.feature.leave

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
import solutions.maham.core.dashboard.PendingCounts
import solutions.maham.core.export.ExportFileStore
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.leave.LeaveCardRights
import solutions.maham.core.leave.LeaveCategory
import solutions.maham.core.leave.LeaveDecision
import solutions.maham.core.leave.LeaveListFilter
import solutions.maham.core.leave.LeaveListQuery
import solutions.maham.core.leave.LeaveListScope
import solutions.maham.core.leave.LeaveRecords
import solutions.maham.core.leave.LeaveStatus
import solutions.maham.core.leave.LeaveViewer
import solutions.maham.core.leave.LeaveWorkforce
import solutions.maham.core.leave.afterCancel
import solutions.maham.core.leave.afterDecision
import solutions.maham.core.leave.isSiteSupervisorLeave
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.DashboardSummary
import solutions.maham.core.model.Leave
import solutions.maham.core.model.Permission
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.repository.LeaveRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.task.TaskFilter
import solutions.maham.core.task.taskSearchTerm
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.core.time.dayAt
import solutions.maham.designsystem.component.onSearchSettled
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.saveExport
import solutions.maham.navigation.LeaveListRoute

/** The filter sheet of a leave list while it is open. */
data class LeaveListFilterSheet(
    val draft: LeaveListFilter,
    val earliestDay: LocalDate,
    val latestDay: LocalDate,
    val today: LocalDate,
    val canClear: Boolean,
)

/**
 * @property canView false for a company role without `leave_list`.
 * @property canAdd the button that applies on someone's behalf.
 * @property canOpenDetails a company role needs `leave_view` to open a leave.
 * @property showsWorkforceTabs the company and its roles switch between employees and site
 *   supervisors, with the dashboard's badges in [counts].
 * @property confirmation the action that waits for the user's confirmation.
 * @property reasonMissing "Reject" was tapped without a reason.
 */
data class LeaveListUiState(
    val canView: Boolean = true,
    val canAdd: Boolean = false,
    val canOpenDetails: Boolean = true,
    val showsWorkforceTabs: Boolean = false,
    val workforce: LeaveWorkforce = LeaveWorkforce.EMPLOYEES,
    val list: PagedList<Leave> = PagedList(),
    val filter: LeaveListFilter = LeaveListFilter(),
    val filterSheet: LeaveListFilterSheet? = null,
    val isExporting: Boolean = false,
    val confirmation: LeaveConfirmation? = null,
    val reasonMissing: Boolean = false,
    val isWorking: Boolean = false,
    val viewer: LeaveViewer = LeaveViewer(null, null, Access.NONE),
    val zone: ZoneId = ZoneId.systemDefault(),
    val today: LocalDate = LocalDate.MIN,
    val counts: DashboardSummary? = null,
) {
    fun rightsOf(leave: Leave): LeaveCardRights = LeaveCardRights.of(leave, viewer, today, zone)

    /** A site supervisor's leave shows the company's step only. */
    fun isSupervisorLeave(leave: Leave): Boolean =
        leave.isSiteSupervisorLeave(workforce.takeIf { showsWorkforceTabs })
}

sealed interface LeaveListEvent {
    /** Opens the apply form for [workforce], or the edit form of [leaveId]. */
    data class OpenForm(val workforce: LeaveWorkforce, val leaveId: String? = null) : LeaveListEvent

    data class OpenDetails(val leaveId: String) : LeaveListEvent
}

/**
 * "Leave List": every leave of the company for the company and its roles, split into employees
 * and site supervisors; for a site supervisor the leave of the employees on their sites. Searched
 * by person, narrowed by state, kind and days, exported as narrowed, and answered, changed or
 * cancelled from the cards.
 */
@HiltViewModel(assistedFactory = LeaveListViewModel.Factory::class)
class LeaveListViewModel @AssistedInject constructor(
    @Assisted route: LeaveListRoute,
    private val repository: LeaveRepository,
    private val records: LeaveRecords,
    private val sessionManager: SessionManager,
    private val pendingCounts: PendingCounts,
    private val time: TimeSource,
    private val mediaUrls: MediaUrls,
    private val messenger: AppMessenger,
    private val files: ExportFileStore,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(route: LeaveListRoute): LeaveListViewModel
    }

    // A list opened from a site's details stays on that site.
    private val siteId: String? = route.siteId?.takeIf { it.isNotEmpty() }

    val search = TextFieldState()

    /** The reason of a rejection, asked in its dialog. */
    val rejectReason = TextFieldState()

    // A list opened for one site starts unfiltered, one opened from a count on what waits; the
    // general list on the filter used last.
    private val remembered = sessionManager.filterMemory.forList(
        LeaveListViewModel::class,
        LeaveListFilter(),
        isUsed = siteId == null && !route.pending,
    )

    private val local = MutableStateFlow(
        Local(filter = if (route.pending) LeaveListFilter(status = LeaveStatus.PENDING) else remembered.initial),
    )

    private val pager = Pager { page, pageSize -> repository.leaves(page, pageSize, query()) }

    private val eventChannel = Channel<LeaveListEvent>(Channel.BUFFERED)

    val events: Flow<LeaveListEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<LeaveListUiState> = combine(pager.state, sessionManager.state, local, pendingCounts.summary, ::describe)
        .stateIn(
            viewModelScope,
            SharingStarted.Eagerly,
            describe(pager.state.value, sessionManager.state.value, local.value, pendingCounts.summary.value),
        )

    init {
        viewModelScope.launch {
            sessionManager.state.map { canView(Access.of(it)) }.distinctUntilChanged().collect { allowed -> if (allowed) refresh() }
        }
        viewModelScope.launch { search.onSearchSettled { if (state.value.canView) pager.refresh() } }
        viewModelScope.launch { records.version.drop(1).collect { refresh() } }
        viewModelScope.launch { pendingCounts.refresh() }
    }

    private val accountType: AccountType?
        get() = sessionManager.state.value.user?.accountType

    private fun canView(access: Access) = access.allows(Permission.LEAVE_LIST)

    private fun showsTabs(type: AccountType?) = type == AccountType.COMPANY || type == AccountType.COMPANY_ROLE

    private fun query() = LeaveListQuery(
        scope = if (accountType == AccountType.SITE_SUPERVISOR) LeaveListScope.SITE else LeaveListScope.COMPANY,
        workforce = local.value.workforce.takeIf { showsTabs(accountType) },
        search = taskSearchTerm(search.text),
        filter = local.value.filter,
        siteId = siteId,
    )

    private fun describe(list: PagedList<Leave>, session: SessionState, local: Local, counts: DashboardSummary?): LeaveListUiState {
        val user = session.user
        val zone = CompanyTime.zoneOf(user)
        val today = time.now().dayAt(zone)
        val access = Access.of(session)
        return LeaveListUiState(
            canView = canView(access),
            canAdd = access.allowsAll(Permission.LEAVE_ADD, Permission.LEAVE_LIST),
            canOpenDetails = access.allows(Permission.LEAVE_VIEW),
            showsWorkforceTabs = showsTabs(user?.accountType),
            workforce = local.workforce,
            list = list,
            filter = local.filter,
            filterSheet = local.draft?.let { draft ->
                LeaveListFilterSheet(
                    draft = draft,
                    earliestDay = TaskFilter.earliestDay(user?.createdAt, today, zone),
                    latestDay = today.plusYears(LeaveListFilter.YEARS_AHEAD),
                    today = today,
                    canClear = local.filter.isApplied,
                )
            },
            isExporting = local.isExporting,
            confirmation = local.confirmation,
            reasonMissing = local.reasonMissing,
            isWorking = local.isWorking,
            viewer = LeaveViewer(user?.accountType, user?.id, access),
            zone = zone,
            today = today,
            counts = counts,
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

    fun avatarUrl(path: String?): String? = mediaUrls.url(path)

    /** Switches between employees and site supervisors. */
    fun selectWorkforce(workforce: LeaveWorkforce) {
        if (!state.value.showsWorkforceTabs || local.value.workforce == workforce) return
        local.update { it.copy(workforce = workforce) }
        refresh()
    }

    fun add() {
        if (!state.value.canAdd) return
        // A site supervisor applies for employees only.
        val workforce = if (state.value.showsWorkforceTabs) local.value.workforce else LeaveWorkforce.EMPLOYEES
        eventChannel.trySend(LeaveListEvent.OpenForm(workforce))
    }

    fun open(leave: Leave) {
        val id = leave.id?.takeIf { it.isNotEmpty() } ?: return
        if (state.value.canOpenDetails) eventChannel.trySend(LeaveListEvent.OpenDetails(id))
    }

    fun edit(leave: Leave) {
        val id = leave.id?.takeIf { it.isNotEmpty() } ?: return
        if (!state.value.rightsOf(leave).canEdit) return
        records.remember(leave)
        val workforce = if (state.value.isSupervisorLeave(leave)) LeaveWorkforce.SITE_SUPERVISORS else LeaveWorkforce.EMPLOYEES
        eventChannel.trySend(LeaveListEvent.OpenForm(workforce, id))
    }

    // Answers and cancel

    fun askToApprove(leave: Leave) = ask(leave) { LeaveConfirmation.Approve(it) }

    fun askToReject(leave: Leave) {
        rejectReason.clearText()
        ask(leave) { LeaveConfirmation.Reject(it) }
        if (local.value.confirmation is LeaveConfirmation.Reject) {
            viewModelScope.launch {
                val reasons = sessionManager.recentReasons.all()
                local.update { it.copy(confirmation = (it.confirmation as? LeaveConfirmation.Reject)?.copy(recentReasons = reasons) ?: it.confirmation) }
            }
        }
    }

    fun askToCancel(leave: Leave) = ask(leave) { LeaveConfirmation.Cancel(it) }

    private fun ask(leave: Leave, confirmation: (String) -> LeaveConfirmation) {
        val id = leave.id?.takeIf { it.isNotEmpty() } ?: return
        val rights = state.value.rightsOf(leave)
        val allowed = when (confirmation(id)) {
            is LeaveConfirmation.Cancel -> rights.canCancel
            else -> rights.canDecide
        }
        if (allowed) local.update { it.copy(confirmation = confirmation(id), reasonMissing = false) }
    }

    fun dismissConfirmation() {
        if (!local.value.isWorking) local.update { it.copy(confirmation = null, reasonMissing = false) }
    }

    fun confirm() {
        val confirmation = local.value.confirmation ?: return
        if (local.value.isWorking) return
        val reason = rejectReason.text.toString().trim()
        if (confirmation is LeaveConfirmation.Reject && reason.isEmpty()) {
            local.update { it.copy(reasonMissing = true) }
            return
        }
        val bySite = accountType == AccountType.SITE_SUPERVISOR
        local.update { it.copy(isWorking = true, reasonMissing = false) }
        viewModelScope.launch {
            try {
                val id = confirmation.leaveId
                when (confirmation) {
                    is LeaveConfirmation.Approve -> {
                        repository.decide(id, LeaveDecision.APPROVE, null)
                        pager.edit { list -> list.map { if (it.id == id) it.afterDecision(LeaveDecision.APPROVE, bySite) else it } }
                    }
                    is LeaveConfirmation.Reject -> {
                        repository.decide(id, LeaveDecision.REJECT, reason)
                        sessionManager.recentReasons.remember(reason)
                        pager.edit { list -> list.map { if (it.id == id) it.afterDecision(LeaveDecision.REJECT, bySite, reason) else it } }
                    }
                    is LeaveConfirmation.Cancel -> {
                        repository.cancel(id)
                        pager.edit { list -> list.map { if (it.id == id) it.afterCancel() else it } }
                    }
                }
                local.update { it.copy(confirmation = null) }
                records.markChanged()
                pendingCounts.refresh()
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
                local.update { it.copy(confirmation = null) }
            } finally {
                local.update { it.copy(isWorking = false) }
            }
        }
    }

    // Export

    fun export(format: ExportFormat) {
        if (!state.value.canView || local.value.isExporting) return
        val query = query()
        local.update { it.copy(isExporting = true) }
        viewModelScope.launch {
            try {
                saveExport(files, messenger, time, EXPORT_PREFIX, format) { repository.exportLeaves(query, format) }
            } finally {
                local.update { it.copy(isExporting = false) }
            }
        }
    }

    // Filter

    fun openFilter() = local.update { it.copy(draft = it.filter) }

    fun dismissFilter() = local.update { it.copy(draft = null) }

    fun chooseStatus(status: LeaveStatus?) = editDraft { it.copy(status = status) }

    fun chooseCategory(category: LeaveCategory?) = editDraft { it.copy(category = category) }

    fun chooseFromDate(date: LocalDate?) = editDraft { it.withFromDate(date) }

    fun chooseToDate(date: LocalDate?) = editDraft { it.withToDate(date) }

    fun applyFilter() {
        val draft = local.value.draft ?: return
        local.update { it.copy(filter = draft, draft = null) }
        remembered.keep(draft)
        refresh()
    }

    fun clearFilter() {
        local.update { it.copy(filter = LeaveListFilter(), draft = null) }
        remembered.keep(LeaveListFilter())
        refresh()
    }

    /** "Clear" on a list that nothing matches: the filter and the search come out, and the list loads once. */
    fun clearFilterAndSearch() {
        local.update { it.copy(filter = LeaveListFilter(), draft = null) }
        remembered.keep(LeaveListFilter())
        if (search.text.isNotEmpty()) search.clearText() else refresh()
    }

    private fun editDraft(change: (LeaveListFilter) -> LeaveListFilter) = local.update { it.copy(draft = it.draft?.let(change)) }

    private data class Local(
        val workforce: LeaveWorkforce = LeaveWorkforce.EMPLOYEES,
        val filter: LeaveListFilter = LeaveListFilter(),
        val draft: LeaveListFilter? = null,
        val isExporting: Boolean = false,
        val confirmation: LeaveConfirmation? = null,
        val reasonMissing: Boolean = false,
        val isWorking: Boolean = false,
    )

    private companion object {
        // The Flutter app's name for the file.
        const val EXPORT_PREFIX = "leave-list"
    }
}
