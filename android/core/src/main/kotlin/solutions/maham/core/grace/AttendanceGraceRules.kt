package solutions.maham.core.grace

import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Permission
import solutions.maham.core.session.AccessRule

/** The parts of the grace screen, in the Flutter tab order. */
enum class GraceSection {
    COMPANY,
    SITES,
    GROUPS,

    /** The single employees or site supervisors. */
    PEOPLE,
    PREVIEW,
}

/** Why a group's name or description cannot be saved. */
enum class GraceTextError {
    REQUIRED,
    TOO_LONG,
}

/**
 * A site, group or person to choose in a picker.
 *
 * @property subtitle a second line: a site's email, a group's description, a person's badge and email.
 */
data class GraceOption(val id: String, val name: String, val subtitle: String? = null) {
    /** The name with the subtitle on a second line, as the Flutter picker lists a choice. */
    val label: String
        get() = subtitle?.trim()?.takeIf { it.isNotEmpty() }?.let { "$name\n$it" } ?: name
}

/** One page of choices, and whether there are more. */
data class GraceOptionPage(val items: List<GraceOption>, val hasMore: Boolean)

/**
 * Who may open "Attendance Grace Settings" and change it, as the server's routes require, and
 * the limits the server puts on what is sent.
 */
object AttendanceGraceRules {

    private val COMPANY_SIDE = setOf(AccountType.COMPANY, AccountType.COMPANY_ROLE)

    /** The company always; a company role with `grace_setting_view`. */
    val VIEW = AccessRule(COMPANY_SIDE, listOf(Permission.GRACE_SETTING_VIEW))

    /** Every change: a company role needs `grace_setting_view` and `grace_setting_update`. */
    val UPDATE = AccessRule(COMPANY_SIDE, listOf(Permission.GRACE_SETTING_VIEW, Permission.GRACE_SETTING_UPDATE))

    /** The minutes a rule may hold, as the Flutter field and the server check them. */
    val MINUTES_RANGE = 0..240

    /** The server's limits on a group, counted on the trimmed text. */
    const val NAME_MAX_LENGTH = 100
    const val DESCRIPTION_MAX_LENGTH = 500

    /** The Flutter app's page size. */
    const val PAGE_SIZE = 10

    /** A picker reads at most this many pages of choices, as the Flutter picker does. */
    const val PICKER_PAGE_LIMIT = 30

    /** The minutes typed in a field, or null when the text is not a whole number from 0 to 240. */
    fun minutes(text: String): Int? = text.trim().toIntOrNull()?.takeIf { it in MINUTES_RANGE }

    /** A group's name is required; spaces alone count as none. */
    fun nameError(name: String): GraceTextError? {
        val trimmed = name.trim()
        return when {
            trimmed.isEmpty() -> GraceTextError.REQUIRED
            trimmed.length > NAME_MAX_LENGTH -> GraceTextError.TOO_LONG
            else -> null
        }
    }

    /** A group's description is optional; only its length is checked. */
    fun descriptionError(description: String): GraceTextError? =
        if (description.trim().length > DESCRIPTION_MAX_LENGTH) GraceTextError.TOO_LONG else null

    /** No company rule is saved for the workforce: the minutes are the system's fallback. */
    fun usesFallback(baseline: CompanyGraceBaseline?): Boolean = baseline?.configId == null || baseline.sourceType == "DEFAULT"

    /** The second line of a person: `#badge · email`, or null when they have neither. */
    fun personSubtitle(number: String?, email: String?): String? {
        val parts = listOfNotNull(number.filled()?.let { "#$it" }, email.filled())
        return parts.takeIf { it.isNotEmpty() }?.joinToString(" · ")
    }

    /** The site rules by site; a later rule for the same site wins, as in the Flutter map. */
    fun siteRules(configs: List<GraceConfig>): Map<String, GraceConfig> = buildMap {
        configs.forEach { config -> if (config.scope == GraceScope.SITE) config.siteId?.let { put(it, config) } }
    }

    /** The personal rules by person. */
    fun personRules(configs: List<GraceConfig>): Map<String, GraceConfig> = buildMap {
        configs.forEach { config -> if (config.scope == GraceScope.PERSON) config.personId?.let { put(it, config) } }
    }

    private fun String?.filled(): String? = this?.trim()?.takeIf { it.isNotEmpty() }
}
