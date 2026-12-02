package solutions.maham.platform

import android.content.Context
import android.net.Uri
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.face.FaceDetection
import com.google.mlkit.vision.face.FaceDetectorOptions
import dagger.Binds
import dagger.Module
import dagger.hilt.InstallIn
import dagger.hilt.android.qualifiers.ApplicationContext
import dagger.hilt.components.SingletonComponent
import java.io.File
import javax.inject.Inject
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import solutions.maham.feature.editprofile.FaceDetector

/**
 * Looks for a face in a photo with ML Kit's on-device face detection, as the Flutter app does
 * before a photo becomes the profile picture.
 */
class MlKitFaceDetector @Inject constructor(@ApplicationContext private val context: Context) : FaceDetector {

    override suspend fun hasFace(path: String): Boolean = withContext(Dispatchers.Default) {
        val detector = FaceDetection.getClient(
            FaceDetectorOptions.Builder().setPerformanceMode(FaceDetectorOptions.PERFORMANCE_MODE_ACCURATE).build(),
        )
        try {
            val image = InputImage.fromFilePath(context, Uri.fromFile(File(path)))
            detector.process(image).await().isNotEmpty()
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (_: Exception) {
            // A photo that cannot be read has no face that can be found.
            false
        } finally {
            detector.close()
        }
    }
}

@Module
@InstallIn(SingletonComponent::class)
abstract class FaceDetectionModule {

    @Binds
    abstract fun faceDetector(detector: MlKitFaceDetector): FaceDetector
}
