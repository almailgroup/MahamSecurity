package solutions.maham

import android.app.NotificationChannel
import android.app.NotificationManager
import android.media.AudioAttributes
import android.net.Uri
import android.os.Build
import android.os.Bundle
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {

    private val faceDetectionChannel = "face_detection"

    private var faceFrameObserver: FaceFrameObserver? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        createEmergencyChannel()
    }

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)

        val faceChannel = MethodChannel(
            flutterEngine.dartExecutor.binaryMessenger,
            faceDetectionChannel,
        )
        faceFrameObserver = FaceFrameObserver()
        faceChannel.setMethodCallHandler { call, result ->
            when (call.method) {
                "detectFaceInImage" -> {
                    val filePath = call.argument<String>("filePath")
                    if (filePath != null) {
                        faceFrameObserver?.detectFaceInImage(filePath, result)
                    } else {
                        result.error("INVALID_ARGUMENT", "filePath is required", null)
                    }
                }
                else -> result.notImplemented()
            }
        }
    }

    private fun createEmergencyChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channelId = "emergency_channel"
            val channelName = "Emergency Alerts"
            val soundUri = Uri.parse("android.resource://$packageName/${R.raw.emergency_alert}")
            val audioAttributes = AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_NOTIFICATION)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build()

            val channel = NotificationChannel(
                channelId,
                channelName,
                NotificationManager.IMPORTANCE_HIGH,
            ).apply {
                setSound(soundUri, audioAttributes)
                enableVibration(true)
                enableLights(true)
                description = "Used for emergency alerts with siren sound"
            }

            val manager = getSystemService(NotificationManager::class.java)
            manager.createNotificationChannel(channel)
        }
    }
}
