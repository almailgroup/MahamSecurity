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
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.core.incident.IncidentReportRecords
import solutions.maham.core.incident.IncidentViewer
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.IncidentReport
import solutions.maham.core.repository.IncidentReportRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource

/**
 * @property report the row of the list at first, then the report as it is now; null until the
 *   first answer when the screen was opened from a notification.
 * @property error the failure of the last load while nothing could be shown.
 */
data class IncidentReportDetailsUiState(
    val viewer: IncidentViewer,
    val report: IncidentReport? = null,
    val isLoading: Boolean = false,
    val error: Throwable? = null,
    val zone: ZoneId = ZoneId.systemDefault(),
    val now: Instant = Instant.fromEpochMilliseconds(0),
)

/** "Incident Report Details": everything about one report, with the answers of both sides. */
@HiltViewModel(assistedFactory = IncidentReportDetailsViewModel.Factory::class)
class IncidentReportDetailsViewModel @AssistedInject constructor(
    @Assisted private val reportId: String,
    private val repository: IncidentReportRepository,
    private val records: IncidentReportRecords,
    private val sessionManager: SessionManager,
    private val mediaUrls: MediaUrls,
    private val time: TimeSource,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(reportId: String): IncidentReportDetailsViewModel
    }

    private val local = MutableStateFlow(Local(report = records.report(reportId)))

    val state: StateFlow<IncidentReportDetailsUiState> = combine(sessionManager.state, local, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(sessionManager.state.value, local.value))

    init {
        load()
        viewModelScope.launch { records.version.drop(1).collect { load() } }
    }

    private fun describe(session: SessionState, local: Local): IncidentReportDetailsUiState {
        val user = session.user
        return IncidentReportDetailsUiState(
            viewer = IncidentViewer(Access.of(session), user?.id, user?.roleId),
            report = local.report,
            isLoading = local.isLoading,
            error = local.error,
            zone = CompanyTime.zoneOf(user),
            now = time.now(),
        )
    }

    fun load() {
        if (!state.value.viewer.canView || reportId.isEmpty()) return
        local.update { it.copy(isLoading = true, error = null) }
        viewModelScope.launch {
            try {
                val report = repository.report(reportId)
                records.remember(report)
                local.update { it.copy(report = report) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                local.update { it.copy(error = failure) }
            } finally {
                local.update { it.copy(isLoading = false) }
            }
        }
    }

    fun fileUrl(path: String): String? = mediaUrls.fileUrl(path)

    private data class Local(val report: IncidentReport?, val isLoading: Boolean = false, val error: Throwable? = null)
}
