package solutions.maham.feature.complaints

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import solutions.maham.core.complaint.ComplaintListSpec
import solutions.maham.core.complaint.ComplaintType
import solutions.maham.core.complaint.ComplaintViewer
import solutions.maham.core.dashboard.PendingCounts
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.DashboardSummary
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState

/** A line of the complaint menu: whose complaints it opens, and how many wait. */
data class ComplaintMenuLine(val type: ComplaintType, val args: ComplaintListArgs, val badge: Int) {
    /** The list a tap opens: on the pending complaints while some wait, as a count does. */
    val opens: ComplaintListArgs
        get() = args.copy(pending = badge > 0)
}

/**
 * @property lines empty for an account that has no menu of complaint lists (a guard).
 */
data class ComplaintMenuUiState(
    val accountType: AccountType? = null,
    val canView: Boolean = false,
    val lines: List<ComplaintMenuLine> = emptyList(),
)

/**
 * The menu the company, its roles and a site supervisor open their complaint lists from:
 * employees', site managements' and site supervisors' complaints for the company side; a site
 * supervisor's own and the assigned employees' complaints. Each line shows how many wait.
 */
@HiltViewModel
class ComplaintMenuViewModel @Inject constructor(
    sessionManager: SessionManager,
    private val pendingCounts: PendingCounts,
) : ViewModel() {

    val state: StateFlow<ComplaintMenuUiState> = combine(sessionManager.state, pendingCounts.summary, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(sessionManager.state.value, pendingCounts.summary.value))

    /** Reads the badges again; the screen calls it whenever the menu shows. */
    fun refresh() {
        viewModelScope.launch { pendingCounts.refresh() }
    }

    private fun describe(session: SessionState, counts: DashboardSummary?): ComplaintMenuUiState {
        val viewer = ComplaintViewer(Access.of(session))
        val employees = counts?.pendingEmployeeComplaints ?: 0
        val lines = when (viewer.accountType) {
            AccountType.COMPANY, AccountType.COMPANY_ROLE -> listOf(
                ComplaintMenuLine(ComplaintType.EMPLOYEE, ComplaintListArgs(complainType = ComplaintType.EMPLOYEE.value), employees),
                ComplaintMenuLine(
                    ComplaintType.SITE_MANAGEMENT,
                    ComplaintListArgs(ComplaintType.SITE_MANAGEMENT.value, creatorUserType = AccountType.SITE_MANAGEMENT.value),
                    counts?.pendingSiteManagementComplaintsCount ?: 0,
                ),
                ComplaintMenuLine(
                    ComplaintType.SITE_SUPERVISOR,
                    ComplaintListArgs(ComplaintType.SITE_SUPERVISOR.value, creatorUserType = AccountType.SITE_SUPERVISOR.value),
                    counts?.pendingSiteSupervisorComplaintsCount ?: 0,
                ),
            )
            AccountType.SITE_SUPERVISOR -> listOf(
                ComplaintMenuLine(
                    ComplaintType.SITE_SUPERVISOR,
                    ComplaintListArgs(ComplaintType.SITE_SUPERVISOR.value, listScope = ComplaintListSpec.SCOPE_OWN),
                    0,
                ),
                ComplaintMenuLine(
                    ComplaintType.EMPLOYEE,
                    ComplaintListArgs(ComplaintType.EMPLOYEE.value, listScope = ComplaintListSpec.SCOPE_ASSIGNED),
                    employees,
                ),
            )
            else -> emptyList()
        }
        return ComplaintMenuUiState(accountType = viewer.accountType, canView = viewer.canView, lines = lines)
    }
}
