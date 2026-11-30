package solutions.maham.core.session

import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Permission

/**
 * What a screen or an action needs: one of [accountTypes], and for a company role also the
 * listed permission keys.
 *
 * Example, the "Site" card of the dashboard, shown to the company and to company roles that
 * hold `site_list`: `AccessRule(setOf(COMPANY, COMPANY_ROLE), listOf(Permission.SITE_LIST))`.
 *
 * @property accountTypes who may pass at all. Empty means every signed-in account.
 * @property permissions what a company role needs. Empty means the account type decides.
 * @property needsAll true when every key is needed (an add button usually needs `_list` and
 *   `_add`), false when any one of them is enough.
 */
data class AccessRule(
    val accountTypes: Set<AccountType> = emptySet(),
    val permissions: List<Permission> = emptyList(),
    val needsAll: Boolean = true,
)

/**
 * What the current user may see and do, as one immutable value.
 *
 * The rule is the Flutter one: a company role (account type 4) needs the permission key in the
 * list of its role; the company itself, a site supervisor and a guard are never checked
 * against keys and pass every key check. Nobody signed in means nothing is allowed.
 */
data class Access(val accountType: AccountType?, val grantedKeys: Set<String>) {

    val isSignedIn: Boolean
        get() = accountType != null

    fun allows(permission: Permission): Boolean =
        accountType?.isAllowed(permission, grantedKeys) ?: false

    /** True when at least one key is granted. No keys at all means there is nothing to check. */
    fun allowsAny(permissions: Collection<Permission>): Boolean {
        val type = accountType ?: return false
        return permissions.isEmpty() || type.isAllowedAny(permissions, grantedKeys)
    }

    fun allowsAny(vararg permissions: Permission): Boolean = allowsAny(permissions.asList())

    /** True when every key is granted. */
    fun allowsAll(permissions: Collection<Permission>): Boolean {
        val type = accountType ?: return false
        return permissions.all { type.isAllowed(it, grantedKeys) }
    }

    fun allowsAll(vararg permissions: Permission): Boolean = allowsAll(permissions.asList())

    fun allows(rule: AccessRule): Boolean {
        val type = accountType ?: return false
        if (rule.accountTypes.isNotEmpty() && type !in rule.accountTypes) return false
        return if (rule.needsAll) allowsAll(rule.permissions) else allowsAny(rule.permissions)
    }

    companion object {
        val NONE = Access(accountType = null, grantedKeys = emptySet())

        fun of(state: SessionState): Access = when (state) {
            is SessionState.SignedIn -> Access(state.accountType, state.permissions)
            else -> NONE
        }
    }
}

/**
 * The one place that answers whether the current user may see or do something. Screens
 * collect [access] so that they redraw when the role's permissions change while they are open;
 * code outside the UI asks the functions.
 */
class PermissionChecker(private val session: StateFlow<SessionState>) {

    val current: Access
        get() = Access.of(session.value)

    val access: Flow<Access> = session.map(Access::of).distinctUntilChanged()

    fun isAllowed(permission: Permission): Boolean = current.allows(permission)

    fun isAllowedAny(vararg permissions: Permission): Boolean = current.allowsAny(permissions.asList())

    fun isAllowedAll(vararg permissions: Permission): Boolean = current.allowsAll(permissions.asList())

    fun isAllowed(rule: AccessRule): Boolean = current.allows(rule)
}
