package solutions.maham.feature.peer

import androidx.compose.foundation.text.input.TextFieldState
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import java.io.File
import java.time.ZoneId
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.location.DeviceLocator
import solutions.maham.core.model.PeerVerification
import solutions.maham.core.peer.PeerSubmitBody
import solutions.maham.core.peer.PeerVerificationRecords
import solutions.maham.core.peer.peerVerificationPhotoFolder
import solutions.maham.core.repository.PeerVerificationRepository
import solutions.maham.core.repository.UploadRepository
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.user
import solutions.maham.core.task.LocalFile
import solutions.maham.core.time.CompanyTime
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText

/**
 * @property row the check being answered; null when it is no longer known (the app was
 *   restarted on this screen), and the screen then closes.
 * @property photo the photo taken, shown before it is sent.
 */
data class PeerVerificationCaptureUiState(
    val row: PeerVerification? = null,
    val photo: LocalFile? = null,
    val isSubmitting: Boolean = false,
    val zone: ZoneId = ZoneId.systemDefault(),
)

sealed interface PeerVerificationCaptureEvent {
    /** The app needs the location permission before it can send. */
    data object AskLocation : PeerVerificationCaptureEvent

    data object Submitted : PeerVerificationCaptureEvent

    data object Close : PeerVerificationCaptureEvent
}

/**
 * The guard's answer to a check: a live photo of the employee, a note, or both, sent with the
 * position of the phone. The server compares the position with the site's radius.
 */
@HiltViewModel(assistedFactory = PeerVerificationCaptureViewModel.Factory::class)
class PeerVerificationCaptureViewModel @AssistedInject constructor(
    @Assisted peerVerificationId: String,
    private val repository: PeerVerificationRepository,
    private val uploads: UploadRepository,
    private val records: PeerVerificationRecords,
    private val locator: DeviceLocator,
    private val messenger: AppMessenger,
    sessionManager: SessionManager,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(peerVerificationId: String): PeerVerificationCaptureViewModel
    }

    private val id = peerVerificationId

    val note = TextFieldState()

    private val local = MutableStateFlow(PeerVerificationCaptureUiState(row = records.row(peerVerificationId)))

    val state: StateFlow<PeerVerificationCaptureUiState> = combine(local, sessionManager.state) { local, session ->
        local.copy(zone = CompanyTime.zoneOf(session.user))
    }.stateIn(viewModelScope, SharingStarted.Eagerly, local.value)

    private val eventChannel = Channel<PeerVerificationCaptureEvent>(Channel.BUFFERED)

    val events: Flow<PeerVerificationCaptureEvent> = eventChannel.receiveAsFlow()

    init {
        if (local.value.row == null) eventChannel.trySend(PeerVerificationCaptureEvent.Close)
    }

    /** The camera took [photos]; the last one is kept, replacing an earlier one. */
    fun onPhotoTaken(photos: List<LocalFile>) {
        val photo = photos.lastOrNull() ?: return
        local.value.photo?.takeIf { it.path != photo.path }?.let { File(it.path).delete() }
        local.update { it.copy(photo = photo) }
    }

    fun onCameraDenied() = messenger.show(uiText(R.string.peer_verification_camera_required), MessageKind.ERROR)

    /**
     * "Submit photo" or "Submit note". A photo or a note is needed; then the position, for which
     * the permission is asked first when the app does not have it.
     */
    fun submit() {
        val state = local.value
        if (state.isSubmitting) return
        if (state.photo == null && note.text.isBlank()) {
            messenger.show(uiText(R.string.peer_verification_photo_or_note_required), MessageKind.ERROR)
            return
        }
        if (!locator.hasPermission()) {
            eventChannel.trySend(PeerVerificationCaptureEvent.AskLocation)
            return
        }
        send(state.photo)
    }

    /** The answer to the location question asked by [submit]. */
    fun onLocationAnswered(granted: Boolean) {
        if (granted) submit() else locationRequired()
    }

    private fun locationRequired() = messenger.show(uiText(R.string.peer_verification_location_required), MessageKind.ERROR)

    private fun send(photo: LocalFile?) {
        local.update { it.copy(isSubmitting = true) }
        viewModelScope.launch {
            try {
                val position = if (locator.isLocationServiceOn()) locator.currentPosition() else null
                if (position == null) {
                    locationRequired()
                    return@launch
                }
                val key = photo?.let { uploads.uploadImage(File(it.path), it.mimeType, peerVerificationPhotoFolder(id)) }
                repository.submit(PeerSubmitBody.of(id, key, note.text.toString(), position))
                messenger.showSuccess(uiText(R.string.peer_verification_verified))
                records.markChanged()
                eventChannel.trySend(PeerVerificationCaptureEvent.Submitted)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(isSubmitting = false) }
            }
        }
    }

    override fun onCleared() {
        // The photo was copied into the cache only to be sent.
        local.value.photo?.let { File(it.path).delete() }
    }
}
