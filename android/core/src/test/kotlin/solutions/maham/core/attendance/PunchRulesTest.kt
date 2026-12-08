package solutions.maham.core.attendance

import java.time.ZoneId
import kotlin.time.Duration.Companion.seconds
import kotlin.time.Instant
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.home.AttendanceStatus
import solutions.maham.core.location.DevicePosition
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.AssignedShift
import solutions.maham.core.model.AttendancePunch
import solutions.maham.core.model.DailyAttendance
import solutions.maham.core.model.GeoPoint
import solutions.maham.core.model.GuardDetails
import solutions.maham.core.model.RunningSchedule
import solutions.maham.core.model.ScheduleSite
import solutions.maham.core.model.User

class PunchRulesTest {

    private val kuwait = ZoneId.of("Asia/Kuwait")
    private val now = Instant.parse("2026-03-10T12:00:00Z")
    private val running = RunningSchedule(id = "schedule-1")

    private fun guard(picture: String? = "profile/me.jpg", detailsPicture: String? = null) = User(
        accountType = AccountType.GUARD,
        profileImage = picture,
        guardDetails = detailsPicture?.let { GuardDetails(profileImage = it) },
    )

    private fun status(vararg punches: AttendancePunch) = AttendanceStatus.of(
        listOf(DailyAttendance(id = "day", date = now, attendances = punches.toList())),
        now,
        kuwait,
    )

    private fun punch(checkIn: Instant, checkOut: Instant? = null) =
        AttendancePunch(id = "punch", checkIn = checkIn, checkOut = checkOut)

    @Test
    fun `a guard without a profile picture cannot start a check-in`() {
        assertEquals(
            PunchBlocker.PROFILE_IMAGE_MISSING,
            PunchRules.blocker(guard(picture = null), isCheckOut = false, running = running, locationOn = true),
        )
        assertEquals(
            PunchBlocker.PROFILE_IMAGE_MISSING,
            PunchRules.blocker(guard(picture = ""), isCheckOut = false, running = running, locationOn = true),
        )
    }

    @Test
    fun `the picture of the guard record counts when the profile has none`() {
        val user = guard(picture = null, detailsPicture = "profile/details.jpg")

        assertNull(PunchRules.blocker(user, isCheckOut = false, running = running, locationOn = true))
    }

    @Test
    fun `the profile picture is not asked for at check-out nor from a site supervisor`() {
        val supervisor = User(accountType = AccountType.SITE_SUPERVISOR)

        assertNull(PunchRules.blocker(guard(picture = null), isCheckOut = true, running = running, locationOn = true))
        assertNull(PunchRules.blocker(supervisor, isCheckOut = false, running = running, locationOn = true))
    }

    @Test
    fun `the picture comes first, then the schedule, then the location switch`() {
        val nothingRuns = RunningSchedule()

        assertEquals(
            PunchBlocker.PROFILE_IMAGE_MISSING,
            PunchRules.blocker(guard(picture = null), isCheckOut = false, running = nothingRuns, locationOn = false),
        )
        assertEquals(
            PunchBlocker.NO_ACTIVE_SCHEDULE,
            PunchRules.blocker(guard(), isCheckOut = false, running = nothingRuns, locationOn = false),
        )
        assertEquals(
            PunchBlocker.NO_ACTIVE_SCHEDULE,
            PunchRules.blocker(guard(), isCheckOut = false, running = null, locationOn = true),
        )
        assertEquals(
            PunchBlocker.LOCATION_OFF,
            PunchRules.blocker(guard(), isCheckOut = false, running = running, locationOn = false),
        )
    }

    @Test
    fun `a guard or a site supervisor waits two minutes after a check-in before any scan`() {
        val checkedIn = status(punch(checkIn = now - 119.seconds))
        val checkedInLongAgo = status(punch(checkIn = now - 120.seconds))
        val backOut = status(punch(checkIn = now - 100.seconds, checkOut = now - 10.seconds))

        assertTrue(PunchRules.scannedTooSoon(checkedIn, now))
        assertFalse(PunchRules.scannedTooSoon(checkedInLongAgo, now))
        assertTrue(PunchRules.scannedTooSoon(backOut, now))
        assertFalse(PunchRules.scannedTooSoon(AttendanceStatus(), now))
    }

    @Test
    fun `before the scanner the picture and the schedule come first, then the two minutes, then the location switch`() {
        val tooSoon = status(punch(checkIn = now - 30.seconds))

        assertEquals(
            PunchBlocker.PROFILE_IMAGE_MISSING,
            PunchRules.blockerBeforeScan(guard(picture = null), AttendanceStatus(), running, locationOn = false, now = now),
        )
        assertEquals(
            PunchBlocker.NO_ACTIVE_SCHEDULE,
            PunchRules.blockerBeforeScan(guard(), tooSoon, RunningSchedule(), locationOn = false, now = now),
        )
        assertEquals(
            PunchBlocker.SCANNED_TOO_SOON,
            PunchRules.blockerBeforeScan(guard(), tooSoon, running, locationOn = false, now = now),
        )
        assertEquals(
            PunchBlocker.LOCATION_OFF,
            PunchRules.blockerBeforeScan(guard(), AttendanceStatus(), running, locationOn = false, now = now),
        )
        assertNull(PunchRules.blockerBeforeScan(guard(), AttendanceStatus(), running, locationOn = true, now = now))
    }

    @Test
    fun `an open check-in makes the check before the scanner a check-out's, which needs no picture`() {
        val open = status(punch(checkIn = now - 3_600.seconds))

        assertNull(PunchRules.blockerBeforeScan(guard(picture = null), open, running, locationOn = true, now = now))
    }

    @Test
    fun `a missing picture leads to the profile, location off to the settings, and the others to no button`() {
        assertEquals(PunchNextStep.EDIT_PROFILE, PunchBlocker.PROFILE_IMAGE_MISSING.nextStep)
        assertEquals(PunchNextStep.OPEN_LOCATION_SETTINGS, PunchBlocker.LOCATION_OFF.nextStep)
        listOf(
            PunchBlocker.NO_ACTIVE_SCHEDULE,
            PunchBlocker.SCANNED_TOO_SOON,
            PunchBlocker.OUTSIDE_SITE,
            PunchBlocker.LOCATION_UNAVAILABLE,
        ).forEach { assertNull("$it", it.nextStep) }
    }

    @Test
    fun `the distance is measured as the Flutter location plugin measures it`() {
        // One degree of longitude on the equator of a sphere with the WGS84 equatorial radius.
        val metres = PunchRules.distanceInMetres(DevicePosition(0.0, 0.0), DevicePosition(0.0, 1.0))

        assertEquals(111_319.49, metres, 0.01)
    }

    @Test
    fun `a position inside the radius passes and one outside does not`() {
        val site = GeoPoint(coordinates = listOf(47.9774, 29.3759))
        val nearby = DevicePosition(latitude = 29.3760, longitude = 47.9775)
        val farAway = DevicePosition(latitude = 29.40, longitude = 47.9774)

        assertTrue(PunchRules.isWithinSite(nearby, site, radiusKm = 0.1))
        assertFalse(PunchRules.isWithinSite(farAway, site, radiusKm = 0.1))
    }

    @Test
    fun `a site without a place passes and a site without a radius allows no distance`() {
        val site = GeoPoint(coordinates = listOf(47.9774, 29.3759))
        val nearby = DevicePosition(latitude = 29.3760, longitude = 47.9775)

        assertTrue(PunchRules.isWithinSite(nearby, site = null, radiusKm = 0.1))
        assertTrue(PunchRules.isWithinSite(nearby, GeoPoint(coordinates = listOf(47.9774)), radiusKm = 0.1))
        assertFalse(PunchRules.isWithinSite(nearby, site, radiusKm = null))
        assertTrue(PunchRules.isWithinSite(DevicePosition(29.3759, 47.9774), site, radiusKm = null))
    }

    @Test
    fun `the site's place is the one of the running schedule, else of the first of today`() {
        val first = AssignedShift(id = "other", site = ScheduleSite(id = "a", location = GeoPoint(coordinates = listOf(1.0, 2.0))))
        val mine = AssignedShift(id = "schedule-1", site = ScheduleSite(id = "b", location = GeoPoint(coordinates = listOf(3.0, 4.0))))

        assertEquals(listOf(3.0, 4.0), PunchRules.siteLocation(running, listOf(first, mine))?.coordinates)
        assertEquals(listOf(1.0, 2.0), PunchRules.siteLocation(RunningSchedule(id = "unknown"), listOf(first, mine))?.coordinates)
        assertNull(PunchRules.siteLocation(running, emptyList()))
    }

    @Test
    fun `the latest check-in is the open one, else the newest finished one`() {
        val earlier = punch(checkIn = now - 500.seconds, checkOut = now - 400.seconds)
        val later = punch(checkIn = now - 300.seconds, checkOut = now - 200.seconds)
        val open = punch(checkIn = now - 50.seconds)

        assertEquals(now - 300.seconds, status(earlier, later).latestCheckInAt)
        assertEquals(now - 50.seconds, status(earlier, later, open).latestCheckInAt)
        assertNull(AttendanceStatus.of(emptyList(), now, kuwait).latestCheckInAt)
    }
}
