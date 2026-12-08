package solutions.maham.core.instruction

import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Permission
import solutions.maham.core.session.Access
import solutions.maham.core.session.AccessRule
import solutions.maham.core.shifting.ShiftingPrerequisite

/**
 * Who may do what with instructions. The server checks the same keys (`instructionRouter`):
 * every call needs `instruction_list`, and each action its own key. A site supervisor reads the
 * instructions of their sites.
 */
object InstructionRules {

    private val COMPANY_SIDE = setOf(AccountType.COMPANY, AccountType.COMPANY_ROLE)
    private val MANAGERS = COMPANY_SIDE + AccountType.SITE_SUPERVISOR

    val LIST = AccessRule(MANAGERS, listOf(Permission.INSTRUCTION_LIST))

    /** The add button needs the list key as well, as the server does. */
    val ADD = AccessRule(COMPANY_SIDE, listOf(Permission.INSTRUCTION_LIST, Permission.INSTRUCTION_ADD))

    /** The add form itself (Flutter `PermissionGuard`). */
    val ADD_FORM = AccessRule(COMPANY_SIDE, listOf(Permission.INSTRUCTION_ADD))
    val UPDATE = AccessRule(COMPANY_SIDE, listOf(Permission.INSTRUCTION_UPDATE))
    val DELETE = AccessRule(COMPANY_SIDE, listOf(Permission.INSTRUCTION_DELETE))

    /** The instruction of an inactive site cannot be changed until the site is active again. */
    fun actions(access: Access, instruction: Instruction): List<InstructionAction> = buildList {
        if (access.allows(UPDATE) && instruction.site?.isActiveSite == true) add(InstructionAction.EDIT)
        if (access.allows(DELETE)) add(InstructionAction.DELETE)
    }

    /** What has to exist before an instruction can be saved: the same as for a shift. */
    fun missingPrerequisite(hasActiveSite: Boolean, isEditing: Boolean, siteIsActive: Boolean): ShiftingPrerequisite? = when {
        !hasActiveSite -> ShiftingPrerequisite.ADD_SITE
        isEditing && !siteIsActive -> ShiftingPrerequisite.INACTIVE_SITE
        else -> null
    }
}
