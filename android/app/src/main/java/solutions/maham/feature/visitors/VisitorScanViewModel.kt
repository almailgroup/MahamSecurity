package solutions.maham.feature.visitors

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.repository.VisitorRepository
import solutions.maham.core.visitor.VisitorPass
import solutions.maham.core.visitor.VisitorRecords
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.attendance.CameraAccess
import solutions.maham.feature.attendance.CameraPermission

/**
 * @property code the visitor read from a pass; the camera rests while the location is asked for.
 * @property locationMissing "Location" was left empty on submit.
 */
data class VisitorScanUiState(
    val camera: CameraAccess = CameraAccess.ASKING,
    val torchOn: Boolean = false,
    val code: String? = null,
    val locationMissing: Boolean = false,
    val isSubmitting: Boolean = false,
) {
    val isScanning: Boolean
        get() = camera == CameraAccess.GRANTED && code == null
}

sealed interface VisitorScanEvent {
    data object RequestCameraPermission : VisitorScanEvent

    /** The scan was recorded; the visitor's details open in place of the scanner. */
    data class Scanned(val visitorId: String) : VisitorScanEvent

    /** The location was cancelled: back to the log, as in the Flutter flow. */
    data object Close : VisitorScanEvent
}

/**
 * "Scan Visitor QR Code": the guard points the camera at a pass, says where the visitor is, and
 * the scan is recorded. The pass may hold the record id, the pass code or the pass address.
 */
@HiltViewModel
class VisitorScanViewModel @Inject constructor(
    private val repository: VisitorRepository,
    private val records: VisitorRecords,
    private val camera: CameraPermission,
    private val messenger: AppMessenger,
) : ViewModel() {

    private val mutableState = MutableStateFlow(VisitorScanUiState())

    val state: StateFlow<VisitorScanUiState> = mutableState.asStateFlow()

    /** Where the visitor is, typed on the sheet. */
    val location = TextFieldState()

    private val eventChannel = Channel<VisitorScanEvent>(Channel.BUFFERED)

    val events: Flow<VisitorScanEvent> = eventChannel.receiveAsFlow()

    // The camera reports a code as long as it stays in view; a wrong one is reported once.
    private var lastRejected: String? = null

    init {
        if (camera.isGranted()) {
            mutableState.update { it.copy(camera = CameraAccess.GRANTED) }
        } else {
            eventChannel.trySend(VisitorScanEvent.RequestCameraPermission)
        }
    }

    fun onCameraPermissionAnswered() {
        val granted = camera.isGranted()
        mutableState.update { it.copy(camera = if (granted) CameraAccess.GRANTED else CameraAccess.DENIED) }
    }

    /** Back from the settings with the permission given. */
    fun onResume() {
        if (camera.isGranted()) mutableState.update { if (it.camera == CameraAccess.DENIED) it.copy(camera = CameraAccess.GRANTED) else it }
    }

    fun toggleTorch() = mutableState.update { if (it.isScanning) it.copy(torchOn = !it.torchOn) else it }

    fun onCodeScanned(raw: String) {
        if (!state.value.isScanning) return
        val code = VisitorPass.codeIn(raw)
        if (code == null) {
            if (raw != lastRejected) {
                lastRejected = raw
                messenger.show(uiText(R.string.qr_scan_error), MessageKind.ERROR)
            }
            return
        }
        location.clearText()
        mutableState.update { it.copy(code = code, torchOn = false, locationMissing = false) }
    }

    fun cancel() {
        if (state.value.isSubmitting) return
        eventChannel.trySend(VisitorScanEvent.Close)
    }

    fun submit() {
        val code = state.value.code ?: return
        if (state.value.isSubmitting) return
        val place = location.text.toString().trim()
        if (place.isEmpty()) {
            mutableState.update { it.copy(locationMissing = true) }
            return
        }
        mutableState.update { it.copy(isSubmitting = true, locationMissing = false) }
        viewModelScope.launch {
            try {
                val history = repository.scan(code, place)
                history.visitor?.let(records::remember)
                records.markChanged()
                messenger.showSuccess(uiText(R.string.visitor_scan_success))
                eventChannel.trySend(VisitorScanEvent.Scanned(history.visitor?.id ?: code))
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                mutableState.update { it.copy(isSubmitting = false) }
            }
        }
    }
}
