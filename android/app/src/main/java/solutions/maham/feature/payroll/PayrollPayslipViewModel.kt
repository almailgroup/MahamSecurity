package solutions.maham.feature.payroll

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import java.io.IOException
import java.time.LocalDate
import java.time.YearMonth
import java.time.ZoneId
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.Job
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.export.ExportFileStore
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.model.MonthlyPayrollSummary
import solutions.maham.core.model.PayrollProfile
import solutions.maham.core.network.ApiException
import solutions.maham.core.payroll.PayrollAccess
import solutions.maham.core.payroll.PayrollPayslipNotice
import solutions.maham.core.payroll.PayrollPayslips
import solutions.maham.core.payroll.PayslipPeriods
import solutions.maham.core.repository.PayrollRepository
import solutions.maham.core.repository.PayslipRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.core.time.dayAt
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText

sealed interface PayrollPayslipPhase {
    data object Loading : PayrollPayslipPhase

    data class Failed(val error: Throwable) : PayrollPayslipPhase

    data object Loaded : PayrollPayslipPhase
}

/** Which picker sheet is open. */
enum class PayrollPayslipPicker { MONTH, YEAR }

/**
 * @property notice why the month has no payslip; null when [summary] is a released payslip.
 * @property joinDay the person's join day on the company's clock.
 */
data class PayrollPayslipUiState(
    val canView: Boolean = false,
    val phase: PayrollPayslipPhase = PayrollPayslipPhase.Loading,
    val month: YearMonth,
    val years: List<Int> = emptyList(),
    val months: List<Int> = emptyList(),
    val profile: PayrollProfile? = null,
    val summary: MonthlyPayrollSummary? = null,
    val notice: PayrollPayslipNotice? = null,
    val joinDay: LocalDate? = null,
    val showsPickers: Boolean = false,
    val isLoadingMonth: Boolean = false,
    val canDownload: Boolean = false,
    val isDownloading: Boolean = false,
    val picker: PayrollPayslipPicker? = null,
    val zone: ZoneId = ZoneId.systemDefault(),
)

/**
 * "Pay Slip" for one person (Flutter `ReleaseSalaryScreen`): a month and a year to choose, from
 * the month the person joined up to last month, and that month's payslip once the salary was
 * released, which can be downloaded as a PDF. Months without one say why. It opens on last
 * month; in January that is December of the year before.
 */
@HiltViewModel(assistedFactory = PayrollPayslipViewModel.Factory::class)
class PayrollPayslipViewModel @AssistedInject constructor(
    @Assisted private val route: PayrollPayslipRoute,
    private val repository: PayrollRepository,
    private val payslips: PayslipRepository,
    private val files: ExportFileStore,
    private val sessionManager: SessionManager,
    private val time: TimeSource,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(route: PayrollPayslipRoute): PayrollPayslipViewModel
    }

    private val workforce = workforceOf(route.userType)

    private val local = MutableStateFlow(Local(month = PayrollPayslips.previousMonth(today(sessionManager.state.value))))

    val state: StateFlow<PayrollPayslipUiState> = combine(sessionManager.state, local, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(sessionManager.state.value, local.value))

    private var monthJob: Job? = null

    init {
        load()
    }

    private fun zone(session: SessionState): ZoneId = CompanyTime.zoneOf(session.user)

    private fun today(session: SessionState): LocalDate = time.now().dayAt(zone(session))

    private fun describe(session: SessionState, local: Local): PayrollPayslipUiState {
        val zone = zone(session)
        val today = time.now().dayAt(zone)
        val joinDay = PayrollPayslips.joinDay(local.profile, local.summary, zone)
        val lastDay = PayrollPayslips.lastDay(local.summary, today, zone)
        val loaded = local.phase == PayrollPayslipPhase.Loaded
        return PayrollPayslipUiState(
            canView = Access.of(session).allows(PayrollAccess.PAYSLIPS),
            phase = local.phase,
            month = local.month,
            years = PayrollPayslips.pickableYears(joinDay, lastDay, today),
            months = PayrollPayslips.months(local.month.year, joinDay, lastDay, today),
            profile = local.profile,
            summary = local.summary,
            notice = PayrollPayslips.notice(local.summary, local.profile, joinDay, today, zone),
            joinDay = joinDay,
            showsPickers = loaded && PayrollPayslips.showsPickers(joinDay, today),
            isLoadingMonth = local.isLoadingMonth,
            canDownload = loaded && !local.isLoadingMonth && PayrollPayslips.canDownload(local.summary, joinDay, today),
            isDownloading = local.isDownloading,
            picker = local.picker,
            zone = zone,
        )
    }

    fun retry() = load()

    /** Reads the person and the chosen month together. */
    private fun load() {
        if (!state.value.canView) return
        local.update { it.copy(phase = PayrollPayslipPhase.Loading) }
        viewModelScope.launch {
            val month = local.value.month
            try {
                val (profile, summary) = coroutineScope {
                    val person = async { repository.profile(route.personId, workforce) }
                    val record = async { repository.monthlySummary(route.personId, month.monthValue, month.year) }
                    person.await() to record.await()
                }
                local.update { it.copy(phase = PayrollPayslipPhase.Loaded, profile = profile, summary = summary) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                local.update { it.copy(phase = PayrollPayslipPhase.Failed(failure)) }
            }
        }
    }

    private fun loadMonth() {
        val month = local.value.month
        monthJob?.cancel()
        local.update { it.copy(isLoadingMonth = true) }
        monthJob = viewModelScope.launch {
            try {
                val summary = repository.monthlySummary(route.personId, month.monthValue, month.year)
                local.update { it.copy(summary = summary, isLoadingMonth = false) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                local.update { it.copy(summary = null, isLoadingMonth = false) }
                messenger.showError(failure)
            }
        }
    }

    fun openPicker(picker: PayrollPayslipPicker) = local.update { it.copy(picker = picker) }

    fun dismissPicker() = local.update { it.copy(picker = null) }

    fun selectMonth(month: Int) {
        val current = local.value.month
        local.update { it.copy(picker = null) }
        if (month == current.monthValue || month !in 1..MONTHS) return
        local.update { it.copy(month = current.withMonth(month)) }
        loadMonth()
    }

    /** A year whose months do not include the chosen one moves to its last month. */
    fun selectYear(year: Int) {
        val current = local.value.month
        local.update { it.copy(picker = null) }
        if (year == current.year || year !in state.value.years) return
        val session = sessionManager.state.value
        val zone = zone(session)
        val today = today(session)
        val joinDay = PayrollPayslips.joinDay(local.value.profile, local.value.summary, zone)
        val available = PayrollPayslips.months(year, joinDay, PayrollPayslips.lastDay(local.value.summary, today, zone), today)
        local.update { it.copy(month = YearMonth.of(year, PayrollPayslips.monthAfterYearChange(current.monthValue, available))) }
        loadMonth()
    }

    /**
     * Fetches the PDF, saves it in the phone's Downloads, says so and opens it. Any failure is
     * reported as "Download failed.", as in the Flutter app.
     */
    fun download() {
        val state = state.value
        val personId = state.summary?.id ?: return
        if (!state.canDownload || state.isDownloading) return
        local.update { it.copy(isDownloading = true) }
        viewModelScope.launch {
            try {
                val bytes = payslips.downloadPayslip(personId, state.month.monthValue, state.month.year)
                val file = files.save(bytes, PayslipPeriods.fileName(time.now()), ExportFormat.PDF)
                messenger.showSuccess(uiText(R.string.transaction_invoice_downloaded))
                if (!files.open(file)) messenger.show(uiText(R.string.export_open_unavailable), MessageKind.ERROR)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (_: ApiException.SessionEnded) {
                // The app is on its way to sign-in; there is nothing to say.
            } catch (_: ApiException) {
                messenger.show(uiText(R.string.download_failed), MessageKind.ERROR)
            } catch (_: IOException) {
                messenger.show(uiText(R.string.download_failed), MessageKind.ERROR)
            } finally {
                local.update { it.copy(isDownloading = false) }
            }
        }
    }

    private data class Local(
        val month: YearMonth,
        val phase: PayrollPayslipPhase = PayrollPayslipPhase.Loading,
        val profile: PayrollProfile? = null,
        val summary: MonthlyPayrollSummary? = null,
        val isLoadingMonth: Boolean = false,
        val isDownloading: Boolean = false,
        val picker: PayrollPayslipPicker? = null,
    )

    private companion object {
        const val MONTHS = 12
    }
}
