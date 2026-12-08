package solutions.maham.feature.complaints

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.compose.runtime.snapshotFlow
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
import solutions.maham.R
import solutions.maham.core.complaint.ComplaintFilter
import solutions.maham.core.complaint.ComplaintListQuery
import solutions.maham.core.complaint.ComplaintListSpec
import solutions.maham.core.complaint.ComplaintRecords
import solutions.maham.core.complaint.ComplaintType
import solutions.maham.core.complaint.ComplaintViewer
import solutions.maham.core.dashboard.PendingCounts
import solutions.maham.core.export.ExportFileStore
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Complaint
import solutions.maham.core.model.ComplaintReviewStatus
import solutions.maham.core.model.ComplaintStatus
import solutions.maham.core.model.SiteOption
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.repository.ComplaintRepository
import solutions.maham.core.repository.LookupRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.core.time.dayAt
import solutions.maham.designsystem.component.onSearchSettled
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.saveExport
import solutions.maham.designsystem.text.uiText

/**
 * Which complaints a list shows, from the route it was opened with (the Flutter
 * `ComplaintListArgument`), or nothing for a guard's own list.
 *
 * @property pending the list was opened from a count and starts on the pending complaints.
 */
data class ComplaintListArgs(
    val complainType: Int? = null,
    val creatorUserType: Int? = null,
    val listScope: String? = null,
    val siteId: String? = null,
    val pending: Boolean = false,
)

/** The filter sheet of a complaint list while it is open. */
data class ComplaintFilterSheet(
    val draft: ComplaintFilter,
    val showsSite: Boolean,
    val sites: List<SiteOption>,
    val earliestDay: LocalDate,
    val latestDay: LocalDate,
    val canClear: Boolean,
)

/** What a card of the list offers for one complaint. */
data class ComplaintCardRights(
    val canOpen: Boolean,
    val canManage: Boolean,
    val canApprove: Boolean,
    val reassigns: Boolean,
    val canReply: Boolean,
)

/**
 * @property showsSearch the search and filter show once there is something to search or a
 *   search or filter is set, as in the Flutter list.
 * @property deleting the complaint whose deletion waits for confirmation.
 */
data class ComplaintListUiState(
    val spec: ComplaintListSpec,
    val list: PagedList<Complaint> = PagedList(),
    val filter: ComplaintFilter = ComplaintFilter(),
    val filterSheet: ComplaintFilterSheet? = null,
    val showsSearch: Boolean = false,
    val isExporting: Boolean = false,
    val deleting: Complaint? = null,
    val isDeleting: Boolean = false,
    val zone: ZoneId = ZoneId.systemDefault(),
) {
    val viewer: ComplaintViewer
        get() = spec.viewer

    /** The export is for the accounts the server lets export: not a guard. */
    val canExport: Boolean
        get() = viewer.canView && !viewer.isGuard && list.items.isNotEmpty()

    fun rightsOf(complaint: Complaint) = ComplaintCardRights(
        canOpen = viewer.canViewDetails,
        canManage = spec.canManage(complaint),
        canApprove = viewer.canApprove(complaint),
        reassigns = complaint.reviewStatus == ComplaintReviewStatus.ESCALATED,
        canReply = viewer.canReply(complaint),
    )
}

sealed interface ComplaintListEvent {
    data class OpenDetails(val complaintId: String) : ComplaintListEvent

    /** The writer's form: a new complaint without [complaintId], else a change of it. */
    data class OpenForm(val complaintId: String? = null) : ComplaintListEvent

    data class OpenReply(val complaintId: String) : ComplaintListEvent

    data class OpenAssign(val complaintId: String, val reassign: Boolean) : ComplaintListEvent
}

/**
 * A list of complaints: a guard's own; a site supervisor's own or assigned; the company's and
 * its roles' lists of employees', site managements' and site supervisors' complaints. Searched
 * by subject and description, filtered by state, days and site, exported as filtered.
 */
@HiltViewModel(assistedFactory = ComplaintListViewModel.Factory::class)
class ComplaintListViewModel @AssistedInject constructor(
    @Assisted private val args: ComplaintListArgs,
    private val repository: ComplaintRepository,
    private val lookups: LookupRepository,
    private val records: ComplaintRecords,
    private val pendingCounts: PendingCounts,
    private val sessionManager: SessionManager,
    private val time: TimeSource,
    private val mediaUrls: MediaUrls,
    private val messenger: AppMessenger,
    private val files: ExportFileStore,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(args: ComplaintListArgs): ComplaintListViewModel
    }

    val search = TextFieldState()

    // Each list of complaints (own, assigned, by creator) keeps its own filter; a list opened for
    // one site starts on that site, one opened from a count on the pending complaints.
    private val remembered = sessionManager.filterMemory.forList(
        ComplaintListViewModel::class,
        ComplaintFilter(),
        context = args.copy(siteId = null, pending = false).toString(),
        isUsed = args.siteId.isNullOrEmpty() && !args.pending,
    )

    private val local = MutableStateFlow(
        Local(filter = if (args.pending) ComplaintFilter(status = ComplaintStatus.PENDING) else remembered.initial),
    )

    private val pager = Pager { page, pageSize -> repository.complaints(page, pageSize, query()) }

    private val eventChannel = Channel<ComplaintListEvent>(Channel.BUFFERED)

    val events: Flow<ComplaintListEvent> = eventChannel.receiveAsFlow()

    private val searching = snapshotFlow { search.text.isNotEmpty() }

    val state: StateFlow<ComplaintListUiState> = combine(pager.state, sessionManager.state, local, searching, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(pager.state.value, sessionManager.state.value, local.value, false))

    init {
        viewModelScope.launch {
            sessionManager.state.map { specOf(it).viewer.canView }.distinctUntilChanged().collect { allowed -> if (allowed) refresh() }
        }
        viewModelScope.launch { search.onSearchSettled { if (state.value.viewer.canView) pager.refresh() } }
        // A complaint added, changed, answered, assigned or deleted on another screen shows here at once.
        viewModelScope.launch { records.version.drop(1).collect { refresh() } }
        viewModelScope.launch { pendingCounts.refresh() }
    }

    private fun specOf(session: SessionState): ComplaintListSpec {
        val viewer = ComplaintViewer(Access.of(session))
        val siteId = args.siteId?.takeIf { it.isNotEmpty() }
        val companySide = viewer.accountType == AccountType.COMPANY || viewer.accountType == AccountType.COMPANY_ROLE
        // A list opened from a site's screen shows the site's Site Management complaints.
        return if (args.complainType == null && siteId != null && companySide) {
            ComplaintListSpec(viewer, ComplaintType.SITE_MANAGEMENT, AccountType.SITE_MANAGEMENT.value, fixedSiteId = siteId)
        } else {
            ComplaintListSpec(viewer, ComplaintType.of(args.complainType), args.creatorUserType, args.listScope, fixedSiteId = siteId)
        }
    }

    private fun query(): ComplaintListQuery =
        ComplaintListQuery.of(specOf(sessionManager.state.value), search.text.toString(), local.value.filter)

    private fun describe(list: PagedList<Complaint>, session: SessionState, local: Local, searching: Boolean): ComplaintListUiState {
        val spec = specOf(session)
        val zone = CompanyTime.zoneOf(session.user)
        val today = time.now().dayAt(zone)
        return ComplaintListUiState(
            spec = spec,
            list = list,
            filter = local.filter,
            filterSheet = local.draft?.let { draft ->
                ComplaintFilterSheet(
                    draft = draft,
                    showsSite = spec.showsSiteFilter,
                    sites = local.sites,
                    earliestDay = LocalDate.of(today.year - YEARS_BACK, 1, 1),
                    latestDay = today,
                    canClear = local.filter.isApplied || searching,
                )
            },
            showsSearch = list.items.isNotEmpty() || local.filter.isApplied || searching,
            isExporting = local.isExporting,
            deleting = local.deleting,
            isDeleting = local.isDeleting,
            zone = zone,
        )
    }

    fun refresh() {
        if (!state.value.viewer.canView) return
        viewModelScope.launch { pager.refresh() }
    }

    fun loadMore() {
        viewModelScope.launch { pager.loadMore() }
    }

    fun retry() {
        viewModelScope.launch { pager.retry() }
    }

    fun fileUrl(path: String): String? = mediaUrls.fileUrl(path)

    fun open(complaint: Complaint) {
        val id = complaint.id ?: return
        if (!state.value.viewer.canViewDetails) return
        records.remember(complaint)
        eventChannel.trySend(ComplaintListEvent.OpenDetails(id))
    }

    fun add() {
        if (state.value.spec.canAdd) eventChannel.trySend(ComplaintListEvent.OpenForm())
    }

    fun edit(complaint: Complaint) {
        val id = complaint.id ?: return
        if (!state.value.spec.canManage(complaint)) return
        records.remember(complaint)
        eventChannel.trySend(ComplaintListEvent.OpenForm(id))
    }

    fun reply(complaint: Complaint) {
        val id = complaint.id ?: return
        if (!state.value.viewer.canReply(complaint)) return
        records.remember(complaint)
        eventChannel.trySend(ComplaintListEvent.OpenReply(id))
    }

    fun approve(complaint: Complaint) {
        val id = complaint.id ?: return
        val rights = state.value.rightsOf(complaint)
        if (!rights.canApprove) return
        records.remember(complaint)
        eventChannel.trySend(ComplaintListEvent.OpenAssign(id, rights.reassigns))
    }

    fun askToDelete(complaint: Complaint) {
        if (state.value.spec.canManage(complaint)) local.update { it.copy(deleting = complaint) }
    }

    fun dismissDelete() {
        if (!local.value.isDeleting) local.update { it.copy(deleting = null) }
    }

    fun confirmDelete() {
        val complaint = local.value.deleting ?: return
        val id = complaint.id ?: return
        if (local.value.isDeleting) return
        local.update { it.copy(isDeleting = true) }
        viewModelScope.launch {
            try {
                repository.delete(id)
                pager.edit { rows -> rows.filterNot { it.id == id } }
                pendingCounts.refresh()
                messenger.showSuccess(uiText(R.string.complain_deleted_successfully))
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(isDeleting = false, deleting = null) }
            }
        }
    }

    fun export(format: ExportFormat) {
        if (!state.value.canExport || local.value.isExporting) return
        val query = query()
        local.update { it.copy(isExporting = true) }
        viewModelScope.launch {
            try {
                saveExport(files, messenger, time, EXPORT_PREFIX, format) { repository.exportComplaints(query, format) }
            } finally {
                local.update { it.copy(isExporting = false) }
            }
        }
    }

    // Filter

    /** Opens the sheet; the sites it offers are loaded the first time. */
    fun openFilter() {
        local.update { it.copy(draft = it.filter) }
        if (!state.value.spec.showsSiteFilter || local.value.sitesLoaded) return
        local.update { it.copy(sitesLoaded = true) }
        viewModelScope.launch {
            try {
                val sites = lookups.sites()
                local.update { it.copy(sites = sites) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            }
        }
    }

    fun dismissFilter() = local.update { it.copy(draft = null) }

    fun chooseStatus(status: ComplaintStatus?) = editDraft { it.copy(status = status) }

    fun chooseSite(site: SiteOption?) = editDraft { it.copy(siteId = site?.id, siteLabel = site?.label) }

    fun chooseFromDate(date: LocalDate?) = editDraft { it.withFromDate(date) }

    fun chooseToDate(date: LocalDate?) = editDraft { it.withToDate(date) }

    fun applyFilter() {
        val draft = local.value.draft ?: return
        local.update { it.copy(filter = draft, draft = null) }
        remembered.keep(draft)
        refresh()
    }

    /** "Clear" empties the search too, as in the Flutter list. */
    fun clearFilter() {
        local.update { it.copy(filter = ComplaintFilter(), draft = null) }
        remembered.keep(ComplaintFilter())
        if (search.text.isNotEmpty()) search.clearText() else refresh()
    }

    private fun editDraft(change: (ComplaintFilter) -> ComplaintFilter) = local.update { it.copy(draft = it.draft?.let(change)) }

    private data class Local(
        val filter: ComplaintFilter = ComplaintFilter(),
        val draft: ComplaintFilter? = null,
        val sites: List<SiteOption> = emptyList(),
        val sitesLoaded: Boolean = false,
        val isExporting: Boolean = false,
        val deleting: Complaint? = null,
        val isDeleting: Boolean = false,
    )

    private companion object {
        // The Flutter app's name for the file.
        const val EXPORT_PREFIX = "complaints"

        // The filter's calendar starts on the first day of the year five years back.
        const val YEARS_BACK = 5
    }
}
