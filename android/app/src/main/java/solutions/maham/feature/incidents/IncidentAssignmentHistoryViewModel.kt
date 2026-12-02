package solutions.maham.feature.incidents

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import java.time.ZoneId
import kotlin.coroutines.cancellation.CancellationException
import kotlin.time.Instant
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.core.model.IncidentAssignmentRecord
import solutions.maham.core.repository.IncidentReportRepository
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.user
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource

/** @property error the failure of the last load. */
data class IncidentAssignmentHistoryUiState(
    val entries: List<IncidentAssignmentRecord> = emptyList(),
    val isLoading: Boolean = true,
    val error: Throwable? = null,
    val zone: ZoneId = ZoneId.systemDefault(),
    val now: Instant = Instant.fromEpochMilliseconds(0),
)

/** "Incident Assignment History": who assigned a report to whom, when, and with which note. */
@HiltViewModel(assistedFactory = IncidentAssignmentHistoryViewModel.Factory::class)
class IncidentAssignmentHistoryViewModel @AssistedInject constructor(
    @Assisted private val reportId: String,
    private val repository: IncidentReportRepository,
    sessionManager: SessionManager,
    private val time: TimeSource,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(reportId: String): IncidentAssignmentHistoryViewModel
    }

    private val current = MutableStateFlow(
        IncidentAssignmentHistoryUiState(zone = CompanyTime.zoneOf(sessionManager.state.value.user), now = time.now()),
    )

    val state: StateFlow<IncidentAssignmentHistoryUiState> = current.asStateFlow()

    init {
        load()
    }

    fun load() {
        current.update { it.copy(isLoading = true, error = null, now = time.now()) }
        viewModelScope.launch {
            try {
                val entries = repository.assignmentHistory(reportId)
                current.update { it.copy(entries = entries) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                current.update { it.copy(error = failure) }
            } finally {
                current.update { it.copy(isLoading = false) }
            }
        }
    }
}
