package solutions.maham.feature.profileupdates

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
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.ProfileUpdateRequest
import solutions.maham.core.model.ProfileUpdateStatus
import solutions.maham.core.model.SiteOption
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.profileupdate.ProfileUpdateFilter
import solutions.maham.core.profileupdate.ProfileUpdateQuery
import solutions.maham.core.profileupdate.ProfileUpdateRights
import solutions.maham.core.repository.ProfileUpdateRequestRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.core.time.dayAt
import solutions.maham.designsystem.component.onSearchSettled
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.navigation.ProfileUpdateRequestsRoute

/** The page of the filter sheet on screen. */
enum class ProfileUpdateFilterPage { FORM, COMPANY_STATUS, SITE_STATUS, SITE }

/**
 * The filter sheet while it is open.
 *
 * @property showsSite only the company and its roles narrow the list to one site.
 * @property sites read when their page is first opened.
 */
data class ProfileUpdateFilterSheet(
    val draft: ProfileUpdateFilter,
    val page: ProfileUpdateFilterPage = ProfileUpdateFilterPage.FORM,
    val earliestDay: LocalDate,
    val today: LocalDate,
    val canClear: Boolean,
    val showsSite: Boolean,
    val sites: List<SiteOption> = emptyList(),
    val sitesLoading: Boolean = false,
)

data class ProfileUpdateRequestsUiState(
    val rights: ProfileUpdateRights,
    val list: PagedList<ProfileUpdateRequest> = PagedList(),
    val filter: ProfileUpdateFilter = ProfileUpdateFilter(),
    val sheet: ProfileUpdateFilterSheet? = null,
    val zone: ZoneId = ZoneId.systemDefault(),
)

/**
 * "Profile Update Requests": employees' requests to change their profile that the company, its
 * roles and a site supervisor review; searched by name and narrowed by the two steps, the site
 * and the day.
 */
@HiltViewModel(assistedFactory = ProfileUpdateRequestsViewModel.Factory::class)
class ProfileUpdateRequestsViewModel @AssistedInject constructor(
    @Assisted route: ProfileUpdateRequestsRoute,
    private val repository: ProfileUpdateRequestRepository,
    private val sessionManager: SessionManager,
    private val mediaUrls: MediaUrls,
    private val messenger: AppMessenger,
    private val time: TimeSource,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(route: ProfileUpdateRequestsRoute): ProfileUpdateRequestsViewModel
    }

    /** The search box; the list follows it once the user stops typing. */
    val search = TextFieldState()

    // A list opened from a count starts on what waits for the viewer's own step; the general
    // list on the filter used last.
    private val remembered = sessionManager.filterMemory.forList(
        ProfileUpdateRequestsViewModel::class,
        ProfileUpdateFilter(),
        isUsed = !route.pending,
    )

    private val local = MutableStateFlow(
        Local(
            filter = if (route.pending) {
                ProfileUpdateFilter.pendingFor(sessionManager.state.value.user?.accountType)
            } else {
                remembered.initial
            },
        ),
    )

    private val pager = Pager { page, pageSize ->
        repository.requests(page, pageSize, ProfileUpdateQuery(search.text.toString().trim().takeIf { it.isNotEmpty() }, local.value.filter))
    }

    val state: StateFlow<ProfileUpdateRequestsUiState> = combine(pager.state, sessionManager.state, local, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(pager.state.value, sessionManager.state.value, local.value))

    init {
        // Also when the permission arrives while the screen is open.
        viewModelScope.launch {
            sessionManager.state.map { rightsOf(it).canView }.distinctUntilChanged().collect { allowed -> if (allowed) refresh() }
        }
        viewModelScope.launch { search.onSearchSettled { if (state.value.rights.canView) pager.refresh() } }
    }

    private fun rightsOf(session: SessionState) = ProfileUpdateRights.of(Access.of(session))

    private fun describe(list: PagedList<ProfileUpdateRequest>, session: SessionState, local: Local) = ProfileUpdateRequestsUiState(
        rights = rightsOf(session),
        list = list,
        filter = local.filter,
        sheet = local.sheet,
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

    /** The address of an employee's picture. */
    fun imageUrl(path: String?): String? = mediaUrls.fileUrl(path)

    // Filter

    fun openFilter() {
        val now = state.value
        val today = time.now().dayAt(now.zone)
        local.update {
            it.copy(
                sheet = ProfileUpdateFilterSheet(
                    draft = it.filter,
                    earliestDay = ProfileUpdateFilter.earliestDay(today),
                    today = today,
                    canClear = it.filter.isApplied,
                    showsSite = now.rights.filtersBySite,
                    sites = it.sites,
                ),
            )
        }
    }

    fun dismissFilter() = local.update { it.copy(sheet = null) }

    fun showFilterPage(page: ProfileUpdateFilterPage) {
        val sheet = local.value.sheet ?: return
        editSheet { it.copy(page = page) }
        if (page == ProfileUpdateFilterPage.SITE && sheet.sites.isEmpty() && !sheet.sitesLoading) loadSites()
    }

    private fun loadSites() {
        editSheet { it.copy(sitesLoading = true) }
        viewModelScope.launch {
            try {
                val sites = repository.sites()
                local.update { it.copy(sites = sites) }
                editSheet { it.copy(sites = sites, sitesLoading = false) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                editSheet { it.copy(sitesLoading = false) }
                messenger.showError(failure)
            }
        }
    }

    fun chooseCompanyStatus(status: ProfileUpdateStatus?) = editDraft(ProfileUpdateFilterPage.FORM) { it.copy(companyStatus = status) }

    fun chooseSiteStatus(status: ProfileUpdateStatus?) = editDraft(ProfileUpdateFilterPage.FORM) { it.copy(siteStatus = status) }

    fun chooseSite(site: SiteOption?) = editDraft(ProfileUpdateFilterPage.FORM) { it.copy(site = site) }

    fun chooseFromDate(day: LocalDate?) = editDraft(null) { it.copy(fromDate = day) }

    fun chooseToDate(day: LocalDate?) = editDraft(null) { it.copy(toDate = day) }

    fun applyFilter() {
        val sheet = local.value.sheet ?: return
        val filter = sheet.draft.let { if (sheet.showsSite) it else it.copy(site = null) }
        local.update { it.copy(filter = filter, sheet = null) }
        remembered.keep(local.value.filter)
        refresh()
    }

    fun clearFilter() {
        local.update { it.copy(filter = ProfileUpdateFilter(), sheet = null) }
        remembered.keep(local.value.filter)
        refresh()
    }

    /** "Clear" on a list that nothing matches: the filter and the search come out, and the list loads once. */
    fun clearFilterAndSearch() {
        local.update { it.copy(filter = ProfileUpdateFilter(), sheet = null) }
        remembered.keep(local.value.filter)
        if (search.text.isNotEmpty()) search.clearText() else refresh()
    }

    private fun editDraft(page: ProfileUpdateFilterPage?, change: (ProfileUpdateFilter) -> ProfileUpdateFilter) =
        editSheet { sheet -> sheet.copy(draft = change(sheet.draft), page = page ?: sheet.page) }

    private fun editSheet(change: (ProfileUpdateFilterSheet) -> ProfileUpdateFilterSheet) =
        local.update { now -> now.copy(sheet = now.sheet?.let(change)) }

    private data class Local(
        val filter: ProfileUpdateFilter = ProfileUpdateFilter(),
        val sheet: ProfileUpdateFilterSheet? = null,
        val sites: List<SiteOption> = emptyList(),
    )
}
