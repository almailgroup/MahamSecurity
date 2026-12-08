package solutions.maham.core.shifting

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Permission
import solutions.maham.core.session.Access
import solutions.maham.core.session.AccessRule

/** What the buttons of a shift card do, in the Flutter card's order. */
enum class ShiftingAction { TOGGLE_STATUS, EDIT, DELETE }

/**
 * Who may do what with shifts. The server checks the same keys (`shiftingRouter`): every call
 * needs `shifting_list`, and each action its own key. A site supervisor sees the shifts of their
 * sites and changes nothing.
 */
object ShiftingRules {

    private val COMPANY_SIDE = setOf(AccountType.COMPANY, AccountType.COMPANY_ROLE)
    private val MANAGERS = COMPANY_SIDE + AccountType.SITE_SUPERVISOR

    val LIST = AccessRule(MANAGERS, listOf(Permission.SHIFTING_LIST))

    /** The add button needs the list key as well, as in the Flutter list. */
    val ADD = AccessRule(COMPANY_SIDE, listOf(Permission.SHIFTING_LIST, Permission.SHIFTING_ADD))

    /** The add form itself (Flutter `PermissionGuard`). */
    val ADD_FORM = AccessRule(COMPANY_SIDE, listOf(Permission.SHIFTING_ADD))

    /** Changing a shift and switching it on or off: the server asks `shifting_update` for both. */
    val UPDATE = AccessRule(COMPANY_SIDE, listOf(Permission.SHIFTING_UPDATE))
    val DELETE = AccessRule(COMPANY_SIDE, listOf(Permission.SHIFTING_DELETE))

    /**
     * The buttons of [shifting]'s card. A shift of a deleted site can only be deleted; one of an
     * inactive site cannot be changed until the site is active again.
     */
    fun actions(access: Access, shifting: Shifting): List<ShiftingAction> = buildList {
        val site = shifting.site
        if (access.allows(UPDATE) && site?.isDeletedSite != true) {
            add(ShiftingAction.TOGGLE_STATUS)
            if (site?.isActiveSite == true) add(ShiftingAction.EDIT)
        }
        if (access.allows(DELETE)) add(ShiftingAction.DELETE)
    }

    /**
     * What has to exist before a shift can be saved (Flutter `_missingPrerequisiteItems`): an
     * active site, and when editing, that the shift's site is still active.
     */
    fun missingPrerequisite(hasActiveSite: Boolean, isEditing: Boolean, siteIsActive: Boolean): ShiftingPrerequisite? = when {
        !hasActiveSite -> ShiftingPrerequisite.ADD_SITE
        isEditing && !siteIsActive -> ShiftingPrerequisite.INACTIVE_SITE
        else -> null
    }
}

/** What a shift or an instruction form lacks before it can be saved. */
enum class ShiftingPrerequisite { ADD_SITE, INACTIVE_SITE }

/**
 * Counts the changes made on a form, so that the list behind it loads again when it comes back
 * into view.
 */
open class ChangeLog {

    private val changes = MutableStateFlow(0)

    val version: StateFlow<Int> = changes.asStateFlow()

    fun markChanged() = changes.update { it + 1 }
}

/** Shifts saved on the shift form. */
class ShiftingChanges : ChangeLog()
