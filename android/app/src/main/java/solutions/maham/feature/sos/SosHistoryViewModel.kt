package solutions.maham.feature.sos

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
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.export.ExportFileStore
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.SosHistoryEntry
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.repository.SosRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.sos.SosDay
import solutions.maham.core.sos.SosHistoryFilter
import solutions.maham.core.sos.SosRules
import solutions.maham.core.sos.dayHeadings
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.core.time.dayAt
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.message.saveExport
import solutions.maham.designsystem.text.uiText

/**
 * One alert of the history.
 *
 * @property heading the day heading shown above it; set on the first alert of each day.
 * @property isMine the alert was raised by the signed-in user, whose name is then left out.
 */
data class SosHistoryRow(val alert: SosHistoryEntry, val heading: SosDay?, val isMine: Boolean)

/** The filter sheet while it is open. */
data class SosHistoryFilterSheet(val draft: SosHistoryFilter, val earliestDay: LocalDate, val today: LocalDate, val canClear: Boolean)

/** @property canView false for a company role without `sos_list`. */
data class SosHistoryUiState(
    val canView: Boolean = true,
    val list: PagedList<SosHistoryRow> = PagedList(),
    val filter: SosHistoryFilter = SosHistoryFilter(),
    val filterSheet: SosHistoryFilterSheet? = null,
    val isExporting: Boolean = false,
    val zone: ZoneId = ZoneId.systemDefault(),
)

sealed interface SosHistoryEvent {
    data class OpenAlert(val sosId: String) : SosHistoryEvent
}

/**
 * "SOS history": the alerts the account may see, newest first under day headings, narrowed to
 * a range of days and exported as narrowed. The server decides the scope: the company and its
 * roles see every alert of the company, a site supervisor those of their sites, a guard their
 * own and those of their site.
 */
@HiltViewModel
class SosHistoryViewModel @Inject constructor(
    private val repository: SosRepository,
    private val sessionManager: SessionManager,
    private val time: TimeSource,
    private val mediaUrls: MediaUrls,
    private val messenger: AppMessenger,
    private val files: ExportFileStore,
) : ViewModel() {

    private val remembered = sessionManager.filterMemory.forList(SosHistoryViewModel::class, SosHistoryFilter())

    private val local = MutableStateFlow(Local(filter = remembered.initial))

    private val pager = Pager { page, pageSize -> repository.history(page, pageSize, local.value.filter) }

    private val eventChannel = Channel<SosHistoryEvent>(Channel.BUFFERED)

    val events: Flow<SosHistoryEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<SosHistoryUiState> = combine(pager.state, sessionManager.state, local, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(pager.state.value, sessionManager.state.value, local.value))

    private var resumedOnce = false

    init {
        viewModelScope.launch {
            sessionManager.state.map { SosRules.canView(Access.of(it)) }.distinctUntilChanged().collect { allowed -> if (allowed) refresh() }
        }
    }

    private fun describe(list: PagedList<SosHistoryEntry>, session: SessionState, local: Local): SosHistoryUiState {
        val user = session.user
        val zone = CompanyTime.zoneOf(user)
        val today = time.now().dayAt(zone)
        val headings = list.items.dayHeadings(today, zone)
        val rows = list.items.mapIndexed { index, alert ->
            SosHistoryRow(alert, headings[index], isMine = user?.id != null && alert.sender?.id == user.id)
        }
        return SosHistoryUiState(
            canView = SosRules.canView(Access.of(session)),
            list = PagedList(rows, list.phase, list.error, list.endReached),
            filter = local.filter,
            filterSheet = local.draft?.let { draft ->
                SosHistoryFilterSheet(draft, SosHistoryFilter.earliestDay(today), today, canClear = local.filter.isApplied)
            },
            isExporting = local.isExporting,
            zone = zone,
        )
    }

    fun refresh() {
        if (!state.value.canView) return
        viewModelScope.launch { pager.refresh() }
    }

    /**
     * The screen is in front again. Back from an alert the list is loaded again, as the Flutter
     * list does quietly; the first time it was just loaded.
     */
    fun onResumed() {
        if (resumedOnce) refresh()
        resumedOnce = true
    }

    fun loadMore() {
        viewModelScope.launch { pager.loadMore() }
    }

    fun retry() {
        viewModelScope.launch { pager.retry() }
    }

    fun imageUrl(path: String?): String? = mediaUrls.url(path?.trim())

    fun open(alert: SosHistoryEntry) {
        val id = alert.id?.trim()
        if (id.isNullOrEmpty()) {
            messenger.show(uiText(R.string.unknown_error_description), MessageKind.ERROR)
            return
        }
        eventChannel.trySend(SosHistoryEvent.OpenAlert(id))
    }

    fun export(format: ExportFormat) {
        if (!state.value.canView || local.value.isExporting) return
        val filter = local.value.filter
        local.update { it.copy(isExporting = true) }
        viewModelScope.launch {
            try {
                saveExport(files, messenger, time, EXPORT_PREFIX, format) { repository.exportHistory(filter, format) }
            } finally {
                local.update { it.copy(isExporting = false) }
            }
        }
    }

    // Filter

    fun openFilter() = local.update { it.copy(draft = it.filter) }

    fun dismissFilter() = local.update { it.copy(draft = null) }

    fun chooseFromDate(date: LocalDate?) = local.update { it.copy(draft = it.draft?.withFromDate(date)) }

    fun chooseToDate(date: LocalDate?) = local.update { it.copy(draft = it.draft?.withToDate(date)) }

    fun applyFilter() {
        val draft = local.value.draft ?: return
        local.update { it.copy(filter = draft, draft = null) }
        remembered.keep(local.value.filter)
        refresh()
    }

    fun clearFilter() {
        local.update { it.copy(filter = SosHistoryFilter(), draft = null) }
        remembered.keep(local.value.filter)
        refresh()
    }

    private data class Local(
        val filter: SosHistoryFilter = SosHistoryFilter(),
        val draft: SosHistoryFilter? = null,
        val isExporting: Boolean = false,
    )

    private companion object {
        // The Flutter app's name for the file.
        const val EXPORT_PREFIX = "sos-history"
    }
}
