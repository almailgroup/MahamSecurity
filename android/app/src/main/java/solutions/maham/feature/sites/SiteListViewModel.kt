package solutions.maham.feature.sites

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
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
import solutions.maham.R
import solutions.maham.core.employee.EmployeeChanges
import solutions.maham.core.model.ACTIVE_STATUS
import solutions.maham.core.model.ActiveStatusFilter
import solutions.maham.core.model.INACTIVE_STATUS
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.repository.AccountRepository
import solutions.maham.core.repository.SiteRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.site.Site
import solutions.maham.core.site.SiteAction
import solutions.maham.core.site.SiteQuery
import solutions.maham.core.site.SiteRules
import solutions.maham.core.time.CompanyTime
import solutions.maham.designsystem.component.onSearchSettled
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.employees.PasswordCheck
import solutions.maham.feature.employees.PasswordCheckState
import solutions.maham.feature.employees.PasswordTarget
import solutions.maham.feature.employees.filled

/** A question the list asks before it switches or deletes a site. */
data class SiteQuestion(val action: SiteAction, val site: Site)

sealed interface SiteListEvent {
    data class OpenDetails(val siteId: String, val name: String?) : SiteListEvent

    data class OpenForm(val siteId: String?) : SiteListEvent

    data object OpenTwoFactorSetup : SiteListEvent

    data class OpenPasswordReset(val target: PasswordTarget) : SiteListEvent
}

/**
 * @property actions the buttons every card shows; they depend on the role, not on the site.
 * @property statusDraft the status chosen in the open filter sheet; null while it is closed.
 * @property busySiteId the site an action runs for.
 */
data class SiteListUiState(
    val canView: Boolean = false,
    val canAdd: Boolean = false,
    val canViewDetails: Boolean = false,
    val actions: List<SiteAction> = emptyList(),
    val list: PagedList<Site> = PagedList(),
    val status: ActiveStatusFilter = ActiveStatusFilter.ALL,
    val statusDraft: ActiveStatusFilter? = null,
    val question: SiteQuestion? = null,
    val busySiteId: String? = null,
    val password: PasswordCheckState = PasswordCheckState(),
    val zone: ZoneId = ZoneId.systemDefault(),
) {
    val isFilterApplied: Boolean
        get() = status != ActiveStatusFilter.ALL
}

/**
 * "Site List" (Flutter `CreateSiteListView`): the company's sites, searched and filtered by
 * status, with the actions the role may take on each.
 */
@HiltViewModel
class SiteListViewModel @Inject constructor(
    private val repository: SiteRepository,
    private val accounts: AccountRepository,
    private val changes: EmployeeChanges,
    private val sessionManager: SessionManager,
    private val messenger: AppMessenger,
) : ViewModel() {

    val search = TextFieldState()

    private val passwordCheck = PasswordCheck(viewModelScope, sessionManager, accounts, messenger)

    /** The code from the authenticator app, before a site's password is changed. */
    val passwordCode: TextFieldState
        get() = passwordCheck.code

    private val remembered = sessionManager.filterMemory.forList(SiteListViewModel::class, ActiveStatusFilter.ALL)

    private val local = MutableStateFlow(Local(status = remembered.initial))

    private val eventChannel = Channel<SiteListEvent>(Channel.BUFFERED)

    val events: Flow<SiteListEvent> = eventChannel.receiveAsFlow()

    private val pager = Pager { page, pageSize ->
        // The Flutter list trims and lower-cases what is typed.
        val text = search.text.toString().trim().lowercase().takeIf { it.isNotEmpty() }
        repository.sites(page, pageSize, SiteQuery(search = text, isActive = local.value.status.isActive))
    }

    val state: StateFlow<SiteListUiState> =
        combine(pager.state, sessionManager.state, local, passwordCheck.state, ::describe)
            .stateIn(viewModelScope, SharingStarted.Eagerly, describe(pager.state.value, sessionManager.state.value, local.value, PasswordCheckState()))

    init {
        viewModelScope.launch {
            sessionManager.state.map { Access.of(it).allows(SiteRules.LIST) }.distinctUntilChanged().collect { allowed ->
                if (allowed) pager.refresh()
            }
        }
        viewModelScope.launch { search.onSearchSettled { if (state.value.canView) pager.refresh() } }
        // A site saved on the form, or given a new password, shows when the list comes back.
        viewModelScope.launch { changes.version.drop(1).collect { refresh() } }
    }

    private fun describe(list: PagedList<Site>, session: SessionState, local: Local, password: PasswordCheckState): SiteListUiState {
        val access = Access.of(session)
        return SiteListUiState(
            canView = access.allows(SiteRules.LIST),
            canAdd = access.allows(SiteRules.ADD),
            canViewDetails = access.allows(SiteRules.VIEW),
            actions = SiteRules.actions(access),
            list = list,
            status = local.status,
            statusDraft = local.statusDraft,
            question = local.question,
            busySiteId = local.busySiteId,
            password = password,
            zone = CompanyTime.zoneOf(session.user),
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

    fun openStatusFilter() {
        if (state.value.canView) local.update { it.copy(statusDraft = it.status) }
    }

    fun chooseStatus(status: ActiveStatusFilter) = local.update { it.copy(statusDraft = status) }

    fun dismissStatusFilter() = local.update { it.copy(statusDraft = null) }

    fun applyStatusFilter() {
        val draft = local.value.statusDraft ?: return
        local.update { it.copy(status = draft, statusDraft = null) }
        remembered.keep(draft)
        refresh()
    }

    fun clearStatusFilter() {
        local.update { it.copy(status = ActiveStatusFilter.ALL, statusDraft = null) }
        remembered.keep(ActiveStatusFilter.ALL)
        refresh()
    }

    /** "Clear" on a list that nothing matches: the filter and the search come out, and the list loads once. */
    fun clearFilterAndSearch() {
        local.update { it.copy(status = ActiveStatusFilter.ALL, statusDraft = null) }
        remembered.keep(ActiveStatusFilter.ALL)
        if (search.text.isNotEmpty()) search.clearText() else refresh()
    }

    // Opening

    fun add() {
        if (state.value.canAdd) eventChannel.trySend(SiteListEvent.OpenForm(null))
    }

    fun open(site: Site) {
        val id = site.id ?: return
        if (state.value.canViewDetails) eventChannel.trySend(SiteListEvent.OpenDetails(id, site.name.filled()))
    }

    /** A button of a card: the status switch and delete ask first. */
    fun act(site: Site, action: SiteAction) {
        val id = site.id ?: return
        if (action !in state.value.actions || local.value.busySiteId != null) return
        when (action) {
            SiteAction.EDIT -> eventChannel.trySend(SiteListEvent.OpenForm(id))
            SiteAction.CHANGE_PASSWORD -> passwordCheck.begin(PasswordTarget(id, site.name.orEmpty()))
            SiteAction.TOGGLE_STATUS, SiteAction.DELETE -> local.update { it.copy(question = SiteQuestion(action, site)) }
        }
    }

    fun dismissQuestion() {
        if (local.value.busySiteId == null) local.update { it.copy(question = null) }
    }

    fun confirmQuestion() {
        val question = local.value.question ?: return
        val site = question.site
        val id = site.id ?: return
        if (local.value.busySiteId != null) return
        local.update { it.copy(busySiteId = id) }
        viewModelScope.launch {
            try {
                when (question.action) {
                    SiteAction.TOGGLE_STATUS -> {
                        repository.toggleStatus(id)
                        val flipped = if (site.isActiveSite) INACTIVE_STATUS else ACTIVE_STATUS
                        pager.edit { rows -> rows.map { if (it.id == id) it.copy(isActive = flipped) else it } }
                    }
                    SiteAction.DELETE -> {
                        repository.delete(id)
                        pager.edit { rows -> rows.filterNot { it.id == id } }
                        messenger.showSuccess(uiText(R.string.site_deleted_successfully))
                    }
                    SiteAction.EDIT, SiteAction.CHANGE_PASSWORD -> Unit
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(busySiteId = null, question = null) }
            }
        }
    }

    // Password

    fun openTwoFactorSetup() {
        if (passwordCheck.leaveForTwoFactorSetup()) eventChannel.trySend(SiteListEvent.OpenTwoFactorSetup)
    }

    fun cancelPasswordChange() = passwordCheck.cancel()

    fun verifyCode() = passwordCheck.verify { target -> eventChannel.trySend(SiteListEvent.OpenPasswordReset(target)) }

    fun showPasswordCodeError() = passwordCheck.showCodeError()

    private data class Local(
        val status: ActiveStatusFilter = ActiveStatusFilter.ALL,
        val statusDraft: ActiveStatusFilter? = null,
        val question: SiteQuestion? = null,
        val busySiteId: String? = null,
    )
}
