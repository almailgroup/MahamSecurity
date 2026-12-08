package solutions.maham.core.grace

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Permission
import solutions.maham.core.session.Access

class AttendanceGraceRulesTest {

    private fun access(type: AccountType, vararg permissions: Permission) = Access(type, permissions.mapTo(mutableSetOf()) { it.key })

    @Test
    fun theCompanyMayReadAndChange_aRoleNeedsItsPermissions_staffNeither() {
        val company = access(AccountType.COMPANY)
        assertTrue(company.allows(AttendanceGraceRules.VIEW))
        assertTrue(company.allows(AttendanceGraceRules.UPDATE))

        val reader = access(AccountType.COMPANY_ROLE, Permission.GRACE_SETTING_VIEW)
        assertTrue(reader.allows(AttendanceGraceRules.VIEW))
        assertFalse(reader.allows(AttendanceGraceRules.UPDATE))

        val editor = access(AccountType.COMPANY_ROLE, Permission.GRACE_SETTING_VIEW, Permission.GRACE_SETTING_UPDATE)
        assertTrue(editor.allows(AttendanceGraceRules.UPDATE))

        val updateOnly = access(AccountType.COMPANY_ROLE, Permission.GRACE_SETTING_UPDATE)
        assertFalse("changing needs reading too", updateOnly.allows(AttendanceGraceRules.UPDATE))

        val supervisor = access(AccountType.SITE_SUPERVISOR, Permission.GRACE_SETTING_VIEW, Permission.GRACE_SETTING_UPDATE)
        assertFalse(supervisor.allows(AttendanceGraceRules.VIEW))
        assertFalse(supervisor.allows(AttendanceGraceRules.UPDATE))
    }

    @Test
    fun minutes_areWholeNumbersFromZeroTo240() {
        assertEquals(0, AttendanceGraceRules.minutes("0"))
        assertEquals(240, AttendanceGraceRules.minutes(" 240 "))
        assertEquals(15, AttendanceGraceRules.minutes("015"))
        assertNull(AttendanceGraceRules.minutes("241"))
        assertNull(AttendanceGraceRules.minutes(""))
        assertNull(AttendanceGraceRules.minutes("-1"))
        assertNull(AttendanceGraceRules.minutes("1.5"))
    }

    @Test
    fun aGroupName_isRequiredAndAtMost100Characters_theDescriptionAtMost500() {
        assertEquals(GraceTextError.REQUIRED, AttendanceGraceRules.nameError("   "))
        assertNull(AttendanceGraceRules.nameError(" " + "n".repeat(100) + " "))
        assertEquals(GraceTextError.TOO_LONG, AttendanceGraceRules.nameError("n".repeat(101)))
        assertNull(AttendanceGraceRules.descriptionError(""))
        assertNull(AttendanceGraceRules.descriptionError("d".repeat(500) + "  "))
        assertEquals(GraceTextError.TOO_LONG, AttendanceGraceRules.descriptionError("d".repeat(501)))
    }

    @Test
    fun theFallback_isShownWithoutASavedCompanyRule() {
        assertTrue(AttendanceGraceRules.usesFallback(null))
        assertTrue(AttendanceGraceRules.usesFallback(CompanyGraceBaseline(configId = null, sourceType = "LEGACY_SETTING")))
        assertTrue(AttendanceGraceRules.usesFallback(CompanyGraceBaseline(configId = "c-1", sourceType = "DEFAULT")))
        assertFalse(AttendanceGraceRules.usesFallback(CompanyGraceBaseline(configId = "c-1", sourceType = "COMPANY")))
    }

    @Test
    fun aPerson_isDescribedByBadgeAndEmail() {
        assertEquals("#G-7 · omar@example.com", AttendanceGraceRules.personSubtitle(" G-7 ", "omar@example.com"))
        assertEquals("omar@example.com", AttendanceGraceRules.personSubtitle(" ", "omar@example.com"))
        assertEquals("#G-7", AttendanceGraceRules.personSubtitle("G-7", null))
        assertNull(AttendanceGraceRules.personSubtitle(null, ""))
    }

    @Test
    fun theRules_areFiledBySiteAndPerson_theLaterOneWinning() {
        val configs = listOf(
            GraceConfig("r-1", GraceScope.SITE, 1, 1, siteId = "s-1"),
            GraceConfig("r-2", GraceScope.SITE, 2, 2, siteId = "s-1"),
            GraceConfig("r-3", GraceScope.PERSON, 3, 3, personId = "p-1"),
            GraceConfig("r-4", GraceScope.GROUP, 4, 4, groupId = "g-1"),
            GraceConfig("r-5", "UNKNOWN", 5, 5, siteId = "s-2"),
        )

        assertEquals(mapOf("s-1" to configs[1]), AttendanceGraceRules.siteRules(configs))
        assertEquals(mapOf("p-1" to configs[2]), AttendanceGraceRules.personRules(configs))
    }

    @Test
    fun anOption_showsItsSubtitleOnASecondLine() {
        assertEquals("Gate\ngate@example.com", GraceOption("s-1", "Gate", "gate@example.com").label)
        assertEquals("Gate", GraceOption("s-1", "Gate", "  ").label)
    }

    @Test
    fun theWorkforcesAndScopes_haveTheServerValues() {
        assertEquals(listOf(5, 8), GraceWorkforce.entries.map { it.value })
        assertEquals(listOf("COMPANY", "SITE", "GROUP", "GUARD"), GraceScope.entries.map { it.value })
        assertEquals(GraceScope.PERSON, GraceScope.of("GUARD"))
        assertNull(GraceScope.of("guard"))
    }
}
