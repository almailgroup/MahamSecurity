package solutions.maham.feature.attendance.records

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import java.time.ZoneId
import javax.inject.Inject
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.core.attendance.AttendancePeriod
import solutions.maham.core.model.DailyAttendance
import solutions.maham.core.repository.HomeRepository
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.user
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.core.time.dayAt

/** What the list of the chosen period holds. */
sealed interface OwnAttendanceContent {
    data object Loading : OwnAttendanceContent

    data class Failed(val error: Throwable) : OwnAttendanceContent

    /** @property days newest day first; empty when nothing was recorded in the period. */
    data class Days(val days: List<DailyAttendance>) : OwnAttendanceContent
}

/**
 * @property periods the stretches of days on offer: the last thirty days, then six months.
 * @property selected the index of the one on screen.
 * @property zone the company's clock, on which days and times are shown.
 * @property userName the user's own name, the heading of the check-in places.
 */
data class OwnAttendanceUiState(
    val periods: List<AttendancePeriod>,
    val selected: Int = 0,
    val content: OwnAttendanceContent = OwnAttendanceContent.Loading,
    val zone: ZoneId = ZoneId.systemDefault(),
    val userName: String? = null,
)

/**
 * The attendance of the signed-in guard or site supervisor, one period at a time. It opens on
 * the last thirty days.
 */
@HiltViewModel
class OwnAttendanceViewModel @Inject constructor(
    private val repository: HomeRepository,
    sessionManager: SessionManager,
    time: TimeSource,
) : ViewModel() {

    private val user = sessionManager.state.value.user
    private val zone = CompanyTime.zoneOf(user)

    private val current = MutableStateFlow(
        OwnAttendanceUiState(
            periods = AttendancePeriod.choices(time.now().dayAt(zone)),
            zone = zone,
            userName = user?.name,
        ),
    )

    val state: StateFlow<OwnAttendanceUiState> = current.asStateFlow()

    private var loading: Job? = null

    init {
        load()
    }

    /** Shows another period. Choosing the one on screen loads it again. */
    fun select(index: Int) {
        if (index !in current.value.periods.indices) return
        current.update { it.copy(selected = index) }
        load()
    }

    fun retry() = load()

    private fun load() {
        // A period chosen later wins over one that is still being loaded.
        loading?.cancel()
        val period = current.value.periods[current.value.selected]
        current.update { it.copy(content = OwnAttendanceContent.Loading) }
        loading = viewModelScope.launch {
            val content = try {
                OwnAttendanceContent.Days(repository.attendance(period.from.toString(), period.to.toString()))
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                OwnAttendanceContent.Failed(failure)
            }
            current.update { it.copy(content = content) }
        }
    }
}
