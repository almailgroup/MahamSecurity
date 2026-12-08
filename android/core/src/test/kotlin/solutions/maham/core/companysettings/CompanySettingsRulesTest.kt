package solutions.maham.core.companysettings

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Permission
import solutions.maham.core.session.Access

class CompanySettingsRulesTest {

    private fun role(vararg permissions: Permission) = Access(AccountType.COMPANY_ROLE, permissions.map { it.key }.toSet())

    @Test
    fun `each screen opens with its view key and saves with the update key too`() {
        assertTrue(role(Permission.COMMON_SETTING_VIEW).allows(CompanySettingsRules.COMMON_VIEW))
        assertFalse(role(Permission.COMMON_SETTING_UPDATE).allows(CompanySettingsRules.COMMON_UPDATE))
        assertTrue(role(Permission.COMMON_SETTING_VIEW, Permission.COMMON_SETTING_UPDATE).allows(CompanySettingsRules.COMMON_UPDATE))
        assertFalse(role(Permission.SELFIE_REMINDER_SETTING_UPDATE).allows(CompanySettingsRules.SELFIE_UPDATE))
        assertTrue(Access(AccountType.COMPANY, emptySet()).allows(CompanySettingsRules.COMPANY_UPDATE))
        assertFalse(Access(AccountType.GUARD, emptySet()).allows(CompanySettingsRules.COMPANY_VIEW))
    }

    @Test
    fun `a number field checks its limits, and text that is not a number fails the minimum`() {
        val rule = NumberRule(minimum = 30, maximum = 10080)
        assertEquals(NumberError.REQUIRED, rule.check(""))
        assertEquals(NumberError.BELOW_MINIMUM, rule.check("29"))
        assertEquals(NumberError.BELOW_MINIMUM, rule.check("abc"))
        assertEquals(NumberError.ABOVE_MAXIMUM, rule.check("10081"))
        assertNull(rule.check(" 45 "))
        assertEquals(45, NumberRule.number(" 45 "))
        assertEquals(0, NumberRule.number("x"))
    }

    @Test
    fun `the selfie reminder numbers start from their fallbacks and a site's count has no upper limit`() {
        assertEquals(15, SelfieReminderField.WARNING_UPLOAD.fallback)
        assertEquals(30, SelfieReminderField.RESEND_COOLDOWN.fallback)
        assertEquals(NumberError.ABOVE_MAXIMUM, SelfieReminderField.REMINDER_COUNT.rule(forSite = false).check("21"))
        assertNull(SelfieReminderField.REMINDER_COUNT.siteError(SelfieReminderValues(reminderCount = 50)))
        assertEquals(NumberError.BELOW_MINIMUM, SelfieReminderField.ACTION_TIMEOUT.siteError(SelfieReminderValues()))
        assertEquals(NumberError.ABOVE_MAXIMUM, SelfieReminderField.RESEND_COOLDOWN.siteError(SelfieReminderValues(resendCooldownMinutes = 1441)))
        assertEquals(7, SelfieReminderField.REMINDER_COUNT.numberIn(SelfieReminderField.REMINDER_COUNT.setIn(SelfieReminderValues(), 7)))
    }
}
