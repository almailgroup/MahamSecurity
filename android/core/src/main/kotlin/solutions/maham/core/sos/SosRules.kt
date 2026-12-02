package solutions.maham.core.sos

import java.time.LocalDate
import java.time.ZoneId
import kotlin.time.Duration
import kotlin.time.Duration.Companion.milliseconds
import kotlin.time.Duration.Companion.minutes
import kotlin.time.Duration.Companion.seconds
import kotlin.time.Instant
import kotlinx.serialization.Serializable
import solutions.maham.core.location.DevicePlace
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Permission
import solutions.maham.core.model.SosHistoryEntry
import solutions.maham.core.session.Access
import solutions.maham.core.time.dayAt

/** Who may do what with SOS alerts. */
object SosRules {

    /** The wait after the SOS button is pressed, in which a second press calls the alert off. */
    val COUNTDOWN: Duration = 5.seconds

    /** Guards and site supervisors raise alerts; the company side only reads them. */
    fun isSender(type: AccountType?): Boolean = type == AccountType.GUARD || type == AccountType.SITE_SUPERVISOR

    /**
     * A site supervisor may always raise an alert, a guard only while checked in. The Flutter
     * app checks this where the alert screen is opened; the server does not check it.
     */
    fun mayRaise(type: AccountType?, isCheckedIn: Boolean): Boolean =
        type == AccountType.SITE_SUPERVISOR || (type == AccountType.GUARD && isCheckedIn)

    /** The history and the details; a company role needs `sos_list`. */
    fun canView(access: Access): Boolean = access.isSignedIn && access.allows(Permission.SOS_LIST)

    /**
     * Only the company itself is offered "Reply", as in the Flutter app. The server would also
     * take replies from its roles, site supervisors and guards, though never from the sender.
     */
    fun canReply(type: AccountType?, alert: SosHistoryEntry): Boolean =
        type == AccountType.COMPANY && !alert.id.isNullOrBlank()
}

/**
 * The alerts raised on this phone in the current five minutes. The window opens with the first
 * press of the SOS button, whether or not that alert goes out, and it is kept across launches.
 * From the third alert in a window a note is required, as on the server, which wants a message
 * once two alerts of the sender are younger than five minutes.
 *
 * @property count the alerts that went out in the window.
 */
data class SosWindow(val count: Int, val startedAt: Instant) {

    fun isActive(now: Instant): Boolean = now >= startedAt && now - startedAt < LENGTH

    /** This window with one more alert sent. */
    fun withOneMore(): SosWindow = copy(count = count + 1)

    /** The text the window is kept as in the preferences. */
    fun encode(): String = "$count:${startedAt.toEpochMilliseconds()}"

    companion object {
        val LENGTH: Duration = 5.minutes

        /** The alerts sent before a note is required. */
        private const val SENT_WITHOUT_NOTE = 2

        fun decode(text: String?): SosWindow? {
            val parts = text?.split(':')?.takeIf { it.size == 2 } ?: return null
            val count = parts[0].toIntOrNull()?.takeIf { it >= 0 } ?: return null
            val started = parts[1].toLongOrNull() ?: return null
            return SosWindow(count, Instant.fromEpochMilliseconds(started))
        }

        /** True when the next alert needs a note: two alerts already went out in the open window. */
        fun isNoteRequired(window: SosWindow?, now: Instant): Boolean =
            window != null && window.isActive(now) && window.count >= SENT_WITHOUT_NOTE
    }
}

/** Why the note under the SOS button is not right yet; it does not stop the alert by itself. */
enum class SosNoteError { REQUIRED, TOO_SHORT, TOO_LONG }

/** The note field of the SOS screen, with the limits of the Flutter field. */
object SosNoteRule {
    const val MIN_LENGTH = 2
    const val MAX_LENGTH = 500

    /** What to show under the field once it was typed in. */
    fun error(text: String): SosNoteError? {
        val trimmed = text.trim()
        return when {
            text.isEmpty() -> SosNoteError.REQUIRED
            trimmed.length < MIN_LENGTH -> SosNoteError.TOO_SHORT
            trimmed.length > MAX_LENGTH -> SosNoteError.TOO_LONG
            else -> null
        }
    }
}

/**
 * Tells two firm shakes in a row from ordinary movement, as the Flutter app does: a reading
 * above 15 m/s² is a shake, a second one within half a second of the first is the same shake,
 * and two seconds without one start the count again.
 */
class ShakeDetector {

    private var count = 0
    private var lastShake: Instant? = null

    /** True when the reading of [magnitude] (gravity included) at [time] completes the shakes that raise an alert. */
    fun register(magnitude: Double, time: Instant): Boolean {
        if (magnitude <= THRESHOLD) return false
        val last = lastShake
        if (last != null) {
            if (time - last <= SLOP) return false
            if (time - last > RESET_AFTER) count = 0
        }
        count++
        lastShake = time
        if (count < SHAKES_NEEDED) return false
        count = 0
        return true
    }

    fun reset() {
        count = 0
        lastShake = null
    }

    companion object {
        const val THRESHOLD = 15.0
        val SLOP: Duration = 500.milliseconds
        val RESET_AFTER: Duration = 2.seconds
        const val SHAKES_NEEDED = 2
    }
}

/**
 * The body of `POST sos/send-alert`. Blank parts of the address are left out; an empty note is
 * left out, as the Flutter request does.
 *
 * @property coordinates the latitude first, then the longitude: the order SOS alerts have
 *   always been stored in, unlike the other points of the server.
 */
@Serializable
data class SosAlertBody(
    val address: String? = null,
    val street: String? = null,
    val city: String? = null,
    val state: String? = null,
    val country: String? = null,
    val zipcode: String? = null,
    val coordinates: List<Double>,
    val message: String? = null,
) {
    companion object {
        fun of(place: DevicePlace, note: String): SosAlertBody {
            val address = place.address
            return SosAlertBody(
                address = address?.fullAddress.sendable(),
                street = address?.street.sendable(),
                city = address?.city.sendable(),
                state = address?.state.sendable(),
                country = address?.country.sendable(),
                zipcode = address?.postalCode.sendable(),
                coordinates = listOf(place.latitude, place.longitude),
                message = note.sendable(),
            )
        }

        private fun String?.sendable(): String? = this?.trim()?.ifEmpty { null }
    }
}

/**
 * The date range of the SOS history and its export, sent as `startDate` and `endDate`
 * (`yyyy-MM-dd`, on the company's clock).
 */
data class SosHistoryFilter(val fromDate: LocalDate? = null, val toDate: LocalDate? = null) {

    val isApplied: Boolean
        get() = fromDate != null || toDate != null

    fun withFromDate(date: LocalDate?): SosHistoryFilter =
        copy(fromDate = date, toDate = toDate?.takeUnless { date != null && it.isBefore(date) })

    fun withToDate(date: LocalDate?): SosHistoryFilter =
        copy(toDate = date, fromDate = fromDate?.takeUnless { date != null && it.isAfter(date) })

    companion object {
        /** The first day offered: the first of January two years back, as the Flutter filter offers. */
        fun earliestDay(today: LocalDate): LocalDate = LocalDate.of(today.year - 2, 1, 1)
    }
}

/** The heading an alert of the history is listed under. */
sealed interface SosDay {
    data object Today : SosDay

    data object Yesterday : SosDay

    data class On(val date: LocalDate) : SosDay

    /** The alert carries no time. */
    data object Undated : SosDay

    companion object {
        fun of(alert: SosHistoryEntry, today: LocalDate, zone: ZoneId): SosDay {
            val day = alert.raisedAt?.dayAt(zone) ?: return Undated
            return when (day) {
                today -> Today
                today.minusDays(1) -> Yesterday
                else -> On(day)
            }
        }
    }
}

/**
 * The day heading above each alert of the history, or null where the alert belongs under the
 * heading above it. The list comes newest first, so each day's heading appears once. An alert
 * without a time gets no heading.
 */
fun List<SosHistoryEntry>.dayHeadings(today: LocalDate, zone: ZoneId): List<SosDay?> {
    var previous: SosDay? = null
    return map { alert ->
        val day = SosDay.of(alert, today, zone)
        val heading = day.takeIf { it != previous && it != SosDay.Undated }
        previous = day
        heading
    }
}
