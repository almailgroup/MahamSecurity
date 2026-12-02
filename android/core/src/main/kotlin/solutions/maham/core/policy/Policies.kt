package solutions.maham.core.policy

import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Permission
import solutions.maham.core.model.Policy
import solutions.maham.core.model.RoleTemplate
import solutions.maham.core.session.Access

/**
 * Who a policy is for. [targetType] is the account type the server stores.
 */
enum class PolicyAudience(val targetType: Int) {
    COMPANY(AccountType.COMPANY.value),
    SITE_MANAGEMENT(AccountType.SITE_MANAGEMENT.value),
    SITE_SUPERVISOR(AccountType.SITE_SUPERVISOR.value),
    EMPLOYEE(AccountType.GUARD.value);

    companion object {
        /**
         * The audience of a stored [targetType]. Older records use 1 for the company, 2 for site
         * supervisors and 7 for employees; the Flutter app reads them the same way.
         */
        fun of(targetType: Int?): PolicyAudience? = when (targetType) {
            1, 3 -> COMPANY
            6 -> SITE_MANAGEMENT
            2, 8 -> SITE_SUPERVISOR
            5, 7 -> EMPLOYEE
            else -> null
        }
    }
}

/** The status the company's list can be narrowed to. [query] is the `status` the server reads. */
enum class PolicyStatusFilter(val query: String) {
    ALL("all"),
    ACTIVE(Policy.STATUS_ACTIVE.toString()),
    INACTIVE(Policy.STATUS_INACTIVE.toString()),
}

/** The company's own list, narrowed by audience and status. Null [audience] means every audience. */
data class PolicyFilter(
    val audience: PolicyAudience? = null,
    val status: PolicyStatusFilter = PolicyStatusFilter.ALL,
) {
    val isApplied: Boolean
        get() = audience != null || status != PolicyStatusFilter.ALL
}

/** Which list `GET policies/get-policies` answers. */
enum class PolicyListType(val query: String) {
    /** The policies the company made, for the company and its roles to manage. */
    CREATED("created"),

    /** The active policies addressed to the caller: "My Policy". */
    ASSIGNED("assigned"),
}

/**
 * What a list of policies asks for.
 *
 * @property search matched by the server against the English title and description.
 */
data class PolicyListQuery(
    val type: PolicyListType,
    val search: String? = null,
    val filter: PolicyFilter = PolicyFilter(),
)

/**
 * What the signed-in user may do with the company's policies. A company may do everything; a
 * company role needs the permission keys the Flutter screen checks.
 *
 * @property canView one of `policy_create_list`, `policy_list` or `policy_List`; without it the
 *   screen is refused. The server itself asks a company role for `policy_List`.
 */
data class PolicyRights(
    val canView: Boolean,
    val canAdd: Boolean,
    val canEdit: Boolean,
    val canDelete: Boolean,
    val canChangeStatus: Boolean,
) {
    companion object {
        fun of(access: Access): PolicyRights {
            val canView = access.allowsAny(Permission.POLICY_CREATE_LIST, Permission.POLICY_LIST, Permission.POLICY_LIST_ALT)
            return PolicyRights(
                canView = canView,
                canAdd = canView && access.allows(Permission.ADD_POLICY),
                canEdit = access.allows(Permission.EDIT_POLICY),
                canDelete = access.allows(Permission.DELETE_POLICY),
                canChangeStatus = canView && access.allowsAny(Permission.POLICY_STATUS, Permission.POLICY_STATUS_ALT),
            )
        }
    }
}

/**
 * The roles of a company policy. The server stores role codes; its list answers a role's
 * display name in their place; `all` stands for every role.
 */
object PolicyRoles {

    /** The choice that stands for every role. It is also the code sent for it. */
    const val ALL = "all"

    /**
     * The ids of [roles] that [codes] name, by id, code or name, without regard to case. `all`
     * selects [ALL] alone.
     */
    fun idsFor(codes: List<String>, roles: List<RoleTemplate>): List<String> {
        if (codes.any { it.equals(ALL, ignoreCase = true) }) return listOf(ALL)
        val wanted = codes.map { it.lowercase() }.toSet()
        return roles.mapNotNull { role ->
            val id = role.id ?: return@mapNotNull null
            val keys = listOfNotNull(role.id, role.roleCode, role.name).map { it.lowercase() }
            id.takeIf { keys.any(wanted::contains) }
        }
    }

    /** The codes to send for the chosen role [ids]: each role's code, else its name, else its id. */
    fun codesFor(ids: List<String>, roles: List<RoleTemplate>): List<String> {
        if (ALL in ids) return listOf(ALL)
        return roles.filter { it.id in ids }.mapNotNull { role ->
            role.roleCode?.trim()?.takeIf { it.isNotEmpty() }
                ?: role.name?.trim()?.takeIf { it.isNotEmpty() }
                ?: role.id
        }
    }

    /**
     * The choice after [id] was ticked or unticked. While [ALL] is ticked it is the only
     * choice: it has to be unticked before single roles can be chosen.
     */
    fun toggled(selected: List<String>, id: String): List<String> {
        val next = if (id in selected) selected - id else selected + id
        return if (ALL in next) listOf(ALL) else next
    }
}
