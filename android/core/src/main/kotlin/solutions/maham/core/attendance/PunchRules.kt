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

/**
 * Why a check-in or a check-out cannot go on. Home's attendance card says it, with the way past
 * it when there is one ([nextStep]), before the scanner opens or instead of the selfie.
 */
enum class PunchBlocker {
    /** A guard has no profile picture for the server to compare the check-in selfie with. */
    PROFILE_IMAGE_MISSING,
    NO_ACTIVE_SCHEDULE,
    LOCATION_OFF,

    /** The last check-in was less than [PunchRules.RESCAN_WAIT] ago. */
    SCANNED_TOO_SOON,

    /** The phone stands outside the allowed radius of the site. */
    OUTSIDE_SITE,

    /** The phone's position could not be found. */
    LOCATION_UNAVAILABLE,
    ;

    /** The button next to the message; null when only time or a walk to the site can help. */
    val nextStep: PunchNextStep?
        get() = when (this) {
            PROFILE_IMAGE_MISSING -> PunchNextStep.EDIT_PROFILE
            LOCATION_OFF -> PunchNextStep.OPEN_LOCATION_SETTINGS
            NO_ACTIVE_SCHEDULE, SCANNED_TOO_SOON, OUTSIDE_SITE, LOCATION_UNAVAILABLE -> null
        }
}

/** The way past a [PunchBlocker]. */
enum class PunchNextStep {
    /** The profile, where the picture is added. */
    EDIT_PROFILE,

    /** The phone's location settings, where location is switched on. */
    OPEN_LOCATION_SETTINGS,
}

/**
 * The rules the app applies itself before a check-in or a check-out reaches the server. The
 * server checks the schedule, the QR code, the site's radius, the face and the shift times
 * again and has the last word.
 */
object PunchRules {

    /** After a check-in, the next scan has to wait this long. */
    val RESCAN_WAIT = 120.seconds

    /** A guard or a site supervisor has this long after the scan to send the selfie. */
    val SELFIE_WINDOW = 15.minutes

    /** The storage folder of the selfies. */
    const val SELFIE_FOLDER = "attendance-selfie"

    /** The first thing that stands in the way, in the order the user is told about them. */
    fun blocker(user: User?, isCheckOut: Boolean, running: RunningSchedule?, locationOn: Boolean): PunchBlocker? {
        // The server stores a site supervisor's selfie without comparing it with a profile picture.
        val needsPicture = !isCheckOut && user?.accountType != AccountType.SITE_SUPERVISOR
        val picture = user?.profileImage ?: user?.guardDetails?.profileImage
        return when {
            needsPicture && picture.isNullOrEmpty() -> PunchBlocker.PROFILE_IMAGE_MISSING
            running?.isRunning != true -> PunchBlocker.NO_ACTIVE_SCHEDULE
            !locationOn -> PunchBlocker.LOCATION_OFF
            else -> null
        }
    }

    /**
     * What stops a punch before the scanner opens, in the order the user is told: the profile
     * picture, the running schedule, the two minutes after a check-in, then the location switch.
     * The punch is a check-out when [status] has an open check-in.
     */
    fun blockerBeforeScan(
        user: User?,
        status: AttendanceStatus,
        running: RunningSchedule?,
        locationOn: Boolean,
        now: Instant,
    ): PunchBlocker? {
        val first = blocker(user, status.isCheckedIn, running, locationOn)
        return when {
            first == PunchBlocker.PROFILE_IMAGE_MISSING || first == PunchBlocker.NO_ACTIVE_SCHEDULE -> first
            scannedTooSoon(status, now) -> PunchBlocker.SCANNED_TOO_SOON
            else -> first
        }
    }

    /**
     * True when a scan comes too soon after the last check-in, whether the next punch is a
     * check-out or another check-in.
     */
    fun scannedTooSoon(status: AttendanceStatus, now: Instant): Boolean {
        val last = status.latestCheckInAt ?: return false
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
