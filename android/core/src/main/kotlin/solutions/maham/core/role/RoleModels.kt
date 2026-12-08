package solutions.maham.core.role

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import solutions.maham.core.model.ACTIVE_STATUS
import solutions.maham.core.model.LenientIntSerializer
import solutions.maham.core.model.LenientReferenceSerializer
import solutions.maham.core.model.LenientStringSerializer

/**
 * A named set of permissions of the company (`GET role/list`), given to its staff accounts.
 * Unlike most records its status is `status`, not `isActive`.
 *
 * @property status 1 active, 2 inactive.
 */
@Serializable
data class CompanyRole(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val roleName: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val status: Int? = null,
) {
    val isActiveRole: Boolean
        get() = status == ACTIVE_STATUS
}

/**
 * Which roles to list.
 *
 * @property status 1 active, 2 inactive, null both; sent as `status`.
 */
data class RoleQuery(val search: String? = null, val status: Int? = null)

/**
 * A role with the ids of the permissions it holds (`allPermission` of `GET role/details`). A
 * role the server cannot find comes back with an empty list in its place: no permissions.
 */
data class RoleDetails(val roleName: String? = null, val status: Int? = null, val permissionIds: List<String> = emptyList()) {

    companion object {
        fun from(data: JsonElement): RoleDetails {
            val role = (data as? JsonObject)?.get("allPermission") as? JsonObject ?: return RoleDetails()
            val ids = (role["permissions"] as? JsonArray).orEmpty().mapNotNull { (it as? JsonObject)?.text("_id") }
            return RoleDetails(
                roleName = role.text("roleName"),
                status = (role["status"] as? JsonPrimitive)?.content?.toDoubleOrNull()?.toInt(),
                permissionIds = ids,
            )
        }
    }
}

/**
 * One permission a role can hold, as `GET permission/list` offers it.
 *
 * @property showName its name on the form, in the language of the request.
 * @property permissionName the key the app checks, such as `employee_list`.
 */
data class PermissionChoice(val id: String, val showName: String, val permissionName: String? = null)

/** The permissions of one module, under the module's name in the language of the request. */
data class PermissionGroup(val name: String, val permissions: List<PermissionChoice>) {
    val ids: List<String>
        get() = permissions.map { it.id }
}

/**
 * Everything a role can hold (`GET permission/list`): an object with one member per module
 * name, each a list of permissions.
 *
 * The server fills the object in the order the permissions are stored, which is the order of
 * their ids; the modules are put in the order of their oldest permission so that the form
 * never depends on how the object's members happen to be ordered.
 */
data class PermissionCatalog(val groups: List<PermissionGroup> = emptyList()) {

    /** Every permission id, module by module. */
    val allIds: List<String>
        get() = groups.flatMap { it.ids }

    companion object {
        fun from(data: JsonElement): PermissionCatalog {
            val modules = data as? JsonObject ?: return PermissionCatalog()
            val groups = modules.mapNotNull { (name, value) ->
                val permissions = (value as? JsonArray).orEmpty().mapNotNull(::choice)
                if (permissions.isEmpty()) null else PermissionGroup(name, permissions)
            }
            return PermissionCatalog(inCreationOrder(groups))
        }

        private fun choice(element: JsonElement): PermissionChoice? {
            val item = element as? JsonObject ?: return null
            val id = item.text("_id") ?: return null
            val key = item.text("permissionName")
            return PermissionChoice(id = id, showName = item.text("showName") ?: key.orEmpty(), permissionName = key)
        }

        /**
         * A Mongo id starts with its creation time in hexadecimal, so ids of the same length
         * compare in creation order as text.
         */
        internal fun inCreationOrder(groups: List<PermissionGroup>): List<PermissionGroup> {
            val ids = compareBy<String>({ it.length }, { it.lowercase() })
            return groups.sortedWith { first, second ->
                val left = first.ids.minWithOrNull(ids).orEmpty()
                val right = second.ids.minWithOrNull(ids).orEmpty()
                if (left == right) first.name.compareTo(second.name) else ids.compare(left, right)
            }
        }
    }
}

/** The role of a staff account, which the list sends populated with its name. */
@Serializable
data class StaffRole(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val roleName: String? = null,
)

internal object StaffRoleSerializer : LenientReferenceSerializer<StaffRole>({ StaffRole.serializer() }, { StaffRole(id = it) })

/**
 * A staff account of the company (`GET role/get-sub-admin`), account type 4. The Flutter app
 * and the server call them "supervisors" or "sub admins"; they are not site supervisors.
 *
 * @property mobile `+<dial code> <number>`.
 * @property isActive 1 active, 2 inactive.
 */
@Serializable
data class StaffMember(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val name: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val email: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val mobile: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val profileImage: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val isActive: Int? = null,
    @SerialName("roleId")
    @Serializable(with = StaffRoleSerializer::class)
    val role: StaffRole? = null,
) {
    val isActiveMember: Boolean
        get() = isActive == ACTIVE_STATUS
}

/**
 * Which staff accounts to list.
 *
 * @property isActive 1 active, 2 inactive, null both.
 */
data class StaffQuery(val search: String? = null, val isActive: Int? = null)

/**
 * What the staff form sends (Flutter `SupervisorRequest`).
 *
 * @property mobile `+<dial code> <number>`.
 * @property password only for a new account; a change never sends one.
 */
data class StaffDraft(
    val name: String,
    val email: String,
    val mobile: String,
    val roleId: String,
    val password: String? = null,
) {
    internal fun body(staffId: String?): JsonObject = buildJsonObject {
        if (staffId != null) put("id", staffId)
        put("name", name)
        put("email", email)
        put("mobile", mobile)
        if (staffId == null && password != null) put("password", password)
        put("roleId", roleId)
    }
}

private fun JsonObject.text(name: String): String? =
    (this[name] as? JsonPrimitive)?.takeUnless { it is JsonNull }?.content?.trim()?.takeIf { it.isNotEmpty() }
