package solutions.maham.core.instruction

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Permission
import solutions.maham.core.richtext.RichText
import solutions.maham.core.session.Access
import solutions.maham.core.shifting.ShiftingPrerequisite
import solutions.maham.core.task.TaskTextError

class InstructionRulesTest {

    private fun access(type: AccountType, vararg permissions: Permission) = Access(type, permissions.map { it.key }.toSet())

    private val activeSite = InstructionSite(id = "s-1", name = "Gate", isActive = 1)

    @Test
    fun aSiteSupervisorReads_andTheCompanySideChangesWithItsKeys() {
        assertTrue(access(AccountType.SITE_SUPERVISOR).allows(InstructionRules.LIST))
        assertFalse(access(AccountType.SITE_SUPERVISOR).allows(InstructionRules.ADD))
        assertFalse(access(AccountType.GUARD).allows(InstructionRules.LIST))
        assertFalse(access(AccountType.COMPANY_ROLE, Permission.INSTRUCTION_ADD).allows(InstructionRules.ADD))
        assertTrue(access(AccountType.COMPANY_ROLE, Permission.INSTRUCTION_LIST, Permission.INSTRUCTION_ADD).allows(InstructionRules.ADD))
    }

    @Test
    fun editingNeedsAnActiveSite_deletingOnlyItsKey() {
        val instruction = Instruction(id = "i-1", site = activeSite)
        assertEquals(InstructionAction.entries, InstructionRules.actions(access(AccountType.COMPANY), instruction))
        assertEquals(listOf(InstructionAction.DELETE), InstructionRules.actions(access(AccountType.COMPANY), instruction.copy(site = activeSite.copy(isActive = 2))))
        assertEquals(
            listOf(InstructionAction.EDIT),
            InstructionRules.actions(access(AccountType.COMPANY_ROLE, Permission.INSTRUCTION_LIST, Permission.INSTRUCTION_UPDATE), instruction),
        )
        assertTrue(InstructionRules.actions(access(AccountType.SITE_SUPERVISOR), instruction).isEmpty())
        assertEquals(ShiftingPrerequisite.ADD_SITE, InstructionRules.missingPrerequisite(false, false, false))
        assertEquals(ShiftingPrerequisite.INACTIVE_SITE, InstructionRules.missingPrerequisite(true, true, false))
        assertNull(InstructionRules.missingPrerequisite(true, false, false))
    }

    @Test
    fun theTitleTakesTwoTo255CharactersWithALetter_andTheTextTenTo500() {
        assertNull(InstructionText.TITLE.check("Gate rules"))
        assertEquals(TaskTextError.TOO_SHORT, InstructionText.TITLE.check("A"))
        assertEquals(TaskTextError.NO_LETTER, InstructionText.TITLE.check("123"))
        assertEquals(TaskTextError.TOO_LONG, InstructionText.TITLE.check("a".repeat(256)))
        assertNull(InstructionText.TITLE.check("a".repeat(255)))
        assertEquals(TaskTextError.TOO_SHORT, InstructionText.DESCRIPTION.check("Too short"))
        assertNull(InstructionText.DESCRIPTION.check("1234567890"))
        assertEquals(TaskTextError.TOO_LONG, InstructionText.DESCRIPTION.check("x".repeat(501)))
    }

    @Test
    fun anUntouchedText_isSentBackAsItCame() {
        val original = "<p style=\"color:red\">Keep the gate <b>closed</b></p>"
        assertEquals(original, InstructionText.html(original, RichText.plain("Keep the gate closed"), touched = false))
        assertEquals("<p>Keep it open</p>", InstructionText.html(original, RichText.plain("Keep it open"), touched = true))
        assertEquals("<p>New</p>", InstructionText.html(null, RichText.plain("New"), touched = false))
    }

    @Test
    fun theDraft_namesTheSiteTitleAndText_andTheIdOnlyWhenEditing() {
        val draft = InstructionDraft(siteId = "s-1", title = "Gate", description = "<p>Hi</p>")
        assertEquals(setOf("site", "title", "description"), draft.body(null).keys)
        assertEquals("\"i-1\"", draft.body("i-1")["_id"].toString())
    }
}
