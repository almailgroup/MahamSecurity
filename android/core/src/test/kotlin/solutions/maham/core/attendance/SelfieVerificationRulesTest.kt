package solutions.maham.core.attendance

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.attendance.SelfieVerificationRules as Rules
import solutions.maham.core.model.AccountType

class SelfieVerificationRulesTest {

    @Test
    fun `only guards and site supervisors send attendance selfies`() {
        assertTrue(Rules.mayUse(AccountType.GUARD))
        assertTrue(Rules.mayUse(AccountType.SITE_SUPERVISOR))
        listOf(AccountType.COMPANY, AccountType.COMPANY_ROLE, AccountType.ADMIN, AccountType.UNKNOWN, null).forEach {
            assertFalse("$it", Rules.mayUse(it))
        }
    }

    @Test
    fun `a guard answers the reminder, a site supervisor never does, for the server takes answers from guards only`() {
        assertEquals("rem-1", Rules.reminderId(AccountType.GUARD, " rem-1 "))
        assertNull(Rules.reminderId(AccountType.SITE_SUPERVISOR, "rem-1"))
        assertNull(Rules.reminderId(AccountType.GUARD, "  "))
        assertNull(Rules.reminderId(AccountType.GUARD, null))
    }

    @Test
    fun `a warning asks for a reason, a plain reminder offers one in place of the selfie`() {
        assertTrue(Rules.requiresReason("rem-1", isWarning = true))
        assertFalse(Rules.offersUnableNow("rem-1", isWarning = true))

        assertFalse(Rules.requiresReason("rem-1", isWarning = false))
        assertTrue(Rules.offersUnableNow("rem-1", isWarning = false))

        // Without a reminder there is nothing a reason could be sent for.
        assertFalse(Rules.requiresReason(null, isWarning = true))
        assertFalse(Rules.offersUnableNow(null, isWarning = false))
    }

    @Test
    fun `the selfie goes to the reminder, else the named visit, else the open visit`() {
        assertEquals(SelfieVerificationTarget.Reminder("rem-1"), Rules.target("rem-1", "att-1", "open-1"))
        assertEquals(SelfieVerificationTarget.Visit("att-1"), Rules.target(null, "att-1", "open-1"))
        assertEquals(SelfieVerificationTarget.Visit("open-1"), Rules.target(null, " ", "open-1"))
        assertNull(Rules.target(null, null, null))
        assertNull(Rules.target(" ", "", " "))
    }

    @Test
    fun `a reason needs five to two thousand characters once trimmed`() {
        assertEquals(SelfieReasonError.TOO_SHORT, Rules.reasonError(""))
        assertEquals(SelfieReasonError.TOO_SHORT, Rules.reasonError("  abcd   "))
        assertNull(Rules.reasonError(" abcde "))
        assertNull(Rules.reasonError("a".repeat(2000)))
        assertNull(Rules.reasonError("  " + "a".repeat(2000) + "\n"))
        assertEquals(SelfieReasonError.TOO_LONG, Rules.reasonError("a".repeat(2001)))
    }
}
