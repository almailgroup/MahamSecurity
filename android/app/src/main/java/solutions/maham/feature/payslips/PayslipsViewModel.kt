package solutions.maham.feature.payslips

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import solutions.maham.core.payroll.PayslipPeriods
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.core.time.dayAt

/**
 * @property years the years on offer, newest first; empty when the join date is not known.
 * @property months the months (1 to 12) of [selectedYear] on offer, newest first.
 * @property subjectId whose payslip the details download, see [PayslipPeriods.subjectId].
 */
data class PayslipsUiState(
    val years: List<Int> = emptyList(),
    val selectedYear: Int,
    val months: List<Int> = emptyList(),
    val subjectId: String? = null,
    val showsYearPicker: Boolean = false,
)

/**
 * The months a guard or a site supervisor can open a payslip for, one year at a time. It opens
 * on the current year of the company's clock.
 */
@HiltViewModel
class PayslipsViewModel @Inject constructor(
    sessionManager: SessionManager,
    private val time: TimeSource,
) : ViewModel() {

    private val choices = MutableStateFlow(Choices(year = today(sessionManager.state.value).year))

    val state: StateFlow<PayslipsUiState> = combine(sessionManager.state, choices, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(sessionManager.state.value, choices.value))

    private fun today(session: SessionState) = time.now().dayAt(CompanyTime.zoneOf(session.user))

    private fun describe(session: SessionState, choices: Choices): PayslipsUiState {
        val user = session.user
        val today = today(session)
        val joinDay = PayslipPeriods.joinDay(user, CompanyTime.zoneOf(user))
        return PayslipsUiState(
            years = PayslipPeriods.years(joinDay, today),
            selectedYear = choices.year,
            months = PayslipPeriods.months(joinDay, choices.year, today),
            subjectId = PayslipPeriods.subjectId(user),
            showsYearPicker = choices.picking,
        )
    }

    fun openYearPicker() {
        choices.update { it.copy(picking = true) }
    }

    fun dismissYearPicker() {
        choices.update { it.copy(picking = false) }
    }

    fun selectYear(year: Int) {
        if (year !in state.value.years) return
        choices.update { Choices(year = year) }
    }

    private data class Choices(val year: Int, val picking: Boolean = false)
}
