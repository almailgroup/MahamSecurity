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
import kotlinx.coroutines.Job
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.core.model.PayrollDashboardSummary
import solutions.maham.core.model.PayrollMonthStatus
import solutions.maham.core.payroll.PayrollAccess
import solutions.maham.core.payroll.PayrollDashboard
import solutions.maham.core.payroll.PayrollDashboardTile
import solutions.maham.core.payroll.PayrollMonth
import solutions.maham.core.payroll.PayrollMonthCard
import solutions.maham.core.payroll.PayrollRecords
import solutions.maham.core.repository.PayrollRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.task.TaskWorkforce
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.core.time.dayAt
import solutions.maham.designsystem.message.AppMessenger

sealed interface ManagePayslipsPhase {
    data object Loading : ManagePayslipsPhase

    data class Failed(val error: Throwable) : ManagePayslipsPhase

    data object Loaded : ManagePayslipsPhase
}

data class ManagePayslipsUiState(
    val canUse: Boolean = false,
    val workforce: TaskWorkforce,
    val phase: ManagePayslipsPhase = ManagePayslipsPhase.Loading,
    val selected: YearMonth,
    val years: List<Int> = emptyList(),
    val cards: List<PayrollMonthCard> = emptyList(),
    val summary: PayrollDashboardSummary? = null,
    val isLoadingSummary: Boolean = false,
    val canProcess: Boolean = false,
    val enabledTiles: Set<PayrollDashboardTile> = emptySet(),
    val showsYearPicker: Boolean = false,
    val zone: ZoneId = ZoneId.systemDefault(),
)

/**
 * "Manage Payslips" (Flutter `ManagePayslipsScreen`) of one workforce: a year, its months with
 * how far their payroll got, and for the chosen month the way to process and review it, its
 * leave, bank details, bonuses and penalties, and its totals. Months are compared by year and
 * month on the company's clock. Changes saved under it load it again.
 */
@HiltViewModel(assistedFactory = ManagePayslipsViewModel.Factory::class)
class ManagePayslipsViewModel @AssistedInject constructor(
    @Assisted private val route: ManagePayslipsRoute,
    private val repository: PayrollRepository,
    private val records: PayrollRecords,
    private val sessionManager: SessionManager,
    private val time: TimeSource,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(route: ManagePayslipsRoute): ManagePayslipsViewModel
    }

    private val workforce = workforceOf(route.userType)

    private val local = MutableStateFlow(Local(selected = now(sessionManager.state.value)))

    private val eventChannel = Channel<PayrollMonthDestination>(Channel.BUFFERED)

    /** Where a button or a tile goes. */
    val events: Flow<PayrollMonthDestination> = eventChannel.receiveAsFlow()

    val state: StateFlow<ManagePayslipsUiState> = combine(sessionManager.state, local, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(sessionManager.state.value, local.value))

    private var statusJob: Job? = null
    private var summaryJob: Job? = null

    init {
        load()
        viewModelScope.launch { records.version.drop(1).collect { refresh() } }
    }

    private fun zone(session: SessionState): ZoneId = CompanyTime.zoneOf(session.user)

    private fun now(session: SessionState): YearMonth = YearMonth.from(time.now().dayAt(zone(session)))

    /** The company's own account was created in this month; nothing before it is shown. */
    private fun start(session: SessionState): YearMonth? = session.user?.createdAt?.dayAt(zone(session))?.let(YearMonth::from)

    private fun describe(session: SessionState, local: Local): ManagePayslipsUiState {
        val now = now(session)
        val selected = local.selected
        val state = local.statuses.firstOrNull { it.month == selected.monthValue && (it.year ?: selected.year) == selected.year }?.state
        return ManagePayslipsUiState(
            canUse = Access.of(session).allows(PayrollAccess.MANAGE),
            workforce = workforce,
            phase = local.phase,
            selected = selected,
            years = PayrollDashboard.years(start(session), now),
            cards = PayrollDashboard.cards(local.statuses, selected.year, selected, now, start(session)),
            summary = local.summary,
            isLoadingSummary = local.isLoadingSummary,
            canProcess = PayrollDashboard.canProcess(selected, now),
            enabledTiles = PayrollDashboardTile.entries.filter { PayrollDashboard.isEnabled(it, state, selected, now) }.toSet(),
            showsYearPicker = local.picking,
            zone = zone(session),
        )
    }

    fun retry() = load()

    private fun load() {
        if (!state.value.canUse) return
        local.update { it.copy(phase = ManagePayslipsPhase.Loading) }
        refresh()
    }

    /** Reads the year's months and the chosen month's totals; pull to refresh does the same. */
    fun refresh() {
        if (!state.value.canUse) return
        loadStatuses()
        loadSummary()
    }

    private fun loadStatuses() {
        val year = local.value.selected.year
        statusJob?.cancel()
        statusJob = viewModelScope.launch {
            try {
                val statuses = repository.monthStatuses(year, workforce)
                local.update { it.copy(statuses = statuses, phase = ManagePayslipsPhase.Loaded) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                if (local.value.phase == ManagePayslipsPhase.Loaded) {
                    messenger.showError(failure)
                } else {
                    local.update { it.copy(phase = ManagePayslipsPhase.Failed(failure)) }
                }
            }
        }
    }

    private fun loadSummary() {
        val month = local.value.selected
        summaryJob?.cancel()
        local.update { it.copy(isLoadingSummary = true) }
        summaryJob = viewModelScope.launch {
            try {
                val summary = repository.dashboardSummary(month.monthValue, month.year, workforce)
                local.update { it.copy(summary = summary, isLoadingSummary = false) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                local.update { it.copy(isLoadingSummary = false) }
                messenger.showError(failure)
            }
        }
    }

    fun openYearPicker() = local.update { it.copy(picking = true) }

    fun dismissYearPicker() = local.update { it.copy(picking = false) }

    /** The current year opens on the current month, any other on January. */
    fun selectYear(year: Int) {
        val state = state.value
        local.update { it.copy(picking = false) }
        if (!state.canUse || year !in state.years || year == state.selected.year) return
        val month = PayrollDashboard.monthOfYear(year, now(sessionManager.state.value))
        local.update { it.copy(selected = month, statuses = emptyList(), summary = null, phase = ManagePayslipsPhase.Loading) }
        refresh()
    }

    fun select(card: PayrollMonthCard) {
        if (!state.value.canUse || !card.isSelectable || card.isSelected) return
        local.update { it.copy(selected = card.month) }
        loadSummary()
    }

    private fun period(): PayrollMonth = local.value.selected.let { PayrollMonth(it.monthValue, it.year, workforce) }

    fun processPayroll() {
        if (state.value.canUse && state.value.canProcess) eventChannel.trySend(PayrollMonthDestination.Process(period()))
    }

    fun reviewAll() {
        if (state.value.canUse) eventChannel.trySend(PayrollMonthDestination.Review(period()))
    }

    fun open(tile: PayrollDashboardTile) {
        val state = state.value
        if (!state.canUse || tile !in state.enabledTiles) return
        val period = period()
        eventChannel.trySend(
            when (tile) {
                PayrollDashboardTile.LEAVE_SUMMARY -> PayrollMonthDestination.LeaveSummary(period)
                PayrollDashboardTile.BANK_DETAILS -> PayrollMonthDestination.BankDetails(period)
                PayrollDashboardTile.BONUSES -> PayrollMonthDestination.Bonuses(period)
                PayrollDashboardTile.PENALTIES -> PayrollMonthDestination.Penalties(period)
            },
        )
    }

    private data class Local(
        val selected: YearMonth,
        val phase: ManagePayslipsPhase = ManagePayslipsPhase.Loading,
        val statuses: List<PayrollMonthStatus> = emptyList(),
        val summary: PayrollDashboardSummary? = null,
        val isLoadingSummary: Boolean = false,
        val picking: Boolean = false,
    )
}
