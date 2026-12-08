package solutions.maham.feature.deliveries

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
import solutions.maham.R
import solutions.maham.core.delivery.DeliveryFilter
import solutions.maham.core.delivery.DeliveryListQuery
import solutions.maham.core.delivery.DeliveryRecords
import solutions.maham.core.delivery.DeliveryRights
import solutions.maham.core.delivery.DeliveryStatus
import solutions.maham.core.model.Delivery
import solutions.maham.core.model.DeliveryType
import solutions.maham.core.model.SiteOption
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.repository.DeliveryRepository
import solutions.maham.core.repository.LookupRepository
import solutions.maham.core.repository.UploadRepository
import solutions.maham.core.repository.uploadDeliveryFiles
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.designsystem.component.onSearchSettled
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText

/**
 * The filter sheet of the delivery list while it is open.
 *
 * @property showsSite for the company, its roles and a site supervisor.
 */
data class DeliveryFilterSheet(
    val draft: DeliveryFilter,
    val types: List<DeliveryType>,
    val sites: List<SiteOption>,
    val showsSite: Boolean,
    val earliestDay: LocalDate,
    val latestDay: LocalDate,
    val canClear: Boolean,
)

data class DeliveryListUiState(
    val rights: DeliveryRights = DeliveryRights(canView = false, canOpenDetails = false, createMode = null, showsSiteFilter = false, showsSiteOnCard = true),
    val list: PagedList<Delivery> = PagedList(),
    val filter: DeliveryFilter = DeliveryFilter(),
    val filterSheet: DeliveryFilterSheet? = null,
    val proof: DeliveryProofSheet? = null,
    val zone: ZoneId = ZoneId.systemDefault(),
)

sealed interface DeliveryListEvent {
    data class OpenDetails(val deliveryId: String) : DeliveryListEvent
}

/**
 * "Delivery": the deliveries of the caller's sites, searched by comment and narrowed by state,
 * type, site and days. A guard reports parcels that arrived; the site expects parcels.
 */
@HiltViewModel
class DeliveryListViewModel @Inject constructor(
    private val repository: DeliveryRepository,
    private val lookups: LookupRepository,
    private val uploads: UploadRepository,
    private val records: DeliveryRecords,
    private val sessionManager: SessionManager,
    private val time: TimeSource,
    private val messenger: AppMessenger,
) : ViewModel() {

    val search = TextFieldState()

    private val remembered = sessionManager.filterMemory.forList(DeliveryListViewModel::class, DeliveryFilter())

    private val local = MutableStateFlow(Local(filter = remembered.initial))

    private val pager = Pager { page, pageSize -> repository.deliveries(page, pageSize, query()) }

    /** The report and expect form. */
    val proofForm = DeliveryProofForm(viewModelScope, repository, messenger, time) { state.value.zone }

    private val eventChannel = Channel<DeliveryListEvent>(Channel.BUFFERED)

    val events: Flow<DeliveryListEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<DeliveryListUiState> = combine(pager.state, sessionManager.state, local, proofForm.sheet, ::describe)
        .stateIn(
            viewModelScope,
            SharingStarted.Eagerly,
            describe(pager.state.value, sessionManager.state.value, local.value, proofForm.sheet.value),
        )

    init {
        viewModelScope.launch {
            sessionManager.state.map { rightsOf(it).canView }.distinctUntilChanged().collect { allowed -> if (allowed) refresh() }
        }
        viewModelScope.launch { search.onSearchSettled { if (state.value.rights.canView) pager.refresh() } }
        // A step taken on the details shows here once the user is back.
        viewModelScope.launch { records.version.drop(1).collect { refresh() } }
    }

    private fun rightsOf(session: SessionState) = DeliveryRights.of(Access.of(session))

    private fun query() = DeliveryListQuery(search = search.text.toString().trim().takeIf { it.isNotEmpty() }, filter = local.value.filter)

    private fun describe(list: PagedList<Delivery>, session: SessionState, local: Local, proof: DeliveryProofSheet?): DeliveryListUiState {
        val rights = rightsOf(session)
        val today = LocalDate.now()
        return DeliveryListUiState(
            rights = rights,
            list = list,
            filter = local.filter,
            filterSheet = local.draft?.let { draft ->
                DeliveryFilterSheet(
                    draft = draft,
                    types = local.types,
                    sites = if (rights.showsSiteFilter) local.sites else emptyList(),
                    showsSite = rights.showsSiteFilter,
                    earliestDay = LocalDate.of(today.year - DeliveryFilter.YEARS_BACK.toInt(), 1, 1),
                    latestDay = LocalDate.of(today.year + DeliveryFilter.YEARS_AHEAD.toInt(), 1, 1),
                    canClear = local.filter.isApplied,
                )
            },
            proof = proof,
            zone = CompanyTime.zoneOf(session.user),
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

    /** A company role without `delivery_view` sees the list only. */
    fun open(delivery: Delivery) {
        if (!state.value.rights.canOpenDetails) return
        records.remember(delivery)
        eventChannel.trySend(DeliveryListEvent.OpenDetails(delivery.id))
    }

    // Report or expect

    fun create() {
        val mode = state.value.rights.createMode ?: return
        proofForm.open(mode)
    }

    fun saveProof() = proofForm.submit { draft ->
        val type = draft.type ?: return@submit
        val documents = uploads.uploadDeliveryFiles(draft.files)
        repository.create(type.id, draft.comment, draft.expectedAt(state.value.zone), documents)
        messenger.showSuccess(uiText(R.string.delivery_saved))
        refresh()
    }

    // Filter

    /** Opens the sheet; the types and sites it offers are loaded the first time. */
    fun openFilter() {
        local.update { it.copy(draft = it.filter) }
        if (local.value.optionsLoaded) return
        local.update { it.copy(optionsLoaded = true) }
        val showsSite = state.value.rights.showsSiteFilter
        viewModelScope.launch {
            quietly { repository.activeTypes() }?.let { types -> local.update { it.copy(types = types) } }
            if (showsSite) quietly { lookups.sites() }?.let { sites -> local.update { it.copy(sites = sites) } }
        }
    }

    // The Flutter sheet opens with whatever could be read.
    private suspend fun <T> quietly(call: suspend () -> T): T? = try {
        call()
    } catch (cancelled: CancellationException) {
        throw cancelled
    } catch (_: Exception) {
        null
    }

    fun dismissFilter() = local.update { it.copy(draft = null) }

    fun chooseStatus(status: DeliveryStatus?) = editDraft { it.copy(status = status) }

    fun chooseType(type: DeliveryType?) = editDraft { it.copy(type = type) }

    fun chooseSite(site: SiteOption?) = editDraft { it.copy(site = site) }

    fun chooseFromDate(date: LocalDate?) = editDraft { it.withFromDate(date) }

    fun chooseToDate(date: LocalDate?) = editDraft { it.withToDate(date) }

    fun applyFilter() {
        val draft = local.value.draft ?: return
        local.update { it.copy(filter = draft, draft = null) }
        remembered.keep(draft)
        refresh()
    }

    fun clearFilter() {
        local.update { it.copy(filter = DeliveryFilter(), draft = null) }
        remembered.keep(DeliveryFilter())
        refresh()
    }

    /** "Clear" on a list that nothing matches: the filter and the search come out, and the list loads once. */
    fun clearFilterAndSearch() {
        local.update { it.copy(filter = DeliveryFilter(), draft = null) }
        remembered.keep(DeliveryFilter())
        if (search.text.isNotEmpty()) search.clearText() else refresh()
    }

    private fun editDraft(change: (DeliveryFilter) -> DeliveryFilter) = local.update { it.copy(draft = it.draft?.let(change)) }

    private data class Local(
        val filter: DeliveryFilter = DeliveryFilter(),
        val draft: DeliveryFilter? = null,
        val types: List<DeliveryType> = emptyList(),
        val sites: List<SiteOption> = emptyList(),
        val optionsLoaded: Boolean = false,
    )
}
