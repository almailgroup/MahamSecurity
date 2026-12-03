package solutions.maham.core.push

import kotlin.coroutines.cancellation.CancellationException
import solutions.maham.core.dashboard.PendingCounts
import solutions.maham.core.model.NotificationType
import solutions.maham.core.network.ApiException
import solutions.maham.core.session.SessionManager
import solutions.maham.core.support.SupportTicketUpdates

/**
 * A push message as the push service hands it over.
 *
 * @property title, [body] the notification part, written by the server. A message without a
 *   title is data only and shows nothing.
 * @property messageId the push service's id of the message.
 */
data class PushMessage(
    val title: String?,
    val body: String?,
    val data: Map<String, String>,
    val messageId: String? = null,
) {
    val payload: PushPayload
        get() = PushPayload(data)
}

/** The two notification channels, with the ids the Flutter app created them under. */
enum class PushChannel(val id: String) {
    GENERAL("security-saas-notifications"),

    /** SOS alerts: the alarm sound, at the highest importance. */
    EMERGENCY("emergency_channel"),
}

/**
 * A notification to put in the system tray.
 *
 * @property id the same for the same message, so that it is shown once.
 * @property group the notification type, by which the system bundles general notifications.
 */
data class PushAlert(
    val id: Int,
    val title: String,
    val body: String?,
    val channel: PushChannel,
    val group: String?,
    val payload: PushPayload,
)

/**
 * What the app does with a push message that arrives while it is open. The system tray shows
 * the ones that arrive while it is not, on the channel the server names. A tap on either kind
 * goes to [NotificationTaps].
 */
class IncomingPush(
    private val sessionManager: SessionManager,
    private val pendingCounts: PendingCounts,
    private val supportTickets: SupportTicketUpdates,
) {
    /** The notification to show for [message], or null for a message without a title. */
    fun alertFor(message: PushMessage): PushAlert? {
        val title = message.title ?: return null
        val payload = message.payload
        val channel = if (isEmergency(payload, title)) PushChannel.EMERGENCY else PushChannel.GENERAL
        return PushAlert(
            id = (payload.notificationId ?: message.messageId ?: message.data.toString()).hashCode(),
            title = title,
            body = message.body,
            channel = channel,
            group = if (channel == PushChannel.GENERAL) payload.text(PushPayload.NOTIFICATION_TYPE) else null,
            payload = payload,
        )
    }

    /**
     * Fetches again what [payload] says has changed, as the Flutter app does for a message that
     * arrives while it is open: the profile after an approved profile update, and the waiting
     * counts of the menus after a notification about waiting work, and the status of a ticket
     * on the support lists after a reply in its conversation. Failures are left for the next
     * refresh.
     */
    suspend fun applyChanges(payload: PushPayload) {
        val type = payload.type ?: return
        if (type == NotificationType.SUPPORT_TICKET_CHAT) {
            val ticketId = payload.text("ticketId")
            val status = payload.text("status")?.toIntOrNull()
            if (ticketId != null && status != null) supportTickets.reportStatus(ticketId, status)
        }
        if (type == NotificationType.PROFILE_UPDATE_APPROVED) attempt { sessionManager.refreshProfile() }
        if (type.refreshesPendingCounts) attempt { pendingCounts.refresh() }
    }

    private suspend fun attempt(call: suspend () -> Unit) {
        try {
            call()
        } catch (cancellation: CancellationException) {
            throw cancellation
        } catch (_: ApiException) {
            // What is on screen stays until the next refresh.
        }
    }

    companion object {
        /**
         * The Flutter rule for the alarm: an SOS alert, anything the server sends on the
         * emergency channel or with the alarm sound, and anything with "SOS" in its title,
         * which includes the replies to an alert.
         */
        fun isEmergency(payload: PushPayload, title: String?): Boolean =
            payload.type == NotificationType.SOS_NOTIFICATION ||
                payload.data["channel_id"] == PushChannel.EMERGENCY.id ||
                payload.data["sound"] == EMERGENCY_SOUND ||
                title?.contains("SOS") == true

        /** The alarm, `res/raw/emergency_alert`, as the server names it. */
        const val EMERGENCY_SOUND = "emergency_alert"
    }
}
