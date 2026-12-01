package solutions.maham.core.time

import java.time.DateTimeException
import java.time.Duration
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.ZoneId
import java.time.temporal.ChronoUnit
import kotlin.time.Instant
import solutions.maham.core.model.User

/**
 * The clock the company keeps its attendance on. Dates and times that belong to work (today's
 * shifts, a check-in, when a notification arrived) are shown on it, not on the phone's clock.
 */
object CompanyTime {

    private const val FALLBACK_ZONE = "Asia/Kuwait"

    // Still sent by older records; the zone database files it under its newer name.
    private val RENAMED = mapOf("Asia/Calcutta" to "Asia/Kolkata")

    /**
     * The zone of [user]'s company: the one on the profile, else the one on the company record.
     * Without either it is the phone's zone; a name the phone does not know is read as Kuwait.
     */
    fun zoneOf(user: User?, deviceZone: ZoneId = ZoneId.systemDefault()): ZoneId =
        zone(user?.attendanceTimezone ?: user?.companyDetails?.attendanceTimezone, deviceZone)

    fun zone(name: String?, deviceZone: ZoneId = ZoneId.systemDefault()): ZoneId {
        if (name.isNullOrEmpty()) return deviceZone
        return try {
            ZoneId.of(RENAMED[name] ?: name)
        } catch (_: DateTimeException) {
            ZoneId.of(FALLBACK_ZONE)
        }
    }
}

fun Instant.toJavaInstant(): java.time.Instant = java.time.Instant.ofEpochSecond(epochSeconds, nanosecondsOfSecond.toLong())

fun Instant.at(zone: ZoneId): LocalDateTime = LocalDateTime.ofInstant(toJavaInstant(), zone)

/** Today on the company's clock, as the server expects a day in a query: `yyyy-MM-dd`. */
fun Instant.dayAt(zone: ZoneId): LocalDate = at(zone).toLocalDate()

/** How long ago something happened, to the precision a list shows. */
sealed interface TimeAgo {
    data object JustNow : TimeAgo

    data class Minutes(val count: Int) : TimeAgo

    data class Hours(val count: Int) : TimeAgo

    data class Days(val count: Int) : TimeAgo

    /** Thirty days or more: the day itself is shown. */
    data class OnDate(val date: LocalDate) : TimeAgo

    companion object {
        private const val DAYS_SHOWN_AS_COUNT = 30

        /** Both ends are read on the company's clock and cut to the minute before comparing. */
        fun between(then: Instant, now: Instant, zone: ZoneId): TimeAgo {
            val from = then.at(zone).truncatedTo(ChronoUnit.MINUTES)
            val gap = Duration.between(from, now.at(zone).truncatedTo(ChronoUnit.MINUTES))
            return when {
                gap.toMinutes() < 1 -> JustNow
                gap.toHours() < 1 -> Minutes(gap.toMinutes().toInt())
                gap.toDays() < 1 -> Hours(gap.toHours().toInt())
                gap.toDays() < DAYS_SHOWN_AS_COUNT -> Days(gap.toDays().toInt())
                else -> OnDate(from.toLocalDate())
            }
        }
    }
}

/** The heading a dated entry is listed under. */
enum class AgeGroup {
    TODAY,
    YESTERDAY,
    LAST_SEVEN_DAYS,
    LAST_THIRTY_DAYS,
    OLDER,

    /** The entry carries no date. */
    UNDATED;

    companion object {
        fun of(then: Instant?, now: Instant, zone: ZoneId): AgeGroup {
            if (then == null) return UNDATED
            val days = ChronoUnit.DAYS.between(then.dayAt(zone), now.dayAt(zone))
            return when {
                days == 0L -> TODAY
                days == 1L -> YESTERDAY
                days <= 7 -> LAST_SEVEN_DAYS
                days <= 30 -> LAST_THIRTY_DAYS
                else -> OLDER
            }
        }
    }
}

/**
 * A shift time, which the server keeps as `HH:mm`, on the twelve-hour clock (`09:00 PM`). A
 * text in another form is returned as it is.
 */
fun formatShiftTime(time24: String, locale: java.util.Locale): String = try {
    val time = java.time.LocalTime.parse(time24.trim(), java.time.format.DateTimeFormatter.ofPattern("H:mm"))
    time.format(java.time.format.DateTimeFormatter.ofPattern("hh:mm a", locale))
} catch (_: DateTimeException) {
    time24
}
