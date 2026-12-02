package solutions.maham.feature.accountdeletion

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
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
import solutions.maham.R
import solutions.maham.core.accountdeletion.AccountDeletionRules
import solutions.maham.core.dashboard.PendingCounts
import solutions.maham.core.model.AccountDeleteRequest
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.repository.AccountDeleteRequestRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.time.CompanyTime
import solutions.maham.designsystem.component.onSearchSettled
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText

/** The decision on one request that is on screen: the approval question, or the reason sheet of a rejection. */
sealed interface AccountDeletionDecision {
    val request: AccountDeleteRequest

    data class Approve(override val request: AccountDeleteRequest) : AccountDeletionDecision

    /** @property showsReasonError a rejection was tried without a reason. */
    data class Reject(override val request: AccountDeleteRequest, val showsReasonError: Boolean = false) : AccountDeletionDecision
}

/**
 * @property requesterType the account type of the requests listed; null for every type.
 * @property shown the request whose details are open.
 * @property isWorking the decision on screen is being sent.
 */
data class AccountDeleteRequestsUiState(
    val requesterType: Int?,
    val rules: AccountDeletionRules,
    val list: PagedList<AccountDeleteRequest> = PagedList(),
    val shown: AccountDeleteRequest? = null,
    val decision: AccountDeletionDecision? = null,
    val isWorking: Boolean = false,
    val zone: ZoneId = ZoneId.systemDefault(),
)

/**
 * "Account Delete Request": the requests to delete an account that wait for the viewer, searched
 * by name, and approved or rejected by those allowed to. The company opens one list per account
 * type of who asked; a site supervisor and a notification open the list of every type.
 */
@HiltViewModel(assistedFactory = AccountDeleteRequestsViewModel.Factory::class)
class AccountDeleteRequestsViewModel @AssistedInject constructor(
    @Assisted private val requesterType: Int?,
    private val repository: AccountDeleteRequestRepository,
    private val sessionManager: SessionManager,
    private val pendingCounts: PendingCounts,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(requesterType: Int?): AccountDeleteRequestsViewModel
    }

    /** The search box; the list follows it once the user stops typing. */
    val search = TextFieldState()

    /** The reason of a rejection. */
    val reason = TextFieldState()

    private val local = MutableStateFlow(Local())

    private val pager = Pager { page, pageSize ->
        repository.requests(page, pageSize, search.text.toString().trim().takeIf { it.isNotEmpty() }, requesterType)
    }

    val state: StateFlow<AccountDeleteRequestsUiState> = combine(pager.state, sessionManager.state, local, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(pager.state.value, sessionManager.state.value, local.value))

    init {
        // Also when the permission arrives while the screen is open.
        viewModelScope.launch {
            sessionManager.state.map { rulesOf(it).canView }.distinctUntilChanged().collect { allowed -> if (allowed) refresh() }
        }
        viewModelScope.launch { search.onSearchSettled { if (state.value.rules.canView) pager.refresh() } }
    }

    private fun rulesOf(session: SessionState) = AccountDeletionRules(Access.of(session), requesterType)

    private fun describe(list: PagedList<AccountDeleteRequest>, session: SessionState, local: Local) = AccountDeleteRequestsUiState(
        requesterType = requesterType,
        rules = rulesOf(session),
        list = list,
        shown = local.shown,
        decision = local.decision,
        isWorking = local.isWorking,
        zone = CompanyTime.zoneOf(session.user),
    )

    fun refresh() {
        if (!state.value.rules.canView) return
        viewModelScope.launch { pager.refresh() }
    }

    fun loadMore() {
        viewModelScope.launch { pager.loadMore() }
    }

    fun retry() {
        viewModelScope.launch { pager.retry() }
    }

    fun show(request: AccountDeleteRequest) = local.update { it.copy(shown = request) }

    fun closeDetails() = local.update { it.copy(shown = null) }

    fun askToApprove(request: AccountDeleteRequest) {
        if (!state.value.rules.canAct(request)) return
        local.update { it.copy(decision = AccountDeletionDecision.Approve(request)) }
    }

    fun askToReject(request: AccountDeleteRequest) {
        if (!state.value.rules.canAct(request)) return
        reason.clearText()
        local.update { it.copy(decision = AccountDeletionDecision.Reject(request)) }
    }

    fun dismissDecision() {
        if (local.value.isWorking) return
        local.update { it.copy(decision = null) }
    }

    /** Sends the decision on screen. A rejection needs a reason. */
    fun confirmDecision() {
        val decision = local.value.decision ?: return
        val id = decision.request.id ?: return
        if (local.value.isWorking) return
        val reasonText = reason.text.toString().trim()
        if (decision is AccountDeletionDecision.Reject && reasonText.isEmpty()) {
            local.update { it.copy(decision = decision.copy(showsReasonError = true)) }
            return
        }
        local.update { it.copy(isWorking = true) }
        viewModelScope.launch {
            try {
                when (decision) {
                    is AccountDeletionDecision.Approve -> repository.approve(id)
                    is AccountDeletionDecision.Reject -> repository.reject(id, reasonText)
                }
                local.update { it.copy(decision = null) }
                messenger.showSuccess(
                    uiText(
                        if (decision is AccountDeletionDecision.Approve) {
                            R.string.account_delete_request_approved_success
                        } else {
                            R.string.account_delete_request_rejected_success
                        },
                    ),
                )
                pager.refresh()
                pendingCounts.refresh()
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                local.update { it.copy(decision = null) }
                messenger.showError(failure)
            } finally {
                local.update { it.copy(isWorking = false) }
            }
        }
    }

    private data class Local(
        val shown: AccountDeleteRequest? = null,
        val decision: AccountDeletionDecision? = null,
        val isWorking: Boolean = false,
    )
}
