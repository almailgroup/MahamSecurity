package solutions.maham.platform

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import androidx.core.net.toUri

/**
 * Opens the phone app with [number] typed in, ready to call; the call itself is the user's tap
 * there, so no permission is needed. Returns false when there is nothing to dial or no phone app.
 */
fun Context.dial(number: String): Boolean {
    val dialable = dialableNumber(number) ?: return false
    return try {
        startActivity(Intent(Intent.ACTION_DIAL, "tel:$dialable".toUri()).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        true
    } catch (_: ActivityNotFoundException) {
        false
    }
}

/**
 * [number] as a `tel:` address takes it: digits and a leading plus, without the spaces, dashes and
 * brackets a number is written with. Null when no digit is left.
 */
fun dialableNumber(number: String): String? {
    val trimmed = number.trim()
    val digits = trimmed.filter { it in '0'..'9' }
    if (digits.isEmpty()) return null
    return if (trimmed.startsWith("+")) "+$digits" else digits
}
