package solutions.maham.feature.complaints

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import java.time.ZoneId
import kotlin.coroutines.cancellation.CancellationException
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
import solutions.maham.core.complaint.ComplaintRecords
import solutions.maham.core.complaint.ComplaintViewer
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.Complaint
import solutions.maham.core.model.ComplaintReviewStatus
import solutions.maham.core.model.ComplaintStatus
import solutions.maham.core.repository.ComplaintRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.time.CompanyTime

/**
 * @property complaint what is known: the row of the list at first, then the details with the
 *   history; null until the first answer when the screen was opened from a notification.
 * @property error the failure of the last load while nothing could be shown.
 */
data class ComplaintDetailsUiState(
    val viewer: ComplaintViewer,
    val complaint: Complaint? = null,
    val isLoading: Boolean = false,
    val hasDetails: Boolean = false,
    val error: Throwable? = null,
    val zone: ZoneId = ZoneId.systemDefault(),
) {
    /** A company role needs `complaint_view_details`. */
    val canView: Boolean
        get() = viewer.canView && viewer.canViewDetails

    val canApprove: Boolean
        get() = complaint != null && viewer.canApprove(complaint)

    val reassigns: Boolean
        get() = complaint != null && viewer.reassigns(complaint)

    val canReply: Boolean
        get() = complaint != null && viewer.canReply(complaint)

    /** Only a guard changes their complaint from here, while it waits for review. */
    val canEdit: Boolean
        get() = viewer.isGuard && complaint?.reviewStatus == ComplaintReviewStatus.PENDING_REVIEW

    val isClosed: Boolean
        get() = complaint?.status == ComplaintStatus.CLOSED
}

sealed interface ComplaintDetailsEvent {
    data class OpenForm(val complaintId: String) : ComplaintDetailsEvent

    data class OpenReply(val complaintId: String) : ComplaintDetailsEvent

    data class OpenAssign(val complaintId: String, val reassign: Boolean) : ComplaintDetailsEvent
}

/** "Complaint Details": the complaint with its files, reply and history, and what may be done with it. */
@HiltViewModel(assistedFactory = ComplaintDetailsViewModel.Factory::class)
class ComplaintDetailsViewModel @AssistedInject constructor(
    @Assisted private val complaintId: String,
    private val repository: ComplaintRepository,
    private val records: ComplaintRecords,
    private val sessionManager: SessionManager,
    private val mediaUrls: MediaUrls,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(complaintId: String): ComplaintDetailsViewModel
    }

    private val local = MutableStateFlow(Local(complaint = records.complaint(complaintId)))

    private val eventChannel = Channel<ComplaintDetailsEvent>(Channel.BUFFERED)

    val events: Flow<ComplaintDetailsEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<ComplaintDetailsUiState> = combine(sessionManager.state, local, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(sessionManager.state.value, local.value))

    init {
        load()
        // A reply, a change or an assignment made from here is read back at once.
        viewModelScope.launch { records.version.drop(1).collect { load() } }
    }

    private fun describe(session: SessionState, local: Local) = ComplaintDetailsUiState(
        viewer = ComplaintViewer(Access.of(session)),
        complaint = local.complaint,
        isLoading = local.isLoading,
        hasDetails = local.hasDetails,
        error = local.error,
        zone = CompanyTime.zoneOf(session.user),
    )

    fun load() {
        if (!state.value.canView || complaintId.isEmpty()) return
        local.update { it.copy(isLoading = true, error = null) }
        viewModelScope.launch {
            try {
                val complaint = repository.complaint(complaintId)
                records.remember(complaint)
                local.update { it.copy(complaint = complaint, hasDetails = true) }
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

    fun edit() {
        if (state.value.canEdit) eventChannel.trySend(ComplaintDetailsEvent.OpenForm(complaintId))
    }

    fun reply() {
        if (state.value.canReply) eventChannel.trySend(ComplaintDetailsEvent.OpenReply(complaintId))
    }

    fun approve() {
        val current = state.value
        if (current.canApprove) eventChannel.trySend(ComplaintDetailsEvent.OpenAssign(complaintId, current.reassigns))
    }

    private data class Local(
        val complaint: Complaint?,
        val isLoading: Boolean = false,
        val hasDetails: Boolean = false,
        val error: Throwable? = null,
    )
}
