package solutions.maham.core.time

import java.time.LocalDate
import java.time.ZoneId
import java.util.Locale
import kotlin.time.Instant
import org.junit.Assert.assertEquals
import org.junit.Test
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.CompanyDetails
import solutions.maham.core.model.User

class CompanyTimeTest {

    private val kuwait = ZoneId.of("Asia/Kuwait")
    private val device = ZoneId.of("Europe/Berlin")

    @Test
    fun `the zone comes from the profile, then from the company record, then from the phone`() {
        val onProfile = User(accountType = AccountType.GUARD, attendanceTimezone = "Asia/Dubai")
        val onCompany = User(
            accountType = AccountType.COMPANY,
            companyDetails = CompanyDetails(attendanceTimezone = "Asia/Riyadh"),
        )

        assertEquals(ZoneId.of("Asia/Dubai"), CompanyTime.zoneOf(onProfile, device))
        assertEquals(ZoneId.of("Asia/Riyadh"), CompanyTime.zoneOf(onCompany, device))
        assertEquals(device, CompanyTime.zoneOf(User(accountType = AccountType.GUARD), device))
        assertEquals(device, CompanyTime.zoneOf(null, device))
        assertEquals(device, CompanyTime.zone("", device))
    }

    @Test
    fun `an old zone name is read under its new one, an unknown one as Kuwait`() {
        assertEquals(ZoneId.of("Asia/Kolkata"), CompanyTime.zone("Asia/Calcutta", device))
        assertEquals(kuwait, CompanyTime.zone("Mars/Olympus", device))
    }

    @Test
    fun `a day is taken on the company's clock`() {
        // 22:30 UTC is already the next day in Kuwait.
        val lateEvening = Instant.parse("2026-03-09T22:30:00Z")

        assertEquals(LocalDate.of(2026, 3, 10), lateEvening.dayAt(kuwait))
        assertEquals(LocalDate.of(2026, 3, 9), lateEvening.dayAt(ZoneId.of("UTC")))
    }

    @Test
    fun `time ago counts minutes, hours and days, and shows the date after thirty days`() {
        val now = Instant.parse("2026-03-10T12:00:30Z")
        fun ago(then: String) = TimeAgo.between(Instant.parse(then), now, kuwait)

        assertEquals(TimeAgo.JustNow, ago("2026-03-10T12:00:10Z"))
        // Seconds are cut off on both sides before comparing.
        assertEquals(TimeAgo.Minutes(1), ago("2026-03-10T11:59:59Z"))
        assertEquals(TimeAgo.Minutes(59), ago("2026-03-10T11:01:00Z"))
        assertEquals(TimeAgo.Hours(1), ago("2026-03-10T11:00:00Z"))
        assertEquals(TimeAgo.Hours(23), ago("2026-03-09T12:01:00Z"))
        assertEquals(TimeAgo.Days(1), ago("2026-03-09T12:00:00Z"))
        assertEquals(TimeAgo.Days(29), ago("2026-02-09T12:00:00Z"))
        assertEquals(TimeAgo.OnDate(LocalDate.of(2026, 2, 8)), ago("2026-02-08T12:00:00Z"))
    }

    @Test
    fun `a time in the future reads as just now`() {
        val now = Instant.parse("2026-03-10T12:00:00Z")

        assertEquals(TimeAgo.JustNow, TimeAgo.between(Instant.parse("2026-03-10T12:05:00Z"), now, kuwait))
    }

    @Test
    fun `entries are grouped by how many calendar days ago they are`() {
        // 01:00 in Kuwait on the 10th.
        val now = Instant.parse("2026-03-09T22:00:00Z")
        fun group(then: String) = AgeGroup.of(Instant.parse(then), now, kuwait)

        assertEquals(AgeGroup.TODAY, group("2026-03-09T21:30:00Z"))
        // Half an hour earlier it was still the 9th in Kuwait.
        assertEquals(AgeGroup.YESTERDAY, group("2026-03-09T20:30:00Z"))
        assertEquals(AgeGroup.LAST_SEVEN_DAYS, group("2026-03-03T12:00:00Z"))
        assertEquals(AgeGroup.LAST_THIRTY_DAYS, group("2026-03-02T12:00:00Z"))
        assertEquals(AgeGroup.LAST_THIRTY_DAYS, group("2026-02-08T12:00:00Z"))
        assertEquals(AgeGroup.OLDER, group("2026-02-07T12:00:00Z"))
        assertEquals(AgeGroup.UNDATED, AgeGroup.of(null, now, kuwait))
    }

    @Test
    fun `a shift time is shown on the twelve-hour clock`() {
        assertEquals("09:00 PM", formatShiftTime("21:00", Locale.ENGLISH))
        assertEquals("05:30 AM", formatShiftTime("5:30", Locale.ENGLISH))
        assertEquals("12:00 AM", formatShiftTime("00:00", Locale.ENGLISH))
    }

    @Test
    fun `a shift time in another form is shown as it is`() {
        assertEquals("nine", formatShiftTime("nine", Locale.ENGLISH))
        assertEquals("", formatShiftTime("", Locale.ENGLISH))
    }
}
