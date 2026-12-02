package solutions.maham.feature.sos

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import javax.inject.Inject
import javax.inject.Singleton
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.location.DeviceLocator
import solutions.maham.core.model.AccountType
import solutions.maham.core.repository.SosRepository
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.user
import solutions.maham.core.sos.ShakeDetector
import solutions.maham.core.sos.SosAlertBody
import solutions.maham.core.sos.SosRules
import solutions.maham.core.sos.SosWindow
import solutions.maham.core.storage.PreferenceStore
import solutions.maham.core.time.TimeSource
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.di.ApplicationScope

/** The accelerometer, read for the shake that raises an SOS. */
interface ShakeSensor {

    /** Starts reporting the size of the phone's acceleration, gravity included, in m/s². */
    fun start(onReading: (magnitude: Double) -> Unit)

    fun stop()
}

/** Where an alert is. */
enum class SosPhase {
    IDLE,

    /** The five seconds in which a second press calls the alert off. */
    COUNTING_DOWN,

    /** Finding the phone's position and its address. The alert can still be called off. */
    LOCATING,

    SENDING,
}

/**
 * @property window the alerts of the current five minutes, as kept on the phone.
 * @property shakePending a shake asked for an alert that the SOS screen has not started yet.
 */
data class SosAlerterState(
    val phase: SosPhase = SosPhase.IDLE,
    val window: SosWindow? = null,
    val shakePending: Boolean = false,
)

/**
 * The alert of a guard or a site supervisor, as the Flutter `SosBloc` raises it: pressing the
 * button starts a five-second countdown that a second press calls off; then the phone is
 * located and the alert is sent with the address and the note.
 *
 * One instance lives for the whole run of the app, like the Flutter bloc: an alert under way is
 * sent even when the user leaves the screen, and the shake that raises an alert listens from
 * the first visit of the SOS screen until the session ends. The alerts of the current five
 * minutes are kept on the phone, so that a note is still required after a restart.
 */
@Singleton
class SosAlerter @Inject constructor(
    private val repository: SosRepository,
    private val locator: DeviceLocator,
    private val preferences: PreferenceStore,
    private val sessionManager: SessionManager,
    private val shakes: ShakeSensor,
    private val messenger: AppMessenger,
    private val time: TimeSource,
    @ApplicationScope private val scope: CoroutineScope,
) {
    /** The emergency note, kept while the session lasts. */
    val note = TextFieldState()

    private val current = MutableStateFlow(SosAlerterState())

    val state: StateFlow<SosAlerterState> = current.asStateFlow()

    private val openChannel = Channel<Unit>(Channel.CONFLATED)

    /** A shake asks for the SOS screen to be brought to the front. */
    val openRequests: Flow<Unit> = openChannel.receiveAsFlow()

    private val detector = ShakeDetector()
    private var listening = false
    private var run: Job? = null

    init {
        scope.launch { current.update { it.copy(window = SosWindow.decode(preferences.string(WINDOW_KEY))) } }
        // Another account, or nobody: what belonged to the last one goes. Sign-out also removes
        // the stored window with the account's other preferences.
        scope.launch {
            sessionManager.state.map { it.user?.id }.distinctUntilChanged().drop(1).collect { reset() }
        }
    }

    private val accountType: AccountType?
        get() = sessionManager.state.value.user?.accountType

    /** True when the next alert needs a note: two went out in the last five minutes. */
    val isNoteRequired: Boolean
        get() = SosWindow.isNoteRequired(current.value.window, time.now())

    private fun noteMissing(): Boolean = isNoteRequired && note.text.isBlank()

    /** Starts listening for the shake; called when the SOS screen has opened for a sender. */
    fun armShake() {
        if (listening || !SosRules.isSender(accountType)) return
        listening = true
        shakes.start(::onReading)
    }

    /** One reading of the accelerometer. Two firm shakes ask for an alert, under the same rules as the button. */
    internal fun onReading(magnitude: Double) {
        if (!detector.register(magnitude, time.now())) return
        if (!SosRules.isSender(accountType) || current.value.phase != SosPhase.IDLE) return
        if (noteMissing()) {
            messenger.show(uiText(R.string.please_enter_emergency_note), MessageKind.ERROR)
            return
        }
        current.update { it.copy(shakePending = true) }
        openChannel.trySend(Unit)
    }

    /** The SOS screen takes the alert a shake asked for; true when there was one. */
    fun takeShakePress(): Boolean {
        var taken = false
        current.update { state ->
            taken = state.shakePending
            state.copy(shakePending = false)
        }
        return taken
    }

    /** The alert a shake asked for may not be raised after all. */
    fun dropShakePress() = current.update { it.copy(shakePending = false) }

    /**
     * The SOS button, pressed with the location permission in place. Starts the countdown, or
     * says why it cannot. Returns true when the countdown started.
     */
    fun press(): Boolean {
        if (current.value.phase != SosPhase.IDLE || !SosRules.isSender(accountType)) return false
        if (noteMissing()) {
            messenger.show(uiText(R.string.please_enter_emergency_note), MessageKind.ERROR)
            return false
        }
        if (!locator.isLocationServiceOn()) {
            messenger.show(uiText(R.string.please_enable_location_services_in_settings), MessageKind.ERROR)
            return false
        }
        openWindowIfNeeded()
        current.update { it.copy(phase = SosPhase.COUNTING_DOWN, shakePending = false) }
        run = scope.launch { countDownAndSend() }
        return true
    }

    /** A press while counting down or locating calls the alert off, without a word, as in the Flutter app. */
    fun cancel() {
        val phase = current.value.phase
        if (phase != SosPhase.COUNTING_DOWN && phase != SosPhase.LOCATING) return
        run?.cancel()
        run = null
        current.update { it.copy(phase = SosPhase.IDLE) }
    }

    private suspend fun countDownAndSend() {
        delay(SosRules.COUNTDOWN)
        current.update { it.copy(phase = SosPhase.LOCATING) }
        val place = locator.currentPlace()
        if (place == null) {
            messenger.show(uiText(R.string.please_enable_location_services_or_grant_permission_in_app_settings), MessageKind.ERROR)
            current.update { it.copy(phase = SosPhase.IDLE) }
            return
        }
        current.update { it.copy(phase = SosPhase.SENDING) }
        try {
            repository.sendAlert(SosAlertBody.of(place, note.text.toString()))
            recordSent()
            messenger.showSuccess(uiText(R.string.sos_alert_desc))
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (failure: Exception) {
            messenger.showError(failure)
        } finally {
            current.update { if (it.phase == SosPhase.SENDING) it.copy(phase = SosPhase.IDLE) else it }
            run = null
        }
    }

    /** The window opens with the first press, whether or not that alert goes out. */
    private fun openWindowIfNeeded() {
        val now = time.now()
        if (current.value.window?.isActive(now) != true) store(SosWindow(count = 0, startedAt = now))
    }

    private fun recordSent() {
        val now = time.now()
        store(current.value.window?.takeIf { it.isActive(now) }?.withOneMore() ?: SosWindow(count = 1, startedAt = now))
    }

    private fun store(window: SosWindow) {
        current.update { it.copy(window = window) }
        scope.launch { preferences.putString(WINDOW_KEY, window.encode()) }
    }

    private fun reset() {
        run?.cancel()
        run = null
        current.value = SosAlerterState()
        note.clearText()
        detector.reset()
        if (listening) {
            shakes.stop()
            listening = false
        }
    }

    internal companion object {
        /** Not one of the keys a sign-out keeps, so it goes with the account. */
        const val WINDOW_KEY = "sos_alert_window"
    }
}
