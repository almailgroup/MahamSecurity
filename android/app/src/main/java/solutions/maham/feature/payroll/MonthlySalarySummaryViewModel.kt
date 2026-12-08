package solutions.maham.feature.payroll

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import java.time.YearMonth
import java.time.ZoneId
import kotlin.coroutines.cancellation.CancellationException
import kotlin.time.Instant
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.MonthlyPayrollSummary
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.paging.PagingPhase
import solutions.maham.core.payroll.MonthlyPayrollQuery
import solutions.maham.core.payroll.MonthlySalaryRules
import solutions.maham.core.payroll.PayrollAccess
import solutions.maham.core.payroll.PayrollMonth
import solutions.maham.core.payroll.PayrollRecords
import solutions.maham.core.repository.PayrollRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.user
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.core.time.dayAt
import solutions.maham.designsystem.message.AppMessenger

/**
 * @property canCalculate the month is the company's current one and lists someone.
 * @property lastProcessed when the salaries were last worked out: here, or else as the server says.
 */
data class MonthlySalarySummaryUiState(
    val canUse: Boolean = false,
    val period: PayrollMonth,
    val list: PagedList<MonthlyPayrollSummary> = PagedList(),
    val canCalculate: Boolean = false,
    val isCalculating: Boolean = false,
    val lastProcessed: Instant? = null,
    val zone: ZoneId = ZoneId.systemDefault(),
)

/**
 * "Monthly Salary Summary" (Flutter `ReviewAllEmployeesScreen`): each person's salary of the
 * month with its parts, read only. In the company's current month the salaries can be worked
 * out again ("Process Payroll"), and the time that last happened is shown.
 */
@HiltViewModel(assistedFactory = MonthlySalarySummaryViewModel.Factory::class)
class MonthlySalarySummaryViewModel @AssistedInject constructor(
    @Assisted route: MonthlySalarySummaryRoute,
    private val repository: PayrollRepository,
    private val records: PayrollRecords,
    private val sessionManager: SessionManager,
    private val time: TimeSource,
    private val mediaUrls: MediaUrls,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(route: MonthlySalarySummaryRoute): MonthlySalarySummaryViewModel
    }

    private val period = payrollMonth(route.month, route.year, route.userType)

    private val pager = Pager { page, size ->
        repository.monthlySummaries(page, size, MonthlyPayrollQuery(month = period.month, year = period.year, workforce = period.workforce))
    }

    private val local = MutableStateFlow(Local())

    val state: StateFlow<MonthlySalarySummaryUiState> = combine(pager.state, sessionManager.state, local) { list, session, local ->
        val zone = CompanyTime.zoneOf(session.user)
        val canUse = Access.of(session).allows(PayrollAccess.MANAGE)
        val now = YearMonth.from(time.now().dayAt(zone))
        val isLoaded = list.phase == PagingPhase.IDLE
        MonthlySalarySummaryUiState(
            canUse = canUse,
            period = period,
            list = list,
            canCalculate = canUse && isLoaded && MonthlySalaryRules.canCalculate(period, now, list.items.isNotEmpty()),
            isCalculating = local.isCalculating,
            lastProcessed = local.calculatedAt ?: list.items.firstOrNull()?.company?.companyDetails?.salaryUpdateAt,
            zone = zone,
        )
    }.stateIn(viewModelScope, SharingStarted.Eagerly, MonthlySalarySummaryUiState(period = period))

    init {
        refresh()
    }

    fun imageUrl(path: String?): String? = mediaUrls.url(path?.trim())

    fun refresh() {
        if (!Access.of(sessionManager.state.value).allows(PayrollAccess.MANAGE)) return
        viewModelScope.launch { pager.refresh() }
    }

    fun loadMore() {
        viewModelScope.launch { pager.loadMore() }
    }

    fun retry() {
        viewModelScope.launch { pager.retry() }
    }

    /** Works the month's salaries out again. As in Flutter, people without a net wage are not named here. */
    fun calculate() {
        if (!state.value.canCalculate || local.value.isCalculating) return
        local.update { it.copy(isCalculating = true) }
        viewModelScope.launch {
            try {
                repository.calculateSalaries(period.month, period.year, period.workforce)
                local.update { it.copy(calculatedAt = time.now()) }
                records.markChanged()
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(isCalculating = false) }
            }
        }
    }

    private data class Local(val isCalculating: Boolean = false, val calculatedAt: Instant? = null)
}
