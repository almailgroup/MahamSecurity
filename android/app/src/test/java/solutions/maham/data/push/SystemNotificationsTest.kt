package solutions.maham.data.push

import android.Manifest
import android.app.Application
import android.app.Notification
import android.app.NotificationManager
import android.content.ContentResolver
import android.content.Intent
import android.content.pm.PackageManager
import androidx.core.os.bundleOf
import androidx.test.core.app.ApplicationProvider
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import solutions.maham.MainActivity
import solutions.maham.R
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.export.SavedFile
import solutions.maham.core.model.NotificationType
import solutions.maham.core.push.IncomingPush
import solutions.maham.core.push.PushAlert
import solutions.maham.core.push.PushChannel
import solutions.maham.core.push.PushMessage
import solutions.maham.core.push.PushPayload

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36], application = Application::class)
class SystemNotificationsTest {

    private val application = ApplicationProvider.getApplicationContext<Application>()
    private val manager = application.getSystemService(NotificationManager::class.java)
    private val notifications = SystemNotifications(application)

    private val leave = PushMessage(
        title = "Leave applied",
        body = "Omar applied for leave from 12 March.",
        data = mapOf("notificationType" to "4", "_id" to "n-1", "leaveId" to "leave-1", "userId" to "user-1"),
    )
    private val sos = PushMessage(
        title = "SOS Alert Triggered!",
        body = "SOS Alert from Omar",
        data = mapOf("notificationType" to "1", "_id" to "n-2", "sosId" to "sos-1", "channel_id" to "emergency_channel"),
    )

    private fun allowNotifications(allowed: Boolean) {
        if (allowed) {
            shadowOf(application).grantPermissions(Manifest.permission.POST_NOTIFICATIONS)
        } else {
            shadowOf(application).denyPermissions(Manifest.permission.POST_NOTIFICATIONS)
        }
    }

    /** The alert `IncomingPush` makes of [message]. */
    private fun show(message: PushMessage) {
        val payload = message.payload
        val channel = if (IncomingPush.isEmergency(payload, message.title)) PushChannel.EMERGENCY else PushChannel.GENERAL
        notifications.show(
            PushAlert(
                id = payload.notificationId.hashCode(),
                title = checkNotNull(message.title),
                body = message.body,
                channel = channel,
                group = if (channel == PushChannel.GENERAL) payload.text("notificationType") else null,
                payload = payload,
            ),
        )
    }

    private fun posted(): List<Notification> = shadowOf(manager).allNotifications

    private fun Notification.tapIntent(): Intent = shadowOf(contentIntent).savedIntent

    @Test
    fun `the two channels of the Flutter app are created, the emergency one with the alarm`() {
        notifications.createChannels()

        val general = manager.getNotificationChannel(PushChannel.GENERAL.id)
        val emergency = manager.getNotificationChannel(PushChannel.EMERGENCY.id)
        assertEquals(application.getString(R.string.notification_channel_general), general.name)
        assertEquals(NotificationManager.IMPORTANCE_HIGH, general.importance)
        assertEquals(application.getString(R.string.notification_channel_emergency), emergency.name)
        assertEquals(NotificationManager.IMPORTANCE_HIGH, emergency.importance)
        assertEquals(
            "${ContentResolver.SCHEME_ANDROID_RESOURCE}://${application.packageName}/${R.raw.emergency_alert}",
            emergency.sound.toString(),
        )
        assertTrue(emergency.shouldVibrate())
    }

    @Test
    fun `the push service shows a closed app's notifications on the general channel with the app's icon`() {
        val metaData = application.packageManager
            .getApplicationInfo(application.packageName, PackageManager.GET_META_DATA)
            .metaData

        assertEquals(PushChannel.GENERAL.id, metaData.getString("com.google.firebase.messaging.default_notification_channel_id"))
        assertEquals(R.drawable.ic_notification, metaData.getInt("com.google.firebase.messaging.default_notification_icon"))
    }

    @Test
    fun `a push is shown with its text, and a tap opens the app with its data`() {
        allowNotifications(true)
        notifications.createChannels()

        show(leave)

        val notification = posted().single()
        assertEquals(PushChannel.GENERAL.id, notification.channelId)
        assertEquals("Leave applied", notification.extras.getString(Notification.EXTRA_TITLE))
        assertEquals("Omar applied for leave from 12 March.", notification.extras.getCharSequence(Notification.EXTRA_TEXT).toString())
        assertEquals("4", notification.group)
        val tap = notification.tapIntent()
        assertEquals(MainActivity::class.java.name, tap.component?.className)
        assertEquals("leave-1", tap.getStringExtra("leaveId"))
        assertEquals(PushPayload(leave.data), tap.tappedNotification())
    }

    @Test
    fun `an SOS alert is shown on the emergency channel`() {
        allowNotifications(true)
        notifications.createChannels()

        show(sos)

        val notification = posted().single()
        assertEquals(PushChannel.EMERGENCY.id, notification.channelId)
        assertNull(notification.group)
        assertEquals("sos-1", notification.tapIntent().getStringExtra("sosId"))
    }

    @Test
    fun `each notification keeps its own data`() {
        allowNotifications(true)

        show(leave)
        show(sos)

        val taps = posted().map { it.tapIntent().getStringExtra("_id") }.toSet()
        assertEquals(setOf("n-1", "n-2"), taps)
    }

    @Test
    fun `nothing is shown without the permission`() {
        allowNotifications(false)

        show(leave)
        notifications.downloadComplete(SavedFile("list.pdf", "content://downloads/1", ExportFormat.PDF))

        assertTrue(posted().isEmpty())
    }

    @Test
    fun `a saved export is announced, and a tap on it names the file`() {
        allowNotifications(true)
        val file = SavedFile("attendance-list-report-20261112150000.xlsx", "content://media/external/downloads/7", ExportFormat.EXCEL)

        notifications.downloadComplete(file)

        val notification = posted().single()
        assertEquals(application.getString(R.string.file_downloaded_successfully), notification.extras.getString(Notification.EXTRA_TITLE))
        assertEquals(file.name, notification.extras.getCharSequence(Notification.EXTRA_TEXT).toString())
        val tap = checkNotNull(notification.tapIntent().tappedNotification())
        assertEquals(NotificationType.LOCAL_DOWNLOAD, tap.type)
        assertEquals(file, DownloadTap.fileOf(tap))
    }

    @Test
    fun `an intent is a tap only when it carries a notification type, without the push service's own members`() {
        val plainStart = Intent(application, MainActivity::class.java)
        assertNull(plainStart.tappedNotification())
        assertNull(Intent().putExtras(bundleOf("leaveId" to "leave-1")).tappedNotification())

        val fromPushService = Intent().putExtras(
            bundleOf(
                "notificationType" to "5",
                "leaveId" to "leave-1",
                "google.message_id" to "0:1700",
                "google.sent_time" to 1_700_000_000_000L,
                "gcm.n.e" to "1",
                "from" to "/topics/user-1",
            ),
        )

        assertEquals(
            PushPayload(mapOf("notificationType" to "5", "leaveId" to "leave-1", "from" to "/topics/user-1")),
            fromPushService.tappedNotification(),
        )
    }

    @Test
    fun `a download tap without a known file is no file`() {
        assertNull(DownloadTap.fileOf(PushPayload(mapOf("notificationType" to "100"))))
        assertNull(DownloadTap.fileOf(PushPayload(mapOf("notificationType" to "100", "filePath" to "content://x", "fileFormat" to "WORD"))))
        assertNull(DownloadTap.fileOf(PushPayload(mapOf("notificationType" to "4", "filePath" to "content://x", "fileFormat" to "PDF"))))
    }
}
