package solutions.maham.core.visitor

import java.net.URI
import java.net.URISyntaxException
import java.net.URLDecoder
import java.time.LocalDate
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.serialization.SerializationException
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.EmployeeOption
import solutions.maham.core.model.Permission
import solutions.maham.core.model.SiteOption
import solutions.maham.core.model.Visitor
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionEndListener

/** Why a visitor came: the server's `Purpose`. */
enum class VisitorPurpose(val value: Int) {
    VISITOR(1),
    MEETING(2),
    DELIVERY(3),
    INTERVIEW(4),
    MAINTENANCE(5),
    OTHER(6);

    companion object {
        fun of(value: Int?): VisitorPurpose? = entries.firstOrNull { it.value == value }
    }
}

/**
 * What the visitor log lets the signed-in account see and do, as the Flutter screens decide it.
 * A guard has the own log with "add", the pass scanner and "edit"; the company, its roles and
 * a site supervisor read the log of their sites.
 *
 * @property canView a company role needs `visitor_list`.
 * @property canDelete a guard and the company; a company role with `visitor_delete`; never a
 *   site supervisor.
 * @property showsSiteFilter for the company and its roles, unless the log was opened for one site.
 */
data class VisitorRights(
    val isGuard: Boolean,
    val canView: Boolean,
    val canDelete: Boolean,
    val showsSiteFilter: Boolean,
) {
    /** Only the guard who is on duty registers, scans and changes visitors. */
    val canAdd: Boolean
        get() = isGuard

    val canScan: Boolean
        get() = isGuard

    val canEdit: Boolean
        get() = isGuard

    /** The guard's own log has no export. */
    val canExport: Boolean
        get() = !isGuard && canView

    /** The employee filter is for the accounts that read the log of others. */
    val showsEmployeeFilter: Boolean
        get() = !isGuard

    companion object {
        fun of(access: Access, opensForOneSite: Boolean): VisitorRights {
            val type = access.accountType
            val isGuard = type == AccountType.GUARD
            return VisitorRights(
                isGuard = isGuard,
                canView = access.allows(Permission.VISITOR_LIST),
                canDelete = when (type) {
                    AccountType.GUARD, AccountType.COMPANY -> true
                    AccountType.COMPANY_ROLE -> access.allowsAll(Permission.VISITOR_LIST, Permission.VISITOR_DELETE)
                    else -> false
                },
                showsSiteFilter = !isGuard && !opensForOneSite && type?.showsSiteFilterInLists == true,
            )
        }
    }
}

/**
 * The filter of the visitor log. The dates narrow the check-in day; the server applies them
 * only when both are set.
 */
data class VisitorFilter(
    val site: SiteOption? = null,
    val employee: EmployeeOption? = null,
    val fromDate: LocalDate? = null,
    val toDate: LocalDate? = null,
) {
    val isApplied: Boolean
        get() = site != null || employee != null || fromDate != null || toDate != null

    /** A new site; an employee of another site is taken out. */
    fun withSite(site: SiteOption?): VisitorFilter {
        val keepsEmployee = site == null || employee?.siteId == site.id
        return copy(site = site, employee = if (keepsEmployee) employee else null)
    }

    /** A new employee; where the site can be chosen it follows the employee's site. */
    fun withEmployee(employee: EmployeeOption?, sites: List<SiteOption>): VisitorFilter {
        val site = employee?.siteId?.let { id -> sites.firstOrNull { it.id == id } }
        return copy(employee = employee, site = site ?: this.site)
    }

    /** The employees the filter offers: those of the chosen site, or all. */
    fun employeesOf(all: List<EmployeeOption>): List<EmployeeOption> {
        val siteId = site?.id ?: return all
        return all.filter { it.siteId == siteId }
    }

    fun withFromDate(date: LocalDate?): VisitorFilter =
        copy(fromDate = date, toDate = toDate?.takeUnless { date != null && it.isBefore(date) })

    fun withToDate(date: LocalDate?): VisitorFilter =
        copy(toDate = date, fromDate = fromDate?.takeUnless { date != null && it.isAfter(date) })

    companion object {
        /** The filter reaches five years back from the company's today, and no further ahead. */
        const val YEARS_BACK = 5L
    }
}

/**
 * What the visitor log and its export ask for.
 *
 * @property fixedSiteId the site the log was opened for; the filter cannot change it.
 */
data class VisitorListQuery(
    val search: String? = null,
    val filter: VisitorFilter = VisitorFilter(),
    val fixedSiteId: String? = null,
) {
    val siteId: String?
        get() = fixedSiteId ?: filter.site?.id
}

/** The visitor pass: the web page its QR code leads to, and the code read back from a scan. */
object VisitorPass {

    private val RECORD_ID = Regex("^[a-fA-F0-9]{24}$")
    private val PASS_CODE = Regex("^VS-[a-zA-Z0-9-]+$", RegexOption.IGNORE_CASE)
    private val CODE_KEYS = listOf("visitorId", "visitorPass", "passCode")
    private const val PASS_SEGMENT = "visitor-pass"

    /**
     * `https://<the server's site>/en/visitor-pass/<pass code or record id>`. The Flutter app
     * writes the development site here; the site of the build's server is used instead, so that
     * a production pass leads to the production page.
     *
     * @param apiBaseUrl the address of the API, such as `https://maham.solutions/api`.
     */
    fun address(apiBaseUrl: String, visitor: Visitor): String {
        val code = visitor.visitorPassId?.trim()?.takeIf { it.isNotEmpty() } ?: visitor.id
        return "${site(apiBaseUrl)}/en/$PASS_SEGMENT/$code"
    }

    private fun site(apiBaseUrl: String): String = try {
        val uri = URI(apiBaseUrl.trim())
        val port = if (uri.port == -1) "" else ":${uri.port}"
        "${uri.scheme}://${uri.host}$port"
    } catch (_: URISyntaxException) {
        apiBaseUrl.trim().removeSuffix("/").removeSuffix("/api")
    }

    /** A record id or a pass code, which the scan endpoint takes as they are. */
    fun isCode(value: String): Boolean {
        val trimmed = value.trim()
        return RECORD_ID.matches(trimmed) || PASS_CODE.matches(trimmed)
    }

    /**
     * The visitor in a scanned code (`QrScanView._extractVisitorId`): the code itself when it is
     * one; else from an address (a query member, the part after `visitor-pass`, or the last
     * part); else from a JSON object. Null when the code names no visitor.
     */
    fun codeIn(scanned: String): String? {
        val trimmed = scanned.trim()
        if (isCode(trimmed)) return trimmed
        codeInAddress(trimmed)?.let { return it }
        return codeInJson(trimmed)
    }

    private fun codeInAddress(text: String): String? {
        val uri = try {
            URI(text)
        } catch (_: URISyntaxException) {
            return null
        }
        val query = uri.rawQuery.orEmpty().split('&').mapNotNull { pair ->
            val name = pair.substringBefore('=')
            if (name.isEmpty() || '=' !in pair) null else decode(name) to decode(pair.substringAfter('='))
        }.toMap()
        CODE_KEYS.firstNotNullOfOrNull { key -> query[key]?.takeIf(::isCode)?.trim() }?.let { return it }

        val segments = uri.rawPath.orEmpty().split('/').filter { it.isNotEmpty() }.map(::decode)
        val passIndex = segments.indexOfFirst { it.lowercase() == PASS_SEGMENT }
        if (passIndex != -1 && passIndex + 1 < segments.size && isCode(segments[passIndex + 1])) {
            return segments[passIndex + 1].trim()
        }
        return segments.lastOrNull()?.takeIf(::isCode)?.trim()
    }

    private fun codeInJson(text: String): String? {
        val json = try {
            Json.parseToJsonElement(text) as? JsonObject
        } catch (_: SerializationException) {
            null
        } ?: return null
        val value = CODE_KEYS.firstNotNullOfOrNull { key -> (json[key] as? JsonPrimitive)?.takeIf { it.isString }?.content }
        return value?.takeIf(::isCode)?.trim()
    }

    private fun decode(part: String): String = try {
        URLDecoder.decode(part.replace("+", "%2B"), "UTF-8")
    } catch (_: IllegalArgumentException) {
        part
    }
}

/**
 * The visitors the log handed to the screens above it, so that a visitor shows at once while
 * it is read again; and a counter the log follows to load again after a change elsewhere.
 */
class VisitorRecords : SessionEndListener {

    @Volatile
    private var rows: List<Visitor> = emptyList()

    private val changes = MutableStateFlow(0)

    /** Raised by one after every added, changed, scanned or deleted visitor. */
    val version: StateFlow<Int> = changes.asStateFlow()

    fun remember(visitor: Visitor) {
        rows = listOf(visitor) + rows.filterNot { it.id == visitor.id }.take(KEPT - 1)
    }

    fun visitor(id: String): Visitor? = rows.firstOrNull { it.id == id }

    fun markChanged() = changes.update { it + 1 }

    override suspend fun onSessionEnded() {
        rows = emptyList()
    }

    private companion object {
        const val KEPT = 20
    }
}
