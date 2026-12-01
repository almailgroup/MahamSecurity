package solutions.maham.platform

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import androidx.core.net.toUri
import java.util.Locale

/**
 * Shows a point in the maps app of the phone, with a pin on it; in the browser when the phone
 * has no maps app. Returns false when nothing on the phone can show it.
 */
fun Context.openMapAt(latitude: Double, longitude: Double): Boolean {
    // Coordinates always with a decimal point, whatever the language of the app.
    val point = String.format(Locale.ROOT, "%.6f,%.6f", latitude, longitude)
    val targets = listOf("geo:$point?q=$point", "https://www.google.com/maps/search/?api=1&query=$point")
    return targets.any { target ->
        try {
            startActivity(Intent(Intent.ACTION_VIEW, target.toUri()).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            true
        } catch (_: ActivityNotFoundException) {
            false
        }
    }
}
