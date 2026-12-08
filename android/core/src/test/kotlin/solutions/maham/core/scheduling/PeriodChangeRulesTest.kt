package solutions.maham.core.scheduling

import java.time.LocalDate
import java.time.ZoneOffset
import kotlin.time.Instant
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.repository.Workforce
import solutions.maham.core.shifting.ShiftTime

class PeriodChangeRulesTest {

    private val today = LocalDate.of(2026, 12, 8)
    private val clock = ScheduleClock(today, ShiftTime(10, 0))

    private val filled = PeriodChangeInput(
        siteId = "s-1",
        personIds = listOf("g-1"),
        workforce = Workforce.EMPLOYEES,
        fromDay = today.plusDays(1),
        toDay = today.plusDays(2),
        mode = ShiftPickMode.EXISTING,
        shiftId = "sh-1",
        shiftName = "Morning",
        startTime = ShiftTime(8, 0),
        endTime = ShiftTime(16, 0),
        isLocked = false,
        earliestDay = today,
        latestDay = null,
        overlapping = emptyList(),
        scheduleId = null,
    )

    private fun errors(input: PeriodChangeInput) = PeriodChangeRules.validate(input, clock)

    @Test
    fun aFilledForm_passes() {
        assertTrue(errors(filled).isEmpty())
    }

    @Test
    fun anEmptyForm_asksForEachField() {
        val empty = filled.copy(siteId = null, personIds = emptyList(), fromDay = null, toDay = null, shiftId = null, startTime = null, endTime = null)
        assertEquals(
            mapOf(
                PeriodChangeField.SITE to PeriodChangeError.SELECT_SITE,
                PeriodChangeField.PEOPLE to PeriodChangeError.SELECT_EMPLOYEE,
                PeriodChangeField.FROM_DATE to PeriodChangeError.FROM_DATE_REQUIRED,
                PeriodChangeField.TO_DATE to PeriodChangeError.TO_DATE_REQUIRED,
                PeriodChangeField.SHIFT to PeriodChangeError.SELECT_SHIFT,
                PeriodChangeField.START_TIME to PeriodChangeError.SELECT_START_TIME,
                PeriodChangeField.END_TIME to PeriodChangeError.SELECT_END_TIME,
            ),
            errors(empty),
        )
        assertEquals(
            PeriodChangeError.SELECT_SITE_SUPERVISOR,
            errors(empty.copy(workforce = Workforce.SITE_SUPERVISORS))[PeriodChangeField.PEOPLE],
        )
    }

    @Test
    fun theDays_mustBeComing_inOrder_andInsideALockedSchedule() {
        assertEquals(PeriodChangeError.PAST_PERIOD, errors(filled.copy(fromDay = today.minusDays(1)))[PeriodChangeField.FROM_DATE])
        assertEquals(PeriodChangeError.FROM_AFTER_TO, errors(filled.copy(fromDay = today.plusDays(3)))[PeriodChangeField.TO_DATE])

        val locked = filled.copy(isLocked = true, earliestDay = today.plusDays(2), latestDay = today.plusDays(5), fromDay = today.plusDays(2), toDay = today.plusDays(5))
        assertTrue(errors(locked).isEmpty())
        assertEquals(PeriodChangeError.OUTSIDE_SCHEDULE, errors(locked.copy(fromDay = today.plusDays(1)))[PeriodChangeField.FROM_DATE])
        assertEquals(PeriodChangeError.OUTSIDE_SCHEDULE, errors(locked.copy(toDay = today.plusDays(6)))[PeriodChangeField.TO_DATE])
    }

    @Test
    fun newHours_needADutyType_insteadOfAShift() {
        val newHours = filled.copy(mode = ShiftPickMode.NEW, shiftId = null, shiftName = "")
        assertEquals(mapOf(PeriodChangeField.SHIFT_NAME to PeriodChangeError.SELECT_SHIFT_NAME), errors(newHours))
        assertTrue(errors(newHours.copy(shiftName = "Evening")).isEmpty())
    }

    @Test
    fun theHours_mustDiffer_andNotHaveStartedToday() {
        assertEquals(
            mapOf(PeriodChangeField.END_TIME to PeriodChangeError.SAME_TIMES),
            errors(filled.copy(endTime = ShiftTime(8, 0))),
        )
        assertEquals(
            mapOf(PeriodChangeField.START_TIME to PeriodChangeError.PAST_TIME),
            errors(filled.copy(fromDay = today)),
        )
        assertTrue(errors(filled.copy(fromDay = today, startTime = ShiftTime(12, 0))).isEmpty())
    }

    @Test
    fun severalOverlappingSchedules_askWhichOne_unlessOpenedFromOne() {
        val two = listOf(ScheduleChoice("sc-1", "A"), ScheduleChoice("sc-2", "B"))
        assertEquals(PeriodChangeError.SELECT_SCHEDULE, errors(filled.copy(overlapping = two))[PeriodChangeField.SCHEDULE])
        assertTrue(errors(filled.copy(overlapping = two, scheduleId = "sc-2")).isEmpty())
        assertTrue(errors(filled.copy(overlapping = two, isLocked = true)).isEmpty())
        assertTrue(errors(filled.copy(overlapping = two.take(1))).isEmpty())
    }

    @Test
    fun theDutyTypeSent_isTheChosenOne_orAStandardExistingName() {
        assertEquals("Evening", PeriodChangeRules.shiftNameToSend(ShiftPickMode.NEW, " Evening "))
        assertEquals("Morning", PeriodChangeRules.shiftNameToSend(ShiftPickMode.EXISTING, "Morning"))
        assertNull(PeriodChangeRules.shiftNameToSend(ShiftPickMode.EXISTING, "Custom 08:00-17:00"))
        assertNull(PeriodChangeRules.shiftNameToSend(ShiftPickMode.EXISTING, "Night watch"))
        assertNull(PeriodChangeRules.shiftNameToSend(ShiftPickMode.NEW, " "))
    }

    @Test
    fun overlapping_keepsActiveSchedulesThatShareADay_withUniqueLabels() {
        fun schedule(id: String?, from: String, to: String, isCancel: Int = 1) = CompanySchedule(
            id = id,
            fromDate = Instant.parse("${from}T00:00:00Z"),
            toDate = Instant.parse("${to}T00:00:00Z"),
            isCancel = isCancel,
            shift = ScheduleShift(shiftName = "Morning"),
        )
        val schedules = listOf(
            schedule("sc-1", "2026-12-01", "2026-12-10"),
            schedule("sc-2", "2026-12-01", "2026-12-10"),
            schedule("sc-3", "2026-12-12", "2026-12-20"),
            schedule("sc-4", "2026-12-09", "2026-12-09", isCancel = 2),
            schedule("sc-5", "2026-12-11", "2026-12-11"),
            schedule(null, "2026-12-09", "2026-12-09"),
        )

        assertEquals(
            listOf(
                ScheduleChoice("sc-1", "Morning (01-12-2026 – 10-12-2026) (1)"),
                ScheduleChoice("sc-2", "Morning (01-12-2026 – 10-12-2026) (2)"),
            ),
            PeriodChangeRules.overlapping(schedules, LocalDate.of(2026, 12, 9), LocalDate.of(2026, 12, 10), ZoneOffset.UTC),
        )
    }

    @Test
    fun shiftsWithHoursOfTheirOwn_goLast() {
        assertEquals(
            listOf("Morning", "Evening", "Custom 08:00-17:00"),
            PeriodChangeRules.standardFirst(listOf("Custom 08:00-17:00", "Morning", "Evening")) { it },
        )
    }
}
