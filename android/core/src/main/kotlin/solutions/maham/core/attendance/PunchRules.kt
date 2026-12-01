package solutions.maham.core.attendance

import kotlin.math.asin
import kotlin.math.cos
import kotlin.math.pow
import kotlin.math.sin
import kotlin.math.sqrt
import kotlin.time.Duration.Companion.minutes
import kotlin.time.Duration.Companion.seconds
import kotlin.time.Instant
import solutions.maham.core.home.AttendanceStatus
import solutions.maham.core.home.matchIn
import solutions.maham.core.location.DevicePosition
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.AssignedShift
import solutions.maham.core.model.GeoPoint
import solutions.maham.core.model.RunningSchedule
import solutions.maham.core.model.User

/** Why a check-in or a check-out cannot start. */
enum class PunchBlocker {
    /** A guard has no profile picture for the server to compare the check-in selfie with. */
    PROFILE_IMAGE_MISSING,
    NO_ACTIVE_SCHEDULE,
    LOCATION_OFF,
}

/**
 * The rules the app applies itself before a check-in or a check-out reaches the server. The
 * server checks the schedule, the QR code, the site's radius, the face and the shift times
 * again and has the last word.
 */
object PunchRules {

    /** After a check-in, the next scan has to wait this long. */
    val RESCAN_WAIT = 120.seconds

    /** A guard has this long after the scan to send the selfie. */
    val SELFIE_WINDOW = 15.minutes

    /** The storage folder of the selfies. */
    const val SELFIE_FOLDER = "attendance-selfie"

    /** A guard proves presence with a selfie; a site supervisor's scan is the whole punch. */
    fun takesSelfie(type: AccountType?): Boolean = type != AccountType.SITE_SUPERVISOR

    /** The first thing that stands in the way, in the order the user is told about them. */
    fun blocker(user: User?, isCheckOut: Boolean, running: RunningSchedule?, locationOn: Boolean): PunchBlocker? {
        val needsPicture = !isCheckOut && takesSelfie(user?.accountType)
        val picture = user?.profileImage ?: user?.guardDetails?.profileImage
        return when {
            needsPicture && picture.isNullOrEmpty() -> PunchBlocker.PROFILE_IMAGE_MISSING
            running?.isRunning != true -> PunchBlocker.NO_ACTIVE_SCHEDULE
            !locationOn -> PunchBlocker.LOCATION_OFF
            else -> null
        }
    }

    /**
     * True when a scan comes too soon after the last check-in. A guard waits before any scan,
     * so also before checking out; a site supervisor only before checking in again.
     */
    fun scannedTooSoon(type: AccountType?, status: AttendanceStatus, now: Instant): Boolean {
        val last = status.latestCheckInAt ?: return false
        if (!takesSelfie(type) && status.isCheckedIn) return false
        return now - last < RESCAN_WAIT
    }

    /**
     * Where the site of the running schedule is: the place of the matching entry of today's
     * schedules, else of the first one. Null when today's schedules name no place.
     */
    fun siteLocation(running: RunningSchedule?, shifts: List<AssignedShift>): GeoPoint? =
        (running?.matchIn(shifts) ?: shifts.firstOrNull())?.site?.location

    /**
     * Whether [position] lies within [radiusKm] of [site]. A site without a known place
     * cannot be checked here and passes; a site with a place but no radius allows no distance
     * at all.
     */
    fun isWithinSite(position: DevicePosition, site: GeoPoint?, radiusKm: Double?): Boolean {
        val siteLatitude = site?.latitude ?: return true
        val siteLongitude = site.longitude ?: return true
        val metres = distanceInMetres(position, DevicePosition(siteLatitude, siteLongitude))
        return metres / 1000 <= (radiusKm ?: 0.0)
    }

    /** The great-circle distance on the sphere the Flutter location plugin measures on. */
    fun distanceInMetres(from: DevicePosition, to: DevicePosition): Double {
        val latitudeSpan = Math.toRadians(to.latitude - from.latitude)
        val longitudeSpan = Math.toRadians(to.longitude - from.longitude)
        val a = sin(latitudeSpan / 2).pow(2) +
            sin(longitudeSpan / 2).pow(2) * cos(Math.toRadians(from.latitude)) * cos(Math.toRadians(to.latitude))
        return 2 * EARTH_RADIUS_METRES * asin(sqrt(a))
    }

    private const val EARTH_RADIUS_METRES = 6_378_137.0
}
