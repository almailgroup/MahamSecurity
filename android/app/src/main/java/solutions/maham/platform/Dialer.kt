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
 * [number] as a `tel:` address takes it: the digits, read in any script (an Arabic keyboard types
 * Arabic-Indic digits), and a plus only in front, without the spaces, dashes, dots and brackets a
 * number is written with. Null when too few digits are left to dial, as for "-" or "+12".
 */
fun dialableNumber(number: String?): String? {
    val dialable = StringBuilder()
    var digits = 0
    number.orEmpty().trim().forEach { character ->
        when {
            character == '+' && dialable.isEmpty() -> dialable.append('+')
            character.isDigit() -> {
                dialable.append(character.digitToInt())
                digits++
            }
        }
    }
    return dialable.toString().takeIf { digits >= MINIMUM_DIGITS }
}

/** Local short codes have three digits; fewer is not a number worth offering to dial. */
private const val MINIMUM_DIGITS = 3
