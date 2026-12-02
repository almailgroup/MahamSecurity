package solutions.maham.platform

import android.Manifest
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.OpenableColumns
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalContext
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.core.net.toUri
import java.io.File
import java.io.IOException
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.UUID
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import solutions.maham.core.task.AttachmentKind
import solutions.maham.core.task.LocalFile

/**
 * Picks photos and files on the phone for a form: from the system's document picker, or a new
 * photo from the camera. The picked content is copied into the app's cache, so that it can be
 * uploaded later and shown before that, whatever app it came from.
 */
@Stable
class FilePicker internal constructor(
    private val pickDocuments: (List<String>) -> Unit,
    private val takePhoto: () -> Unit,
) {
    /** Opens the system picker for files of [mimeTypes]; several can be chosen. */
    fun pickFiles(mimeTypes: List<String>) = pickDocuments(mimeTypes)

    /** Asks for the camera permission when needed, then opens the camera for one photo. */
    fun capturePhoto() = takePhoto()
}

/**
 * @param onPicked the copied files, in the order they were picked; nothing is reported when the
 *   user cancels.
 * @param onCameraDenied the user refused the camera permission.
 * @param onUnavailable no app could pick the file or take the photo, or it could not be copied.
 */
@Composable
fun rememberFilePicker(
    onPicked: (List<LocalFile>) -> Unit,
    onCameraDenied: () -> Unit,
    onUnavailable: () -> Unit,
): FilePicker {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val picked by rememberUpdatedState(onPicked)
    val denied by rememberUpdatedState(onCameraDenied)
    val unavailable by rememberUpdatedState(onUnavailable)
    // Kept across a process restart, which a camera app in front can cause.
    var photoPath by rememberSaveable { mutableStateOf<String?>(null) }

    val documents = rememberLauncherForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { uris ->
        if (uris.isEmpty()) return@rememberLauncherForActivityResult
        scope.launch {
            val files = withContext(Dispatchers.IO) { uris.mapNotNull { PickedFiles.copy(context, it) } }
            if (files.size < uris.size) unavailable()
            if (files.isNotEmpty()) picked(files)
        }
    }
    val camera = rememberLauncherForActivityResult(ActivityResultContracts.TakePicture()) { saved ->
        val path = photoPath
        photoPath = null
        val file = path?.let(::File)
        if (!saved || file == null || !file.isFile || file.length() == 0L) {
            file?.delete()
            return@rememberLauncherForActivityResult
        }
        picked(listOf(LocalFile(file.path, file.name, "image/jpeg", file.length())))
    }

    fun openCamera() {
        val file = PickedFiles.newPhoto(context)
        photoPath = file.path
        try {
            camera.launch(PickedFiles.uriOf(context, file))
        } catch (_: ActivityNotFoundException) {
            photoPath = null
            unavailable()
        }
    }

    val cameraPermission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (granted) openCamera() else denied()
    }

    return remember(documents, camera, cameraPermission) {
        FilePicker(
            pickDocuments = { types ->
                try {
                    documents.launch(types.toTypedArray())
                } catch (_: ActivityNotFoundException) {
                    unavailable()
                }
            },
            takePhoto = {
                // The camera app may only be asked for a photo once the app itself holds the
                // permission, because the manifest declares it.
                val granted = ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
                if (granted) openCamera() else cameraPermission.launch(Manifest.permission.CAMERA)
            },
        )
    }
}

/** Where picked files are kept and how they are handed to other apps. */
object PickedFiles {

    // Matches the cache path of res/xml/export_paths.xml and the provider in the manifest.
    private const val FOLDER = "picked"
    private const val AUTHORITY_SUFFIX = ".exports"

    private fun folder(context: Context): File = File(context.cacheDir, FOLDER).apply { mkdirs() }

    internal fun newPhoto(context: Context): File {
        val stamp = SimpleDateFormat("yyyyMMdd_HHmmss", Locale.ROOT).format(Date())
        return File(folder(context), "IMG_${stamp}_${UUID.randomUUID().toString().take(SHORT_ID)}.jpg")
    }

    fun uriOf(context: Context, file: File): Uri =
        FileProvider.getUriForFile(context, "${context.packageName}$AUTHORITY_SUFFIX", file)

    /** Copies [uri] into the cache under its own name. Null when it cannot be read. */
    internal fun copy(context: Context, uri: Uri): LocalFile? {
        val resolver = context.contentResolver
        val name = displayName(context, uri) ?: "file-${UUID.randomUUID().toString().take(SHORT_ID)}"
        // Each copy gets its own folder: two picked files may share a name.
        val target = File(File(folder(context), UUID.randomUUID().toString()).apply { mkdirs() }, name.replace('/', '_'))
        return try {
            val input = resolver.openInputStream(uri) ?: return null
            input.use { source -> target.outputStream().use { source.copyTo(it) } }
            val type = resolver.getType(uri) ?: AttachmentKind.mimeTypeOf(name)
            LocalFile(target.path, name, type, target.length())
        } catch (_: IOException) {
            target.delete()
            null
        } catch (_: SecurityException) {
            target.delete()
            null
        }
    }

    private fun displayName(context: Context, uri: Uri): String? = try {
        context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { cursor ->
            if (cursor.moveToFirst()) cursor.getString(0)?.takeIf { it.isNotBlank() } else null
        }
    } catch (_: SecurityException) {
        null
    }

    private const val SHORT_ID = 8
}

/**
 * Opens a stored or picked file in the app the phone has for it, such as a PDF in a PDF viewer.
 * [location] is the file's web address, or the path of a picked file. False when no app can.
 */
fun Context.openFileExternally(location: String, mimeType: String): Boolean {
    val uri = if (location.startsWith("http")) location.toUri() else PickedFiles.uriOf(this, File(location))
    val intent = Intent(Intent.ACTION_VIEW)
        .setDataAndType(uri, mimeType)
        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
    return try {
        startActivity(intent)
        true
    } catch (_: ActivityNotFoundException) {
        // Some phones have no viewer for the type but a browser opens the address.
        location.startsWith("http") && try {
            startActivity(Intent(Intent.ACTION_VIEW, uri).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            true
        } catch (_: ActivityNotFoundException) {
            false
        }
    } catch (_: IllegalArgumentException) {
        false
    }
}
