package solutions.maham.feature.employees

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import java.time.ZoneId
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.employee.Employee
import solutions.maham.core.employee.EmployeeBalanceLine
import solutions.maham.core.employee.EmployeeChanges
import solutions.maham.core.employee.EmployeeDetailRow
import solutions.maham.core.employee.EmployeeDetailSection
import solutions.maham.core.employee.EmployeeDetailsRules
import solutions.maham.core.employee.EmployeeDocumentTile
import solutions.maham.core.employee.EmployeeHeader
import solutions.maham.core.employee.EmployeeRules
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.repository.EmployeeRepository
import solutions.maham.core.repository.LeaveRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.time.CompanyTime
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText

/**
 * "Leave Balances - Policy" while it is open.
 *
 * @property policyName the policy the balances name, else the one of the record.
 */
data class EmployeeBalancesUiState(
    val policyName: String? = null,
    val lines: List<EmployeeBalanceLine> = emptyList(),
    val loading: Boolean = true,
    val error: Throwable? = null,
)

/**
 * @property employee the record as last read; the screen shows it while it is read again.
 * @property error why the first read failed.
 * @property siteName the site's name, looked up in the site list when the record has its id only.
 */
data class EmployeeDetailsUiState(
    val canView: Boolean = false,
    val employee: Employee? = null,
    val loading: Boolean = false,
    val error: Throwable? = null,
    val siteName: String? = null,
    val zone: ZoneId = ZoneId.systemDefault(),
    val balances: EmployeeBalancesUiState? = null,
) {
    val header: EmployeeHeader?
        get() = employee?.let(EmployeeDetailsRules::header)

    val stats: List<EmployeeDetailRow>
        get() = employee?.let { EmployeeDetailsRules.stats(it, siteName) }.orEmpty()

    val sections: List<EmployeeDetailSection>
        get() = employee?.let { EmployeeDetailsRules.sections(it, siteName, zone) }.orEmpty()

    val documentTiles: List<EmployeeDocumentTile>
        get() = employee?.let(EmployeeDetailsRules::documentTiles).orEmpty()
}

/**
 * "Employee Details" (Flutter `GuardDetailsView`): an employee's whole record, read only, with
 * their leave balances and a way to their payroll history.
 */
@HiltViewModel(assistedFactory = EmployeeDetailsViewModel.Factory::class)
class EmployeeDetailsViewModel @AssistedInject constructor(
    @Assisted private val employeeId: String,
    private val repository: EmployeeRepository,
    private val leaves: LeaveRepository,
    private val changes: EmployeeChanges,
    private val sessionManager: SessionManager,
    private val messenger: AppMessenger,
    private val mediaUrls: MediaUrls,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(employeeId: String): EmployeeDetailsViewModel
    }

    private val local = MutableStateFlow(Local())
    private var balancesJob: Job? = null

    val state: StateFlow<EmployeeDetailsUiState> = combine(sessionManager.state, local, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(sessionManager.state.value, local.value))

    init {
        if (state.value.canView) load()
        // An edit, a new password or a new leave policy made above this screen is read again.
        viewModelScope.launch { changes.version.drop(1).collect { if (state.value.canView) load() } }
    }

    private fun describe(session: SessionState, local: Local) = EmployeeDetailsUiState(
        canView = Access.of(session).allows(EmployeeRules.VIEW),
        employee = local.employee,
        loading = local.loading,
        error = local.error,
        siteName = local.employee?.let { EmployeeDetailsRules.siteName(it, local.listedSiteName) },
        zone = CompanyTime.zoneOf(session.user),
        balances = local.balances,
    )

    /** The record shown stays on screen while it is read again; only a failed first read replaces it. */
    fun load() {
        if (employeeId.isEmpty()) return
        local.update { it.copy(loading = true, error = null) }
        viewModelScope.launch {
            try {
                val employee = repository.employee(employeeId)
                local.update { it.copy(employee = employee) }
                findSiteName(employee)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                if (local.value.employee == null) local.update { it.copy(error = failure) } else messenger.showError(failure)
            } finally {
                local.update { it.copy(loading = false) }
            }
        }
    }

    /** Flutter `fetchGuardDetails`: nothing is shown when the site list cannot be read. */
    private suspend fun findSiteName(employee: Employee) {
        if (!EmployeeDetailsRules.needsSiteName(employee)) return
        val name = try {
            repository.sites().firstOrNull { it.id == employee.siteId }?.name
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (_: Exception) {
            null
        }
        local.update { it.copy(listedSiteName = name) }
    }

    fun pictureUrl(path: String?): String? = mediaUrls.fileUrl(path)

    fun fileUrl(path: String?): String? = mediaUrls.fileUrl(path?.trim()?.ifEmpty { null })

    /** After the screen copied the employee number. */
    fun numberCopied() {
        messenger.showSuccess(uiText(R.string.copied_to_clipboard))
    }

    fun openBalances() {
        val policyName = local.value.employee?.leavePolicy?.policyName.filled()
        local.update { it.copy(balances = EmployeeBalancesUiState(policyName = policyName)) }
        readBalances()
    }

    fun retryBalances() {
        if (local.value.balances == null) return
        readBalances()
    }

    fun closeBalances() {
        balancesJob?.cancel()
        local.update { it.copy(balances = null) }
    }

    private fun readBalances() {
        balancesJob?.cancel()
        updateBalances { it.copy(loading = true, error = null) }
        balancesJob = viewModelScope.launch {
            try {
                val answer = leaves.balances(employeeId)
                updateBalances { sheet ->
                    sheet.copy(
                        policyName = answer.assignment?.policyName.filled() ?: sheet.policyName,
                        lines = answer.leaveBalances.map(EmployeeBalanceLine::of),
                        loading = false,
                    )
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                updateBalances { it.copy(loading = false, error = failure) }
            }
        }
    }

    private fun updateBalances(change: (EmployeeBalancesUiState) -> EmployeeBalancesUiState) {
        local.update { current -> current.balances?.let { current.copy(balances = change(it)) } ?: current }
    }

    private data class Local(
        val employee: Employee? = null,
        val loading: Boolean = false,
        val error: Throwable? = null,
        val listedSiteName: String? = null,
        val balances: EmployeeBalancesUiState? = null,
    )
}
