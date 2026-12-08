package solutions.maham.feature.support

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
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
import solutions.maham.core.dashboard.PendingCounts
import solutions.maham.core.export.ExportFileStore
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.model.DashboardSummary
import solutions.maham.core.model.SupportHistoryEntry
import solutions.maham.core.model.SupportTicket
import solutions.maham.core.model.SupportTicketReviewStatus
import solutions.maham.core.model.SupportTicketStatus
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.repository.SupportTicketQuery
import solutions.maham.core.repository.SupportTicketRepository
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.support.SupportListArgs
import solutions.maham.core.support.SupportListSpec
import solutions.maham.core.support.SupportMenuLine
import solutions.maham.core.support.SupportTicketUpdates
import solutions.maham.core.support.SupportViewer
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.designsystem.component.onSearchSettled
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.saveExport

/** @property lines empty for an account without a menu (a guard). */
data class SupportMenuUiState(val lines: List<SupportMenuLine> = emptyList())

/**
 * "Support" of the company, its roles and a site supervisor: the lines that open each list of
 * tickets, with the number of tickets waiting.
 */
@HiltViewModel
class SupportMenuViewModel @Inject constructor(
    sessionManager: SessionManager,
    private val pendingCounts: PendingCounts,
) : ViewModel() {

    val state: StateFlow<SupportMenuUiState> = combine(sessionManager.state, pendingCounts.summary, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(sessionManager.state.value, pendingCounts.summary.value))

    /** Reads the badges again; the screen calls it whenever the menu shows. */
    fun refresh() {
        viewModelScope.launch { pendingCounts.refresh() }
    }

    private fun describe(session: SessionState, counts: DashboardSummary?) =
        SupportMenuUiState(SupportMenuLine.of(SupportViewer.of(session), counts))
}

/** The filter of a ticket list. */
data class SupportFilter(val reviewStatus: SupportTicketReviewStatus? = null, val status: SupportTicketStatus? = null) {
    val isApplied: Boolean
        get() = reviewStatus != null || status != null
}

/** What a card of the list offers for one ticket. */
data class SupportCardRights(
    val canOpenChat: Boolean,
    val canSend: Boolean,
    val canClose: Boolean,
    val canApprove: Boolean,
    val showsHistory: Boolean,
)

/** The history sheet of one ticket. */
data class SupportHistorySheet(val ticket: SupportTicket, val entries: List<SupportHistoryEntry>? = null)

/**
 * @property filterDraft the filter sheet while it is open.
 */
data class SupportListUiState(
    val spec: SupportListSpec,
    val list: PagedList<SupportTicket> = PagedList(),
    val filter: SupportFilter = SupportFilter(),
    val filterDraft: SupportFilter? = null,
    val history: SupportHistorySheet? = null,
    val isExporting: Boolean = false,
    val zone: ZoneId = ZoneId.systemDefault(),
) {
    val viewer: SupportViewer
        get() = spec.viewer

    val canExport: Boolean
        get() = viewer.canExport && list.items.isNotEmpty()

    fun rightsOf(ticket: SupportTicket) = SupportCardRights(
        canOpenChat = viewer.canOpenChat(ticket),
        canSend = viewer.canSend(ticket),
        canClose = viewer.canClose(ticket),
        canApprove = viewer.canApprove(ticket),
        showsHistory = viewer.seesHistory,
    )
}

sealed interface SupportListEvent {
    data object OpenForm : SupportListEvent

    data class OpenConversation(val ticket: SupportTicket, val canSend: Boolean, val canClose: Boolean) : SupportListEvent

    data class OpenAssign(val ticketId: String) : SupportListEvent
}

/**
 * A list of support tickets: a guard's own, a site supervisor's own or assigned, the company's
 * own to the platform, and the company's lists of its employees' and sites' tickets. Searched,
 * filtered by status (and by review status on the company's managed lists) and exported.
 */
@HiltViewModel(assistedFactory = SupportTicketListViewModel.Factory::class)
class SupportTicketListViewModel @AssistedInject constructor(
    @Assisted private val args: SupportListArgs,
    private val repository: SupportTicketRepository,
    private val updates: SupportTicketUpdates,
    private val pendingCounts: PendingCounts,
    private val sessionManager: SessionManager,
    private val time: TimeSource,
    private val messenger: AppMessenger,
    private val files: ExportFileStore,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(args: SupportListArgs): SupportTicketListViewModel
    }

    val search = TextFieldState()

    // Each list of tickets (own, assigned, by creator) keeps its own filter; a list opened from a
    // count starts on the tickets that wait.
    private val remembered = sessionManager.filterMemory.forList(
        SupportTicketListViewModel::class,
        SupportFilter(),
        context = args.copy(pending = false).toString(),
        isUsed = !args.pending,
    )

    private val local = MutableStateFlow(
        Local(filter = if (args.pending) SupportFilter(status = SupportTicketStatus.PENDING) else remembered.initial),
    )

    private val pager = Pager(PAGE_SIZE) { page, pageSize -> repository.tickets(page, pageSize, query()) }

    private val eventChannel = Channel<SupportListEvent>(Channel.BUFFERED)

    val events: Flow<SupportListEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<SupportListUiState> = combine(pager.state, sessionManager.state, local, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(pager.state.value, sessionManager.state.value, local.value))

    init {
        viewModelScope.launch {
            sessionManager.state.map { !specOf(it).accessDenied }.distinctUntilChanged().collect { allowed -> if (allowed) refresh() }
        }
        viewModelScope.launch { search.onSearchSettled { refresh() } }
        // A ticket created, approved or assigned on another screen shows here at once.
        viewModelScope.launch { updates.version.drop(1).collect { refresh() } }
        // A conversation or a push changed a ticket's status.
        viewModelScope.launch {
            updates.statusChanges.collect { change ->
                pager.edit { rows -> rows.map { if (it.ticketId == change.ticketId) it.copy(status = change.status) else it } }
            }
        }
    }

    private fun specOf(session: SessionState) = SupportListSpec(SupportViewer.of(session), args)

    private fun query() = SupportTicketQuery(
        args = args,
        search = search.text.toString().trim().takeIf { it.isNotEmpty() },
        status = local.value.filter.status?.value,
        reviewStatus = local.value.filter.reviewStatus?.value,
    )

    private fun describe(list: PagedList<SupportTicket>, session: SessionState, local: Local) = SupportListUiState(
        spec = specOf(session),
        list = list,
        filter = local.filter,
        filterDraft = local.draft,
        history = local.history,
        isExporting = local.isExporting,
        zone = CompanyTime.zoneOf(session.user),
    )

    fun refresh() {
        if (state.value.spec.accessDenied) return
        viewModelScope.launch { pager.refresh() }
    }

    fun loadMore() {
        viewModelScope.launch { pager.loadMore() }
    }

    fun retry() {
        viewModelScope.launch { pager.retry() }
    }

    fun add() {
        if (state.value.spec.canCreate) eventChannel.trySend(SupportListEvent.OpenForm)
    }

    /** Opens the ticket's conversation, when the viewer may see it. */
    fun open(ticket: SupportTicket) {
        val rights = state.value.rightsOf(ticket)
        if (!rights.canOpenChat || ticket.ticketId.isNullOrEmpty()) return
        updates.remember(ticket)
        eventChannel.trySend(SupportListEvent.OpenConversation(ticket, rights.canSend, rights.canClose))
    }

    fun approve(ticket: SupportTicket) {
        val id = ticket.ticketId ?: return
        if (!state.value.rightsOf(ticket).canApprove) return
        updates.remember(ticket)
        eventChannel.trySend(SupportListEvent.OpenAssign(id))
    }

    // History

    fun showHistory(ticket: SupportTicket) {
        val id = ticket.ticketId ?: return
        if (!state.value.viewer.seesHistory) return
        local.update { it.copy(history = SupportHistorySheet(ticket)) }
        viewModelScope.launch {
            val entries = try {
                repository.history(id)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
                emptyList()
            }
            local.update { now -> if (now.history?.ticket?.ticketId == id) now.copy(history = SupportHistorySheet(ticket, entries)) else now }
        }
    }

    fun dismissHistory() = local.update { it.copy(history = null) }

    // Export

    fun export(format: ExportFormat) {
        if (!state.value.canExport || local.value.isExporting) return
        val query = query()
        local.update { it.copy(isExporting = true) }
        viewModelScope.launch {
            try {
                saveExport(files, messenger, time, EXPORT_PREFIX, format) { repository.export(query, format) }
            } finally {
                local.update { it.copy(isExporting = false) }
            }
        }
    }

    // Filter

    fun openFilter() = local.update { it.copy(draft = it.filter) }

    fun dismissFilter() = local.update { it.copy(draft = null) }

    fun chooseStatus(status: SupportTicketStatus?) = local.update { it.copy(draft = it.draft?.copy(status = status)) }

    fun chooseReviewStatus(review: SupportTicketReviewStatus?) = local.update { it.copy(draft = it.draft?.copy(reviewStatus = review)) }

    fun applyFilter() {
        val draft = local.value.draft ?: return
        val shown = if (state.value.spec.showsReviewStatus) draft else draft.copy(reviewStatus = null)
        local.update { it.copy(filter = shown, draft = null) }
        remembered.keep(shown)
        refresh()
    }

    /** "Clear" drops the filter, as in the Flutter sheet; the search stays. */
    fun clearFilter() {
        local.update { it.copy(filter = SupportFilter(), draft = null) }
        remembered.keep(SupportFilter())
        refresh()
    }

    /** "Clear" on a list that nothing matches: the filter and the search come out, and the list loads once. */
    fun clearFilterAndSearch() {
        local.update { it.copy(filter = SupportFilter(), draft = null) }
        remembered.keep(SupportFilter())
        if (search.text.isNotEmpty()) search.clearText() else refresh()
    }

    private data class Local(
        val filter: SupportFilter = SupportFilter(),
        val draft: SupportFilter? = null,
        val history: SupportHistorySheet? = null,
        val isExporting: Boolean = false,
    )

    private companion object {
        // The Flutter list asks for ten tickets a page.
        const val PAGE_SIZE = 10

        // The Flutter app's name for the file.
        const val EXPORT_PREFIX = "support-tickets"
    }
}
