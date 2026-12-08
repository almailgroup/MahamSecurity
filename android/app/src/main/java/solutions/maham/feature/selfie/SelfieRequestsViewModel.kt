package solutions.maham.feature.selfie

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
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.SelfieRequest
import solutions.maham.core.model.SiteOption
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.repository.LookupRepository
import solutions.maham.core.repository.SelfieReminderRepository
import solutions.maham.core.repository.TaskRepository
import solutions.maham.core.selfie.SelfieListType
import solutions.maham.core.selfie.SelfieReminderFilter
import solutions.maham.core.selfie.SelfieReminderQuery
import solutions.maham.core.selfie.SelfieReminderRecords
import solutions.maham.core.selfie.SelfieReminderRights
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.task.taskSearchTerm
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.core.time.dayAt
import solutions.maham.designsystem.component.onSearchSettled
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.navigation.MissedSelfieActionsRoute
import solutions.maham.designsystem.message.saveExport

/**
 * The filter sheet while it is open.
 *
 * @property sites the company's sites; null while they load, and for a site supervisor, who has
 *   no site filter.
 */
data class SelfieFilterSheet(
    val draft: SelfieReminderFilter,
    val showsSites: Boolean,
    val sites: List<SiteOption>?,
    val earliestDay: LocalDate,
    val today: LocalDate,
    val canClear: Boolean,
)

data class SelfieRequestsUiState(
    val rights: SelfieReminderRights = SelfieReminderRights.of(Access(null, emptySet())),
    val listType: SelfieListType = SelfieListType.MISSED,
    val list: PagedList<SelfieRequest> = PagedList(),
    val filter: SelfieReminderFilter = SelfieReminderFilter(),
    val filterSheet: SelfieFilterSheet? = null,
    val isExporting: Boolean = false,
    val zone: ZoneId = ZoneId.systemDefault(),
)

sealed interface SelfieRequestsEvent {
    data class OpenDetails(val requestId: String) : SelfieRequestsEvent
}

/**
 * "Selfie Request": the selfie requests of the company (a site supervisor's sites only) in four
 * tabs: sent, answered on time, missed and resolved. Missed requests are reviewed here in two
 * steps, the site supervisor's recommendation and the company's decision; a rejection that
 * decides the guard's day can be revoked; a reminder can be sent now. The list is searched by
 * guard, narrowed by site and days, and exported as narrowed.
 */
@HiltViewModel(assistedFactory = SelfieRequestsViewModel.Factory::class)
class SelfieRequestsViewModel @AssistedInject constructor(
    @Assisted route: MissedSelfieActionsRoute,
    private val repository: SelfieReminderRepository,
    private val lookups: LookupRepository,
    penalties: TaskRepository,
    private val records: SelfieReminderRecords,
    private val sessionManager: SessionManager,
    private val pendingCounts: PendingCounts,
    private val time: TimeSource,
    private val mediaUrls: MediaUrls,
    private val messenger: AppMessenger,
    private val files: ExportFileStore,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(route: MissedSelfieActionsRoute): SelfieRequestsViewModel
    }

    val search = TextFieldState()

    // The list opens on the missed selfies, the ones that wait. Opened from a count it shows
    // all of them; otherwise it keeps the site and days used last.
    private val remembered = sessionManager.filterMemory.forList(SelfieRequestsViewModel::class, SelfieReminderFilter(), isUsed = !route.pending)

    private val local = MutableStateFlow(Local(filter = remembered.initial))

    private val pager = Pager { page, pageSize -> repository.reminders(page, pageSize, query()) }

    private val eventChannel = Channel<SelfieRequestsEvent>(Channel.BUFFERED)

    val events: Flow<SelfieRequestsEvent> = eventChannel.receiveAsFlow()

    val review = SelfieReviewForm(repository, penalties, records, messenger, sessionManager.recentReasons, viewModelScope, onReviewed = ::afterChange)

    val revoke = SelfieRevokeForm(repository, records, messenger, viewModelScope, onRevoked = ::afterChange)

    /** A sent reminder shows on the "Sent reminder" tab, which the list switches to. */
    val send = SelfieSendForm(repository, lookups, messenger, viewModelScope, onSent = { selectListType(SelfieListType.SENT, force = true) })

    val state: StateFlow<SelfieRequestsUiState> = combine(pager.state, sessionManager.state, local, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(pager.state.value, sessionManager.state.value, local.value))

    init {
        viewModelScope.launch {
            sessionManager.state.map { SelfieReminderRights.of(Access.of(it)).canView }.distinctUntilChanged().collect { allowed ->
                if (allowed) refresh()
            }
        }
        viewModelScope.launch { search.onSearchSettled { if (state.value.rights.canView) pager.refresh() } }
        // A revoke on the details screen shows here when the user comes back.
        viewModelScope.launch { records.version.drop(1).collect { refresh() } }
    }

    private fun query() = SelfieReminderQuery(listType = local.value.listType, search = taskSearchTerm(search.text), filter = local.value.filter)

    private fun describe(list: PagedList<SelfieRequest>, session: SessionState, local: Local): SelfieRequestsUiState {
        val rights = SelfieReminderRights.of(Access.of(session))
        val zone = CompanyTime.zoneOf(session.user)
        val today = time.now().dayAt(zone)
        return SelfieRequestsUiState(
            rights = rights,
            listType = local.listType,
            list = list,
            filter = local.filter,
            filterSheet = local.draft?.let { draft ->
                SelfieFilterSheet(
                    draft = draft,
                    showsSites = rights.filtersBySite,
                    sites = local.sites,
                    earliestDay = SelfieReminderFilter.earliestDay(today),
                    today = today,
                    canClear = local.filter.isApplied,
                )
            },
            isExporting = local.isExporting,
            zone = zone,
        )
    }

    private fun afterChange() {
        viewModelScope.launch { pendingCounts.refresh() }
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

    fun selectListType(listType: SelfieListType) = selectListType(listType, force = false)

    private fun selectListType(listType: SelfieListType, force: Boolean) {
        if (local.value.listType == listType && !force) return
        local.update { it.copy(listType = listType) }
        refresh()
    }

    fun imageUrl(path: String?): String? = mediaUrls.fileUrl(path?.trim()?.ifEmpty { null })

    /** A request of every tab but "Sent reminder" opens its details. */
    fun open(row: SelfieRequest) {
        val id = row.id ?: return
        if (local.value.listType == SelfieListType.SENT) return
        records.remember(row)
        eventChannel.trySend(SelfieRequestsEvent.OpenDetails(id))
    }

    fun approve(row: SelfieRequest) {
        if (state.value.rights.canReview(row, local.value.listType)) review.openApprove(row)
    }

    fun reject(row: SelfieRequest) {
        if (state.value.rights.canReview(row, local.value.listType)) review.openReject(row)
    }

    fun askToRevoke(row: SelfieRequest) {
        if (local.value.listType == SelfieListType.RESOLVED && state.value.rights.canRevoke(row)) revoke.open(row)
    }

    fun openSend() {
        if (state.value.rights.canSend) send.open()
    }

    fun export(format: ExportFormat) {
        if (!state.value.rights.canView || local.value.isExporting) return
        val query = query()
        local.update { it.copy(isExporting = true) }
        viewModelScope.launch {
            try {
                saveExport(files, messenger, time, EXPORT_PREFIX, format) { repository.exportReminders(query, format) }
            } finally {
                local.update { it.copy(isExporting = false) }
            }
        }
    }

    // Filter

    /** Opens the filter; the company's sites are loaded the first time. */
    fun openFilter() {
        local.update { it.copy(draft = it.filter) }
        if (!state.value.rights.filtersBySite || local.value.sites != null) return
        viewModelScope.launch {
            val sites = try {
                lookups.sites()
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
                emptyList()
            }
            local.update { it.copy(sites = sites) }
        }
    }

    fun dismissFilter() = local.update { it.copy(draft = null) }

    fun chooseSite(site: SiteOption?) = editDraft { it.copy(site = site) }

    fun chooseFromDate(date: LocalDate?) = editDraft { it.withFromDate(date) }

    fun chooseToDate(date: LocalDate?) = editDraft { it.withToDate(date) }

    fun applyFilter() {
        val draft = local.value.draft ?: return
        local.update { it.copy(filter = draft, draft = null) }
        remembered.keep(local.value.filter)
        refresh()
    }

    fun clearFilter() {
        local.update { it.copy(filter = SelfieReminderFilter(), draft = null) }
        remembered.keep(local.value.filter)
        refresh()
    }

    /** "Clear" on a list that nothing matches: the filter and the search come out, and the list loads once. */
    fun clearFilterAndSearch() {
        local.update { it.copy(filter = SelfieReminderFilter(), draft = null) }
        remembered.keep(local.value.filter)
        if (search.text.isNotEmpty()) search.clearText() else refresh()
    }

    private fun editDraft(change: (SelfieReminderFilter) -> SelfieReminderFilter) = local.update { it.copy(draft = it.draft?.let(change)) }

    private data class Local(
        val listType: SelfieListType = SelfieListType.MISSED,
        val filter: SelfieReminderFilter = SelfieReminderFilter(),
        val draft: SelfieReminderFilter? = null,
        val sites: List<SiteOption>? = null,
        val isExporting: Boolean = false,
    )

    private companion object {
        // The Flutter app's name for the file.
        const val EXPORT_PREFIX = "missed-selfie-actions"
    }
}
