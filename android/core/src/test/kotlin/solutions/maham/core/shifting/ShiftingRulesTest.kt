package solutions.maham.core.shifting

import java.util.Locale
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Permission
import solutions.maham.core.session.Access

class ShiftingRulesTest {

    private fun access(type: AccountType, vararg permissions: Permission) = Access(type, permissions.map { it.key }.toSet())

    private val activeSite = ShiftingSite(id = "s-1", name = "Gate", isActive = 1, isDeleted = 0)

    @Test
    fun theListIsForManagers_andChangesForTheCompanySideOnly() {
        assertTrue(access(AccountType.COMPANY).allows(ShiftingRules.LIST))
        assertTrue(access(AccountType.SITE_SUPERVISOR).allows(ShiftingRules.LIST))
        assertFalse(access(AccountType.GUARD).allows(ShiftingRules.LIST))
        assertFalse(access(AccountType.COMPANY_ROLE).allows(ShiftingRules.LIST))
        assertTrue(access(AccountType.COMPANY_ROLE, Permission.SHIFTING_LIST).allows(ShiftingRules.LIST))

        assertFalse("the add button needs the list key too", access(AccountType.COMPANY_ROLE, Permission.SHIFTING_ADD).allows(ShiftingRules.ADD))
        assertTrue(access(AccountType.COMPANY_ROLE, Permission.SHIFTING_ADD).allows(ShiftingRules.ADD_FORM))
        assertTrue(access(AccountType.COMPANY_ROLE, Permission.SHIFTING_LIST, Permission.SHIFTING_ADD).allows(ShiftingRules.ADD))
        assertFalse(access(AccountType.SITE_SUPERVISOR).allows(ShiftingRules.UPDATE))
    }

    @Test
    fun theSwitchNeedsTheUpdateKey_editAnActiveSite_andDeleteItsOwnKey() {
        val shifting = Shifting(id = "sh-1", site = activeSite)
        assertEquals(ShiftingAction.entries, ShiftingRules.actions(access(AccountType.COMPANY), shifting))
        assertEquals(
            "the server asks shifting_update for the switch, where Flutter asked nothing",
            listOf(ShiftingAction.DELETE),
            ShiftingRules.actions(access(AccountType.COMPANY_ROLE, Permission.SHIFTING_LIST, Permission.SHIFTING_DELETE), shifting),
        )
        assertEquals(
            listOf(ShiftingAction.TOGGLE_STATUS),
            ShiftingRules.actions(access(AccountType.COMPANY), shifting.copy(site = activeSite.copy(isActive = 2))).filterNot { it == ShiftingAction.DELETE },
        )
        assertEquals(
            "a shift of a deleted site can only be deleted",
            listOf(ShiftingAction.DELETE),
            ShiftingRules.actions(access(AccountType.COMPANY), shifting.copy(site = activeSite.copy(isDeleted = 1))),
        )
        assertTrue(ShiftingRules.actions(access(AccountType.SITE_SUPERVISOR), shifting).isEmpty())
    }

    @Test
    fun theFormNeedsAnActiveSite_andAnEditItsOwnSiteActive() {
        assertEquals(ShiftingPrerequisite.ADD_SITE, ShiftingRules.missingPrerequisite(hasActiveSite = false, isEditing = false, siteIsActive = false))
        assertNull(ShiftingRules.missingPrerequisite(hasActiveSite = true, isEditing = false, siteIsActive = false))
        assertEquals(ShiftingPrerequisite.INACTIVE_SITE, ShiftingRules.missingPrerequisite(hasActiveSite = true, isEditing = true, siteIsActive = false))
        assertNull(ShiftingRules.missingPrerequisite(hasActiveSite = true, isEditing = true, siteIsActive = true))
    }

    @Test
    fun shiftTimes_readTheServersText_andWriteHoursAndMinutes() {
        assertEquals(ShiftTime(8, 5), ShiftTime.parse("8:05"))
        assertEquals(ShiftTime(23, 30), ShiftTime.parse(" 23:30:00 "))
        assertNull(ShiftTime.parse("24:00"))
        assertNull(ShiftTime.parse("noon"))
        assertNull(ShiftTime.parse(null))
        assertEquals("08:05", ShiftTime(8, 5).text)
        assertTrue(ShiftTime(9, 0) > ShiftTime(8, 59))
        assertEquals("09:00 PM", ShiftTime(21, 0).twelveHour(Locale.ENGLISH))
    }

    @Test
    fun hoursAndLabels_readAsTheCardsAndPickersShowThem() {
        assertEquals("08:00 AM - 04:30 PM", ShiftHoursText.range("08:00", "16:30", Locale.ENGLISH))
        assertEquals("08:00 AM-04:30 PM", ShiftHoursText.range("08:00", "16:30", Locale.ENGLISH, separator = "-"))
        assertEquals("", ShiftHoursText.range(null, null, Locale.ENGLISH))
        assertEquals("Morning (08:00 AM - 04:30 PM)", ShiftHoursText.label("Morning ", "08:00", "16:30", Locale.ENGLISH))
        assertEquals("Morning", ShiftHoursText.label("Morning", null, null, Locale.ENGLISH))
    }

    @Test
    fun names_areTheThreeDutyTypes_andCustomOnesAreKnown() {
        assertEquals(ShiftName.MORNING, ShiftName.of(" morning "))
        assertNull(ShiftName.of("Custom 08:00-17:00"))
        assertTrue(Shifting(shiftName = "Evening").hasStandardName)
        assertFalse(Shifting(shiftName = "Night").hasStandardName)
        assertTrue(ShiftName.isCustom("Custom 08:00-17:00"))
        assertTrue(ShiftName.isCustom("custom"))
        assertFalse(ShiftName.isCustom("Customer"))
        assertFalse(ShiftName.isCustom("Morning"))
    }

    @Test
    fun theDraft_sendsTheSiteNameAndHours_andTheIdOnlyWhenEditing() {
        val draft = ShiftingDraft(siteId = "s-1", shiftName = "Morning", startTime = "08:00", endTime = "16:00")
        assertEquals(setOf("siteManagementId", "shiftName", "startTime", "endTime"), draft.body(null).keys)
        assertEquals("\"sh-1\"", draft.body("sh-1")["shiftingId"].toString())
        assertEquals("s-1", Shifting(siteManagementId = null, site = activeSite).siteId)
    }

    @Test
    fun aChangeLog_countsEveryChange() {
        val changes = ShiftingChanges()
        changes.markChanged()
        changes.markChanged()
        assertEquals(2, changes.version.value)
    }
}
