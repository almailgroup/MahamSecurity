package solutions.maham.core.push

import solutions.maham.core.model.AppNotification
import solutions.maham.core.model.NotificationLeave
import solutions.maham.core.model.NotificationScheduledTask
import solutions.maham.core.model.NotificationSubject
import solutions.maham.core.model.NotificationTask
import solutions.maham.core.model.NotificationTicket
import solutions.maham.core.model.NotificationType

/**
 * The data members of a push message, and of the tap on its notification, which carries the
 * same members.
 *
 * The server sends the stored notification flattened into text members: ids as hex text,
 * nested records with dotted names (`address.city`), and a missing value as the text `null`.
 * It adds `userId`, the recipient, unless the message went to a whole group. An SOS alert also
 * carries `channel_id` and `sound`; a chat message carries `commonId` and `senderId`.
 */
data class PushPayload(val data: Map<String, String>) {

    val type: NotificationType?
        get() = NotificationType.fromValue(text(NOTIFICATION_TYPE)?.toIntOrNull())

    /**
     * The stored notification. The Flutter app reads `notificationId`, which the server never
     * sends; the document's own `_id` is what names it.
     */
    val notificationId: String?
        get() = text("notificationId") ?: text("_id")

    /** Who the server sent it to; null for a message sent to a whole group of accounts. */
    val recipientId: String?
        get() = text("userId")

    /**
     * The text of member [name], or null when it is missing, blank, or the text the server
     * writes for a missing value.
     */
    fun text(name: String): String? =
        data[name]?.trim()?.takeUnless { it.isEmpty() || it == "null" || it == "undefined" }

    /**
     * The notification as the list would hold it, as far as a push carries it, so that a tap
     * leads where a tap in the list leads. A push names the record by its id where the list
     * joins the record in: `leaveId` for the leave, `taskId` for the task, and so on.
     */
    fun toNotification(): AppNotification {
        val ticketId = text("ticketId")
        val subject = text("subject")
        val status = text("status")?.toIntOrNull()
        return AppNotification(
            id = notificationId,
            message = text("message"),
            notificationType = text(NOTIFICATION_TYPE)?.toIntOrNull(),
            senderType = text("senderType")?.toIntOrNull(),
            sosId = text("sosId"),
            guardId = text("guardId"),
            deliveryId = text("deliveryId"),
            attendanceId = text("attendanceId"),
            selfieReminderId = text("selfieReminderId"),
            profileRequestIdField = text("profileRequestId"),
            leaves = text("leaveId")?.let { NotificationLeave(id = it) },
            // The scheduled task, which is what `taskId` names on a stored notification.
            scheduledTask = text("taskId")?.let { NotificationScheduledTask(task = NotificationTask(id = it)) },
            complains = (text("complainId") ?: text("complaintId"))?.let { NotificationSubject(id = it) },
            incidentReportDetails = text("incidentReportId")?.let { NotificationSubject(id = it) },
            // No account type: a conversation opened from a push is the viewer's own, as in
            // the Flutter app, which passes the recipient's type.
            supportTicketDetails = if (ticketId != null || subject != null || status != null) {
                NotificationTicket(ticketId = ticketId, subject = subject, status = status)
            } else {
                null
            },
        )
    }

    companion object {
        const val NOTIFICATION_TYPE = "notificationType"
    }
}
