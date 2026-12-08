package solutions.maham.feature.policy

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
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.serialization.encodeToString
import solutions.maham.R
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.Policy
import solutions.maham.core.model.PolicyDocument
import solutions.maham.core.network.ApiJson
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.policy.PolicyAudience
import solutions.maham.core.policy.PolicyFilter
import solutions.maham.core.policy.PolicyListQuery
import solutions.maham.core.policy.PolicyListType
import solutions.maham.core.policy.PolicyRights
import solutions.maham.core.policy.PolicyStatusFilter
import solutions.maham.core.repository.PolicyRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.time.CompanyTime
import solutions.maham.designsystem.component.onSearchSettled
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText

/** A change to one policy that waits for the user to confirm it in a dialog. */
sealed interface PolicyConfirmation {
    val policy: Policy

    /** Make an active policy inactive, or the other way round. */
    data class ChangeStatus(override val policy: Policy) : PolicyConfirmation

    data class Delete(override val policy: Policy) : PolicyConfirmation
}

/**
 * @property rights what the signed-in user may do; without [PolicyRights.canView] the screen is refused.
 * @property filterDraft the filter sheet while it is open, with what has been chosen so far.
 * @property confirmation the dialog on screen; [isWorking] while its change is being sent.
 */
data class CompanyPoliciesUiState(
    val rights: PolicyRights,
    val list: PagedList<Policy> = PagedList(),
    val filter: PolicyFilter = PolicyFilter(),
    val filterDraft: PolicyFilter? = null,
    val confirmation: PolicyConfirmation? = null,
    val isWorking: Boolean = false,
    val zone: ZoneId = ZoneId.systemDefault(),
)

sealed interface CompanyPoliciesEvent {
    /**
     * Opens the form, for a new policy or for changing [policyJson].
     *
     * @property policyJson the policy as JSON, which the form starts from.
     */
    data class OpenForm(val policyJson: String?) : CompanyPoliciesEvent
}

/**
 * The company's own policies ("Create Policy" in Settings): page by page, newest first,
 * searched, narrowed by audience and status, and made, changed, switched on and off and
 * deleted by those whose role allows it.
 */
@HiltViewModel
class CompanyPoliciesViewModel @Inject constructor(
    private val repository: PolicyRepository,
    private val sessionManager: SessionManager,
    private val messenger: AppMessenger,
    private val mediaUrls: MediaUrls,
) : ViewModel() {

    private val zone = CompanyTime.zoneOf(sessionManager.state.value.user)

    /** The search box; the list follows it once the user stops typing. */
    val search = TextFieldState()

    private val remembered = sessionManager.filterMemory.forList(CompanyPoliciesViewModel::class, PolicyFilter())

    private val choices = MutableStateFlow(Choices(filter = remembered.initial))

    private val pager = Pager { page, pageSize ->
        repository.policies(
            page,
            pageSize,
            PolicyListQuery(PolicyListType.CREATED, search = policySearchTerm(search.text), filter = choices.value.filter),
        )
    }

    private val eventChannel = Channel<CompanyPoliciesEvent>(Channel.BUFFERED)

    val events: Flow<CompanyPoliciesEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<CompanyPoliciesUiState> = combine(pager.state, sessionManager.state, choices, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(pager.state.value, sessionManager.state.value, choices.value))

    init {
        // Also when the permission arrives while the screen is open.
        viewModelScope.launch {
            sessionManager.state.map { rightsOf(it).canView }.distinctUntilChanged().collect { allowed -> if (allowed) refresh() }
        }
        viewModelScope.launch { search.onSearchSettled { if (state.value.rights.canView) pager.refresh() } }
    }

    private fun rightsOf(session: SessionState) = PolicyRights.of(Access.of(session))

    private fun describe(list: PagedList<Policy>, session: SessionState, choices: Choices) = CompanyPoliciesUiState(
        rights = rightsOf(session),
        list = list,
        filter = choices.filter,
        filterDraft = choices.draft,
        confirmation = choices.confirmation,
        isWorking = choices.isWorking,
        zone = zone,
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

    fun documentUrl(document: PolicyDocument): String? = mediaUrls.documentUrl(document.fileUrl)

    fun add() {
        if (!state.value.rights.canAdd) return
        eventChannel.trySend(CompanyPoliciesEvent.OpenForm(policyJson = null))
    }

    fun edit(policy: Policy) {
        if (!state.value.rights.canEdit || policy.id.isNullOrEmpty()) return
        eventChannel.trySend(CompanyPoliciesEvent.OpenForm(ApiJson.encodeToString(policy)))
    }

    fun askToChangeStatus(policy: Policy) {
        if (!state.value.rights.canChangeStatus) return
        choices.update { it.copy(confirmation = PolicyConfirmation.ChangeStatus(policy)) }
    }

    fun askToDelete(policy: Policy) {
        if (!state.value.rights.canDelete) return
        choices.update { it.copy(confirmation = PolicyConfirmation.Delete(policy)) }
    }

    fun dismissConfirmation() {
        if (choices.value.isWorking) return
        choices.update { it.copy(confirmation = null) }
    }

    /** Sends the confirmed change and shows it in the list without loading the list again. */
    fun confirm() {
        val confirmation = choices.value.confirmation ?: return
        val id = confirmation.policy.id ?: return
        if (choices.value.isWorking) return
        choices.update { it.copy(isWorking = true) }
        viewModelScope.launch {
            try {
                when (confirmation) {
                    is PolicyConfirmation.ChangeStatus -> {
                        repository.toggleStatus(id)
                        pager.edit { items ->
                            items.map { if (it.id == id) it.copy(status = if (it.isActive) Policy.STATUS_INACTIVE else Policy.STATUS_ACTIVE) else it }
                        }
                        messenger.showSuccess(uiText(R.string.status_changed))
                    }
                    is PolicyConfirmation.Delete -> {
                        repository.delete(id)
                        pager.edit { items -> items.filterNot { it.id == id } }
                        messenger.showSuccess(uiText(R.string.deleted_successfully))
                    }
                }
                choices.update { it.copy(confirmation = null, isWorking = false) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
                choices.update { it.copy(confirmation = null, isWorking = false) }
            }
        }
    }

    fun openFilter() {
        choices.update { it.copy(draft = it.filter) }
    }

    fun dismissFilter() {
        choices.update { it.copy(draft = null) }
    }

    fun chooseAudience(audience: PolicyAudience?) {
        choices.update { now -> now.copy(draft = now.draft?.copy(audience = audience)) }
    }

    fun chooseStatus(status: PolicyStatusFilter) {
        choices.update { now -> now.copy(draft = now.draft?.copy(status = status)) }
    }

    fun applyFilter() {
        val draft = choices.value.draft ?: return
        choices.update { it.copy(filter = draft, draft = null) }
        remembered.keep(choices.value.filter)
        refresh()
    }

    fun clearFilter() {
        choices.update { it.copy(filter = PolicyFilter(), draft = null) }
        remembered.keep(choices.value.filter)
        refresh()
    }

    /** "Clear" on a list that nothing matches: the filter and the search come out, and the list loads once. */
    fun clearFilterAndSearch() {
        choices.update { it.copy(filter = PolicyFilter(), draft = null) }
        remembered.keep(choices.value.filter)
        if (search.text.isNotEmpty()) search.clearText() else refresh()
    }

    private data class Choices(
        val filter: PolicyFilter = PolicyFilter(),
        val draft: PolicyFilter? = null,
        val confirmation: PolicyConfirmation? = null,
        val isWorking: Boolean = false,
    )
}
