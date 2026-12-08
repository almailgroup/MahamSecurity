package solutions.maham.core.attendance

import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.serialization.Serializable
import solutions.maham.core.dashboard.PendingCounts
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.ApprovalHistoryEntry
import solutions.maham.core.model.AttendanceApproval
import solutions.maham.core.model.ManualEntryRequest
import solutions.maham.core.model.Permission
import solutions.maham.core.repository.Workforce
import solutions.maham.core.selfie.ApprovalActionLabel
import solutions.maham.core.selfie.ApprovalActionLabels
import solutions.maham.core.selfie.ApprovalStep
import solutions.maham.core.selfie.DayFinalOwnership
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionEndListener
import solutions.maham.core.time.at

/*
 * Late check-in and early check-out approvals, and manual entries of a past day: what each
 * account may do with them, what is sent, and how they read. The Flutter screens are under
 * `profile/options/attendance_approval` and `profile/options/manual_entry`; where the backend
 * refuses what Flutter sends, the backend is followed, as on iOS.
 */

/** What an approval request is about. */
enum class AttendanceApprovalType(val value: Int) {
    LATE_CHECK_IN(1),
    EARLY_CHECK_OUT(2);

    companion object {
        fun of(value: Int?): AttendanceApprovalType? = entries.firstOrNull { it.value == value }
    }
}

/** What the company's rejection of a late check-in or an early check-out does to the day. */
enum class AttendanceRejectionAction(val value: Int) {
    FULL_DAY_ABSENT(1),
    HALF_DAY_LEAVE(2),
    PENALTY(3);

    companion object {
        fun of(value: Int?): AttendanceRejectionAction? = entries.firstOrNull { it.value == value }
    }
}

/** What a manual entry does to the day. A request without one enters check-in and check-out times only. */
enum class ManualEntryAction(val value: Int) {
    PENALTY(1),
    HALF_DAY(2),
    ABSENT(3),

    /** A site supervisor asked to delete a visit. */
    DELETE_ATTENDANCE(4),

    /** A site supervisor changed a visit's times. */
    EDIT_ATTENDANCE(5);

    companion object {
        /** The actions the company applies, and a site supervisor asks for, on the day. */
        val DAY_ACTIONS: List<ManualEntryAction> = listOf(PENALTY, HALF_DAY, ABSENT)

        fun of(value: Int?): ManualEntryAction? = entries.firstOrNull { it.value == value }
    }
}

/** Where a manual entry request stands. */
enum class ManualEntryStatus(val value: Int) {
    PENDING(1),

    /** The company approved it and it was applied to the day. */
    APPLIED(2),
    REJECTED(3),

    /** The site supervisor withdrew it. */
    CANCELLED(4),

    /** A newer request of the same day replaced it. */
    SUPERSEDED(5),
    REVOKED(6);

    companion object {
        fun of(value: Int?): ManualEntryStatus? = entries.firstOrNull { it.value == value }
    }
}

/** Why a reason is refused. */
enum class RequestReasonProblem { EMPTY, TOO_SHORT }

/** Why a penalty amount is refused. */
enum class RequestAmountProblem { EMPTY, INVALID }

/** The checks shared by the approval and manual entry forms. */
object AttendanceRequestRules {

    /** The server's limits on a rejection reason and on a manual entry's reason. */
    const val MIN_REASON = 2
    const val MAX_REASON = 500

    fun reasonProblem(text: String): RequestReasonProblem? {
        val trimmed = text.trim()
        return when {
            trimmed.isEmpty() -> RequestReasonProblem.EMPTY
            trimmed.length < MIN_REASON -> RequestReasonProblem.TOO_SHORT
            else -> null
        }
    }

    /** An amount above zero; the server refuses zero and below. */
    fun parseAmount(text: String): Double? = text.trim().toDoubleOrNull()?.takeIf { it.isFinite() && it > 0 }

    fun amountProblem(text: String): RequestAmountProblem? = when {
        text.isBlank() -> RequestAmountProblem.EMPTY
        parseAmount(text) == null -> RequestAmountProblem.INVALID
        else -> null
    }

    /** Lets only digits and points be typed into an amount. */
    fun acceptsAmountInput(text: String): Boolean = text.all { it in '0'..'9' || it == '.' }

    /** An amount as the Flutter app prints a number: whole numbers without decimals. */
    fun formatAmount(amount: Double): String = ApprovalActionLabels.formatAmount(amount)

    /** "1h 20m", "45m", "2h", "0m". */
    fun duration(minutes: Int?): String {
        val total = minutes ?: 0
        if (total <= 0) return "0m"
        val hours = total / MINUTES_PER_HOUR
        val rest = total % MINUTES_PER_HOUR
        return when {
            hours == 0 -> "${rest}m"
            rest == 0 -> "${hours}h"
            else -> "${hours}h ${rest}m"
        }
    }

    /** "08:00 - 16:00", or the one time there is. */
    fun sessionTimes(checkIn: String?, checkOut: String?): String? {
        val start = checkIn?.trim()?.ifEmpty { null }
        val end = checkOut?.trim()?.ifEmpty { null }
        return when {
            start != null && end != null -> "$start - $end"
            else -> start ?: end
        }
    }

    private const val MINUTES_PER_HOUR = 60
}

// Approval requests

/**
 * The filter of the approval list. Days are the days the requests were raised on.
 *
 * @property siteStatus the site supervisor's step; [companyStatus] the company's.
 */
data class AttendanceApprovalFilter(
    val type: AttendanceApprovalType? = null,
    val siteStatus: ApprovalStep? = null,
    val companyStatus: ApprovalStep? = null,
    val fromDate: LocalDate? = null,
    val toDate: LocalDate? = null,
) {
    val isApplied: Boolean
        get() = type != null || siteStatus != null || companyStatus != null || fromDate != null || toDate != null

    fun withFromDate(date: LocalDate?): AttendanceApprovalFilter =
        copy(fromDate = date, toDate = toDate?.takeUnless { date != null && it.isBefore(date) })

    fun withToDate(date: LocalDate?): AttendanceApprovalFilter =
        copy(toDate = date, fromDate = fromDate?.takeUnless { date != null && it.isAfter(date) })

    /** The viewer's own step: the site's for a site supervisor, the company's for everybody else. */
    fun ownStatus(isSiteSide: Boolean): ApprovalStep? = if (isSiteSide) siteStatus else companyStatus

    companion object {
        /** What waits for the viewer: the viewer's own step still pending, as the dashboard counts it. */
        fun pendingFor(isSiteSide: Boolean): AttendanceApprovalFilter =
            if (isSiteSide) AttendanceApprovalFilter(siteStatus = ApprovalStep.PENDING) else AttendanceApprovalFilter(companyStatus = ApprovalStep.PENDING)
    }
}

/** The first day the request filters offer: the first of January two years back. */
fun earliestRequestDay(today: LocalDate): LocalDate = LocalDate.of(today.year - 2, 1, 1)

/**
 * What the approval list asks for.
 *
 * @property workforce whose requests; null for an account without the two tabs.
 * @property isSiteSide a site supervisor's list, where `status` is the site's step.
 * @property statuses several of the viewer's own step at once, which replace the filter's
 *   when there are any: the payroll month lists the company's pending and rejected requests.
 */
data class AttendanceApprovalQuery(
    val workforce: Workforce? = null,
    val search: String? = null,
    val filter: AttendanceApprovalFilter = AttendanceApprovalFilter(),
    val isSiteSide: Boolean = false,
    val statuses: List<ApprovalStep> = emptyList(),
) {
    /** The query parameters besides the page, by the server's names. */
    fun parameters(): Map<String, String> = buildMap {
        workforce?.let { put("assigneeUserType", it.accountType.value.toString()) }
        search?.trim()?.ifEmpty { null }?.let { put("search", it) }
        filter.type?.let { put("type", it.value.toString()) }
        val (status, otherName, other) = if (isSiteSide) {
            Triple(filter.siteStatus, "companyStatus", filter.companyStatus)
        } else {
            Triple(filter.companyStatus, "siteStatus", filter.siteStatus)
        }
        if (statuses.isEmpty()) status?.let { put("status", it.value.toString()) } else put("status", statuses.joinToString(",") { it.value.toString() })
        other?.let { put(otherName, it.value.toString()) }
        filter.fromDate?.let { put("fromDate", it.toString()) }
        filter.toDate?.let { put("toDate", it.toString()) }
    }
}

/** The body that names an approval request: an approval. */
@Serializable
data class ApprovalRequestBody(val approvalRequestId: String)

/**
 * The body of a rejection. A penalty's option and amount are sent with a penalty only.
 */
@Serializable
data class ApprovalRejectBody(
    val approvalRequestId: String,
    val rejectionReason: String,
    val rejectionActionType: Int,
    val penaltyOptionId: String? = null,
    val penaltyAmount: Double? = null,
) {
    companion object {
        fun of(requestId: String, action: AttendanceRejectionAction, reason: String, penaltyOptionId: String?, penaltyAmount: Double?) =
            ApprovalRejectBody(
                approvalRequestId = requestId,
                rejectionReason = reason.trim(),
                rejectionActionType = action.value,
                penaltyOptionId = penaltyOptionId?.trim()?.ifEmpty { null }.takeIf { action == AttendanceRejectionAction.PENALTY },
                penaltyAmount = penaltyAmount.takeIf { action == AttendanceRejectionAction.PENALTY },
            )
    }
}

/** The body of a revoke of a day's final rejection. */
@Serializable
data class ApprovalRevokeBody(val approvalRequestId: String, val revokeReason: String, val attendanceAction: String)

/**
 * What the signed-in account may do with approval requests.
 *
 * @property canView the company and site supervisors; staff need `attendance_approval_list`.
 * @property canAnswer the company and site supervisors; staff need `attendance_approval_add`.
 * @property canRevoke the company; staff need `penalty_review`. Site supervisors never.
 */
data class AttendanceApprovalRights(
    val accountType: AccountType?,
    val canView: Boolean,
    val canAnswer: Boolean,
    val canRevoke: Boolean,
) {
    /** Employees and site supervisors, in two tabs. */
    val showsWorkforceTabs: Boolean
        get() = accountType == AccountType.COMPANY || accountType == AccountType.COMPANY_ROLE || accountType == AccountType.SITE_SUPERVISOR

    /** A site supervisor answers the site's step; everybody else the company's. */
    val isSiteSide: Boolean
        get() = accountType == AccountType.SITE_SUPERVISOR

    /**
     * The site step's filter. The company does not see requests still pending at the site,
     * so it is not offered "Pending" there.
     */
    val siteStatusChoices: List<ApprovalStep>
        get() = if (isSiteSide) ApprovalStep.entries else listOf(ApprovalStep.APPROVED, ApprovalStep.REJECTED, ApprovalStep.ESCALATED)

    val companyStatusChoices: List<ApprovalStep>
        get() = listOf(ApprovalStep.PENDING, ApprovalStep.APPROVED, ApprovalStep.REJECTED)

    fun canAnswer(approval: AttendanceApproval): Boolean = canAnswer && AttendanceApprovalRules.isOpen(approval, accountType)

    fun canRevoke(approval: AttendanceApproval): Boolean = canRevoke && AttendanceApprovalRules.mayRevokeDayFinal(approval)

    companion object {
        fun of(access: Access): AttendanceApprovalRights {
            val type = access.accountType
            val owner = type == AccountType.COMPANY || type == AccountType.SITE_SUPERVISOR
            val role = type == AccountType.COMPANY_ROLE
            return AttendanceApprovalRights(
                accountType = type,
                canView = owner || (role && access.allows(Permission.ATTENDANCE_APPROVAL_LIST)),
                canAnswer = owner || (role && access.allows(Permission.ATTENDANCE_APPROVAL_ADD)),
                canRevoke = type == AccountType.COMPANY || (role && access.allows(Permission.PENALTY_REVIEW)),
            )
        }
    }
}

object AttendanceApprovalRules {

    private fun isPending(status: Int?): Boolean = status == null || status == ApprovalStep.PENDING.value

    /**
     * Whether it is [accountType]'s turn: a site supervisor's while both steps wait, the
     * company's while its own step waits and the site has answered or passed the request on.
     * The server refuses the company with `Site_approval_required` before that, so a request
     * still waiting for the site is read-only there.
     */
    fun isOpen(approval: AttendanceApproval, accountType: AccountType?): Boolean = when (accountType) {
        AccountType.SITE_SUPERVISOR -> isPending(approval.siteStatus) && isPending(approval.companyStatus)
        AccountType.COMPANY, AccountType.COMPANY_ROLE -> isPending(approval.companyStatus) && siteHasAnswered(approval.siteStatus)
        else -> false
    }

    /** The site steps the company may act after (`isAttendanceCompanyVisibleSiteStatus`). */
    private fun siteHasAnswered(status: Int?): Boolean =
        status == ApprovalStep.APPROVED.value || status == ApprovalStep.REJECTED.value || status == ApprovalStep.ESCALATED.value

    private fun isRevocableAction(action: Int?): Boolean = AttendanceRejectionAction.of(action) != null

    /** A rejection that decides the day and was not revoked yet. */
    fun mayRevokeDayFinal(approval: AttendanceApproval): Boolean =
        approval.penaltyRevoked != true &&
            approval.isDayFinalAttendanceAction == true &&
            approval.companyStatus == ApprovalStep.REJECTED.value &&
            isRevocableAction(approval.rejectionActionType)

    fun ownership(approval: AttendanceApproval): DayFinalOwnership? {
        if (approval.isDayFinalAttendanceAction == true) return DayFinalOwnership.CURRENT
        if (approval.companyStatus != ApprovalStep.REJECTED.value || !isRevocableAction(approval.rejectionActionType)) return null
        return if (approval.penaltyRevoked == true) DayFinalOwnership.REVOKED else DayFinalOwnership.REPLACED
    }
}

// Manual entry requests

/** The filter of the manual entry list. Days are the days the requests are for. */
data class ManualEntryFilter(
    val status: ManualEntryStatus? = null,
    val fromDate: LocalDate? = null,
    val toDate: LocalDate? = null,
) {
    val isApplied: Boolean
        get() = status != null || fromDate != null || toDate != null

    fun withFromDate(date: LocalDate?): ManualEntryFilter =
        copy(fromDate = date, toDate = toDate?.takeUnless { date != null && it.isBefore(date) })

    fun withToDate(date: LocalDate?): ManualEntryFilter =
        copy(toDate = date, fromDate = fromDate?.takeUnless { date != null && it.isAfter(date) })

    companion object {
        /** The statuses the filter offers; a replaced request is found under the one that replaced it. */
        val STATUS_CHOICES: List<ManualEntryStatus> = listOf(
            ManualEntryStatus.PENDING,
            ManualEntryStatus.APPLIED,
            ManualEntryStatus.REJECTED,
            ManualEntryStatus.CANCELLED,
            ManualEntryStatus.REVOKED,
        )
    }
}

/**
 * What the manual entry list asks for.
 *
 * @property workforce whose requests; null for an account without the two tabs.
 * @property statuses several statuses at once, which replace the filter's when there are any.
 * @property hasPenalty only the requests that act on the day's attendance or pay, as the
 *   payroll month asks for.
 */
data class ManualEntryQuery(
    val workforce: Workforce? = null,
    val search: String? = null,
    val filter: ManualEntryFilter = ManualEntryFilter(),
    val statuses: List<ManualEntryStatus> = emptyList(),
    val hasPenalty: Boolean = false,
) {
    fun parameters(): Map<String, String> = buildMap {
        workforce?.let { put("assigneeUserType", it.accountType.value.toString()) }
        search?.trim()?.ifEmpty { null }?.let { put("search", it) }
        if (statuses.isEmpty()) filter.status?.let { put("status", it.value.toString()) } else put("status", statuses.joinToString(",") { it.value.toString() })
        filter.fromDate?.let { put("fromDate", it.toString()) }
        filter.toDate?.let { put("toDate", it.toString()) }
        if (hasPenalty) put("hasPenalty", "true")
    }
}

/** The body that names a manual entry request: a withdrawal. */
@Serializable
data class ManualRequestBody(val requestId: String)

@Serializable
data class ManualRejectBody(val requestId: String, val rejectionReason: String)

@Serializable
data class ManualRevokeBody(val requestId: String, val revokeReason: String, val attendanceAction: String)

/**
 * The company's approval of a manual entry. What is left out the server takes from the
 * request: an empty approval applies it as asked, which is the only way a delete or an edit
 * request is approved, and times without an action correct a request for times alone.
 */
@Serializable
data class ManualApproveBody(
    val requestId: String,
    val appliedActionType: Int? = null,
    val appliedCheckInTime: String? = null,
    val appliedCheckOutTime: String? = null,
    val appliedPenaltyAmount: Double? = null,
) {
    companion object {
        fun of(requestId: String, action: ManualEntryAction?, checkIn: String?, checkOut: String?, penaltyAmount: Double?): ManualApproveBody {
            val withTimes = action != ManualEntryAction.ABSENT
            return ManualApproveBody(
                requestId = requestId,
                appliedActionType = action?.value,
                appliedCheckInTime = checkIn?.trim()?.ifEmpty { null }.takeIf { withTimes },
                appliedCheckOutTime = checkOut?.trim()?.ifEmpty { null }.takeIf { withTimes },
                appliedPenaltyAmount = penaltyAmount.takeIf { action == ManualEntryAction.PENALTY },
            )
        }
    }
}

/**
 * What the signed-in account may do with manual entry requests.
 *
 * @property canView the company and site supervisors; staff need `manual_entry_list`.
 * @property canAnswer approve and reject: the company; staff need `manual_entry_add`.
 * @property canCancel withdraw a pending request: site supervisors only.
 * @property canRevoke the company; staff need `penalty_review`.
 */
data class ManualEntryRights(
    val accountType: AccountType?,
    val canView: Boolean,
    val canAnswer: Boolean,
    val canCancel: Boolean,
    val canRevoke: Boolean,
) {
    val showsWorkforceTabs: Boolean
        get() = accountType == AccountType.COMPANY || accountType == AccountType.COMPANY_ROLE || accountType == AccountType.SITE_SUPERVISOR

    /** The company's side sees the site of each request; a site supervisor knows their own. */
    val showsSite: Boolean
        get() = accountType == AccountType.COMPANY || accountType == AccountType.COMPANY_ROLE

    fun canAnswer(request: ManualEntryRequest): Boolean = canAnswer && ManualEntryRules.isPending(request)

    fun canCancel(request: ManualEntryRequest): Boolean = canCancel && ManualEntryRules.isPending(request)

    fun canRevoke(request: ManualEntryRequest): Boolean = canRevoke && ManualEntryRules.mayRevokeDayFinal(request)

    companion object {
        fun of(access: Access): ManualEntryRights {
            val type = access.accountType
            val company = type == AccountType.COMPANY
            val role = type == AccountType.COMPANY_ROLE
            val supervisor = type == AccountType.SITE_SUPERVISOR
            return ManualEntryRights(
                accountType = type,
                canView = company || supervisor || (role && access.allows(Permission.MANUAL_ENTRY_LIST)),
                canAnswer = company || (role && access.allows(Permission.MANUAL_ENTRY_ADD)),
                canCancel = supervisor,
                canRevoke = company || (role && access.allows(Permission.PENALTY_REVIEW)),
            )
        }
    }
}

/** The times a manual entry request is about. */
sealed interface ManualSession {
    data object None : ManualSession

    /** "08:00 - 16:00", or the one time there is. */
    data class Times(val text: String) : ManualSession

    /** The visit a deletion is about, which has no check-out. */
    data class WithoutCheckOut(val checkIn: String) : ManualSession
}

/** An action of the day with its penalty, for its wording. A null [action] is times alone. */
data class ManualActionText(val action: Int?, val penaltyAmount: Double?)

/**
 * What the site asked for against what the company applied, each with its own times, shown
 * when the company applied another action; and the reason the request gave.
 */
data class ManualEntryComparison(
    val siteAction: ManualActionText?,
    val siteTimes: String?,
    val companyAction: ManualActionText?,
    val companyTimes: String?,
    val reason: String?,
)

object ManualEntryRules {

    fun isPending(request: ManualEntryRequest): Boolean = request.status == ManualEntryStatus.PENDING.value

    private fun appliedAction(request: ManualEntryRequest): Int? = request.appliedActionType ?: request.actionType

    private fun isRevocableAction(action: Int?): Boolean = ManualEntryAction.of(action) in ManualEntryAction.DAY_ACTIONS

    /** An applied request that decides the day with one of the day's actions. */
    fun mayRevokeDayFinal(request: ManualEntryRequest): Boolean =
        request.isDayFinalAttendanceAction == true &&
            request.status == ManualEntryStatus.APPLIED.value &&
            isRevocableAction(appliedAction(request))

    fun ownership(request: ManualEntryRequest): DayFinalOwnership? {
        if (!isRevocableAction(appliedAction(request))) return null
        return when {
            request.isDayFinalAttendanceAction == true -> DayFinalOwnership.CURRENT
            request.status == ManualEntryStatus.REVOKED.value -> DayFinalOwnership.REVOKED
            request.status == ManualEntryStatus.SUPERSEDED.value -> DayFinalOwnership.REPLACED
            else -> null
        }
    }

    /** The company applied another action than the site asked for; a request without one counts as a change of times. */
    fun hasDifferentCompanyAction(request: ManualEntryRequest): Boolean {
        if (request.status != ManualEntryStatus.APPLIED.value) return false
        val applied = request.appliedActionType ?: return false
        return applied != (request.actionType ?: ManualEntryAction.EDIT_ATTENDANCE.value)
    }

    /** The applied action once the company applied one, else the requested one. */
    fun effectiveAction(request: ManualEntryRequest): Int? {
        if (request.status == ManualEntryStatus.APPLIED.value && request.appliedActionType != null) return request.appliedActionType
        return request.actionType ?: request.appliedActionType
    }

    fun effectivePenalty(request: ManualEntryRequest): Double? {
        if (request.status == ManualEntryStatus.APPLIED.value && request.appliedActionType != null) return request.appliedPenaltyAmount
        return request.penaltyAmount ?: request.appliedPenaltyAmount
    }

    /** The visit a deletion is about, or the times asked for; nothing for an absence. */
    fun session(request: ManualEntryRequest, zone: ZoneId): ManualSession {
        val action = request.actionType ?: request.appliedActionType
        if (action == ManualEntryAction.DELETE_ATTENDANCE.value) {
            val checkIn = request.targetAttendance?.checkIn ?: return ManualSession.None
            val clock = DateTimeFormatter.ofPattern("HH:mm", Locale.ROOT)
            val start = checkIn.at(zone).format(clock)
            val checkOut = request.targetAttendance.checkOut ?: return ManualSession.WithoutCheckOut(start)
            return ManualSession.Times("$start - ${checkOut.at(zone).format(clock)}")
        }
        if (action == ManualEntryAction.ABSENT.value) return ManualSession.None
        return AttendanceRequestRules.sessionTimes(request.checkInTime, request.checkOutTime)?.let(ManualSession::Times) ?: ManualSession.None
    }

    /** The times written after the action on the request's own screen; none for an absence. */
    fun actionTimes(request: ManualEntryRequest): String? =
        if (effectiveAction(request) == ManualEntryAction.ABSENT.value) {
            null
        } else {
            AttendanceRequestRules.sessionTimes(request.checkInTime, request.checkOutTime)
        }

    /** The company's side shows the times it applied, else the requested ones. */
    fun comparison(request: ManualEntryRequest): ManualEntryComparison {
        val differs = hasDifferentCompanyAction(request)
        val requested = AttendanceRequestRules.sessionTimes(request.checkInTime, request.checkOutTime)
        val applied = AttendanceRequestRules.sessionTimes(request.appliedCheckInTime, request.appliedCheckOutTime) ?: requested
        val absent = ManualEntryAction.ABSENT.value
        return ManualEntryComparison(
            siteAction = ManualActionText(request.actionType, request.penaltyAmount).takeIf { differs },
            siteTimes = requested.takeIf { differs && request.actionType != absent },
            companyAction = ManualActionText(request.appliedActionType, request.appliedPenaltyAmount).takeIf { differs },
            companyTimes = applied.takeIf { differs && request.appliedActionType != absent },
            reason = request.reason?.trim()?.ifEmpty { null },
        )
    }
}

// History

/** One change of a request's history: the action before it, when it was another one, and after it. */
data class ApprovalHistoryChange(val previous: ApprovalActionLabel?, val next: ApprovalActionLabel)

object ApprovalHistoryRules {

    private const val REVOKE_EVENT = 4
    private const val STATUS_PENDING = 1
    private const val STATUS_APPROVED = 2
    private const val STATUS_REJECTED = 3

    /** A revoke; its remark is the revoke reason, any other's the rejection reason. */
    fun isRevoke(entry: ApprovalHistoryEntry): Boolean = entry.eventType == REVOKE_EVENT || entry.newActionLabel == "Revoked"

    fun change(entry: ApprovalHistoryEntry): ApprovalHistoryChange {
        val previous = fromServer(entry.previousActionLabel) ?: previousAction(entry)
        val next = fromServer(entry.newActionLabel) ?: nextAction(entry)
        return if (previous == ApprovalActionLabel.None || previous == next) ApprovalHistoryChange(null, next) else ApprovalHistoryChange(previous, next)
    }

    private fun fromServer(label: String?): ApprovalActionLabel? =
        label?.takeUnless { it.isEmpty() || it == "—" }?.let(ApprovalActionLabels::legacy)

    private fun previousAction(entry: ApprovalHistoryEntry): ApprovalActionLabel = when {
        entry.previousStatus == STATUS_APPROVED -> ApprovalActionLabel.Approved
        entry.previousRejectionActionType != null -> ApprovalActionLabels.rejection(entry.previousRejectionActionType, entry.previousPenaltyAmount)
        entry.previousStatus == STATUS_PENDING -> ApprovalActionLabel.Pending
        else -> ApprovalActionLabels.legacy(entry.previousActionLabel)
    }

    private fun nextAction(entry: ApprovalHistoryEntry): ApprovalActionLabel = when {
        isRevoke(entry) -> ApprovalActionLabel.Revoked
        entry.newStatus == STATUS_APPROVED -> ApprovalActionLabel.Approved
        entry.newRejectionActionType != null -> ApprovalActionLabels.rejection(entry.newRejectionActionType, entry.newPenaltyAmount)
        entry.newStatus == STATUS_REJECTED -> ApprovalActionLabel.Rejected
        else -> ApprovalActionLabels.legacy(entry.newActionLabel)
    }
}

// Shared state

/**
 * The requests the lists last showed, so that the details start from the same row as the
 * Flutter screens receive the row itself. Every answer, withdrawal and revoke is counted in
 * [version], so that the lists behind load again. Cleared when the session ends.
 */
class AttendanceRequestRecords : SessionEndListener {

    @Volatile
    private var approvals: List<AttendanceApproval> = emptyList()

    @Volatile
    private var manualEntries: List<ManualEntryRequest> = emptyList()

    private val changes = MutableStateFlow(0)

    val version: StateFlow<Int> = changes.asStateFlow()

    fun remember(row: AttendanceApproval) {
        val id = row.id ?: return
        approvals = listOf(row) + approvals.filterNot { it.id == id }.take(KEPT - 1)
    }

    fun remember(row: ManualEntryRequest) {
        val id = row.id ?: return
        manualEntries = listOf(row) + manualEntries.filterNot { it.id == id }.take(KEPT - 1)
    }

    fun approval(id: String): AttendanceApproval? = approvals.firstOrNull { it.id == id }

    fun manualEntry(id: String): ManualEntryRequest? = manualEntries.firstOrNull { it.id == id }

    fun markChanged() = changes.update { it + 1 }

    override suspend fun onSessionEnded() {
        approvals = emptyList()
        manualEntries = emptyList()
    }

    private companion object {
        const val KEPT = 20
    }
}

/**
 * What follows every change to a request: the request lists and the attendance days load
 * again, and the pending counts of the menu and the tabs are asked for afresh.
 */
class AttendanceRequestChanges(
    private val records: AttendanceRequestRecords,
    private val attendance: AttendanceChanges,
    private val counts: PendingCounts,
) {
    suspend fun record() {
        records.markChanged()
        attendance.recordChange()
        counts.refresh()
    }
}
