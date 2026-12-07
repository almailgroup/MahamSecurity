package solutions.maham.platform

import android.app.DownloadManager
import android.content.ActivityNotFoundException
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import androidx.annotation.RequiresApi
import androidx.core.content.FileProvider
import androidx.core.net.toUri
import dagger.hilt.android.qualifiers.ApplicationContext
import java.io.File
import java.io.IOException
import javax.inject.Inject
import javax.inject.Singleton
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import solutions.maham.core.export.ExportFileStore
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.export.PictureFileStore
import solutions.maham.core.export.SavedFile

/**
 * Keeps exported lists where the Flutter app keeps them, in `Download/Security-Saas`, so that
 * they show up in the phone's Downloads. Before Android 10 that folder needs the storage
 * permission, so there the files stay in the app's own download folder, which needs none,
 * and are opened through the app's file provider. Pictures the app draws, such as a site's QR
 * code, are kept in the same folder.
 */
@Singleton
class DownloadsExportFileStore @Inject constructor(@ApplicationContext private val context: Context) : ExportFileStore, PictureFileStore {

    override suspend fun save(bytes: ByteArray, fileName: String, format: ExportFormat): SavedFile =
        withContext(Dispatchers.IO) {
            val uri = write(bytes, fileName, format.mimeType)
            SavedFile(name = fileName, location = uri.toString(), format = format)
        }

    override suspend fun savePng(bytes: ByteArray, fileName: String): Boolean {
        val uri = withContext(Dispatchers.IO) { write(bytes, fileName, PNG_TYPE) }
        return open(uri, PNG_TYPE)
    }

    override fun open(file: SavedFile): Boolean = open(file.location.toUri(), file.format.mimeType)

    private fun write(bytes: ByteArray, fileName: String, mimeType: String): Uri =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) saveToDownloads(bytes, fileName, mimeType) else saveToAppFolder(bytes, fileName)

    private fun open(uri: Uri, mimeType: String): Boolean {
        val view = Intent(Intent.ACTION_VIEW)
            .setDataAndType(uri, mimeType)
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
        // No app for the file: the Flutter app opens the folder instead.
        return start(view) || start(Intent(DownloadManager.ACTION_VIEW_DOWNLOADS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }

    private fun start(intent: Intent): Boolean = try {
        context.startActivity(intent)
        true
    } catch (_: ActivityNotFoundException) {
        false
    } catch (_: SecurityException) {
        false
    }

    @RequiresApi(Build.VERSION_CODES.Q)
    private fun saveToDownloads(bytes: ByteArray, fileName: String, mimeType: String): Uri {
        val resolver = context.contentResolver
        val details = ContentValues().apply {
            put(MediaStore.MediaColumns.DISPLAY_NAME, fileName)
            put(MediaStore.MediaColumns.MIME_TYPE, mimeType)
            put(MediaStore.MediaColumns.RELATIVE_PATH, "${Environment.DIRECTORY_DOWNLOADS}/$FOLDER")
            // Hidden from other apps until it is complete.
            put(MediaStore.MediaColumns.IS_PENDING, 1)
        }
        val uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, details)
            ?: throw IOException("The download could not be created")
        try {
            val stream = resolver.openOutputStream(uri) ?: throw IOException("The download could not be opened")
            stream.use { it.write(bytes) }
            resolver.update(uri, ContentValues().apply { put(MediaStore.MediaColumns.IS_PENDING, 0) }, null, null)
        } catch (failure: IOException) {
            resolver.delete(uri, null, null)
            throw failure
        }
        return uri
    }

    private fun saveToAppFolder(bytes: ByteArray, fileName: String): Uri {
        val root = context.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS) ?: File(context.filesDir, INTERNAL_DOWNLOADS)
        val folder = File(root, FOLDER)
        if (!folder.isDirectory && !folder.mkdirs()) throw IOException("The download folder could not be created")
        val file = File(folder, fileName)
        file.writeBytes(bytes)
        return FileProvider.getUriForFile(context, "${context.packageName}$AUTHORITY_SUFFIX", file)
    }

    private companion object {
        const val FOLDER = "Security-Saas"

        // Matches res/xml/export_paths.xml and the provider in the manifest.
        const val INTERNAL_DOWNLOADS = "downloads"
        const val AUTHORITY_SUFFIX = ".exports"
        const val PNG_TYPE = "image/png"
    }
}
