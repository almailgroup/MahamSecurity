package solutions.maham.feature.schedule

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import java.time.ZoneId
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.core.model.AssignedShift
import solutions.maham.core.repository.ScheduleRepository
import solutions.maham.core.schedule.MySchedules
import solutions.maham.core.schedule.OpenedSchedules
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.user
import solutions.maham.core.time.CompanyTime
import solutions.maham.navigation.ShiftDetailsRoute

sealed interface ShiftDetailsContent {
    data object Loading : ShiftDetailsContent

    data class Failed(val error: Throwable) : ShiftDetailsContent

    /** The schedule is no longer assigned: cancelled or deleted since it was listed. */
    data object Missing : ShiftDetailsContent

    data class Loaded(val schedule: AssignedShift) : ShiftDetailsContent
}

data class ShiftDetailsUiState(
    val content: ShiftDetailsContent = ShiftDetailsContent.Loading,
    val zone: ZoneId = ZoneId.systemDefault(),
)

/**
 * One schedule of the signed-in guard or site supervisor: the record the list or Home opened
 * it from, or, when that is gone (the app was restored), the record found again on the server.
 */
@HiltViewModel(assistedFactory = ShiftDetailsViewModel.Factory::class)
class ShiftDetailsViewModel @AssistedInject constructor(
    @Assisted route: ShiftDetailsRoute,
    private val repository: ScheduleRepository,
    opened: OpenedSchedules,
    sessionManager: SessionManager,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(route: ShiftDetailsRoute): ShiftDetailsViewModel
    }

    private val schedulingId = route.schedulingId
    private val user = sessionManager.state.value.user

    private val current = MutableStateFlow(ShiftDetailsUiState(zone = CompanyTime.zoneOf(user)))

    val state: StateFlow<ShiftDetailsUiState> = current.asStateFlow()

    init {
        val known = opened.find(schedulingId)
        if (known != null) current.update { it.copy(content = ShiftDetailsContent.Loaded(known)) } else load()
    }

    fun retry() = load()

    private fun load() {
        current.update { it.copy(content = ShiftDetailsContent.Loading) }
        viewModelScope.launch {
            val content = try {
                repository.allMySchedules(MySchedules.assigneeUserTypeFor(user?.accountType))
                    .firstOrNull { it.id == schedulingId }
                    ?.let(ShiftDetailsContent::Loaded)
                    ?: ShiftDetailsContent.Missing
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                ShiftDetailsContent.Failed(failure)
            }
            current.update { it.copy(content = content) }
        }
    }
}
