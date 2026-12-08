package solutions.maham.core.penalty

import java.time.LocalDate
import java.util.Locale
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.serialization.Serializable
import solutions.maham.core.model.ACTIVE_STATUS
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Penalty
import solutions.maham.core.model.PenaltyOption
import solutions.maham.core.model.Permission
import solutions.maham.core.model.SiteOption
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionEndListener
import solutions.maham.core.settings.AppLanguage
import solutions.maham.core.task.PenaltyAmountError
import solutions.maham.core.task.TaskPenaltyRules
import solutions.maham.core.task.TaskWorkforce

/** The state of a penalty (`PenaltyStatus` on the server). A missing state reads as pending. */
enum class PenaltyStatus(val value: Int) {
    PENDING(1),
    APPROVED(2),
    REJECTED(3),
    REVOKED(4);

    companion object {
        /** Null for a number the app does not know; a missing number is pending. */
        fun of(value: Int?): PenaltyStatus? = if (value == null) PENDING else entries.firstOrNull { it.value == value }
    }
}

val Penalty.penaltyStatus: PenaltyStatus?
    get() = PenaltyStatus.of(status)

val Penalty.isPending: Boolean
    get() = status == null || status == PenaltyStatus.PENDING.value

val Penalty.isApproved: Boolean
    get() = status == PenaltyStatus.APPROVED.value

val Penalty.isRejected: Boolean
    get() = status == PenaltyStatus.REJECTED.value

val Penalty.isRevoked: Boolean
    get() = status == PenaltyStatus.REVOKED.value

/** The approved amount is shown once the company has approved it, also after a revoke. */
val Penalty.showsCompanyAmount: Boolean
    get() = isApproved || isRevoked

/**
 * A person a penalty can be raised against. The pickers list them as "Name (email)"; a picked
 * person is shown by [name].
 */
data class PenaltyPerson(val id: String, val name: String, val email: String? = null) {
    val label: String
        get() {
            val mail = email?.trim().orEmpty()
            return when {
                name.isNotEmpty() && mail.isNotEmpty() -> "$name ($mail)"
                name.isNotEmpty() -> name
                else -> mail.ifEmpty { "—" }
            }
        }
}

/**
 * The filter of the penalty list.
 *
 * @property site and [siteSupervisor] are offered to the company and to staff who may list
 *   sites or site supervisors; the site supervisor only on the employees tab.
 */
data class PenaltyFilter(
    val status: PenaltyStatus? = null,
    val fromDate: LocalDate? = null,
    val toDate: LocalDate? = null,
    val site: SiteOption? = null,
    val siteSupervisor: PenaltyPerson? = null,
) {
    val isApplied: Boolean
        get() = status != null || fromDate != null || toDate != null || site != null || siteSupervisor != null

    fun withFromDate(date: LocalDate?): PenaltyFilter =
        copy(fromDate = date, toDate = toDate?.takeUnless { date != null && it.isBefore(date) })

    fun withToDate(date: LocalDate?): PenaltyFilter =
        copy(toDate = date, fromDate = fromDate?.takeUnless { date != null && it.isAfter(date) })

    /** Another site drops the site supervisor, who was picked from the old site's. */
    fun withSite(next: SiteOption?): PenaltyFilter =
        if (next?.id == site?.id) copy(site = next) else copy(site = next, siteSupervisor = null)

    /** Whether a penalty that changed still belongs in a list with this filter. */
    fun keeps(penalty: Penalty): Boolean = status == null || status.value == penalty.status

    companion object {
        /** The first day the filter offers: the first of January two years back. */
        fun earliestDay(today: LocalDate): LocalDate = LocalDate.of(today.year - 2, 1, 1)
    }
}

/**
 * Everything the penalty list is asked for with.
 *
 * @property workforce null for a guard, whose list the server scopes to their own penalties.
 * @property statuses several statuses at once, which replace the filter's status when there
 *   are any: the payroll month lists the pending and the approved penalties together.
 * @property source the penalties of one origin only; null for all of them.
 */
data class PenaltyListQuery(
    val workforce: TaskWorkforce? = null,
    val search: String? = null,
    val filter: PenaltyFilter = PenaltyFilter(),
    val statuses: List<PenaltyStatus> = emptyList(),
    val source: PenaltySource? = null,
)

/** Where a penalty came from, by the server's `source` names. */
enum class PenaltySource(val value: String) {
    /** Raised by hand, or by an answer to an attendance request. */
    STANDARD("standard"),

    /** Raised for a missed selfie. */
    SELFIE("selfie"),
}

/**
 * What the signed-in account may do with penalties. Only a company role is checked against
 * permission keys; the other account types pass or fail by type.
 *
 * @property canView a company role needs `penalty_list`.
 * @property canOpen a company role needs `penalty_view` to open one penalty.
 * @property canAdd everybody but a guard; a company role needs `penalty_add`.
 * @property canReview approve, reject and revoke: the company, and a company role with
 *   `penalty_review`.
 * @property canFilterBySite the company, and a company role that may list sites or site
 *   supervisors.
 * @property showsWorkforceTabs the company, its roles and a site supervisor switch between
 *   employees and site supervisors.
 * @property canExport everybody but a guard.
 * @property countsPending the company and its roles read the pending counts of the tabs from
 *   the penalty list; a site supervisor reads them from the dashboard summary.
 */
data class PenaltyRights(
    val accountType: AccountType? = null,
    val canView: Boolean = false,
    val canOpen: Boolean = false,
    val canAdd: Boolean = false,
    val canReview: Boolean = false,
    val canFilterBySite: Boolean = false,
    val showsWorkforceTabs: Boolean = false,
    val canExport: Boolean = false,
    val countsPending: Boolean = false,
) {
    fun canDecide(penalty: Penalty): Boolean = canReview && penalty.isPending

    fun canRevoke(penalty: Penalty): Boolean = canReview && penalty.isApproved

    /** A site supervisor raises penalties against employees only. */
    fun canAddOn(workforce: TaskWorkforce): Boolean =
        canAdd && !(accountType == AccountType.SITE_SUPERVISOR && workforce == TaskWorkforce.SITE_SUPERVISORS)

    /** The site supervisor filter is offered with the site filter, on the employees tab. */
    fun filtersBySupervisor(workforce: TaskWorkforce?): Boolean =
        canFilterBySite && workforce != TaskWorkforce.SITE_SUPERVISORS

    companion object {
        fun of(access: Access): PenaltyRights {
            val type = access.accountType
            val isCompany = type == AccountType.COMPANY
            val isRole = type == AccountType.COMPANY_ROLE
            val canView = access.allows(Permission.PENALTY_LIST)
            return PenaltyRights(
                accountType = type,
                canView = canView,
                canOpen = access.allows(Permission.PENALTY_VIEW),
                canAdd = canView && type != AccountType.GUARD && access.allows(Permission.PENALTY_ADD),
                canReview = isCompany || (isRole && access.allows(Permission.PENALTY_REVIEW)),
                canFilterBySite = isCompany || (isRole && access.allowsAny(Permission.SITE_LIST, Permission.SITE_SUPERVISOR_LIST)),
                showsWorkforceTabs = isCompany || isRole || type == AccountType.SITE_SUPERVISOR,
                canExport = type != null && type != AccountType.GUARD,
                countsPending = isCompany || isRole,
            )
        }
    }
}

/** The pending penalties of each tab. */
data class PenaltyTabCounts(val employees: Int = 0, val siteSupervisors: Int = 0) {
    fun of(workforce: TaskWorkforce): Int = if (workforce == TaskWorkforce.EMPLOYEES) employees else siteSupervisors
}

/** Why an approved amount is refused. */
enum class ApproveAmountError { REQUIRED, INVALID, OUT_OF_RANGE }

/** The checks of the approve and reject dialogs; the server has the same. */
object PenaltyReviewRules {

    /** The amount as the approve dialog first shows it: the amount the penalty was raised with. */
    fun initialAmount(penalty: Penalty): String = formatNumber(penalty.penaltyAmount ?: 0.0)

    fun approveError(text: String): ApproveAmountError? = when (TaskPenaltyRules.amountError(text)) {
        PenaltyAmountError.REQUIRED -> ApproveAmountError.REQUIRED
        PenaltyAmountError.INVALID -> ApproveAmountError.INVALID
        PenaltyAmountError.OUT_OF_RANGE -> ApproveAmountError.OUT_OF_RANGE
        null -> null
    }

    fun rejectReasonMissing(text: String): Boolean = text.isBlank()
}

/** A number as the Flutter app prints one: whole numbers without decimals. */
fun formatNumber(amount: Double): String =
    if (amount == Math.floor(amount) && !amount.isInfinite()) amount.toLong().toString() else amount.toString()

/** An amount of a list or a details screen; a dash when there is none. */
fun formatPenaltyAmount(amount: Double?): String = amount?.let(::formatNumber) ?: "—"

/** The body of `PATCH penalties/<id>/review`: approve with an amount, or reject with a reason. */
@Serializable
data class PenaltyReviewBody(
    val status: Int,
    val companyPenaltyAmount: Double? = null,
    val rejectReason: String? = null,
) {
    companion object {
        fun approve(amount: Double) = PenaltyReviewBody(status = PenaltyStatus.APPROVED.value, companyPenaltyAmount = amount)

        fun reject(reason: String) = PenaltyReviewBody(status = PenaltyStatus.REJECTED.value, rejectReason = reason.trim())
    }
}

/**
 * The body of `PATCH penalties/<id>/revoke`.
 *
 * @property attendanceAction `approve` or `keep_previous`, sent only for a penalty that decides
 *   the attendance of its day.
 */
@Serializable
data class PenaltyRevokeBody(val revokeReason: String, val attendanceAction: String? = null)

/** An image attached to a new penalty, as the create request lists it. */
@Serializable
data class PenaltyAttachmentBody(val path: String, val fileUrl: String, val name: String, val size: Long, val type: String)

/**
 * The body of `POST penalties`.
 *
 * @property guardId the employee or the site supervisor penalized.
 * @property date the day of the penalty, `yyyy-MM-dd`.
 * @property latitude where the person raising it is; sent by everybody but the company itself.
 * @property assigneeUserType 5 an employee, 8 a site supervisor.
 */
@Serializable
data class PenaltyCreateBody(
    val guardId: String,
    val comments: String,
    val penaltyAmount: Double,
    val penaltyOptionId: String,
    val latitude: Double? = null,
    val longitude: Double? = null,
    val date: String? = null,
    val siteId: String? = null,
    val assigneeUserType: Int? = null,
    val attachments: List<PenaltyAttachmentBody>? = null,
)

/** Why the title of a penalty option in one language is refused. */
enum class PenaltyOptionTitleError { REQUIRED, TOO_SHORT, TOO_LONG }

/** The rules of the penalty option form, as the Flutter form checks them. */
object PenaltyOptionRules {
    const val MIN_TITLE = 2
    const val MAX_TITLE = 150

    private val LOCKED_TITLES = setOf("others", "अन्य", "أخرى", "دیگر")

    fun titleError(value: String): PenaltyOptionTitleError? {
        val trimmed = value.trim()
        return when {
            value.isEmpty() -> PenaltyOptionTitleError.REQUIRED
            trimmed.length < MIN_TITLE -> PenaltyOptionTitleError.TOO_SHORT
            trimmed.length > MAX_TITLE -> PenaltyOptionTitleError.TOO_LONG
            else -> null
        }
    }

    /** The first language, in tab order, whose title is refused. */
    fun firstInvalid(titles: Map<AppLanguage, String>): AppLanguage? =
        AppLanguage.entries.firstOrNull { titleError(titles[it].orEmpty()) != null }

    /** The amount is optional; when it is given it must be above zero. */
    fun amountValid(text: String): Boolean {
        val trimmed = text.trim()
        if (trimmed.isEmpty()) return true
        val amount = trimmed.toDoubleOrNull() ?: return false
        return amount > 0
    }

    fun parseAmount(text: String): Double? = text.trim().takeIf { it.isNotEmpty() }?.toDoubleOrNull()

    /** The body's `title`: every language, trimmed. */
    fun title(titles: Map<AppLanguage, String>): Map<String, String> =
        AppLanguage.entries.associate { it.code to titles[it].orEmpty().trim() }

    /**
     * An option is locked when it is a default one or is "Others" in any language. A locked
     * option opens read-only and cannot be edited or switched on or off.
     */
    fun isLocked(option: PenaltyOption): Boolean {
        if (option.isDefault == true) return true
        val names = listOfNotNull(option.name, option.title.single) + option.title.values.values
        return names.any { value ->
            val trimmed = value.trim()
            trimmed.isNotEmpty() && (trimmed in LOCKED_TITLES || trimmed.lowercase(Locale.ROOT) in LOCKED_TITLES)
        }
    }
}

/** The preset amount of an option with two decimals, or a dash. */
val PenaltyOption.formattedAmount: String
    get() = amount?.let(TaskPenaltyRules::formatAmount) ?: "—"

/** "Late arrival (15.00)": the option's name in [language] with its preset amount, as the pickers list it. */
fun PenaltyOption.pickerLabel(language: String): String {
    val name = displayName(language).ifEmpty { "—" }
    return amount?.let { "$name (${TaskPenaltyRules.formatAmount(it)})" } ?: name
}

/** Whether an option is switched on. */
val PenaltyOption.isActiveOption: Boolean
    get() = isActive == ACTIVE_STATUS

/**
 * The penalties and options the lists last showed, so that a details screen or a form starts
 * from the same record, as the Flutter screens receive the record itself. A change made
 * elsewhere is counted in [version]; a penalty decided on its own screen is kept with its
 * version, so that the list behind replaces that row instead of loading again
 * ([changesAfter]). Cleared when the session ends.
 */
class PenaltyRecords : SessionEndListener {

    @Volatile
    private var penalties: List<Penalty> = emptyList()

    @Volatile
    private var options: List<PenaltyOption> = emptyList()

    // Each change with its version; a null penalty is a change a list can only load again for.
    @Volatile
    private var log: List<Pair<Int, Penalty?>> = emptyList()

    private val changes = MutableStateFlow(0)

    val version: StateFlow<Int> = changes.asStateFlow()

    fun remember(penalty: Penalty) {
        val id = penalty.id ?: return
        penalties = listOf(penalty) + penalties.filterNot { it.id == id }.take(KEPT - 1)
    }

    fun penalty(id: String): Penalty? = penalties.firstOrNull { it.id == id }

    fun remember(option: PenaltyOption) {
        val id = option.id ?: return
        options = listOf(option) + options.filterNot { it.id == id }.take(KEPT - 1)
    }

    fun option(id: String): PenaltyOption? = options.firstOrNull { it.id == id }

    /** Something changed that a list cannot patch in, such as a new penalty: the lists load again. */
    fun markChanged() = record(null)

    /** [penalty] was approved, rejected or revoked: the lists replace its row and keep their place. */
    fun markChanged(penalty: Penalty) = record(penalty)

    @Synchronized
    private fun record(penalty: Penalty?) {
        val next = changes.value + 1
        log = (log + (next to penalty)).takeLast(KEPT)
        changes.value = next
    }

    /**
     * The penalties changed after the version [seen], oldest first; null when one of the
     * changes cannot be patched in, or is no longer kept, and the list must load again.
     */
    @Synchronized
    fun changesAfter(seen: Int): List<Penalty>? {
        if (seen >= changes.value) return emptyList()
        val newer = log.filter { it.first > seen }
        if (newer.size != changes.value - seen) return null
        return newer.map { it.second ?: return null }
    }

    override suspend fun onSessionEnded() {
        penalties = emptyList()
        options = emptyList()
        log = emptyList()
    }

    private companion object {
        const val KEPT = 20
    }
}
