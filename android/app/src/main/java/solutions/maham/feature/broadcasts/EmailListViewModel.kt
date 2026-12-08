package solutions.maham.feature.broadcasts

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import java.time.LocalDate
import java.time.ZoneId
import javax.inject.Inject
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
import solutions.maham.core.broadcast.BroadcastRules
import solutions.maham.core.broadcast.BroadcastTarget
import solutions.maham.core.broadcast.EmailChanges
import solutions.maham.core.broadcast.SentEmail
import solutions.maham.core.broadcast.SentEmailFilter
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.repository.BroadcastRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.core.time.dayAt
import solutions.maham.designsystem.component.onSearchSettled
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.reportFileUnavailable

sealed interface EmailListEvent {
    data object OpenForm : EmailListEvent
}

/**
 * The filter sheet while the user is still choosing; nothing reaches the list until "Apply".
 *
 * @property earliestDay the first day the date fields offer; [latestDay] the last, today on the company's clock.
 */
data class EmailFilterSheet(val draft: SentEmailFilter, val earliestDay: LocalDate, val latestDay: LocalDate, val canClear: Boolean)

/**
 * @property zone the company's zone, in which each email's time is shown.
 * @property shown the email whose details are open.
 */
data class EmailListUiState(
    val canView: Boolean = false,
    val canSend: Boolean = false,
    val zone: ZoneId = ZoneId.systemDefault(),
    val list: PagedList<SentEmail> = PagedList(),
    val filter: SentEmailFilter = SentEmailFilter(),
    val filterSheet: EmailFilterSheet? = null,
    val shown: SentEmail? = null,
)

/**
 * "Send Email" under Settings (Flutter `SendEmailListView`): the emails the company sent, newest
 * first, searched by text and narrowed by audience and days. Each card opens its details.
 */
@HiltViewModel
class EmailListViewModel @Inject constructor(
    private val repository: BroadcastRepository,
    private val changes: EmailChanges,
    private val sessionManager: SessionManager,
    private val messenger: AppMessenger,
    private val mediaUrls: MediaUrls,
    private val time: TimeSource,
) : ViewModel() {

    val search = TextFieldState()

    private val remembered = sessionManager.filterMemory.forList(EmailListViewModel::class, SentEmailFilter())

    private val local = MutableStateFlow(Local(filter = remembered.initial))

    private val eventChannel = Channel<EmailListEvent>(Channel.BUFFERED)

    val events: Flow<EmailListEvent> = eventChannel.receiveAsFlow()

    private val pager = Pager { page, pageSize -> repository.emails(page, pageSize, local.value.filter.query(search.text.toString())) }

    val state: StateFlow<EmailListUiState> =
        combine(pager.state, sessionManager.state, local, ::describe)
            .stateIn(viewModelScope, SharingStarted.Eagerly, describe(pager.state.value, sessionManager.state.value, local.value))

    init {
        viewModelScope.launch {
            sessionManager.state.map { Access.of(it).allows(BroadcastRules.EMAIL_LIST) }.distinctUntilChanged().collect { allowed ->
                if (allowed) pager.refresh()
            }
        }
        viewModelScope.launch { search.onSearchSettled { if (state.value.canView) pager.refresh() } }
        // An email sent on the form shows when the list comes back.
        viewModelScope.launch { changes.version.drop(1).collect { refresh() } }
    }

    private fun describe(list: PagedList<SentEmail>, session: SessionState, local: Local): EmailListUiState {
        val access = Access.of(session)
        val zone = CompanyTime.zoneOf(session.user)
        return EmailListUiState(
            canView = access.allows(BroadcastRules.EMAIL_LIST),
            canSend = access.allows(BroadcastRules.EMAIL_SEND),
            zone = zone,
            list = list,
            filter = local.filter,
            filterSheet = local.draft?.let { draft ->
                val today = time.now().dayAt(zone)
                EmailFilterSheet(
                    draft = draft,
                    earliestDay = LocalDate.of(today.year - SentEmailFilter.YEARS_BACK.toInt(), 1, 1),
                    latestDay = today,
                    canClear = local.filter.isApplied,
                )
            },
            shown = local.shown,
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

    fun add() {
        if (state.value.canSend) eventChannel.trySend(EmailListEvent.OpenForm)
    }

    fun showDetails(email: SentEmail) = local.update { it.copy(shown = email) }

    fun dismissDetails() = local.update { it.copy(shown = null) }

    /** The address of a file that went with an email. */
    fun fileUrl(path: String?): String? = mediaUrls.fileUrl(path)

    fun fileUnavailable() = messenger.reportFileUnavailable()

    // Filter

    fun openFilter() = local.update { it.copy(draft = it.filter) }

    fun dismissFilter() = local.update { it.copy(draft = null) }

    fun chooseTarget(target: BroadcastTarget?) = editDraft { it.copy(target = target) }

    fun chooseFromDate(date: LocalDate?) = editDraft { it.withFromDate(date) }

    fun chooseToDate(date: LocalDate?) = editDraft { it.withToDate(date) }

    fun applyFilter() {
        val draft = local.value.draft ?: return
        local.update { it.copy(filter = draft, draft = null) }
        remembered.keep(local.value.filter)
        refresh()
    }

    fun clearFilter() {
        local.update { it.copy(filter = SentEmailFilter(), draft = null) }
        remembered.keep(local.value.filter)
        refresh()
    }

    /** "Clear" on a list that nothing matches: the filter and the search come out, and the list loads once. */
    fun clearFilterAndSearch() {
        local.update { it.copy(filter = SentEmailFilter(), draft = null) }
        remembered.keep(local.value.filter)
        if (search.text.isNotEmpty()) search.clearText() else refresh()
    }

    private fun editDraft(change: (SentEmailFilter) -> SentEmailFilter) = local.update { it.copy(draft = it.draft?.let(change)) }

    private data class Local(
        val filter: SentEmailFilter = SentEmailFilter(),
        val draft: SentEmailFilter? = null,
        val shown: SentEmail? = null,
    )
}
