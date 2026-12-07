package solutions.maham.core.site

import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.time.Instant
import solutions.maham.core.employee.EmployeeFieldError
import solutions.maham.core.employee.EmployeeRules
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Permission
import solutions.maham.core.profile.ProfilePhone
import solutions.maham.core.session.Access
import solutions.maham.core.session.AccessRule
import solutions.maham.core.time.dayAt
import solutions.maham.core.time.toJavaInstant

/** What the buttons of a site card do, in the order the card shows them. */
enum class SiteAction { TOGGLE_STATUS, EDIT, CHANGE_PASSWORD, DELETE }

/**
 * The features a site's details open, filtered by the site, in the order of the Flutter grid
 * ("Main Features").
 */
enum class SiteModule { EMPLOYEES, SHIFTING, SCHEDULING, TASKS, LEAVE, ATTENDANCE, VISITOR_LOG, INCIDENT_REPORTS, NOTES, COMPLAINTS }

/**
 * Who may do what with sites, and the rules of the site form. The server checks the same keys
 * (`siteRouter`): every call needs `site_list`, and each action its own key. Only the company
 * side keeps sites.
 */
object SiteRules {

    private val COMPANY_SIDE = setOf(AccountType.COMPANY, AccountType.COMPANY_ROLE)

    val LIST = AccessRule(COMPANY_SIDE, listOf(Permission.SITE_LIST))

    /** Opening a site from the list (Flutter `canViewDetails`). */
    val VIEW = AccessRule(COMPANY_SIDE, listOf(Permission.SITE_VIEW))

    /** The add button needs the list key as well, as in the Flutter list. */
    val ADD = AccessRule(COMPANY_SIDE, listOf(Permission.SITE_LIST, Permission.SITE_ADD))

    /** The add form itself. */
    val ADD_FORM = AccessRule(COMPANY_SIDE, listOf(Permission.SITE_ADD))

    /** Changing a site and switching it on or off: the server asks `site_update` for both. */
    val UPDATE = AccessRule(COMPANY_SIDE, listOf(Permission.SITE_UPDATE))
    val DELETE = AccessRule(COMPANY_SIDE, listOf(Permission.SITE_DELETE))
    val CHANGE_PASSWORD = AccessRule(COMPANY_SIDE, listOf(Permission.SUPERVISOR_SITE_CHANGES_PASSWORD))

    /** Seeing the check-in QR code and making a new one: the server sends and renews the key only with `site_qr`. */
    val QR_CODE = AccessRule(COMPANY_SIDE, listOf(Permission.SITE_QR))

    const val NAME_LIMIT = 50
    const val EMAIL_LIMIT = 100
    const val RADIUS_INPUT_LIMIT = 10

    /** Kilometres, as the server takes them. */
    val RADIUS_RANGE: ClosedFloatingPointRange<Double> = 0.001..100.0

    private const val NAME_MIN = 2

    /** The buttons of a site card. */
    fun actions(access: Access): List<SiteAction> = buildList {
        if (access.allows(UPDATE)) {
            add(SiteAction.TOGGLE_STATUS)
            add(SiteAction.EDIT)
        }
        if (access.allows(CHANGE_PASSWORD)) add(SiteAction.CHANGE_PASSWORD)
        if (access.allows(DELETE)) add(SiteAction.DELETE)
    }

    // Field rules

    /** Required; 2 to 50 letters of any script, digits, spaces, underscores or hyphens (server `siteValidator`). */
    fun nameError(raw: String): EmployeeFieldError? {
        val value = raw.trim()
        return when {
            value.isEmpty() -> EmployeeFieldError.Required
            value.length < NAME_MIN -> EmployeeFieldError.MinLength(NAME_MIN)
            value.length > NAME_LIMIT -> EmployeeFieldError.MaxLength(NAME_LIMIT)
            !isSiteName(value) -> EmployeeFieldError.InvalidInput
            else -> null
        }
    }

    /** Required; an email address of at most 100 characters. */
    fun emailError(raw: String): EmployeeFieldError? =
        if (raw.isBlank()) EmployeeFieldError.Required else EmployeeRules.emailError(raw)

    /** Required; the national number must have the country's length. */
    fun mobileError(phone: ProfilePhone): EmployeeFieldError? =
        if (phone.number.isBlank()) EmployeeFieldError.Required else EmployeeRules.mobileError(phone)

    /** Required; a number of kilometres from 0.001 to 100. */
    fun radiusError(raw: String): EmployeeFieldError? {
        val value = raw.trim()
        if (value.isEmpty()) return EmployeeFieldError.Required
        val radius = value.toDoubleOrNull() ?: return EmployeeFieldError.InvalidInput
        return if (radius in RADIUS_RANGE) null else EmployeeFieldError.InvalidInput
    }

    /** What the radius field keeps of typed text: digits and one point, at most ten characters. */
    fun radiusInput(text: String): String {
        val kept = StringBuilder()
        var hasPoint = false
        text.forEach { character ->
            when {
                character in '0'..'9' -> kept.append(character)
                character == '.' && !hasPoint -> {
                    hasPoint = true
                    kept.append(character)
                }
            }
        }
        return kept.toString().take(RADIUS_INPUT_LIMIT)
    }

    /** A radius as the form and the details show it: without a fraction when it is whole. */
    fun radiusText(value: Double): String =
        if (value % 1.0 == 0.0 && value < Long.MAX_VALUE) value.toLong().toString() else value.toString()

    /** The day a site was added, on the company's calendar. */
    fun addedOn(site: Site, zone: ZoneId): LocalDate? = site.createdAt?.dayAt(zone)

    // ASCII digits only, as the server's pattern `^[\p{L}\p{M}0-9\s_-]+$` has them.
    private fun isSiteName(value: String): Boolean {
        var index = 0
        while (index < value.length) {
            val codePoint = value.codePointAt(index)
            val allowed = Character.isLetter(codePoint) || isMark(codePoint) || codePoint in '0'.code..'9'.code ||
                Character.isWhitespace(codePoint) || codePoint == '_'.code || codePoint == '-'.code
            if (!allowed) return false
            index += Character.charCount(codePoint)
        }
        return true
    }

    private fun isMark(codePoint: Int): Boolean = when (Character.getType(codePoint).toByte()) {
        Character.NON_SPACING_MARK, Character.ENCLOSING_MARK, Character.COMBINING_SPACING_MARK -> true
        else -> false
    }
}

/** The QR code card of a site's details: when the code was made, and the file it is saved as. */
object SiteQrRules {

    /** "dd MMM yyyy, hh:mm a" in the company's time zone, with Latin digits as the Flutter card writes it. */
    private val GENERATED_AT: DateTimeFormatter = DateTimeFormatter.ofPattern("dd MMM yyyy, hh:mm a", Locale.ENGLISH)

    /**
     * When the code was made: the time the server gives, else when the site was last changed
     * or added, else [now], as the Flutter card falls back.
     */
    fun generatedAt(code: SiteQrCode?, site: Site?, now: Instant): Instant =
        code?.generatedAt ?: site?.qrGeneratedAt ?: site?.updatedAt ?: site?.createdAt ?: now

    fun generatedAtText(at: Instant, zone: ZoneId): String = at.toJavaInstant().atZone(zone).format(GENERATED_AT)

    /**
     * `QR_<name>_<millis>.png`: the site's name with everything but ASCII letters, digits,
     * underscores and hyphens made an underscore, so that every phone and computer takes it.
     */
    fun fileName(siteName: String?, at: Instant): String {
        val name = siteName?.trim().orEmpty().ifEmpty { "site" }
        val cleaned = name.map { if (it in 'a'..'z' || it in 'A'..'Z' || it in '0'..'9' || it == '_' || it == '-') it else '_' }.joinToString("")
        return "QR_${cleaned}_${at.toEpochMilliseconds()}.png"
    }
}
