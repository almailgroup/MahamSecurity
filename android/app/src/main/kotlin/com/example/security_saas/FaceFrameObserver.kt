package solutions.maham

import android.graphics.BitmapFactory
import android.util.Log
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.face.FaceDetection
import com.google.mlkit.vision.face.FaceDetectorOptions
import io.flutter.plugin.common.MethodChannel

class FaceFrameObserver {

    companion object {
        private const val TAG = "FaceFrameObserver"
    }

    private val detector by lazy {
        val options = FaceDetectorOptions.Builder()
            .setPerformanceMode(FaceDetectorOptions.PERFORMANCE_MODE_FAST)
            .setContourMode(FaceDetectorOptions.CONTOUR_MODE_NONE)
            .setLandmarkMode(FaceDetectorOptions.LANDMARK_MODE_NONE)
            .setClassificationMode(FaceDetectorOptions.CLASSIFICATION_MODE_NONE)
            .setMinFaceSize(0.15f)
            .build()
        FaceDetection.getClient(options)
    }

    fun detectFaceInImage(filePath: String, result: MethodChannel.Result) {
        try {
            val bitmap = BitmapFactory.decodeFile(filePath)
            if (bitmap == null) {
                Log.e(TAG, "Failed to decode image: $filePath")
                result.success(false)
                return
            }

            val inputImage = InputImage.fromBitmap(bitmap, 0)

            detector.process(inputImage)
                .addOnSuccessListener { faces ->
                    val hasFace = faces.isNotEmpty()
                    Log.d(TAG, "Face detection result: hasFace=$hasFace (${faces.size} faces)")
                    result.success(hasFace)
                }
                .addOnFailureListener { e ->
                    Log.e(TAG, "Face detection failed: ${e.message}")
                    result.success(false)
                }
        } catch (e: Exception) {
            Log.e(TAG, "Error processing image: ${e.message}")
            result.success(false)
        }
    }
}
