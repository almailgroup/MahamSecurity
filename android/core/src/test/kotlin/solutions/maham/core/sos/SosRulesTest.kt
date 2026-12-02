package solutions.maham.core.sos

import java.time.LocalDate
import java.time.ZoneId
import kotlin.time.Duration.Companion.milliseconds
import kotlin.time.Duration.Companion.minutes
import kotlin.time.Duration.Companion.seconds
import kotlin.time.Instant
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.location.DevicePlace
import solutions.maham.core.location.PlaceAddress
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Permission
import solutions.maham.core.model.SosHistoryEntry
import solutions.maham.core.session.Access

class SosRulesTest {

    private val start = Instant.parse("2026-12-02T10:00:00Z")
    private val kuwait: ZoneId = ZoneId.of("Asia/Kuwait")

    @Test
    fun guardsAndSiteSupervisorsRaiseAlerts_aGuardOnlyWhileCheckedIn() {
        assertTrue(SosRules.isSender(AccountType.GUARD))
        assertTrue(SosRules.isSender(AccountType.SITE_SUPERVISOR))
        assertFalse(SosRules.isSender(AccountType.COMPANY))
        assertFalse(SosRules.isSender(AccountType.COMPANY_ROLE))

        assertTrue(SosRules.mayRaise(AccountType.SITE_SUPERVISOR, isCheckedIn = false))
        assertTrue(SosRules.mayRaise(AccountType.GUARD, isCheckedIn = true))
        assertFalse(SosRules.mayRaise(AccountType.GUARD, isCheckedIn = false))
        assertFalse(SosRules.mayRaise(AccountType.COMPANY, isCheckedIn = true))
    }

    @Test
    fun aCompanyRoleNeedsSosListToSeeTheHistory_onlyTheCompanyReplies() {
        assertTrue(SosRules.canView(Access(AccountType.GUARD, emptySet())))
        assertTrue(SosRules.canView(Access(AccountType.COMPANY, emptySet())))
        assertFalse(SosRules.canView(Access(AccountType.COMPANY_ROLE, emptySet())))
        assertTrue(SosRules.canView(Access(AccountType.COMPANY_ROLE, setOf(Permission.SOS_LIST.key))))
        assertFalse(SosRules.canView(Access(null, emptySet())))

        val alert = SosHistoryEntry(id = "sos-1")
        assertTrue(SosRules.canReply(AccountType.COMPANY, alert))
        assertFalse(SosRules.canReply(AccountType.COMPANY, SosHistoryEntry(id = " ")))
        assertFalse(SosRules.canReply(AccountType.COMPANY_ROLE, alert))
        assertFalse(SosRules.canReply(AccountType.SITE_SUPERVISOR, alert))
    }

    @Test
    fun aNoteIsRequiredFromTheThirdAlertOfTheWindow_untilTheWindowCloses() {
        assertFalse(SosWindow.isNoteRequired(null, start))
        assertFalse(SosWindow.isNoteRequired(SosWindow(count = 1, startedAt = start), start + 1.minutes))
        assertTrue(SosWindow.isNoteRequired(SosWindow(count = 2, startedAt = start), start + 4.minutes))
        assertFalse(SosWindow.isNoteRequired(SosWindow(count = 2, startedAt = start), start + 5.minutes))
        assertEquals(SosWindow(3, start), SosWindow(2, start).withOneMore())
    }

    @Test
    fun theWindowIsKeptAsText() {
        val window = SosWindow(count = 2, startedAt = Instant.fromEpochMilliseconds(1_764_669_600_000))

        assertEquals("2:1764669600000", window.encode())
        assertEquals(window, SosWindow.decode(window.encode()))
        assertNull(SosWindow.decode(null))
        assertNull(SosWindow.decode("two:1"))
        assertNull(SosWindow.decode("-1:5"))
        assertNull(SosWindow.decode("1"))
    }

    @Test
    fun theNoteField_showsTheLimitsOfTheFlutterField() {
        assertEquals(SosNoteError.REQUIRED, SosNoteRule.error(""))
        assertEquals(SosNoteError.TOO_SHORT, SosNoteRule.error(" a "))
        assertEquals(SosNoteError.TOO_LONG, SosNoteRule.error("x".repeat(501)))
        assertNull(SosNoteRule.error("Fire at gate 2"))
    }

    @Test
    fun twoFirmShakes_halfASecondApart_raiseAnAlert() {
        val shakes = ShakeDetector()

        assertFalse("too gentle", shakes.register(12.0, start))
        assertFalse(shakes.register(20.0, start))
        assertFalse("the same shake", shakes.register(20.0, start + 300.milliseconds))
        assertTrue(shakes.register(20.0, start + 900.milliseconds))
        // The count starts again after an alert.
        assertFalse(shakes.register(20.0, start + 1_500.milliseconds))
    }

    @Test
    fun aPauseOfTwoSeconds_startsTheCountAgain() {
        val shakes = ShakeDetector()

        assertFalse(shakes.register(18.0, start))
        assertFalse(shakes.register(18.0, start + 2.5.seconds))
        assertTrue(shakes.register(18.0, start + 3.1.seconds))
    }

    @Test
    fun theBody_holdsTheLatitudeFirst_andLeavesOutBlanks() {
        val place = DevicePlace(
            latitude = 29.37,
            longitude = 47.98,
            address = PlaceAddress("Gate 2, Kuwait City, Kuwait", street = "Gate 2", city = "Kuwait City", state = "", country = "Kuwait", postalCode = ""),
        )

        val body = SosAlertBody.of(place, note = "  ")

        assertEquals(listOf(29.37, 47.98), body.coordinates)
        assertEquals("Gate 2, Kuwait City, Kuwait", body.address)
        assertNull(body.state)
        assertNull(body.zipcode)
        assertNull(body.message)
        assertEquals("Help", SosAlertBody.of(place, note = " Help ").message)
        assertNull(SosAlertBody.of(DevicePlace(1.0, 2.0, null), note = "").address)
    }

    @Test
    fun theHistoryFilter_keepsItsDaysInOrder() {
        val filter = SosHistoryFilter().withFromDate(LocalDate.of(2026, 12, 10)).withToDate(LocalDate.of(2026, 12, 20))

        assertTrue(filter.isApplied)
        assertNull(filter.withFromDate(LocalDate.of(2026, 12, 21)).toDate)
        assertNull(filter.withToDate(LocalDate.of(2026, 12, 9)).fromDate)
        assertFalse(SosHistoryFilter().isApplied)
        assertEquals(LocalDate.of(2024, 1, 1), SosHistoryFilter.earliestDay(LocalDate.of(2026, 12, 2)))
    }

    @Test
    fun theHistory_showsEachDaysHeadingOnce_onTheCompanysClock() {
        val today = LocalDate.of(2026, 12, 2)
        val alerts = listOf(
            SosHistoryEntry(id = "a", createdAt = Instant.parse("2026-12-02T08:00:00Z")),
            SosHistoryEntry(id = "b", createdAt = Instant.parse("2026-12-01T22:00:00Z")),
            SosHistoryEntry(id = "c", alertTime = Instant.parse("2026-12-01T10:00:00Z")),
            SosHistoryEntry(id = "d", createdAt = Instant.parse("2026-11-28T10:00:00Z")),
            SosHistoryEntry(id = "e"),
        )

        val headings = alerts.dayHeadings(today, kuwait)

        // 22:00 UTC on the first is already the second in Kuwait.
        assertEquals(listOf(SosDay.Today, null, SosDay.Yesterday, SosDay.On(LocalDate.of(2026, 11, 28)), null), headings)
    }

    @Test
    fun anSosPoint_readsTheLatitudeFirst() {
        val alert = SosHistoryEntry(location = solutions.maham.core.model.GeoPoint("Point", listOf(29.37, 47.98)))

        assertEquals(29.37, alert.latitude!!, 0.0)
        assertEquals(47.98, alert.longitude!!, 0.0)
        assertNull(SosHistoryEntry(location = solutions.maham.core.model.GeoPoint("Point", listOf(1.0))).latitude)
    }
}
