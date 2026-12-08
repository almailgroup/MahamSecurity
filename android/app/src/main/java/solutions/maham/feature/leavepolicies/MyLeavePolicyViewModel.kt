package solutions.maham.feature.leavepolicies

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import java.time.LocalDate
import javax.inject.Inject
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.core.leavepolicy.LeaveNoticeRule
import solutions.maham.core.leavepolicy.LeavePolicyRules
import solutions.maham.core.leavepolicy.LeaveYearType
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.LeaveBalance
import solutions.maham.core.model.LeaveBalances
import solutions.maham.core.repository.LeaveRepository
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.dayAt

/**
 * One leave type of the employee's policy, as the screen puts it in sentences.
 *
 * @property allocated the days a year; [taken] and [remaining] the balance, written as the Flutter screen writes numbers.
 */
data class MyLeaveTypeSummary(
    val name: String,
    val code: String,
    val isPaid: Boolean,
    val allocated: String,
    val taken: String,
    val remaining: String,
    val carryForwardDays: Int,
    val eligibleAfterDays: Int,
    val documentRequired: Boolean,
    val noticeRequired: Boolean,
    val noticeRules: List<LeaveNoticeRule>,
) {
    /** The type's name, with its code in brackets when it has one. */
    val title: String
        get() = if (code.isEmpty()) name else "$name ($code)"
}

/**
 * @property effectiveDay the day the policy took effect, on the company's clock.
 * @property yearType null when the server sent a leave year the app does not know.
 */
data class MyLeavePolicySummary(
    val policyName: String,
    val effectiveDay: LocalDate?,
    val yearType: LeaveYearType?,
    val types: List<MyLeaveTypeSummary>,
)

/** @property summary null once loaded when no policy is assigned or it has no leave types. */
data class MyLeavePolicyUiState(
    val canView: Boolean = false,
    val isLoading: Boolean = false,
    val loadError: Throwable? = null,
    val isLoaded: Boolean = false,
    val summary: MyLeavePolicySummary? = null,
)

/**
 * "Leave Policy" under Settings for an employee whose company shows them their policy (Flutter
 * `GuardLeavePolicyView`): the assigned policy and, for each leave type, its allocation,
 * balance and rules, in sentences.
 */
@HiltViewModel
class MyLeavePolicyViewModel @Inject constructor(
    private val leaves: LeaveRepository,
    private val sessionManager: SessionManager,
) : ViewModel() {

    private val local = MutableStateFlow(Local())

    val state: StateFlow<MyLeavePolicyUiState> = combine(sessionManager.state, local, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(sessionManager.state.value, local.value))

    init {
        load()
    }

    private fun describe(session: SessionState, local: Local): MyLeavePolicyUiState = MyLeavePolicyUiState(
        canView = canView(session),
        isLoading = local.isLoading,
        loadError = local.loadError,
        isLoaded = local.isLoaded,
        summary = local.balances?.let { summary(it, session) },
    )

    /** The same rule as the Settings row: an employee whose company turned the policy on for employees. */
    private fun canView(session: SessionState): Boolean {
        val user = session.user ?: return false
        return session is SessionState.SignedIn && session.accountType == AccountType.GUARD && user.guardLeavePolicyVisible == true
    }

    /** Reads the employee's own balances, which carry the assignment; also the retry and the pull to refresh. */
    fun load() {
        val session = sessionManager.state.value
        val ownId = session.user?.id
        if (!canView(session) || ownId.isNullOrEmpty() || local.value.isLoading) return
        local.update { it.copy(isLoading = true, loadError = null) }
        viewModelScope.launch {
            try {
                val balances = leaves.balances(ownId)
                local.update { it.copy(isLoading = false, isLoaded = true, balances = balances) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                local.update { it.copy(isLoading = false, loadError = failure, isLoaded = false, balances = null) }
            }
        }
    }

    private fun summary(balances: LeaveBalances, session: SessionState): MyLeavePolicySummary? {
        val assignment = balances.assignment ?: return null
        val policyName = assignment.policyName?.takeIf { it.isNotEmpty() } ?: return null
        if (balances.leaveBalances.isEmpty()) return null
        return MyLeavePolicySummary(
            policyName = policyName,
            effectiveDay = assignment.effectiveFrom?.dayAt(CompanyTime.zoneOf(session.user)),
            yearType = LeaveYearType.of(assignment.leaveYearType),
            types = balances.leaveBalances.map(::typeSummary),
        )
    }

    private fun typeSummary(balance: LeaveBalance) = MyLeaveTypeSummary(
        name = balance.leaveName.orEmpty(),
        code = balance.leaveCode.orEmpty(),
        isPaid = balance.leaveType == 1,
        allocated = LeavePolicyRules.number(balance.allocatedDays),
        taken = LeavePolicyRules.number(balance.used),
        remaining = LeavePolicyRules.number(balance.left),
        carryForwardDays = balance.carryForwardDays ?: 0,
        eligibleAfterDays = balance.eligibleAfterDays ?: 0,
        documentRequired = balance.medicalDocumentRequired == true,
        noticeRequired = balance.advanceNoticeRequired == true,
        noticeRules = if (balance.advanceNoticeRequired == true) {
            balance.advanceNoticeDays.map { LeaveNoticeRule(it.leaveDays ?: 0.0, it.applyBeforeDays ?: 0) }
        } else {
            emptyList()
        },
    )

    private data class Local(
        val isLoading: Boolean = false,
        val loadError: Throwable? = null,
        val isLoaded: Boolean = false,
        val balances: LeaveBalances? = null,
    )
}
