package solutions.maham.platform

import android.content.Context
import android.net.Uri
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import dagger.hilt.android.qualifiers.ApplicationContext
import java.io.File
import javax.inject.Inject
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import solutions.maham.core.visitor.PlateReader
import solutions.maham.core.visitor.TextLineBox
import solutions.maham.feature.visitors.PlateTextReader

/**
 * Reads the number plate in a vehicle photo with ML Kit's on-device Latin text recognition,
 * as the Flutter app does; the picking of the plate among the lines is [PlateReader].
 */
class MlKitPlateTextReader @Inject constructor(@ApplicationContext private val context: Context) : PlateTextReader {

    override suspend fun read(path: String): String? = withContext(Dispatchers.Default) {
        val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
        try {
            val image = InputImage.fromFilePath(context, Uri.fromFile(File(path)))
            val text = recognizer.process(image).await()
            val lines = text.textBlocks.flatMap { it.lines }.mapNotNull { line ->
                val box = line.boundingBox ?: return@mapNotNull null
                TextLineBox(line.text, box.left.toFloat(), box.top.toFloat(), box.right.toFloat(), box.bottom.toFloat())
            }
            PlateReader.bestCandidate(lines)
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (_: Exception) {
            // Recognition failing is the same as reading nothing: the user types the number.
            null
        } finally {
            recognizer.close()
        }
    }
}
