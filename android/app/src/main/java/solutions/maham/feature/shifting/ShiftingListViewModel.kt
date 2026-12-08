package solutions.maham.feature.shifting

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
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
import solutions.maham.core.employee.EmployeeSite
import solutions.maham.core.model.ACTIVE_STATUS
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.ActiveStatusFilter
import solutions.maham.core.model.INACTIVE_STATUS
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.repository.EmployeeRepository
import solutions.maham.core.repository.ShiftingRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.shifting.Shifting
import solutions.maham.core.shifting.ShiftingAction
import solutions.maham.core.shifting.ShiftingChanges
import solutions.maham.core.shifting.ShiftingQuery
import solutions.maham.core.shifting.ShiftingRules
import solutions.maham.designsystem.component.onSearchSettled
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText

/** The applied filters of the shift list. */
data class ShiftingFilters(val status: ActiveStatusFilter = ActiveStatusFilter.ALL, val siteId: String? = null)

/** The page of the filter sheet in front. */
enum class ShiftingFilterPage { FORM, SITE }

/**
 * The open filter sheet: a copy of the filters with the sites to choose from.
 *
 * @property loading the sites are being read; they are read once, when the sheet first opens.
 */
data class ShiftingFilterSheet(
    val draft: ShiftingFilters,
    val showsSiteFilter: Boolean,
    val canClear: Boolean,
    val sites: List<EmployeeSite> = emptyList(),
    val loading: Boolean = false,
    val page: ShiftingFilterPage = ShiftingFilterPage.FORM,
) {
    val siteLabel: String?
        get() = draft.siteId?.let { id -> sites.firstOrNull { it.id == id }?.label?.ifEmpty { null } }
}

/** A question the list asks before it switches or deletes a shift. */
data class ShiftingQuestion(val action: ShiftingAction, val shifting: Shifting)

sealed interface ShiftingListEvent {
    /** The form, for a new shift or for [shifting]. */
    data class OpenForm(val shifting: Shifting?) : ShiftingListEvent
}

/**
 * @property access what the role may do; the buttons of a card follow from it and the shift.
 * @property siteName the site the list is fixed to, when opened from a site.
 */
data class ShiftingListUiState(
    val canView: Boolean = false,
    val canAdd: Boolean = false,
    val access: Access = Access.of(SessionState.SignedOut),
    val list: PagedList<Shifting> = PagedList(),
    val filters: ShiftingFilters = ShiftingFilters(),
    val initialSiteId: String? = null,
    val siteName: String? = null,
    val filterSheet: ShiftingFilterSheet? = null,
    val question: ShiftingQuestion? = null,
    val busyShiftingId: String? = null,
) {
    val isFilterApplied: Boolean
        get() = filters.status != ActiveStatusFilter.ALL || filters.siteId != initialSiteId

    fun actions(shifting: Shifting): List<ShiftingAction> = ShiftingRules.actions(access, shifting)
}

/**
 * "Shifting List" (Flutter `ShiftingListView`): the company's shifts, or one site's, searched
 * and filtered by status and site, with the actions the role may take on each. The bottom bar's
 * "Shifting" tab of the company's accounts; a site supervisor reads their sites' shifts.
 */
@HiltViewModel(assistedFactory = ShiftingListViewModel.Factory::class)
class ShiftingListViewModel @AssistedInject constructor(
    @Assisted("siteId") private val initialSiteId: String?,
    @Assisted("siteName") private val initialSiteName: String?,
    private val repository: ShiftingRepository,
    private val employees: EmployeeRepository,
    private val changes: ShiftingChanges,
    private val sessionManager: SessionManager,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(@Assisted("siteId") siteId: String?, @Assisted("siteName") siteName: String?): ShiftingListViewModel
    }

    val search = TextFieldState()

    // A list opened for one site starts on that site; the general list on the filter used last.
    private val remembered = sessionManager.filterMemory.forList(
        ShiftingListViewModel::class,
        ShiftingFilters(siteId = initialSiteId),
        isUsed = initialSiteId.isNullOrEmpty(),
    )

    private val local = MutableStateFlow(Local(filters = remembered.initial))

    private val eventChannel = Channel<ShiftingListEvent>(Channel.BUFFERED)

    val events: Flow<ShiftingListEvent> = eventChannel.receiveAsFlow()

    // The sites of the filter, read once.
    private var sites: List<EmployeeSite>? = null

    private val pager = Pager { page, pageSize ->
        repository.shiftings(page, pageSize, query())
    }

    val state: StateFlow<ShiftingListUiState> = combine(pager.state, sessionManager.state, local, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(pager.state.value, sessionManager.state.value, local.value))

    init {
        viewModelScope.launch {
            sessionManager.state.map { Access.of(it).allows(ShiftingRules.LIST) }.distinctUntilChanged().collect { allowed ->
                if (allowed) pager.refresh()
            }
        }
        viewModelScope.launch { search.onSearchSettled { if (state.value.canView) pager.refresh() } }
        // A shift saved on the form shows when the list comes back.
        viewModelScope.launch { changes.version.drop(1).collect { refresh() } }
    }

    private fun isSupervisor(): Boolean = sessionManager.state.value.user?.accountType == AccountType.SITE_SUPERVISOR

    /** A site supervisor's list is always their sites'; the server takes no site from them. */
    private fun query(): ShiftingQuery {
        // The Flutter list trims and lower-cases what is typed.
        val text = search.text.toString().trim().lowercase().takeIf { it.isNotEmpty() }
        val filters = local.value.filters
        return ShiftingQuery(search = text, isActive = filters.status.isActive, siteId = if (isSupervisor()) null else filters.siteId)
    }

    private fun describe(list: PagedList<Shifting>, session: SessionState, local: Local): ShiftingListUiState {
        val access = Access.of(session)
        return ShiftingListUiState(
            canView = access.allows(ShiftingRules.LIST),
            canAdd = access.allows(ShiftingRules.ADD),
            access = access,
            list = list,
            filters = local.filters,
            initialSiteId = initialSiteId,
            siteName = initialSiteName,
            filterSheet = local.filterSheet,
            question = local.question,
            busyShiftingId = local.busyShiftingId,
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

    // Filter

    fun openFilter() {
        val current = state.value
        if (!current.canView) return
        val showsSites = initialSiteId == null && sessionManager.state.value.user?.accountType?.showsSiteFilterInLists == true
        val known = sites
        local.update {
            it.copy(
                filterSheet = ShiftingFilterSheet(
                    draft = it.filters,
                    showsSiteFilter = showsSites,
                    canClear = current.isFilterApplied,
                    sites = known.orEmpty(),
                    loading = showsSites && known == null,
                ),
            )
        }
        if (showsSites && known == null) {
            viewModelScope.launch {
                val loaded = try {
                    employees.sites()
                } catch (cancelled: CancellationException) {
                    throw cancelled
                } catch (_: Exception) {
                    // The filter still offers the status; the sites are read again next time.
                    null
                }
                sites = loaded
                local.update { state -> state.copy(filterSheet = state.filterSheet?.copy(sites = loaded.orEmpty(), loading = false)) }
            }
        }
    }

    fun showFilterPage(page: ShiftingFilterPage) = local.update { it.copy(filterSheet = it.filterSheet?.copy(page = page)) }

    fun chooseStatus(status: ActiveStatusFilter) = updateDraft { it.copy(status = status) }

    fun chooseSite(site: EmployeeSite?) {
        updateDraft { it.copy(siteId = site?.id) }
        showFilterPage(ShiftingFilterPage.FORM)
    }

    private fun updateDraft(change: (ShiftingFilters) -> ShiftingFilters) =
        local.update { it.copy(filterSheet = it.filterSheet?.let { sheet -> sheet.copy(draft = change(sheet.draft)) }) }

    fun dismissFilter() = local.update { it.copy(filterSheet = null) }

    fun applyFilter() {
        val sheet = local.value.filterSheet ?: return
        val chosen = if (sheet.showsSiteFilter) sheet.draft else sheet.draft.copy(siteId = initialSiteId)
        local.update { it.copy(filters = chosen, filterSheet = null) }
        remembered.keep(local.value.filters)
        refresh()
    }

    fun clearFilter() {
        local.update { it.copy(filters = ShiftingFilters(siteId = initialSiteId), filterSheet = null) }
        remembered.keep(local.value.filters)
        refresh()
    }

    /** "Clear" on a list that nothing matches: the filter and the search come out, and the list loads once. */
    fun clearFilterAndSearch() {
        local.update { it.copy(filters = ShiftingFilters(siteId = initialSiteId), filterSheet = null) }
        remembered.keep(local.value.filters)
        if (search.text.isNotEmpty()) search.clearText() else refresh()
    }

    // Opening

    fun add() {
        if (state.value.canAdd) eventChannel.trySend(ShiftingListEvent.OpenForm(null))
    }

    /** A button of a card: editing opens the form; the switch and delete ask first. */
    fun act(shifting: Shifting, action: ShiftingAction) {
        if (shifting.id.isNullOrEmpty() || action !in state.value.actions(shifting) || local.value.busyShiftingId != null) return
        when (action) {
            ShiftingAction.EDIT -> eventChannel.trySend(ShiftingListEvent.OpenForm(shifting))
            ShiftingAction.TOGGLE_STATUS, ShiftingAction.DELETE -> local.update { it.copy(question = ShiftingQuestion(action, shifting)) }
        }
    }

    fun dismissQuestion() {
        if (local.value.busyShiftingId == null) local.update { it.copy(question = null) }
    }

    fun confirmQuestion() {
        val question = local.value.question ?: return
        val shifting = question.shifting
        val id = shifting.id ?: return
        if (local.value.busyShiftingId != null) return
        local.update { it.copy(busyShiftingId = id) }
        viewModelScope.launch {
            try {
                when (question.action) {
                    ShiftingAction.TOGGLE_STATUS -> {
                        repository.toggleStatus(id)
                        val flipped = if (shifting.isActiveShift) INACTIVE_STATUS else ACTIVE_STATUS
                        pager.edit { rows -> rows.map { if (it.id == id) it.copy(isActive = flipped) else it } }
                    }
                    ShiftingAction.DELETE -> {
                        repository.delete(id)
                        pager.edit { rows -> rows.filterNot { it.id == id } }
                        messenger.showSuccess(uiText(R.string.shift_deleted_successfully))
                    }
                    ShiftingAction.EDIT -> Unit
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(busyShiftingId = null, question = null) }
            }
        }
    }

    private data class Local(
        val filters: ShiftingFilters,
        val filterSheet: ShiftingFilterSheet? = null,
        val question: ShiftingQuestion? = null,
        val busyShiftingId: String? = null,
    )
}
