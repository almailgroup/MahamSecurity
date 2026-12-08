package solutions.maham.feature.sos

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.runtime.snapshotFlow
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.attendance.PunchGate
import solutions.maham.core.location.DeviceLocator
import solutions.maham.core.model.AccountType
import solutions.maham.core.repository.HomeRepository
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.user
import solutions.maham.core.sos.SosNoteError
import solutions.maham.core.sos.SosNoteRule
import solutions.maham.core.sos.SosRules
import solutions.maham.core.task.isCheckedIn
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageAction
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText

/** Whether the SOS screen may be used, checked when it opens. */
enum class SosEntry {
    /** Asking the server whether the guard is checked in. */
    CHECKING,
    READY,

    /** The screen is closing: the account may not raise an alert now. */
    REFUSED,
}

/**
 * @property secondsLeft the whole seconds left to call the alert off; null outside the countdown.
 * @property noteError shown under the note once it was typed in, as the Flutter field does; it
 *   does not stop the alert.
 * @property isNoteRequired from the third alert in five minutes the note must be filled in.
 * @property showsLocationDenied the location permission was refused; the alert needs it.
 */
data class SosUiState(
    val entry: SosEntry = SosEntry.CHECKING,
    val phase: SosPhase = SosPhase.IDLE,
    val secondsLeft: Int? = null,
    val isNoteRequired: Boolean = false,
    val noteError: SosNoteError? = null,
    val showsLocationDenied: Boolean = false,
) {
    /** The animation is on screen, and a tap on it calls the alert off. */
    val canCancel: Boolean
        get() = phase == SosPhase.COUNTING_DOWN || phase == SosPhase.LOCATING
}

sealed interface SosEvent {
    data object Close : SosEvent
}

/**
 * "Emergency": the SOS button of a guard or a site supervisor, with the note. The alert itself
 * is raised by [SosAlerter], which outlives the screen.
 *
 * Every way in (Home's button, the profile menu, a shake) leads here, and the screen applies
 * the Flutter rule of those entry points: a guard must be checked in. The refusal carries a
 * "Check-in" button that starts the check-in from Home. When the server cannot be asked, the
 * screen stays usable, as the alert needs the server anyway.
 */
@HiltViewModel
class SosViewModel @Inject constructor(
    private val alerter: SosAlerter,
    private val sessionManager: SessionManager,
    private val home: HomeRepository,
    private val locator: DeviceLocator,
    private val messenger: AppMessenger,
    private val time: TimeSource,
    private val gate: PunchGate,
) : ViewModel() {

    val note: TextFieldState
        get() = alerter.note

    private val local = MutableStateFlow(Local())

    private val eventChannel = Channel<SosEvent>(Channel.BUFFERED)

    val events: Flow<SosEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<SosUiState> = combine(local, alerter.state) { local, alert ->
        SosUiState(
            entry = local.entry,
            phase = alert.phase,
            secondsLeft = alert.secondsLeft,
            isNoteRequired = alerter.isNoteRequired,
            noteError = if (local.noteEdited) SosNoteRule.error(local.noteText) else null,
            showsLocationDenied = local.showsLocationDenied,
        )
    }.stateIn(viewModelScope, SharingStarted.Eagerly, SosUiState())

    init {
        viewModelScope.launch { checkEntry() }
        viewModelScope.launch {
            snapshotFlow { note.text.toString() }.distinctUntilChanged().drop(1).collect { text ->
                local.update { it.copy(noteEdited = true, noteText = text) }
            }
        }
        // A shake while the screen is ready raises the alert here.
        viewModelScope.launch {
            combine(local, alerter.state) { local, alert -> local.entry == SosEntry.READY && alert.shakePending }
                .distinctUntilChanged()
                .collect { pending -> if (pending && locator.hasPermission() && alerter.takeShakePress()) alerter.press() }
        }
    }

    private suspend fun checkEntry() {
        val user = sessionManager.state.value.user
        val type = user?.accountType
        if (!SosRules.isSender(type)) return refuse(message = false)
        if (type == AccountType.GUARD) {
            val checkedIn = try {
                home.isCheckedIn(time.now(), CompanyTime.zoneOf(user))
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (_: Exception) {
                true
            }
            if (!checkedIn) return refuse(message = true)
        }
        local.update { it.copy(entry = SosEntry.READY) }
        alerter.armShake()
    }

    private fun refuse(message: Boolean) {
        if (message) {
            messenger.show(
                uiText(R.string.sos_alert_message),
                MessageKind.ERROR,
                MessageAction(uiText(R.string.attendance_check_in), gate::requestCheckIn),
            )
        }
        alerter.dropShakePress()
        local.update { it.copy(entry = SosEntry.REFUSED) }
        eventChannel.trySend(SosEvent.Close)
    }

    fun hasLocationPermission(): Boolean = locator.hasPermission()

    /** The screen came to the front, or went; "sent" is said on it only while it shows. */
    fun onScreenShown(showing: Boolean) = alerter.screenShown(showing)

    /** The SOS button: starts the countdown, or calls the alert off while it runs. */
    fun press() {
        if (state.value.entry != SosEntry.READY) return
        if (state.value.canCancel) alerter.cancel() else alerter.press()
    }

    /**
     * The answer to the location question.
     *
     * @param pressWhenGranted the question was asked by a press of the button.
     */
    fun onLocationAnswered(granted: Boolean, pressWhenGranted: Boolean) {
        if (!granted) {
            alerter.dropShakePress()
            local.update { it.copy(showsLocationDenied = true) }
            return
        }
        if ((alerter.takeShakePress() || pressWhenGranted) && state.value.entry == SosEntry.READY) alerter.press()
    }

    /** The refusal was read: without the location the screen cannot help, so it closes. */
    fun dismissLocationDenied() {
        local.update { it.copy(showsLocationDenied = false) }
        eventChannel.trySend(SosEvent.Close)
    }

    private data class Local(
        val entry: SosEntry = SosEntry.CHECKING,
        val noteEdited: Boolean = false,
        val noteText: String = "",
        val showsLocationDenied: Boolean = false,
    )
}
