package solutions.maham.core.shifting

import java.time.LocalTime
import java.time.format.DateTimeFormatter
import java.util.Locale

/**
 * A time of day of a shift, as the server keeps it: `HH:mm` on the company's clock. It is never
 * a moment, so it never moves with a time zone or a change of clocks.
 */
data class ShiftTime(val hour: Int, val minute: Int) : Comparable<ShiftTime> {

    init {
        require(hour in 0..23 && minute in 0..59) { "Not a time of day: $hour:$minute" }
    }

    /** `HH:mm`, as the server takes it. */
    val text: String
        get() = "%02d:%02d".format(Locale.ROOT, hour, minute)

    val localTime: LocalTime
        get() = LocalTime.of(hour, minute)

    private val minutesFromMidnight: Int
        get() = hour * 60 + minute

    override fun compareTo(other: ShiftTime): Int = minutesFromMidnight.compareTo(other.minutesFromMidnight)

    /** `08:00 AM`, as the cards show it. */
    fun twelveHour(locale: Locale): String = localTime.format(DateTimeFormatter.ofPattern("hh:mm a", locale))

    companion object {
        /** Reads `HH:mm`, also with one digit for the hour and with seconds after the minutes. */
        fun parse(text: String?): ShiftTime? {
            val parts = text?.trim().orEmpty().split(':')
            if (parts.size < 2) return null
            val hour = parts[0].toIntOrNull() ?: return null
            val minute = parts[1].take(2).toIntOrNull() ?: return null
            if (hour !in 0..23 || minute !in 0..59) return null
            return ShiftTime(hour, minute)
        }

        fun of(time: LocalTime): ShiftTime = ShiftTime(time.hour, time.minute)
    }
}

/** How a shift's hours read on a card and in a picker. */
object ShiftHoursText {

    /** `08:00 AM - 04:30 PM`; empty when neither time can be read. */
    fun range(start: String?, end: String?, locale: Locale, separator: String = " - "): String {
        val from = start?.let { ShiftTime.parse(it)?.twelveHour(locale) ?: it.trim() }.orEmpty()
        val to = end?.let { ShiftTime.parse(it)?.twelveHour(locale) ?: it.trim() }.orEmpty()
        if (from.isEmpty() && to.isEmpty()) return ""
        return from + separator + to
    }

    /** `Morning (08:00 AM - 04:30 PM)`, as the pickers list a shift. */
    fun label(name: String?, start: String?, end: String?, locale: Locale): String {
        val trimmed = name?.trim().orEmpty()
        val hours = range(start, end, locale)
        if (hours.isEmpty()) return trimmed
        return if (trimmed.isEmpty()) hours else "$trimmed ($hours)"
    }
}
