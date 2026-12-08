package solutions.maham.core.grace

import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.doubleOrNull
import kotlinx.serialization.json.longOrNull

/**
 * Whose grace rules a request is about (`assigneeUserType`): employees and site supervisors
 * each have their own company default, site overrides and groups.
 */
enum class GraceWorkforce(val value: Int) {
    EMPLOYEES(5),
    SITE_SUPERVISORS(8),
}

/**
 * The level a grace rule applies at (`scopeType`). The most specific one wins: a person, then
 * their group, then the site of their schedule, then the company default.
 */
enum class GraceScope(val value: String) {
    COMPANY("COMPANY"),
    SITE("SITE"),
    GROUP("GROUP"),

    /** One employee or one site supervisor, whose user id is sent as `guardId`. */
    PERSON("GUARD"),
    ;

    companion object {
        fun of(value: String?): GraceScope? = entries.firstOrNull { it.value == value }
    }
}

/**
 * One stored grace rule (`GET /grace-config`, and `graceConfig` of a group).
 *
 * @property scopeType the raw `scopeType`; an unknown value is kept as sent.
 */
data class GraceConfig(
    val id: String,
    val scopeType: String,
    val lateCheckInTime: Int = 0,
    val earlyCheckOutTime: Int = 0,
    val personId: String? = null,
    val groupId: String? = null,
    val siteId: String? = null,
) {
    constructor(
        id: String,
        scope: GraceScope,
        lateCheckInTime: Int,
        earlyCheckOutTime: Int,
        personId: String? = null,
        groupId: String? = null,
        siteId: String? = null,
    ) : this(id, scope.value, lateCheckInTime, earlyCheckOutTime, personId, groupId, siteId)

    val scope: GraceScope?
        get() = GraceScope.of(scopeType)
}

/**
 * The company default of one workforce (`GET /grace-config/baseline`). Without a saved company
 * rule the minutes are those the server would use, and [configId] is null.
 *
 * @property sourceType `COMPANY`, `LEGACY_SETTING` or `DEFAULT`.
 */
data class CompanyGraceBaseline(
    val configId: String? = null,
    val lateCheckInTime: Int = FALLBACK_MINUTES,
    val earlyCheckOutTime: Int = FALLBACK_MINUTES,
    val sourceType: String = "",
) {
    companion object {
        /** The minutes the Flutter model falls back to when the server leaves them out. */
        const val FALLBACK_MINUTES = 15
    }
}

/**
 * The rule one person would get today (`GET /grace-config/resolve/:guardId`), and where it
 * comes from.
 *
 * @property sourceType `GUARD`, `GROUP`, `SITE`, `COMPANY`, `LEGACY_SETTING` or `DEFAULT`.
 * @property inherited false only for the person's own override.
 * @property sourceName the source in words, in the language of the request.
 * @property siteSource how the site was found: `SCHEDULE`, `PROFILE` or `NONE`.
 */
data class GracePreview(
    val lateCheckInTime: Int,
    val earlyCheckOutTime: Int,
    val sourceType: String,
    val sourceId: String? = null,
    val inherited: Boolean = false,
    val sourceName: String? = null,
    val personName: String? = null,
    val siteName: String? = null,
    val groupName: String? = null,
    val siteSource: String? = null,
)

/**
 * A group of employees or of site supervisors that shares one grace rule (`GET /guard-groups`).
 *
 * @property graceConfig the group's own rule; null when the group inherits the site or company rule.
 */
data class GraceGroup(
    val id: String,
    val name: String,
    val description: String? = null,
    val memberCount: Int = 0,
    val memberIds: List<String> = emptyList(),
    val graceConfig: GraceConfig? = null,
)

/** One page of groups; [total] is null when the server sent no `meta.total`. */
data class GraceGroupPage(val groups: List<GraceGroup> = emptyList(), val total: Int? = null)

/** A member of a group as `GET /guard-groups/:id` populates it. A member sent as a bare id has no name. */
data class GraceGroupMember(
    val id: String,
    val name: String = "",
    val email: String? = null,
    val number: String? = null,
)

/** A group with its members (`GET /guard-groups/:id`). */
data class GraceGroupDetail(val group: GraceGroup, val members: List<GraceGroupMember> = emptyList())

/** Which group a person belongs to (`GET /guard-groups/assignments`): a person is in one group at most. */
data class GraceGroupAssignment(val personId: String, val groupId: String, val groupName: String)

/**
 * A new grace rule (`POST /grace-config`). Only the target of the rule's scope is sent.
 *
 * @property targetId the site, group or person; null for the company default.
 */
data class GraceConfigDraft(
    val scope: GraceScope,
    val lateCheckInTime: Int,
    val earlyCheckOutTime: Int,
    val workforce: GraceWorkforce,
    val targetId: String? = null,
)

/**
 * Reads the grace answers member by member, as the Flutter models do: an odd member falls back
 * to its default instead of losing the record, ids arrive as text or as populated documents,
 * and a record without an id is skipped.
 */
internal object GraceJson {

    fun config(element: JsonElement?): GraceConfig? {
        val json = element as? JsonObject ?: return null
        val id = json.id("_id") ?: json.id("id") ?: return null
        return GraceConfig(
            id = id,
            scopeType = json.text("scopeType").orEmpty(),
            lateCheckInTime = json.int("lateCheckInTime") ?: 0,
            earlyCheckOutTime = json.int("earlyCheckOutTime") ?: 0,
            personId = json.id("guardId"),
            groupId = json.id("guardGroupId"),
            siteId = json.id("siteManagmentId") ?: json.id("siteId"),
        )
    }

    fun baseline(element: JsonElement?): CompanyGraceBaseline {
        val json = element as? JsonObject ?: return CompanyGraceBaseline()
        return CompanyGraceBaseline(
            configId = json.id("configId"),
            lateCheckInTime = json.int("lateCheckInTime") ?: CompanyGraceBaseline.FALLBACK_MINUTES,
            earlyCheckOutTime = json.int("earlyCheckOutTime") ?: CompanyGraceBaseline.FALLBACK_MINUTES,
            sourceType = json.text("sourceType").orEmpty(),
        )
    }

    fun preview(element: JsonElement?): GracePreview {
        val json = element as? JsonObject ?: JsonObject(emptyMap())
        return GracePreview(
            lateCheckInTime = json.int("lateCheckInTime") ?: 0,
            earlyCheckOutTime = json.int("earlyCheckOutTime") ?: 0,
            sourceType = json.text("sourceType").orEmpty(),
            sourceId = json.id("sourceId"),
            inherited = json.bool("inherited") ?: false,
            sourceName = json.text("sourceName"),
            personName = json.text("guardName"),
            siteName = json.text("siteName"),
            groupName = json.text("groupName"),
            siteSource = json.text("siteSource"),
        )
    }

    fun group(element: JsonElement?): GraceGroup? {
        val json = element as? JsonObject ?: return null
        val id = json.id("_id") ?: json.id("id") ?: return null
        return GraceGroup(
            id = id,
            name = json.text("name").orEmpty(),
            description = json.text("description"),
            memberCount = json.int("memberCount") ?: 0,
            memberIds = (json["guardIds"] as? JsonArray).orEmpty().mapNotNull { it.idOrText() },
            graceConfig = config(json["graceConfig"]),
        )
    }

    fun groupDetail(element: JsonElement?): GraceGroupDetail? {
        val group = group(element) ?: return null
        val members = ((element as JsonObject)["members"] as? JsonArray).orEmpty().mapNotNull(::member)
        return GraceGroupDetail(group, members)
    }

    private fun member(element: JsonElement): GraceGroupMember? {
        if (element is JsonPrimitive) return element.idOrText()?.let { GraceGroupMember(id = it) }
        val json = element as? JsonObject ?: return null
        val id = json.id("_id") ?: json.id("id") ?: return null
        return GraceGroupMember(id = id, name = json.text("name").orEmpty(), email = json.text("email"), number = json.text("guardNumber"))
    }

    fun assignment(element: JsonElement): GraceGroupAssignment? {
        val json = element as? JsonObject ?: return null
        return GraceGroupAssignment(
            personId = json.id("guardId").orEmpty(),
            groupId = json.id("groupId").orEmpty(),
            groupName = json.text("groupName").orEmpty(),
        )
    }

    private fun JsonObject.text(name: String): String? {
        val primitive = this[name] as? JsonPrimitive ?: return null
        return if (primitive is JsonNull) null else primitive.content
    }

    /** An id sent as text, or a populated document's `_id`; empty is none. */
    private fun JsonObject.id(name: String): String? = this[name]?.idOrText()

    private fun JsonElement.idOrText(): String? = when (this) {
        is JsonNull -> null
        is JsonPrimitive -> content
        is JsonObject -> (this["_id"] as? JsonPrimitive)?.takeUnless { it is JsonNull }?.content
        is JsonArray -> null
    }?.trim()?.takeIf { it.isNotEmpty() }

    private fun JsonObject.int(name: String): Int? {
        val primitive = this[name] as? JsonPrimitive ?: return null
        if (primitive is JsonNull) return null
        primitive.longOrNull?.let { return it.toInt() }
        val number = primitive.doubleOrNull ?: primitive.content.trim().toDoubleOrNull() ?: return null
        return if (number.isFinite()) number.toInt() else null
    }

    private fun JsonObject.bool(name: String): Boolean? {
        val primitive = this[name] as? JsonPrimitive ?: return null
        if (primitive is JsonNull) return null
        return primitive.booleanOrNull ?: when (primitive.content.trim()) {
            "1" -> true
            "0" -> false
            else -> null
        }
    }
}
