package solutions.maham.feature.policy

import androidx.compose.foundation.text.input.TextFieldState
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import java.time.ZoneId
import javax.inject.Inject
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.Policy
import solutions.maham.core.model.PolicyDocument
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.policy.PolicyListQuery
import solutions.maham.core.policy.PolicyListType
import solutions.maham.core.repository.PolicyRepository
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.user
import solutions.maham.core.time.CompanyTime
import solutions.maham.designsystem.component.onSearchSettled

/** @property zone the company's clock, on which the day a policy was made is shown. */
data class MyPoliciesUiState(
    val list: PagedList<Policy> = PagedList(),
    val zone: ZoneId = ZoneId.systemDefault(),
)

/**
 * "My Policy": the active policies addressed to the signed-in user, newest first, searched by
 * their English title and description. Every account type has it in Settings.
 */
@HiltViewModel
class MyPoliciesViewModel @Inject constructor(
    private val repository: PolicyRepository,
    sessionManager: SessionManager,
    private val mediaUrls: MediaUrls,
) : ViewModel() {

    private val zone = CompanyTime.zoneOf(sessionManager.state.value.user)

    /** The search box; the list follows it once the user stops typing. */
    val search = TextFieldState()

    private val pager = Pager { page, pageSize ->
        repository.policies(page, pageSize, PolicyListQuery(PolicyListType.ASSIGNED, search = policySearchTerm(search.text)))
    }

    val state: StateFlow<MyPoliciesUiState> = pager.state
        .map { MyPoliciesUiState(list = it, zone = zone) }
        .stateIn(viewModelScope, SharingStarted.Eagerly, MyPoliciesUiState(zone = zone))

    init {
        refresh()
        viewModelScope.launch { search.onSearchSettled { pager.refresh() } }
    }

    fun refresh() {
        viewModelScope.launch { pager.refresh() }
    }

    fun loadMore() {
        viewModelScope.launch { pager.loadMore() }
    }

    fun retry() {
        viewModelScope.launch { pager.retry() }
    }

    /** The address of a file attached to a policy, or null when it has none. */
    fun documentUrl(document: PolicyDocument): String? = mediaUrls.documentUrl(document.fileUrl)
}

/** The search as the Flutter lists send it: trimmed, nothing when blank. */
internal fun policySearchTerm(typed: CharSequence): String? = typed.toString().trim().takeIf { it.isNotEmpty() }

/** A stored path is on the bucket; an address that is already whole is kept. */
internal fun MediaUrls.documentUrl(path: String?): String? = if (path?.startsWith("http") == true) path else url(path)
