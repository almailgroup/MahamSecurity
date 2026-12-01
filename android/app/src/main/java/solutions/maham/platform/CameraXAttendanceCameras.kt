package solutions.maham.platform

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.util.Size
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageCapture
import androidx.camera.core.ImageCaptureException
import androidx.camera.core.resolutionselector.ResolutionSelector
import androidx.camera.core.resolutionselector.ResolutionStrategy
import androidx.camera.mlkit.vision.MlKitAnalyzer
import androidx.camera.view.CameraController
import androidx.camera.view.LifecycleCameraController
import androidx.camera.view.PreviewView
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.google.mlkit.vision.barcode.BarcodeScannerOptions
import com.google.mlkit.vision.barcode.BarcodeScanning
import com.google.mlkit.vision.barcode.common.Barcode
import dagger.hilt.android.qualifiers.ApplicationContext
import java.io.File
import javax.inject.Inject
import solutions.maham.feature.attendance.AttendanceCameras
import solutions.maham.feature.attendance.CameraPermission
import solutions.maham.feature.attendance.SelfieShutter

class AndroidCameraPermission @Inject constructor(@ApplicationContext private val context: Context) : CameraPermission {
    override fun isGranted(): Boolean =
        ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
}

/**
 * The check-in cameras on CameraX: the back camera read by ML Kit's QR code scanner, and the
 * front camera for the selfie. Both live as long as the composable that shows them.
 */
class CameraXAttendanceCameras @Inject constructor() : AttendanceCameras {

    @Composable
    override fun QrScanner(
        isScanning: Boolean,
        torchOn: Boolean,
        onCode: (String) -> Unit,
        onUnavailable: () -> Unit,
        modifier: Modifier,
    ) {
        val context = LocalContext.current
        val currentOnCode by rememberUpdatedState(onCode)
        val controller = remember {
            LifecycleCameraController(context).apply {
                cameraSelector = CameraSelector.DEFAULT_BACK_CAMERA
                setEnabledUseCases(CameraController.IMAGE_ANALYSIS)
            }
        }

        DisposableEffect(controller, isScanning) {
            val scanner = BarcodeScanning.getClient(
                BarcodeScannerOptions.Builder().setBarcodeFormats(Barcode.FORMAT_QR_CODE).build(),
            )
            if (isScanning) {
                val executor = ContextCompat.getMainExecutor(context)
                controller.setImageAnalysisAnalyzer(
                    executor,
                    MlKitAnalyzer(listOf(scanner), ImageAnalysis.COORDINATE_SYSTEM_ORIGINAL, executor) { result ->
                        result.getValue(scanner)?.firstNotNullOfOrNull { it.rawValue }?.let { currentOnCode(it) }
                    },
                )
            }
            onDispose {
                controller.clearImageAnalysisAnalyzer()
                scanner.close()
            }
        }
        LaunchedEffect(controller, torchOn) { controller.enableTorch(torchOn) }

        CameraPreview(controller, onUnavailable, modifier)
    }

    @Composable
    override fun SelfieCamera(
        shutter: SelfieShutter,
        onPicture: (File) -> Unit,
        onFailure: () -> Unit,
        onUnavailable: () -> Unit,
        modifier: Modifier,
    ) {
        val context = LocalContext.current
        val currentOnPicture by rememberUpdatedState(onPicture)
        val currentOnFailure by rememberUpdatedState(onFailure)
        val currentOnUnavailable by rememberUpdatedState(onUnavailable)
        val controller = remember {
            LifecycleCameraController(context).apply {
                cameraSelector = CameraSelector.DEFAULT_FRONT_CAMERA
                setEnabledUseCases(CameraController.IMAGE_CAPTURE)
                imageCaptureResolutionSelector = ResolutionSelector.Builder()
                    .setResolutionStrategy(
                        ResolutionStrategy(SELFIE_SIZE, ResolutionStrategy.FALLBACK_RULE_CLOSEST_HIGHER_THEN_LOWER),
                    )
                    .build()
            }
        }

        DisposableEffect(controller) {
            val executor = ContextCompat.getMainExecutor(context)
            val ready = controller.initializationFuture
            var disposed = false
            ready.addListener(
                {
                    // Which cameras the phone has is only known once the controller has started.
                    val selector = try {
                        ready.get()
                        when {
                            controller.hasCamera(CameraSelector.DEFAULT_FRONT_CAMERA) -> CameraSelector.DEFAULT_FRONT_CAMERA
                            controller.hasCamera(CameraSelector.DEFAULT_BACK_CAMERA) -> CameraSelector.DEFAULT_BACK_CAMERA
                            else -> null
                        }
                    } catch (_: Exception) {
                        null
                    }
                    if (disposed) {
                        // The screen has been left while the camera was starting.
                    } else if (selector == null) {
                        currentOnUnavailable()
                    } else {
                        if (controller.cameraSelector != selector) controller.cameraSelector = selector
                        shutter.attach {
                            val file = newSelfieFile(context)
                            controller.takePicture(
                                ImageCapture.OutputFileOptions.Builder(file).build(),
                                executor,
                                object : ImageCapture.OnImageSavedCallback {
                                    override fun onImageSaved(outputFileResults: ImageCapture.OutputFileResults) {
                                        currentOnPicture(file)
                                    }

                                    override fun onError(exception: ImageCaptureException) {
                                        file.delete()
                                        currentOnFailure()
                                    }
                                },
                            )
                        }
                    }
                },
                executor,
            )
            onDispose {
                disposed = true
                shutter.detach()
            }
        }

        // The initialisation failure is reported by the listener above.
        CameraPreview(controller, onUnavailable = {}, modifier = modifier)
    }

    @Composable
    private fun CameraPreview(controller: LifecycleCameraController, onUnavailable: () -> Unit, modifier: Modifier) {
        val context = LocalContext.current
        val lifecycleOwner = LocalLifecycleOwner.current
        val currentOnUnavailable by rememberUpdatedState(onUnavailable)

        DisposableEffect(controller, lifecycleOwner) {
            val ready = controller.initializationFuture
            ready.addListener(
                {
                    try {
                        ready.get()
                    } catch (_: Exception) {
                        currentOnUnavailable()
                    }
                },
                ContextCompat.getMainExecutor(context),
            )
            controller.bindToLifecycle(lifecycleOwner)
            onDispose { controller.unbind() }
        }
        AndroidView(
            factory = { viewContext ->
                PreviewView(viewContext).apply {
                    scaleType = PreviewView.ScaleType.FILL_CENTER
                    this.controller = controller
                }
            },
            modifier = modifier,
        )
    }

    private companion object {
        /** What the Flutter app's capture preset ("high") asks the camera for. */
        val SELFIE_SIZE = Size(1280, 720)

        /** The selfies wait in the cache; the flow deletes each one when it is sent or dropped. */
        fun newSelfieFile(context: Context): File {
            val folder = File(context.cacheDir, "attendance").apply { mkdirs() }
            return File(folder, "selfie_${System.currentTimeMillis()}.jpg")
        }
    }
}
