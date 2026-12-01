package solutions.maham.data.push

import android.content.Intent
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.export.SavedFile
import solutions.maham.core.model.NotificationType
import solutions.maham.core.push.PushPayload

/**
 * The notification a tap opened the app with, or null for any other start. Every notification
 * the server sends has a type, and so do the app's own. The push service adds members of its
 * own, named `google.…` and `gcm.…`, which are left out.
 */
fun Intent.tappedNotification(): PushPayload? {
    val extras = extras ?: return null
    if (!extras.containsKey(PushPayload.NOTIFICATION_TYPE)) return null
    val data = extras.keySet()
        .filterNot { it.startsWith("google.") || it.startsWith("gcm.") }
        .mapNotNull { name -> extras.getString(name)?.let { name to it } }
        .toMap()
    return PushPayload(data)
}

/**
 * The "file downloaded" notification, in the form of the Flutter app's: its type is
 * [NotificationType.LOCAL_DOWNLOAD] and `filePath` names the file, which a tap opens.
 */
object DownloadTap {

    private const val FILE_PATH = "filePath"
    private const val FILE_NAME = "fileName"
    private const val FILE_FORMAT = "fileFormat"

    fun extrasOf(file: SavedFile): Map<String, String> = mapOf(
        PushPayload.NOTIFICATION_TYPE to NotificationType.LOCAL_DOWNLOAD.value.toString(),
        FILE_PATH to file.location,
        FILE_NAME to file.name,
        FILE_FORMAT to file.format.name,
    )

    /** The file a tap on the notification is about, or null when [tap] is not such a tap. */
    fun fileOf(tap: PushPayload): SavedFile? {
        if (tap.type != NotificationType.LOCAL_DOWNLOAD) return null
        val location = tap.text(FILE_PATH) ?: return null
        val format = ExportFormat.entries.firstOrNull { it.name == tap.text(FILE_FORMAT) } ?: return null
        return SavedFile(name = tap.text(FILE_NAME) ?: location.substringAfterLast('/'), location = location, format = format)
    }
}
