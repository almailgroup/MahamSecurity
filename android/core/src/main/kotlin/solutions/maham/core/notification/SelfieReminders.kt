package solutions.maham.core.notification

import java.time.ZoneId
import kotlin.time.Instant
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.AppNotification
import solutions.maham.core.model.NotificationType
import solutions.maham.core.time.dayAt

/**
 * The selfie reminder Home shows as a card, for a guard or a site supervisor who missed the push.
 */
object SelfieReminders {

    /**
     * The first of [notifications] that is a selfie reminder (the server's `SELFIE_REMINDER`,
     * which the app calls an attendance alert, or its warning), unread, from today on the
     * company's clock, and that opens the selfie screen for [viewer]. Null when there is none.
     */
    fun pending(notifications: List<AppNotification>, viewer: AccountType?, now: Instant, zone: ZoneId): AppNotification? {
        val today = now.dayAt(zone)
        return notifications.firstOrNull { notification ->
            notification.isUnread &&
                (notification.type == NotificationType.ATTENDANCE_ALERT || notification.type == NotificationType.SELFIE_REMINDER_WARNING) &&
                notification.createdAt?.dayAt(zone) == today &&
                NotificationDestination.of(notification, viewer) is NotificationDestination.SelfieVerification
        }
    }
}
