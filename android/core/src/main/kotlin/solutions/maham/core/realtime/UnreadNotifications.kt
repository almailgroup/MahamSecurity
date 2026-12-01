package solutions.maham.core.realtime

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import solutions.maham.core.session.SessionEndListener

/**
 * The number of unread notifications as the server last reported it over the socket. The
 * server sends it when the socket connects and after every change, also one made on this phone.
 */
class UnreadNotifications : SessionEndListener {

    private val current = MutableStateFlow<Int?>(null)

    /** Null until the socket has reported a number in this session. */
    val count: StateFlow<Int?> = current.asStateFlow()

    fun report(count: Int) {
        current.value = count.coerceAtLeast(0)
    }

    override suspend fun onSessionEnded() {
        current.value = null
    }
}
