package solutions.maham.feature.assets

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import java.time.ZoneId
import javax.inject.Inject
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.async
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
import solutions.maham.core.asset.ASSET_ACTIVE
import solutions.maham.core.asset.ASSET_INACTIVE
import solutions.maham.core.asset.AssetAction
import solutions.maham.core.asset.AssetCondition
import solutions.maham.core.asset.AssetFilter
import solutions.maham.core.asset.AssetListQuery
import solutions.maham.core.asset.AssetRecords
import solutions.maham.core.asset.AssetRights
import solutions.maham.core.asset.AssetStatus
import solutions.maham.core.asset.isActiveAsset
import solutions.maham.core.model.Asset
import solutions.maham.core.model.AssetCategory
import solutions.maham.core.model.SiteOption
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.repository.AssetRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.time.CompanyTime
import solutions.maham.designsystem.component.onSearchSettled
import solutions.maham.designsystem.message.AppMessenger

/** Which page of the filter sheet is shown. */
enum class AssetFilterPage { FORM, STATUS, CATEGORY, CONDITION, SITE }

/**
 * The filter sheet while it is open. The categories and, where offered, the sites are read as
 * it opens.
 */
data class AssetFilterSheet(
    val draft: AssetFilter,
    val page: AssetFilterPage = AssetFilterPage.FORM,
    val canClear: Boolean,
    val showsSite: Boolean,
    val categories: List<AssetCategory> = emptyList(),
    val sites: List<SiteOption> = emptyList(),
    val loading: Boolean = false,
)

data class AssetListUiState(
    val rights: AssetRights = AssetRights(),
    val list: PagedList<Asset> = PagedList(),
    val filter: AssetFilter = AssetFilter(),
    val filterSheet: AssetFilterSheet? = null,
    val zone: ZoneId = ZoneId.systemDefault(),
)

sealed interface AssetListEvent {
    data class OpenDetails(val assetId: String) : AssetListEvent

    /** The add form, or the edit form of [assetId]. */
    data class OpenForm(val assetId: String?) : AssetListEvent

    /** The assign form, for [assetId] when given; moving the asset when [reassign]. */
    data class OpenAssign(val assetId: String?, val reassign: Boolean) : AssetListEvent
}

/**
 * "Assets": the company's assets, the assets of a site supervisor's sites, or a guard's own;
 * searched and filtered; added, edited, assigned, returned, moved, switched on or off and
 * deleted, as the viewer may.
 */
@HiltViewModel
class AssetListViewModel @Inject constructor(
    private val repository: AssetRepository,
    private val records: AssetRecords,
    private val sessionManager: SessionManager,
    private val messenger: AppMessenger,
) : ViewModel() {

    val search = TextFieldState()

    private val remembered = sessionManager.filterMemory.forList(AssetListViewModel::class, AssetFilter())

    private val local = MutableStateFlow(Local(filter = remembered.initial))

    private val pager = Pager { page, pageSize ->
        val searchTerm = search.text.toString().trim().takeIf { it.isNotEmpty() }
        if (rights().isGuard) {
            repository.myAssets(page, pageSize, searchTerm)
        } else {
            repository.assets(page, pageSize, AssetListQuery(searchTerm, local.value.filter))
        }
    }

    private val eventChannel = Channel<AssetListEvent>(Channel.BUFFERED)

    val events: Flow<AssetListEvent> = eventChannel.receiveAsFlow()

    // A switch is shown on the row at once; anything else loads the list again.
    val steps = AssetSteps(repository, messenger, viewModelScope, ::rights) { step, asset ->
        if (step == AssetStep.TOGGLE) {
            val flipped = if (asset.isActiveAsset) ASSET_INACTIVE else ASSET_ACTIVE
            pager.edit { rows -> rows.map { if (it.id == asset.id) it.copy(isActive = flipped) else it } }
        } else {
            pager.refresh()
        }
    }

    val state: StateFlow<AssetListUiState> = combine(pager.state, sessionManager.state, local, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(pager.state.value, sessionManager.state.value, local.value))

    init {
        viewModelScope.launch {
            sessionManager.state.map { rights(it).canView }.distinctUntilChanged().collect { allowed ->
                if (allowed) refresh()
            }
        }
        viewModelScope.launch { search.onSearchSettled { if (state.value.rights.canView) pager.refresh() } }
        viewModelScope.launch { records.version.drop(1).collect { refresh() } }
    }

    private fun rights(session: SessionState = sessionManager.state.value) = AssetRights.of(Access.of(session), session.user)

    private fun describe(list: PagedList<Asset>, session: SessionState, local: Local) = AssetListUiState(
        rights = rights(session),
        list = list,
        filter = local.filter,
        filterSheet = local.sheet,
        zone = CompanyTime.zoneOf(session.user),
    )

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

    fun add() {
        if (state.value.rights.canAdd) eventChannel.trySend(AssetListEvent.OpenForm(null))
    }

    /** "Assign Asset" without an asset picked, or "Assign to employee" for a site supervisor. */
    fun assign() {
        if (state.value.rights.canAssign) eventChannel.trySend(AssetListEvent.OpenAssign(null, reassign = false))
    }

    /** A button of a row; one the row does not offer does nothing. */
    fun act(asset: Asset, action: AssetAction) {
        val rights = state.value.rights
        val id = asset.id ?: return
        val offered = action in rights.listActions(asset) || (action == AssetAction.TOGGLE && rights.canToggle(asset))
        if (!offered) return
        records.remember(asset)
        when (action) {
            AssetAction.VIEW_DETAILS -> eventChannel.trySend(AssetListEvent.OpenDetails(id))
            AssetAction.EDIT -> eventChannel.trySend(AssetListEvent.OpenForm(id))
            AssetAction.ASSIGN -> eventChannel.trySend(AssetListEvent.OpenAssign(id, reassign = false))
            // A guard hands the asset to a colleague; everybody else moves it with the assign form.
            AssetAction.REASSIGN -> if (rights.isGuard) steps.open(asset, AssetStep.HANDOVER) else eventChannel.trySend(AssetListEvent.OpenAssign(id, reassign = true))
            AssetAction.HISTORY -> steps.open(asset, AssetStep.HISTORY)
            AssetAction.RETURN -> steps.open(asset, AssetStep.RETURN)
            AssetAction.TOGGLE -> steps.open(asset, AssetStep.TOGGLE)
            AssetAction.DELETE -> steps.open(asset, AssetStep.DELETE)
        }
    }

    // Filter

    fun openFilter() {
        val rights = state.value.rights
        if (!rights.canFilter) return
        local.update { now -> now.copy(sheet = AssetFilterSheet(draft = now.filter, canClear = now.filter.isApplied, showsSite = rights.filtersBySite, loading = true)) }
        viewModelScope.launch {
            val categories = async { lookup { repository.activeCategories() } }
            val sites = async { if (rights.filtersBySite) lookup { repository.sites() } else emptyList() }
            val loadedCategories = categories.await()
            val loadedSites = sites.await()
            editSheet { it.copy(categories = loadedCategories, sites = loadedSites, loading = false) }
        }
    }

    // A list that cannot be read is offered empty, with the reason said once.
    private suspend fun <T> lookup(read: suspend () -> List<T>): List<T> = try {
        read()
    } catch (cancelled: CancellationException) {
        throw cancelled
    } catch (failure: Exception) {
        messenger.showError(failure)
        emptyList()
    }

    fun dismissFilter() = local.update { it.copy(sheet = null) }

    fun showFilterPage(page: AssetFilterPage) = editSheet { it.copy(page = page) }

    fun chooseStatus(status: AssetStatus?) = editDraft { it.copy(status = status) }

    fun chooseCategory(category: AssetCategory?) = editDraft { it.copy(category = category) }

    fun chooseCondition(condition: AssetCondition?) = editDraft { it.copy(condition = condition) }

    fun chooseSite(site: SiteOption?) = editDraft { it.copy(site = site) }

    private fun editDraft(change: (AssetFilter) -> AssetFilter) = editSheet { it.copy(draft = change(it.draft), page = AssetFilterPage.FORM) }

    private fun editSheet(change: (AssetFilterSheet) -> AssetFilterSheet) = local.update { it.copy(sheet = it.sheet?.let(change)) }

    fun applyFilter() {
        val sheet = local.value.sheet ?: return
        local.update { it.copy(filter = sheet.draft.copy(site = sheet.draft.site.takeIf { sheet.showsSite }), sheet = null) }
        remembered.keep(local.value.filter)
        refresh()
    }

    fun clearFilter() {
        local.update { it.copy(filter = AssetFilter(), sheet = null) }
        remembered.keep(AssetFilter())
        refresh()
    }

    /** "Clear" on a list that nothing matches: the filter and the search come out, and the list loads once. */
    fun clearFilterAndSearch() {
        local.update { it.copy(filter = AssetFilter(), sheet = null) }
        remembered.keep(AssetFilter())
        if (search.text.isNotEmpty()) search.clearText() else refresh()
    }

    private data class Local(
        val filter: AssetFilter = AssetFilter(),
        val sheet: AssetFilterSheet? = null,
    )
}
