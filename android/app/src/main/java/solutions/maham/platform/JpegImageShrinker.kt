package solutions.maham.platform

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import androidx.core.graphics.scale
import dagger.hilt.android.qualifiers.ApplicationContext
import java.io.File
import java.io.IOException
import java.util.UUID
import javax.inject.Inject
import kotlin.math.max
import kotlin.math.roundToInt
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.withContext
import solutions.maham.core.chat.ImageShrinker
import solutions.maham.core.task.LocalFile
import solutions.maham.di.IoDispatcher

/**
 * Makes a large photo small enough to send, as the Flutter chat does before an upload: scaled
 * to at most [MAX_SIDE] pixels on its longer side, then saved at falling qualities until it
 * fits. The Flutter app writes WebP; this writes JPEG, which every phone and the web read.
 */
class JpegImageShrinker @Inject constructor(
    @ApplicationContext private val context: Context,
    @IoDispatcher private val io: CoroutineDispatcher,
) : ImageShrinker {

    override suspend fun shrink(file: LocalFile, maxBytes: Long): LocalFile? = withContext(io) {
        val bitmap = decodeScaled(file.path) ?: return@withContext null
        try {
            val folder = File(context.cacheDir, FOLDER).apply { mkdirs() }
            val target = File(folder, "${file.name.substringBeforeLast('.')}-${UUID.randomUUID().toString().take(SHORT_ID)}.jpg")
            var written: LocalFile? = null
            for (quality in QUALITIES) {
                target.outputStream().use { bitmap.compress(Bitmap.CompressFormat.JPEG, quality, it) }
                written = LocalFile(target.path, target.name, JPEG, target.length())
                if (target.length() <= maxBytes) break
            }
            written
        } catch (_: IOException) {
            null
        } finally {
            bitmap.recycle()
        }
    }

    private fun decodeScaled(path: String): Bitmap? {
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeFile(path, bounds)
        val longer = max(bounds.outWidth, bounds.outHeight)
        if (longer <= 0) return null
        // Decoding at a power of two first keeps a very large photo from filling the memory.
        var sample = 1
        while (longer / (sample * 2) >= MAX_SIDE) sample *= 2
        val decoded = BitmapFactory.decodeFile(path, BitmapFactory.Options().apply { inSampleSize = sample }) ?: return null
        val side = max(decoded.width, decoded.height)
        if (side <= MAX_SIDE) return decoded
        val ratio = MAX_SIDE.toFloat() / side
        val scaled = decoded.scale((decoded.width * ratio).roundToInt(), (decoded.height * ratio).roundToInt())
        if (scaled != decoded) decoded.recycle()
        return scaled
    }

    private companion object {
        const val FOLDER = "picked"
        const val JPEG = "image/jpeg"
        const val MAX_SIDE = 1600
        const val SHORT_ID = 8

        // The qualities the Flutter chat tries, in turn.
        val QUALITIES = listOf(60, 40, 25)
    }
}
