package solutions.maham.core.scheduling

import java.time.LocalDate
import java.time.ZoneOffset
import kotlin.time.Instant
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.model.ScheduleInstruction
import solutions.maham.core.repository.Workforce

class ScheduleFormRulesTest {

    private val zone = ZoneOffset.UTC

    @Test
    fun theBanner_listsWhatIsMissing_inTheFlutterOrder() {
        assertEquals(
            listOf(SchedulePrerequisite.ADD_EMPLOYEE, SchedulePrerequisite.ADD_SITE),
            ScheduleFormRules.missingPrerequisites(Workforce.EMPLOYEES, false, false, null, null, false),
        )
        assertEquals(
            listOf(SchedulePrerequisite.ADD_SITE_SUPERVISOR),
            ScheduleFormRules.missingPrerequisites(Workforce.SITE_SUPERVISORS, false, true, null, null, false),
        )
        assertEquals(
            "an edit whose site was switched off",
            listOf(SchedulePrerequisite.INACTIVE_SITE),
            ScheduleFormRules.missingPrerequisites(Workforce.EMPLOYEES, true, true, false, null, false),
        )
        assertEquals(
            listOf(SchedulePrerequisite.ADD_SHIFT),
            ScheduleFormRules.missingPrerequisites(Workforce.EMPLOYEES, true, true, true, true, false),
        )
        assertTrue(
            "shifts that could not be read are not reported missing",
            ScheduleFormRules.missingPrerequisites(Workforce.EMPLOYEES, true, true, null, false, false).isEmpty(),
        )
        assertTrue(ScheduleFormRules.missingPrerequisites(Workforce.EMPLOYEES, true, true, true, true, true).isEmpty())
    }

    @Test
    fun anEditIsUnchanged_onlyWhenEveryFieldIsAsItWas() {
        val original = CompanySchedule(
            id = "sc-1",
            shiftId = "sh-1",
            assigneeId = "g-1",
            siteManagementId = "s-1",
            fromDate = Instant.parse("2026-12-10T00:00:00Z"),
            toDate = Instant.parse("2026-12-20T00:00:00Z"),
            instructions = listOf(ScheduleInstruction(id = "i-1"), ScheduleInstruction(id = "i-2")),
        )
        val draft = ScheduleDraft(
            siteId = "s-1",
            shiftId = "sh-1",
            assigneeId = "g-1",
            workforce = Workforce.EMPLOYEES,
            fromDate = LocalDate.of(2026, 12, 10),
            toDate = LocalDate.of(2026, 12, 20),
            instructionIds = listOf("i-1", "i-2"),
        )

        assertTrue(ScheduleFormRules.isUnchanged(original, draft, zone))
        assertFalse(ScheduleFormRules.isUnchanged(original, draft.copy(toDate = LocalDate.of(2026, 12, 21)), zone))
        assertFalse(ScheduleFormRules.isUnchanged(original, draft.copy(instructionIds = listOf("i-2", "i-1")), zone))
        assertFalse(ScheduleFormRules.isUnchanged(original, draft.copy(workforce = Workforce.SITE_SUPERVISORS), zone))
        assertFalse(ScheduleFormRules.isUnchanged(original, draft.copy(shiftId = "sh-2"), zone))
    }
}
