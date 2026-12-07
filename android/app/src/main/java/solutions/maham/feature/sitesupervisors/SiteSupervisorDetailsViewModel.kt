package solutions.maham.feature.sitesupervisors

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import java.time.ZoneId
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.employee.EmployeeChanges
import solutions.maham.core.employee.EmployeeDetailRow
import solutions.maham.core.employee.EmployeeDetailSection
import solutions.maham.core.employee.EmployeeDocumentTile
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.repository.SiteSupervisorRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.sitesupervisor.SiteSupervisor
import solutions.maham.core.sitesupervisor.SiteSupervisorDetailsRules
import solutions.maham.core.sitesupervisor.SiteSupervisorRules
import solutions.maham.core.sitesupervisor.SupervisorSite
import solutions.maham.core.time.CompanyTime
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.employees.filled

/**
 * @property supervisor the record as last read; the screen shows it while it is read again.
 * @property error why the first read failed.
 */
data class SiteSupervisorDetailsUiState(
    val canView: Boolean = false,
    val supervisor: SiteSupervisor? = null,
    val loading: Boolean = false,
    val error: Throwable? = null,
    val zone: ZoneId = ZoneId.systemDefault(),
) {
    val stats: List<EmployeeDetailRow>
        get() = supervisor?.let(SiteSupervisorDetailsRules::stats).orEmpty()

    val sections: List<EmployeeDetailSection>
        get() = supervisor?.let { SiteSupervisorDetailsRules.sections(it, zone) }.orEmpty()

    val documentTiles: List<EmployeeDocumentTile>
        get() = supervisor?.let(SiteSupervisorDetailsRules::documentTiles).orEmpty()

    /** "Assigned Sites": each named site the supervisor looks after, with whether it is on. */
    val assignedSites: List<SupervisorSite>
        get() = supervisor?.sites.orEmpty().filter { it.name.filled() != null }
}

/**
 * "Site Supervisor Details" (Flutter `SiteSupervisorDetailsView`): a supervisor's whole record,
 * read only, laid out as an employee's, with the sites they look after.
 */
@HiltViewModel(assistedFactory = SiteSupervisorDetailsViewModel.Factory::class)
class SiteSupervisorDetailsViewModel @AssistedInject constructor(
    @Assisted private val supervisorId: String,
    private val repository: SiteSupervisorRepository,
    private val changes: EmployeeChanges,
    private val sessionManager: SessionManager,
    private val messenger: AppMessenger,
    private val mediaUrls: MediaUrls,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(supervisorId: String): SiteSupervisorDetailsViewModel
    }

    private val local = MutableStateFlow(Local())

    val state: StateFlow<SiteSupervisorDetailsUiState> = combine(sessionManager.state, local, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(sessionManager.state.value, local.value))

    init {
        if (state.value.canView) load()
        // An edit, a new password or a new leave policy made above this screen is read again.
        viewModelScope.launch { changes.version.drop(1).collect { if (state.value.canView) load() } }
    }

    private fun describe(session: SessionState, local: Local) = SiteSupervisorDetailsUiState(
        canView = SiteSupervisorRules.canView(Access.of(session)),
        supervisor = local.supervisor,
        loading = local.loading,
        error = local.error,
        zone = CompanyTime.zoneOf(session.user),
    )

    /** The first read, a pull and a retry; the record shown stays on screen while it is read again. */
    fun load() {
        if (supervisorId.isEmpty() || local.value.loading) return
        local.update { it.copy(loading = true, error = null) }
        viewModelScope.launch {
            try {
                val supervisor = repository.supervisor(supervisorId)
                local.update { it.copy(supervisor = supervisor) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                if (local.value.supervisor == null) local.update { it.copy(error = failure) } else messenger.showError(failure)
            } finally {
                local.update { it.copy(loading = false) }
            }
        }
    }

    fun pictureUrl(path: String?): String? = mediaUrls.fileUrl(path)

    fun fileUrl(path: String?): String? = mediaUrls.fileUrl(path?.trim()?.ifEmpty { null })

    /** After the screen copied the supervisor's ID. */
    fun numberCopied() {
        messenger.showSuccess(uiText(R.string.copied_to_clipboard))
    }

    private data class Local(
        val supervisor: SiteSupervisor? = null,
        val loading: Boolean = false,
        val error: Throwable? = null,
    )
}
