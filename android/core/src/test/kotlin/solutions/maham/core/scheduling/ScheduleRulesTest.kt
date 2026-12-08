package solutions.maham.core.scheduling

import java.time.LocalDate
import java.time.ZoneOffset
import kotlin.time.Instant
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.EmployeeOption
import solutions.maham.core.model.Permission
import solutions.maham.core.repository.Workforce
import solutions.maham.core.session.Access
import solutions.maham.core.shifting.ShiftTime
import solutions.maham.core.sitesupervisor.SiteSupervisor
import solutions.maham.core.sitesupervisor.SupervisorSite

class ScheduleRulesTest {

    private val zone = ZoneOffset.UTC
    private val today = LocalDate.of(2026, 12, 8)
    private val clock = ScheduleClock(today, ShiftTime(10, 0))

    private fun access(type: AccountType, vararg permissions: Permission) = Access(type, permissions.map { it.key }.toSet())

    private fun day(text: String): Instant = Instant.parse("${text}T00:00:00Z")

    private fun schedule(from: String, to: String, start: String? = "08:00", isCancel: Int = 1) = CompanySchedule(
        id = "sc-1",
        siteManagementId = "s-1",
        fromDate = day(from),
        toDate = day(to),
        isCancel = isCancel,
        guard = ScheduleParty(name = "Sara", isActive = 1, isDeleted = 0),
        site = ScheduleParty(name = "Gate", isActive = 1, isDeleted = 0),
        shift = ScheduleShift(shiftName = "Morning", startTime = start, endTime = "16:00", isActive = 1, isDeleted = 0),
    )

    @Test
    fun theListIsForManagers_andChangesNeedTheirOwnKeys() {
        assertTrue(access(AccountType.COMPANY).allows(ScheduleRules.LIST))
        assertTrue(access(AccountType.SITE_SUPERVISOR).allows(ScheduleRules.LIST))
        assertFalse(access(AccountType.GUARD).allows(ScheduleRules.LIST))
        assertFalse(access(AccountType.COMPANY_ROLE).allows(ScheduleRules.LIST))
        assertTrue(access(AccountType.COMPANY_ROLE, Permission.SCHEDULING_LIST).allows(ScheduleRules.LIST))

        assertFalse("the add button needs the list key too", access(AccountType.COMPANY_ROLE, Permission.SCHEDULING_ADD).allows(ScheduleRules.ADD))
        assertTrue(access(AccountType.COMPANY_ROLE, Permission.SCHEDULING_ADD).allows(ScheduleRules.ADD_FORM))
        assertFalse(access(AccountType.SITE_SUPERVISOR).allows(ScheduleRules.ADD_FORM))
        assertFalse(access(AccountType.SITE_SUPERVISOR).allows(ScheduleRules.UPDATE))
    }

    @Test
    fun aPeriodChangesFromToday_orTomorrowOnceTodaysShiftStarted_andNeverBeforeTheSchedule() {
        assertEquals(LocalDate.of(2026, 12, 10), ScheduleRules.earliestChangeDay(clock, LocalDate.of(2026, 12, 10), "08:00"))
        assertEquals(today.plusDays(1), ScheduleRules.earliestChangeDay(clock, LocalDate.of(2026, 12, 1), "08:00"))
        assertEquals(today.plusDays(1), ScheduleRules.earliestChangeDay(clock, today, "10:00"))
        assertEquals(today, ScheduleRules.earliestChangeDay(clock, LocalDate.of(2026, 12, 1), "22:00"))
        assertEquals("no start time counts as started", today.plusDays(1), ScheduleRules.earliestChangeDay(clock, today, null))
        assertEquals(today, ScheduleRules.earliestChangeDay(clock, null, null))
    }

    @Test
    fun aComingSchedule_offersEverything() {
        assertEquals(
            listOf(ScheduleAction.EDIT, ScheduleAction.CHANGE_PERIOD, ScheduleAction.DELETE, ScheduleAction.CANCEL),
            ScheduleRules.actions(access(AccountType.COMPANY), schedule("2026-12-10", "2026-12-20"), clock, zone),
        )
    }

    @Test
    fun aRunningSchedule_cannotBeDeleted_andOneEndingTodayOnlyChangesItsHoursBeforeTheShift() {
        val company = access(AccountType.COMPANY)
        assertEquals(
            listOf(ScheduleAction.EDIT, ScheduleAction.CHANGE_PERIOD, ScheduleAction.CANCEL),
            ScheduleRules.actions(company, schedule("2026-12-01", "2026-12-20"), clock, zone),
        )
        assertTrue(ScheduleRules.actions(company, schedule("2026-12-01", "2026-12-08"), clock, zone).isEmpty())
        assertEquals(
            listOf(ScheduleAction.CHANGE_PERIOD),
            ScheduleRules.actions(company, schedule("2026-12-01", "2026-12-08", start = "22:00"), clock, zone),
        )
    }

    @Test
    fun aCancelledOrBrokenSchedule_offersLess() {
        val company = access(AccountType.COMPANY)
        val coming = schedule("2026-12-10", "2026-12-20")
        assertEquals(listOf(ScheduleAction.DELETE), ScheduleRules.actions(company, coming.copy(isCancel = 2), clock, zone))
        assertEquals(
            "an inactive person cannot be edited onto the schedule",
            listOf(ScheduleAction.CHANGE_PERIOD, ScheduleAction.DELETE, ScheduleAction.CANCEL),
            ScheduleRules.actions(company, coming.copy(guard = coming.guard?.copy(isActive = 2)), clock, zone),
        )
        assertEquals(
            listOf(ScheduleAction.DELETE),
            ScheduleRules.actions(company, coming.copy(site = coming.site?.copy(isDeleted = 1)), clock, zone),
        )
    }

    @Test
    fun cancelling_needsTheUpdateKey_andASiteSupervisorChangesNothing() {
        val coming = schedule("2026-12-10", "2026-12-20")
        assertEquals(
            listOf(ScheduleAction.DELETE),
            ScheduleRules.actions(access(AccountType.COMPANY_ROLE, Permission.SCHEDULING_LIST, Permission.SCHEDULING_DELETE), coming, clock, zone),
        )
        assertEquals(
            listOf(ScheduleAction.EDIT, ScheduleAction.CHANGE_PERIOD, ScheduleAction.CANCEL),
            ScheduleRules.actions(access(AccountType.COMPANY_ROLE, Permission.SCHEDULING_LIST, Permission.SCHEDULING_UPDATE), coming, clock, zone),
        )
        assertTrue(ScheduleRules.actions(access(AccountType.SITE_SUPERVISOR), coming, clock, zone).isEmpty())
    }

    @Test
    fun aScheduleHasStarted_fromItsFirstDay() {
        assertTrue(ScheduleRules.hasStarted(schedule("2026-12-08", "2026-12-20"), clock, zone))
        assertFalse(ScheduleRules.hasStarted(schedule("2026-12-09", "2026-12-20"), clock, zone))
        assertFalse(ScheduleRules.hasStarted(CompanySchedule(id = "sc-1"), clock, zone))
    }

    @Test
    fun theDaysAndLabels_readAsInFlutter() {
        val schedule = schedule("2026-12-01", "2026-12-31")
        assertEquals("2026-12-01 To 2026-12-31", ScheduleRules.dates(schedule, zone))
        assertNull(ScheduleRules.dates(schedule.copy(toDate = null), zone))

        val from = LocalDate.of(2026, 12, 1)
        val to = LocalDate.of(2026, 12, 31)
        assertEquals("Morning (01-12-2026 – 31-12-2026)", ScheduleRules.scheduleLabel(schedule, from, to))
        assertEquals(
            "08:00 - 16:00 (01-12-2026 – 31-12-2026)",
            ScheduleRules.scheduleLabel(schedule.copy(shift = schedule.shift?.copy(shiftName = " ")), from, to),
        )
        assertEquals("01-12-2026 – 31-12-2026", ScheduleRules.scheduleLabel(schedule.copy(shift = null), from, to))

        assertEquals(
            listOf(ScheduleChoice("a", "Gate (1)"), ScheduleChoice("b", "Yard"), ScheduleChoice("c", "Gate (2)")),
            ScheduleRules.uniqueLabels(listOf(ScheduleChoice("a", "Gate"), ScheduleChoice("b", "Yard"), ScheduleChoice("c", "Gate"))),
        )
    }

    @Test
    fun aScheduleReadsItsSiteAndKind_fromEitherField() {
        assertEquals("s-2", CompanySchedule(siteIdAlias = "s-2").siteId)
        assertEquals("s-1", CompanySchedule(siteManagementId = "s-1", siteIdAlias = "s-2").siteId)
        assertEquals(Workforce.SITE_SUPERVISORS, CompanySchedule(assigneeUserType = 8).workforce)
        assertEquals(Workforce.EMPLOYEES, CompanySchedule().workforce)
        assertFalse(CompanySchedule(isCancel = 3).isActiveSchedule)
    }

    @Test
    fun people_areReadFromEmployeesAndSupervisors() {
        assertEquals(
            SchedulePerson("g-1", "Sara (s@x.io)", listOf("s-1"), isActive = true),
            SchedulePerson.of(EmployeeOption(id = "g-1", name = "Sara", email = "s@x.io", assignedSiteId = "s-1", isActive = 1)),
        )
        assertNull(SchedulePerson.of(EmployeeOption(id = " ", name = "Nobody")))
        assertEquals(
            SchedulePerson("u-1", "Ali", listOf("s-1", "s-3"), isActive = false),
            SchedulePerson.of(
                SiteSupervisor(id = "u-1", name = "Ali", isActive = 2, sites = listOf(SupervisorSite(id = "s-1"), SupervisorSite(id = null), SupervisorSite(id = "s-3"))),
            ),
        )
        assertEquals("a@x.io", SchedulePerson.of(SiteSupervisor(id = "u-2", email = "a@x.io"))?.label)
    }
}
