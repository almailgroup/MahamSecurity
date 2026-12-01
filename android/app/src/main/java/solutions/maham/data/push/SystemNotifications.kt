package solutions.maham.data.push

import android.Manifest
import android.app.Notification
import android.app.PendingIntent
import android.content.ContentResolver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.AudioAttributes
import android.net.Uri
import androidx.core.app.NotificationChannelCompat
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.core.net.toUri
import dagger.hilt.android.qualifiers.ApplicationContext
import javax.inject.Inject
import javax.inject.Singleton
import solutions.maham.MainActivity
import solutions.maham.R
import solutions.maham.core.export.SavedFile
import solutions.maham.core.push.PushAlert
import solutions.maham.core.push.PushChannel

/** Tells the user, outside the app, that an exported list has been saved. */
fun interface DownloadNotifier {
    fun downloadComplete(file: SavedFile)
}

/**
 * The app's notifications in the system tray: a push that arrives while the app is open, and
 * the end of an export. Tapping either opens [MainActivity] with the notification's data
 * members as text extras, the same form in which the push service delivers a tap on a
 * notification it showed itself.
 *
 * Nothing is shown without the notification permission, which Android 13 and later ask for
 * and earlier versions grant unless the user switched the app's notifications off.
 */
@Singleton
class SystemNotifications @Inject constructor(@ApplicationContext private val context: Context) : DownloadNotifier {

    private val manager = NotificationManagerCompat.from(context)

    private val alarm: Uri =
        "${ContentResolver.SCHEME_ANDROID_RESOURCE}://${context.packageName}/${R.raw.emergency_alert}".toUri()

    /**
     * Creates the two channels the Flutter app creates, or renames them in the current
     * language. Run at every start, before the push service can show anything on them. Android
     * keeps the sound and importance a channel was first created with; the user may change them.
     */
    fun createChannels() {
        // The Flutter app asks for the highest importance, which Android treats as high: the
        // notification drops down over the screen.
        val general = NotificationChannelCompat.Builder(PushChannel.GENERAL.id, NotificationManagerCompat.IMPORTANCE_HIGH)
            .setName(context.getString(R.string.notification_channel_general))
            .build()
        val emergency = NotificationChannelCompat.Builder(PushChannel.EMERGENCY.id, NotificationManagerCompat.IMPORTANCE_HIGH)
            .setName(context.getString(R.string.notification_channel_emergency))
            .setDescription(context.getString(R.string.notification_channel_emergency_description))
            .setSound(alarm, ALARM_ATTRIBUTES)
            .setVibrationEnabled(true)
            .build()
        manager.createNotificationChannelsCompat(listOf(general, emergency))
    }

    /** Shows a push that arrived while the app is open, as the push service would have shown it. */
    fun show(alert: PushAlert) {
        val builder = NotificationCompat.Builder(context, alert.channel.id)
            .setSmallIcon(R.drawable.ic_notification)
            .setContentTitle(alert.title)
            .setContentText(alert.body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(alert.body.orEmpty()))
            .setAutoCancel(true)
            .setContentIntent(openApp(alert.payload.data, requestCode = alert.id))
        // Below Android 8 there are no channels; the notification itself carries what the
        // channel would.
        when (alert.channel) {
            PushChannel.GENERAL -> builder.setGroup(alert.group).setDefaults(Notification.DEFAULT_SOUND)
            PushChannel.EMERGENCY -> builder.setPriority(NotificationCompat.PRIORITY_HIGH).setSound(alarm)
        }
        post(alert.id, builder.build())
    }

    override fun downloadComplete(file: SavedFile) {
        val id = file.location.hashCode()
        val notification = NotificationCompat.Builder(context, PushChannel.GENERAL.id)
            .setSmallIcon(R.drawable.ic_notification)
            .setContentTitle(context.getString(R.string.file_downloaded_successfully))
            .setContentText(file.name)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setContentIntent(openApp(DownloadTap.extrasOf(file), requestCode = id))
            .build()
        post(id, notification)
    }

    private fun post(id: Int, notification: Notification) {
        if (ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            return
        }
        manager.notify(id, notification)
    }

    /**
     * Brings the running app to the front, or starts it, with [extras]. Each notification has
     * its own request code; one shared code would hand every notification the extras of the
     * last one.
     */
    private fun openApp(extras: Map<String, String>, requestCode: Int): PendingIntent {
        val intent = Intent(context, MainActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        extras.forEach { (name, value) -> intent.putExtra(name, value) }
        return PendingIntent.getActivity(
            context,
            requestCode,
            intent,
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
    }

    private companion object {
        val ALARM_ATTRIBUTES: AudioAttributes = AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_NOTIFICATION)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build()
    }
}
