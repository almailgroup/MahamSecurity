package solutions.maham.feature.peer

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
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.core.model.PeerVerification
import solutions.maham.core.model.SiteOption
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.peer.PeerVerificationFilter
import solutions.maham.core.peer.PeerVerificationQuery
import solutions.maham.core.peer.PeerVerificationRecords
import solutions.maham.core.peer.PeerVerificationRights
import solutions.maham.core.peer.PeerVerificationStatus
import solutions.maham.core.repository.PeerVerificationRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.core.time.dayAt
import solutions.maham.designsystem.component.onSearchSettled

/** The filter sheet while it is open. [sites] is empty for a site supervisor, who has no site filter. */
data class PeerVerificationFilterSheet(
    val draft: PeerVerificationFilter,
    val sites: List<SiteOption>,
    val earliestDay: LocalDate,
    val today: LocalDate,
    val canClear: Boolean,
)

data class PeerVerificationListUiState(
    val rights: PeerVerificationRights = PeerVerificationRights.of(Access(null, emptySet())),
    val list: PagedList<PeerVerification> = PagedList(),
    val filter: PeerVerificationFilter = PeerVerificationFilter(),
    val filterSheet: PeerVerificationFilterSheet? = null,
    val zone: ZoneId = ZoneId.systemDefault(),
)

sealed interface PeerVerificationListEvent {
    data class OpenDetails(val peerVerificationId: String) : PeerVerificationListEvent

    data object OpenAssign : PeerVerificationListEvent
}

/**
 * "Peer Verification" of the company, its roles and site supervisors: the checks, searched by
 * employee or colleague and narrowed by state, site and days. A check opens its details; the
 * add button starts a new one. The list loads again after any change made on the screens above.
 */
@HiltViewModel
class PeerVerificationListViewModel @Inject constructor(
    private val repository: PeerVerificationRepository,
    private val records: PeerVerificationRecords,
    private val sessionManager: SessionManager,
    private val time: TimeSource,
) : ViewModel() {

    val search = TextFieldState()

    private val remembered = sessionManager.filterMemory.forList(PeerVerificationListViewModel::class, PeerVerificationFilter())

    private val local = MutableStateFlow(Local(filter = remembered.initial))

    private val pager = Pager { page, pageSize -> repository.verifications(page, pageSize, query()) }

    private val eventChannel = Channel<PeerVerificationListEvent>(Channel.BUFFERED)

    val events: Flow<PeerVerificationListEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<PeerVerificationListUiState> = combine(pager.state, sessionManager.state, local, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(pager.state.value, sessionManager.state.value, local.value))

    init {
        viewModelScope.launch {
            sessionManager.state.map { PeerVerificationRights.of(Access.of(it)).canList }.distinctUntilChanged().collect { allowed ->
                if (allowed) refresh()
            }
        }
        viewModelScope.launch { search.onSearchSettled { if (state.value.rights.canList) pager.refresh() } }
        viewModelScope.launch { records.version.drop(1).collect { refresh() } }
        // A role's permissions are read again on opening, as the Flutter screen does, so that a
        // change made on the web shows at once.
        viewModelScope.launch { ignoringFailure { sessionManager.refreshPermissions() } }
        viewModelScope.launch {
            sessionManager.state.map { PeerVerificationRights.of(Access.of(it)).filtersBySite }.distinctUntilChanged().collect { filters ->
                if (filters && local.value.sites.isEmpty()) {
                    ignoringFailure { repository.filterSites() }?.let { sites -> local.update { it.copy(sites = sites) } }
                }
            }
        }
    }

    private suspend fun <T> ignoringFailure(block: suspend () -> T): T? = try {
        block()
    } catch (cancelled: CancellationException) {
        throw cancelled
    } catch (_: Exception) {
        null
    }

    private fun query() = PeerVerificationQuery(search = search.text.toString().trim().ifEmpty { null }, filter = local.value.filter)

    private fun describe(list: PagedList<PeerVerification>, session: SessionState, local: Local): PeerVerificationListUiState {
        val rights = PeerVerificationRights.of(Access.of(session))
        val zone = CompanyTime.zoneOf(session.user)
        val today = time.now().dayAt(zone)
        return PeerVerificationListUiState(
            rights = rights,
            list = list,
            filter = local.filter,
            filterSheet = local.draft?.let { draft ->
                PeerVerificationFilterSheet(
                    draft = draft,
                    sites = if (rights.filtersBySite) local.sites else emptyList(),
                    earliestDay = PeerVerificationFilter.earliestDay(today),
                    today = today,
                    canClear = local.filter.isApplied,
                )
            },
            zone = zone,
        )
    }

    fun refresh() {
        if (!state.value.rights.canList) return
        viewModelScope.launch { pager.refresh() }
    }

    fun loadMore() {
        viewModelScope.launch { pager.loadMore() }
    }

    fun retry() {
        viewModelScope.launch { pager.retry() }
    }

    fun open(row: PeerVerification) {
        val id = row.id ?: return
        records.remember(row)
        eventChannel.trySend(PeerVerificationListEvent.OpenDetails(id))
    }

    fun add() {
        if (state.value.rights.canAssign) eventChannel.trySend(PeerVerificationListEvent.OpenAssign)
    }

    // Filter

    fun openFilter() = local.update { it.copy(draft = it.filter) }

    fun dismissFilter() = local.update { it.copy(draft = null) }

    fun chooseStatus(status: PeerVerificationStatus?) = editDraft { it.copy(status = status) }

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
        local.update { it.copy(filter = PeerVerificationFilter(), draft = null) }
        remembered.keep(local.value.filter)
        refresh()
    }

    /** "Clear" on a list that nothing matches: the filter and the search come out, and the list loads once. */
    fun clearFilterAndSearch() {
        local.update { it.copy(filter = PeerVerificationFilter(), draft = null) }
        remembered.keep(local.value.filter)
        if (search.text.isNotEmpty()) search.clearText() else refresh()
    }

    private fun editDraft(change: (PeerVerificationFilter) -> PeerVerificationFilter) = local.update { it.copy(draft = it.draft?.let(change)) }

    private data class Local(
        val filter: PeerVerificationFilter = PeerVerificationFilter(),
        val draft: PeerVerificationFilter? = null,
        val sites: List<SiteOption> = emptyList(),
    )
}
