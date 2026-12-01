package solutions.maham.feature.attendance.records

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
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.core.model.DailyAttendance
import solutions.maham.core.repository.AttendanceRepository
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.user
import solutions.maham.core.time.CompanyTime
import solutions.maham.navigation.AttendanceInfoRoute

/** What the screen of the user's own day holds. */
sealed interface OwnAttendanceDayContent {
    data object Loading : OwnAttendanceDayContent

    data class Failed(val error: Throwable) : OwnAttendanceDayContent

    /** There is no day to show, or the day has no check-ins. */
    data object Empty : OwnAttendanceDayContent

    data class Day(val day: DailyAttendance) : OwnAttendanceDayContent
}

/** @property zone the company's clock, on which the day and its times are shown. */
data class OwnAttendanceDayUiState(
    val content: OwnAttendanceDayContent = OwnAttendanceDayContent.Loading,
    val zone: ZoneId = ZoneId.systemDefault(),
)

/**
 * One day of the signed-in guard or site supervisor: the shift, the first check-in, the last
 * check-out and every check-in with its place. Home opens it for the latest day.
 */
@HiltViewModel(assistedFactory = OwnAttendanceDayViewModel.Factory::class)
class OwnAttendanceDayViewModel @AssistedInject constructor(
    @Assisted private val route: AttendanceInfoRoute,
    private val repository: AttendanceRepository,
    sessionManager: SessionManager,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(route: AttendanceInfoRoute): OwnAttendanceDayViewModel
    }

    private val current = MutableStateFlow(
        OwnAttendanceDayUiState(zone = CompanyTime.zoneOf(sessionManager.state.value.user)),
    )

    val state: StateFlow<OwnAttendanceDayUiState> = current.asStateFlow()

    private var loading: Job? = null

    init {
        load()
    }

    fun retry() = load()

    private fun load() {
        val attendanceId = route.attendanceId
        // Nothing was recorded yet: Home has no day to name, and the server has none to send.
        if (attendanceId.isNullOrEmpty()) {
            current.update { it.copy(content = OwnAttendanceDayContent.Empty) }
            return
        }
        loading?.cancel()
        current.update { it.copy(content = OwnAttendanceDayContent.Loading) }
        loading = viewModelScope.launch {
            val content = try {
                val day = repository.day(attendanceId)
                if (day.attendances.isEmpty()) OwnAttendanceDayContent.Empty else OwnAttendanceDayContent.Day(day)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                OwnAttendanceDayContent.Failed(failure)
            }
            current.update { it.copy(content = content) }
        }
    }
}
