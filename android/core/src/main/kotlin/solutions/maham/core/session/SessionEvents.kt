package solutions.maham.core.session

import kotlinx.coroutines.channels.BufferOverflow
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.asSharedFlow

/** Why the HTTP layer ended the session. In every case the tokens are already cleared. */
enum class SessionEndReason {
    /** The server refused the refresh call (HTTP 401, 404 or 409) or its answer was unreadable. */
    REFRESH_REFUSED,

    /** An authenticated request got HTTP 401 and there was no refresh token to renew it with. */
    REFRESH_TOKEN_MISSING,
}

/**
 * The signal the app observes to run its forced logout. It is not replayed: a collector sees
 * only what happens while it is collecting, so the app collects for its whole lifetime.
 */
class SessionEvents {
    // Emission happens on OkHttp threads that cannot suspend, so the flow keeps a small buffer
    // and tryEmit never fails.
    private val endedFlow = MutableSharedFlow<SessionEndReason>(
        extraBufferCapacity = 8,
        onBufferOverflow = BufferOverflow.DROP_OLDEST,
    )

    val ended: SharedFlow<SessionEndReason> = endedFlow.asSharedFlow()

    fun notifyEnded(reason: SessionEndReason) {
        endedFlow.tryEmit(reason)
    }
}
