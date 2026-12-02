package solutions.maham.platform

import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import androidx.core.content.ContextCompat
import dagger.hilt.android.qualifiers.ApplicationContext
import javax.inject.Inject
import kotlin.math.sqrt
import solutions.maham.feature.sos.ShakeSensor

/**
 * The accelerometer of the phone. Android reports it in metres per second squared with gravity
 * included, the unit the shake rule is written in. Readings arrive on the main thread.
 */
class AccelerometerShakeSensor @Inject constructor(@ApplicationContext private val context: Context) : ShakeSensor {

    private val manager: SensorManager? by lazy { ContextCompat.getSystemService(context, SensorManager::class.java) }

    private var listener: SensorEventListener? = null

    override fun start(onReading: (magnitude: Double) -> Unit) {
        if (listener != null) return
        val sensors = manager ?: return
        val accelerometer = sensors.getDefaultSensor(Sensor.TYPE_ACCELEROMETER) ?: return
        val reading = object : SensorEventListener {
            override fun onSensorChanged(event: SensorEvent) {
                val (x, y, z) = Triple(event.values[0].toDouble(), event.values[1].toDouble(), event.values[2].toDouble())
                onReading(sqrt(x * x + y * y + z * z))
            }

            override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit
        }
        // The rate of screen updates: quick enough to tell two shakes half a second apart, and
        // light on the battery while it listens all through the session.
        if (sensors.registerListener(reading, accelerometer, SensorManager.SENSOR_DELAY_UI)) listener = reading
    }

    override fun stop() {
        listener?.let { manager?.unregisterListener(it) }
        listener = null
    }
}
