package solutions.maham.core.holiday

import java.time.LocalDate
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Permission
import solutions.maham.core.session.Access
import solutions.maham.core.task.TaskTextError

class HolidayRulesTest {

    private fun role(vararg permissions: Permission) = Access(AccountType.COMPANY_ROLE, permissions.map { it.key }.toSet())

    @Test
    fun `a change needs the view key and the update key`() {
        assertTrue(Access(AccountType.COMPANY, emptySet()).allows(HolidayRules.UPDATE))
        assertTrue(role(Permission.HOLIDAY_SETTING_VIEW).allows(HolidayRules.VIEW))
        assertFalse(role(Permission.HOLIDAY_SETTING_UPDATE).allows(HolidayRules.UPDATE))
        assertTrue(role(Permission.HOLIDAY_SETTING_VIEW, Permission.HOLIDAY_SETTING_UPDATE).allows(HolidayRules.UPDATE))
        assertFalse(Access(AccountType.GUARD, emptySet()).allows(HolidayRules.VIEW))
    }

    @Test
    fun `the title keeps letters, marks and plain spaces, up to fifty`() {
        assertEquals("Eid alFitr ", HolidayRules.titleCharacters("Eid al-Fitr 2027!"))
        assertEquals("عيدالفطر", HolidayRules.titleCharacters("عيد\tالفطر"))
        assertEquals("दिवाली", HolidayRules.titleCharacters("दिवाली"))
        assertEquals(50, HolidayRules.titleCharacters("a".repeat(60)).length)
    }

    @Test
    fun `the title needs two characters and a letter`() {
        assertEquals(TaskTextError.REQUIRED, HolidayRules.TITLE.check(""))
        assertEquals(TaskTextError.TOO_SHORT, HolidayRules.TITLE.check(" a "))
        assertEquals(TaskTextError.TOO_SHORT, HolidayRules.TITLE.check("   "))
        assertNull(HolidayRules.TITLE.check("Eid"))
    }

    @Test
    fun `the calendar starts tomorrow`() {
        assertEquals(LocalDate.of(2027, 1, 1), HolidayRules.firstDay(LocalDate.of(2026, 12, 31)))
    }
}
