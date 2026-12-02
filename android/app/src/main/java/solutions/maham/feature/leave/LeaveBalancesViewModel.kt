package solutions.maham.feature.leave

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.core.leave.LeaveRecords
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.LeaveBalance
import solutions.maham.core.model.User
import solutions.maham.core.repository.LeaveRepository
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.user

/**
 * @property balances null until they have been read.
 * @property shown the balance whose details are open.
 */
data class LeaveBalancesUiState(
    val balances: List<LeaveBalance>? = null,
    val isLoading: Boolean = false,
    val error: Throwable? = null,
    val shown: LeaveBalance? = null,
    val isSiteSupervisor: Boolean = false,
)

/** The "Leave balance" tab: one tile per leave type of the user's own policy. */
@HiltViewModel
class LeaveBalancesViewModel @Inject constructor(
    private val repository: LeaveRepository,
    private val records: LeaveRecords,
    private val sessionManager: SessionManager,
) : ViewModel() {

    private val current = MutableStateFlow(
        LeaveBalancesUiState(isSiteSupervisor = sessionManager.state.value.user?.accountType == AccountType.SITE_SUPERVISOR),
    )

    val state: StateFlow<LeaveBalancesUiState> = current.asStateFlow()

    init {
        load()
        viewModelScope.launch { records.version.drop(1).collect { load() } }
    }

    fun load() {
        val personId = ownLeaveSubjectId(sessionManager.state.value.user) ?: return
        current.update { it.copy(isLoading = true, error = null) }
        viewModelScope.launch {
            try {
                val balances = repository.balances(personId)
                current.update { it.copy(balances = balances.leaveBalances, isLoading = false) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                current.update { it.copy(error = failure, isLoading = false) }
            }
        }
    }

    fun show(balance: LeaveBalance) = current.update { it.copy(shown = balance) }

    fun dismiss() = current.update { it.copy(shown = null) }
}

/**
 * The person whose own leave the user applies for: a guard's employee record names the user it
 * belongs to; a site supervisor is the user.
 */
internal fun ownLeaveSubjectId(user: User?): String? =
    (user?.guardDetails?.user ?: user?.id)?.takeIf { it.isNotEmpty() }
