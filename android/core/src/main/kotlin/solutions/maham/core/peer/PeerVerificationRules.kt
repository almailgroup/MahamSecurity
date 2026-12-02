package solutions.maham.core.peer

import java.time.LocalDate
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.serialization.Serializable
import solutions.maham.core.location.DevicePosition
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.PeerVerification
import solutions.maham.core.model.Permission
import solutions.maham.core.model.SiteOption
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionEndListener

/** The state of a peer verification, with the server's numbers. */
enum class PeerVerificationStatus(val value: Int) {
    PENDING(0),
    VERIFIED(1),
    FAILED(2),
    CLOSED(3);

    companion object {
        /** An unknown or missing number reads as pending, as in the Flutter app. */
        fun of(value: Int?): PeerVerificationStatus = entries.firstOrNull { it.value == value } ?: PENDING
    }
}

/** Why a peer verification failed. */
enum class PeerFailureReason(val value: Int) {
    DEADLINE(1),
    OUTSIDE_SITE(2),
    CHECKED_OUT(3);

    companion object {
        fun of(value: Int?): PeerFailureReason? = entries.firstOrNull { it.value == value }
    }
}

val PeerVerification.state: PeerVerificationStatus
    get() = PeerVerificationStatus.of(status)

val PeerVerification.reason: PeerFailureReason?
    get() = PeerFailureReason.of(failureReason)

/**
 * What the signed-in account may do with peer verifications. The company and a site
 * supervisor may do everything; a company role needs the permission of each action; a guard
 * only answers the checks assigned to them.
 */
data class PeerVerificationRights(
    val accountType: AccountType?,
    val canList: Boolean,
    val canAssign: Boolean,
    val canReassign: Boolean,
    val canClose: Boolean,
    val canViewPhoto: Boolean,
) {
    /** The company and its roles filter the list by site; a site supervisor sees only their sites. */
    val filtersBySite: Boolean
        get() = accountType == AccountType.COMPANY || accountType == AccountType.COMPANY_ROLE

    /**
     * "Close" on [row]: a pending or failed check, closed from the same side that assigned it,
     * as the server insists.
     */
    fun canClose(row: PeerVerification): Boolean =
        canClose &&
            (row.state == PeerVerificationStatus.PENDING || row.state == PeerVerificationStatus.FAILED) &&
            sameSideMayClose(accountType?.value, row.assignedBy?.userType)

    /** "Assign again" is offered for a failed check only; the server would also take a pending one. */
    fun canReassign(row: PeerVerification): Boolean = canReassign && row.state == PeerVerificationStatus.FAILED

    companion object {
        fun of(access: Access): PeerVerificationRights {
            val type = access.accountType
            fun allows(permission: Permission) = when (type) {
                AccountType.COMPANY, AccountType.SITE_SUPERVISOR -> true
                AccountType.COMPANY_ROLE -> access.allows(permission)
                else -> false
            }
            return PeerVerificationRights(
                accountType = type,
                canList = allows(Permission.PEER_VERIFICATION_LIST),
                canAssign = allows(Permission.PEER_VERIFICATION_ADD),
                canReassign = allows(Permission.PEER_VERIFICATION_UPDATE),
                canClose = allows(Permission.PEER_VERIFICATION_CLOSE),
                canViewPhoto = allows(Permission.PEER_VERIFICATION_VIEW),
            )
        }

        /** A guard sees the checks assigned to them instead of the list. */
        fun answersChecks(type: AccountType?): Boolean = type == AccountType.GUARD

        /**
         * A check assigned by the company or a role may be closed by the company or a role; one
         * assigned by a site supervisor only by a site supervisor.
         */
        fun sameSideMayClose(actorType: Int?, creatorType: Int?): Boolean {
            if (actorType == null || creatorType == null) return false
            val companySide = setOf(AccountType.COMPANY.value, AccountType.COMPANY_ROLE.value)
            return when (creatorType) {
                in companySide -> actorType in companySide
                AccountType.SITE_SUPERVISOR.value -> actorType == AccountType.SITE_SUPERVISOR.value
                AccountType.SITE_MANAGEMENT.value -> actorType == AccountType.SITE_MANAGEMENT.value
                else -> false
            }
        }
    }
}

/**
 * The filter of the peer verification list.
 *
 * @property site for the company and its roles only.
 */
data class PeerVerificationFilter(
    val status: PeerVerificationStatus? = null,
    val site: SiteOption? = null,
    val fromDate: LocalDate? = null,
    val toDate: LocalDate? = null,
) {
    val isApplied: Boolean
        get() = status != null || !site?.id.isNullOrEmpty() || fromDate != null || toDate != null

    fun withFromDate(date: LocalDate?): PeerVerificationFilter =
        copy(fromDate = date, toDate = toDate?.takeUnless { date != null && it.isBefore(date) })

    fun withToDate(date: LocalDate?): PeerVerificationFilter =
        copy(toDate = date, fromDate = fromDate?.takeUnless { date != null && it.isAfter(date) })

    companion object {
        /** The first day offered: the first of January two years back, as the Flutter filter offers. */
        fun earliestDay(today: LocalDate): LocalDate = LocalDate.of(today.year - 2, 1, 1)
    }
}

/** What the peer verification list asks for. [search] is sent as typed, trimmed. */
data class PeerVerificationQuery(val search: String? = null, val filter: PeerVerificationFilter = PeerVerificationFilter())

/** Why the assign form cannot be sent yet, in the order the Flutter form checks. */
enum class PeerAssignProblem { DEADLINE_RANGE, NO_EMPLOYEE, NO_COLLEAGUES }

/** The checks of the assign form, the same on the server. */
object PeerAssignRules {
    const val DEFAULT_DEADLINE_MINUTES = 30
    const val MIN_DEADLINE_MINUTES = 5
    const val MAX_DEADLINE_MINUTES = 240
    const val MAX_COLLEAGUES = 20

    /** The deadline typed into the form, or null when it is not a whole number from 5 to 240. */
    fun deadlineMinutes(text: String): Int? =
        text.trim().toIntOrNull()?.takeIf { it in MIN_DEADLINE_MINUTES..MAX_DEADLINE_MINUTES }

    /**
     * The first reason the form cannot be sent, or null.
     *
     * @param isReassign assigning a failed check again: the guard and the site are the check's.
     */
    fun problem(isReassign: Boolean, siteId: String?, guardId: String?, deadline: String, colleagues: Int): PeerAssignProblem? = when {
        deadlineMinutes(deadline) == null -> PeerAssignProblem.DEADLINE_RANGE
        !isReassign && (siteId.isNullOrEmpty() || guardId.isNullOrEmpty()) -> PeerAssignProblem.NO_EMPLOYEE
        colleagues == 0 -> PeerAssignProblem.NO_COLLEAGUES
        else -> null
    }
}

/** The limit of the note a colleague submits and of the note a reviewer closes a check with. */
object PeerNoteRules {
    const val MAX_LENGTH = 500
}

/** The body of `POST peer-verifications`. */
@Serializable
data class PeerAssignBody(val siteId: String, val guardId: String, val colleagueIds: List<String>, val deadlineMinutes: Int)

/** The body of `POST peer-verifications/<id>/reassign`. */
@Serializable
data class PeerReassignBody(val colleagueIds: List<String>, val deadlineMinutes: Int)

/** The body of `POST peer-verifications/<id>/close`; an empty note is left out. */
@Serializable
data class PeerCloseBody(val reviewNote: String? = null)

/**
 * The body of `POST peer-verifications/submit`.
 *
 * @property photo the storage key of the photo, under `peer-verification/<id>/`.
 * @property coordinates the longitude first, then the latitude, as GeoJSON has it.
 */
@Serializable
data class PeerSubmitBody(
    val peerVerificationId: String,
    val photo: String? = null,
    val note: String? = null,
    val coordinates: List<Double>,
) {
    companion object {
        fun of(peerVerificationId: String, photoKey: String?, note: String, position: DevicePosition) = PeerSubmitBody(
            peerVerificationId = peerVerificationId,
            photo = photoKey?.ifEmpty { null },
            note = note.trim().ifEmpty { null },
            coordinates = listOf(position.longitude, position.latitude),
        )
    }
}

/** The folder a colleague's photo is uploaded to; the server accepts no other. */
fun peerVerificationPhotoFolder(peerVerificationId: String): String = "peer-verification/$peerVerificationId"

/**
 * The checks the lists last showed, so that the details, the capture screen and the assign
 * form start from the same row, as the Flutter screens receive the row itself. A change made
 * on any of them is counted in [version], so that the lists behind load again. Cleared when the
 * session ends.
 */
class PeerVerificationRecords : SessionEndListener {

    @Volatile
    private var rows: List<PeerVerification> = emptyList()

    private val changes = MutableStateFlow(0)

    /** Raised by one after every assigned, closed or answered check. */
    val version: StateFlow<Int> = changes.asStateFlow()

    fun remember(row: PeerVerification) {
        val id = row.id ?: return
        rows = listOf(row) + rows.filterNot { it.id == id }.take(KEPT - 1)
    }

    fun row(id: String): PeerVerification? = rows.firstOrNull { it.id == id }

    fun markChanged() = changes.update { it + 1 }

    override suspend fun onSessionEnded() {
        rows = emptyList()
    }

    private companion object {
        const val KEPT = 20
    }
}
