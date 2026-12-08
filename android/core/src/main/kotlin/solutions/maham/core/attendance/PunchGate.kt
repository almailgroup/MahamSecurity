package solutions.maham.core.attendance

import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.receiveAsFlow
import solutions.maham.core.session.SessionEndListener

/**
 * What Home's attendance card and the check-in flow share, as they are separate screens.
 *
 * Whatever stops a punch is said inside the card, with its next step, rather than in a passing
 * message: Home's button checks what it can before the scanner opens, and the flow reports what
 * it finds later (outside the site, no position) and goes back to the card. The message stays
 * until the next tap on the button, the next step, or a punch that goes through.
 *
 * Elsewhere in the app a check-in can be asked for, such as by the "Check-in" button of the
 * message that refuses an SOS before check-in; the app then starts it as Home's button does.
 */
class PunchGate : SessionEndListener {

    private val current = MutableStateFlow<PunchBlocker?>(null)

    /** What the card says stands in the way; null when nothing does. */
    val blocker: StateFlow<PunchBlocker?> = current.asStateFlow()

    private val requests = Channel<Unit>(Channel.CONFLATED)

    /** Check-ins asked for outside Home. Collected by one place in the app. */
    val checkInRequests: Flow<Unit> = requests.receiveAsFlow()

    fun block(blocker: PunchBlocker) {
        current.value = blocker
    }

    fun clear() {
        current.value = null
    }

    fun requestCheckIn() {
        requests.trySend(Unit)
    }

    override suspend fun onSessionEnded() {
        clear()
        // A request that nobody took belongs to the account that has gone.
        requests.tryReceive()
    }
}
