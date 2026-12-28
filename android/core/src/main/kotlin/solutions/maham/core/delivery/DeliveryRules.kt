package solutions.maham.core.delivery

import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import kotlin.time.Instant
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Delivery
import solutions.maham.core.model.DeliveryActivity
import solutions.maham.core.model.DeliveryType
import solutions.maham.core.model.Permission
import solutions.maham.core.model.SiteOption
import solutions.maham.core.session.Access
import solutions.maham.core.session.AccessRule
import solutions.maham.core.session.SessionEndListener
import solutions.maham.core.settings.AppLanguage
import solutions.maham.core.task.LocalFile

/** Where a delivery started: reported by a guard at the gate, or announced by the site. */
enum class DeliveryOrigin(val value: Int) {
    WALK_IN(1),
    EXPECTED(2);

    companion object {
        fun of(value: Int?): DeliveryOrigin? = entries.firstOrNull { it.value == value }
    }
}

/** The steps of a delivery, in order. */
enum class DeliveryStatus(val value: Int) {
    WAITING_FOR_GUARD(1),
    EXPECTED(2),
    RECEIVED(3),
    APPROVED(4),
    COMPLETED(5);

    companion object {
        fun of(value: Int?): DeliveryStatus? = entries.firstOrNull { it.value == value }
    }
}

/** What a step of the history did. */
enum class DeliveryAction(val value: Int) {
    CREATED(1),
    ACCEPTED(2),
    REMINDED(3),
    RECEIVED(4),
    APPROVED(5),
    COMPLETED(6),
    ASSIGNED(7);

    companion object {
        fun of(value: Int?): DeliveryAction? = entries.firstOrNull { it.value == value }
    }
}

/** The three forms that create or advance a delivery with proof. */
enum class DeliveryProofMode {
    /** A guard reports a parcel that has arrived ("Report delivery"). */
    REPORT_RECEIVED,

    /** The site announces a parcel ("Expect delivery"), with the time it is due. */
    EXPECT,

    /** The assigned guard marks an expected parcel as received. */
    MARK_RECEIVED;

    val needsType: Boolean
        get() = this != MARK_RECEIVED

    val needsSchedule: Boolean
        get() = this == EXPECT
}

/**
 * What the delivery screens let the signed-in account do, as the Flutter screens decide it.
 * The company, its roles and a site supervisor only read.
 *
 * @property canView a company role needs `delivery_list`.
 * @property canOpenDetails a company role needs `delivery_view`.
 * @property createMode what the create button does: a guard reports a parcel, the site
 *   expects one; null for everybody else.
 * @property showsSiteFilter for the company, its roles and a site supervisor.
 * @property showsSiteOnCard everybody but the site itself.
 */
data class DeliveryRights(
    val canView: Boolean,
    val canOpenDetails: Boolean,
    val createMode: DeliveryProofMode?,
    val showsSiteFilter: Boolean,
    val showsSiteOnCard: Boolean,
) {
    companion object {
        fun of(access: Access): DeliveryRights {
            val type = access.accountType
            return DeliveryRights(
                canView = access.allows(Permission.DELIVERY_LIST),
                canOpenDetails = access.allows(Permission.DELIVERY_VIEW),
                createMode = when (type) {
                    AccountType.GUARD -> DeliveryProofMode.REPORT_RECEIVED
                    AccountType.SITE_MANAGEMENT -> DeliveryProofMode.EXPECT
                    else -> null
                },
                showsSiteFilter = type == AccountType.COMPANY || type == AccountType.COMPANY_ROLE || type == AccountType.SITE_SUPERVISOR,
                showsSiteOnCard = type != AccountType.SITE_MANAGEMENT,
            )
        }
    }
}

/**
 * What the delivery types screen lets a company role do, as the server allows it. The server
 * lists the types for `delivery_type_list`, `delivery_type_add` or `delivery_list`; the screen
 * opens for the first two, so a role that may only add types reaches its Add button, while
 * `delivery_list` reads them for the delivery list's filter alone.
 *
 * @property canView the screen opens and lists the types ([VIEW]).
 * @property canAdd `delivery_type_add`.
 * @property canUpdate renaming and switching a type on or off: `delivery_type_update`.
 */
data class DeliveryTypeRights(val canView: Boolean, val canAdd: Boolean, val canUpdate: Boolean) {
    companion object {
        val VIEW = AccessRule(permissions = listOf(Permission.DELIVERY_TYPE_LIST, Permission.DELIVERY_TYPE_ADD), needsAll = false)

        fun of(access: Access) = DeliveryTypeRights(
            canView = access.allows(VIEW),
            canAdd = access.allows(Permission.DELIVERY_TYPE_ADD),
            canUpdate = access.allows(Permission.DELIVERY_TYPE_UPDATE),
        )
    }
}

/**
 * The steps the signed-in account can take on one delivery now, and the notes the details
 * screen shows, as the Flutter details screen decides them. The server checks again.
 */
data class DeliverySteps(
    val canAccept: Boolean = false,
    val canReceive: Boolean = false,
    val canTransfer: Boolean = false,
    val canApprove: Boolean = false,
    val canComplete: Boolean = false,
    val showsClientNote: Boolean = false,
    val showsViewOnlyNote: Boolean = false,
) {
    val hasAny: Boolean
        get() = canAccept || canReceive || canTransfer || canApprove || canComplete

    companion object {
        fun of(type: AccountType?, userId: String?, delivery: Delivery): DeliverySteps {
            val status = DeliveryStatus.of(delivery.status)
            val isGuard = type == AccountType.GUARD
            val isClient = type == AccountType.SITE_MANAGEMENT
            val readsOnly = type == AccountType.COMPANY || type == AccountType.COMPANY_ROLE || type == AccountType.SITE_SUPERVISOR
            val assignedToMe = isGuard && userId != null && delivery.guard?.id == userId
            val canReceive = assignedToMe && status == DeliveryStatus.EXPECTED
            return DeliverySteps(
                canAccept = isGuard && status == DeliveryStatus.WAITING_FOR_GUARD,
                canReceive = canReceive,
                // The server allows it only once the guard's shift has ended and says so otherwise.
                canTransfer = canReceive,
                canApprove = isClient && status == DeliveryStatus.RECEIVED,
                canComplete = isClient && (status == DeliveryStatus.RECEIVED || status == DeliveryStatus.APPROVED),
                showsClientNote = isGuard && (status == DeliveryStatus.RECEIVED || status == DeliveryStatus.APPROVED),
                showsViewOnlyNote = readsOnly && status != DeliveryStatus.COMPLETED,
            )
        }
    }
}

/** The history of a delivery as the details screen lists it: oldest first. */
object DeliveryHistory {

    fun ordered(activities: List<DeliveryActivity>): List<DeliveryActivity> =
        activities.sortedBy { it.createdAt ?: Instant.fromEpochMilliseconds(0) }

    /** The creation step repeats the delivery's own comment, which the screen shows above. */
    fun hidesComment(activity: DeliveryActivity, delivery: Delivery): Boolean =
        activity.action == DeliveryAction.CREATED.value && activity.comment.trim() == delivery.comment.trim()
}

/**
 * The filter of the delivery list. The days narrow the creation day on the company's clock.
 *
 * @property site offered to the company, its roles and a site supervisor only.
 */
data class DeliveryFilter(
    val status: DeliveryStatus? = null,
    val type: DeliveryType? = null,
    val site: SiteOption? = null,
    val fromDate: LocalDate? = null,
    val toDate: LocalDate? = null,
) {
    val isApplied: Boolean
        get() = status != null || type != null || site != null || fromDate != null || toDate != null

    fun withFromDate(date: LocalDate?): DeliveryFilter =
        copy(fromDate = date, toDate = toDate?.takeUnless { date != null && it.isBefore(date) })

    fun withToDate(date: LocalDate?): DeliveryFilter =
        copy(toDate = date, fromDate = fromDate?.takeUnless { date != null && it.isAfter(date) })

    companion object {
        /** The filter offers days from five years back to two years ahead, as the Flutter sheet. */
        const val YEARS_BACK = 5L
        const val YEARS_AHEAD = 2L
    }
}

/** What the delivery list asks for; the search matches the comment. */
data class DeliveryListQuery(val search: String? = null, val filter: DeliveryFilter = DeliveryFilter())

/** Why a delivery form cannot be sent yet, in the order the Flutter form checks. */
enum class DeliveryProofError {
    TYPE_REQUIRED,
    COMMENT_REQUIRED,
    ATTACHMENT_REQUIRED,
    DATE_REQUIRED,
    TIME_REQUIRED,
    EXPECTED_PAST,
}

/**
 * What a delivery form holds: the type, the comment, the proof and, when expecting one, the
 * day and time the parcel is due on the company's clock.
 */
data class DeliveryProofDraft(
    val mode: DeliveryProofMode,
    val type: DeliveryType? = null,
    val comment: String = "",
    val files: List<LocalFile> = emptyList(),
    val expectedDate: LocalDate? = null,
    val expectedTime: LocalTime? = null,
) {
    /** The moment the parcel is due, or null while the day or the time is missing. */
    fun expectedAt(zone: ZoneId): Instant? {
        val date = expectedDate ?: return null
        val time = expectedTime ?: return null
        return Instant.fromEpochMilliseconds(date.atTime(time).atZone(zone).toInstant().toEpochMilli())
    }

    /** The first reason the form cannot be sent, as of [now]; null when it can. */
    fun error(now: Instant, zone: ZoneId): DeliveryProofError? = when {
        mode.needsType && type == null -> DeliveryProofError.TYPE_REQUIRED
        comment.trim().isEmpty() -> DeliveryProofError.COMMENT_REQUIRED
        files.isEmpty() -> DeliveryProofError.ATTACHMENT_REQUIRED
        mode.needsSchedule && expectedDate == null -> DeliveryProofError.DATE_REQUIRED
        mode.needsSchedule && expectedTime == null -> DeliveryProofError.TIME_REQUIRED
        mode.needsSchedule && expectedAt(zone)?.let { it > now } != true -> DeliveryProofError.EXPECTED_PAST
        else -> null
    }

    companion object {
        /** The comment of a delivery and of every step is at most this long. */
        const val COMMENT_MAX = 2000

        const val MAX_FILES = 5
    }
}

/** Why a name of a delivery type is refused. */
enum class DeliveryTypeNameError { REQUIRED, TOO_SHORT, TOO_LONG, FORMAT }

/** The rules of the four names of a delivery type, as the Flutter sheet checks them. */
object DeliveryTypeNames {

    const val MIN_LENGTH = 2
    const val MAX_LENGTH = 50

    fun check(value: String): DeliveryTypeNameError? {
        val trimmed = value.trim()
        return when {
            trimmed.isEmpty() -> DeliveryTypeNameError.REQUIRED
            trimmed.length < MIN_LENGTH -> DeliveryTypeNameError.TOO_SHORT
            trimmed.length > MAX_LENGTH -> DeliveryTypeNameError.TOO_LONG
            !matchesPattern(trimmed) -> DeliveryTypeNameError.FORMAT
            else -> null
        }
    }

    /** The first language, in tab order, whose name is refused. */
    fun firstInvalid(names: Map<AppLanguage, String>): AppLanguage? =
        AppLanguage.entries.firstOrNull { check(names[it].orEmpty()) != null }

    /** The body's `title`: every language, trimmed. */
    fun title(names: Map<AppLanguage, String>): Map<String, String> =
        AppLanguage.entries.associate { it.code to names[it].orEmpty().trim() }

    // `^(?=.*\p{L})[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N} ._-]*$`, written out so the JVM and Dart agree.
    private fun matchesPattern(value: String): Boolean {
        val codePoints = value.codePoints().toArray()
        if (codePoints.isEmpty() || codePoints.none(Character::isLetter)) return false
        if (!isWordCharacter(codePoints.first())) return false
        return codePoints.drop(1).all { isWordCharacter(it) || it == ' '.code || it == '.'.code || it == '_'.code || it == '-'.code }
    }

    private fun isWordCharacter(codePoint: Int): Boolean {
        if (Character.isLetter(codePoint)) return true
        return when (Character.getType(codePoint).toByte()) {
            Character.NON_SPACING_MARK, Character.ENCLOSING_MARK, Character.COMBINING_SPACING_MARK,
            Character.DECIMAL_DIGIT_NUMBER, Character.LETTER_NUMBER, Character.OTHER_NUMBER,
            -> true
            else -> false
        }
    }
}

/** The status filter of the delivery types: everything, or on or off ones. */
enum class DeliveryTypeStatusFilter(val isActive: Int?) {
    ALL(null),
    ACTIVE(DeliveryType.ACTIVE),
    INACTIVE(DeliveryType.INACTIVE),
}

/**
 * The deliveries the list handed to the details screen, so that it shows at once while it is
 * read again; and a counter the list follows to load again after a step was taken.
 */
class DeliveryRecords : SessionEndListener {

    @Volatile
    private var rows: List<Delivery> = emptyList()

    private val changes = MutableStateFlow(0)

    val version: StateFlow<Int> = changes.asStateFlow()

    fun remember(delivery: Delivery) {
        rows = listOf(delivery) + rows.filterNot { it.id == delivery.id }.take(KEPT - 1)
    }

    fun delivery(id: String): Delivery? = rows.firstOrNull { it.id == id }

    fun markChanged() = changes.update { it + 1 }

    override suspend fun onSessionEnded() {
        rows = emptyList()
    }

    private companion object {
        const val KEPT = 20
    }
}
