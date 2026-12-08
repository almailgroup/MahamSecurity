package solutions.maham.core.selfie

import java.time.LocalDate
import kotlin.time.Instant
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.serialization.Serializable
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Permission
import solutions.maham.core.model.SelfieExistingAction
import solutions.maham.core.model.SelfieRequest
import solutions.maham.core.model.SiteOption
import solutions.maham.core.repository.Workforce
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionEndListener

/** The tabs of the selfie requests, with the `listType` the server reads. */
enum class SelfieListType(val value: String) {
    SENT("sent"),
    RESPONDED("responded"),
    MISSED("missed"),
    RESOLVED("resolved"),
}

/** The state of a request, with the server's numbers. */
enum class SelfieRequestStatus(val value: Int) {
    SENT(2),
    RESPONDED(3),
    MISSED(4),
    WARNING(5),
    REASON_SUBMITTED(6),
    RESOLVED(7);

    companion object {
        /** Anything else reads as missed, as the Flutter badge reads it. */
        fun of(value: Int?): SelfieRequestStatus = entries.firstOrNull { it.value == value } ?: MISSED
    }
}

/** A reviewer's decision. */
enum class SelfieReviewDecision(val value: Int) {
    APPROVED(1),
    REJECTED(2);

    companion object {
        fun of(value: Int?): SelfieReviewDecision? = entries.firstOrNull { it.value == value }
    }
}

/** What a rejection does to the guard's day. */
enum class SelfieReviewAction(val value: Int) {
    ABSENT(1),
    HALF_DAY(2),
    PENALTY(3);

    companion object {
        fun of(value: Int?): SelfieReviewAction? = entries.firstOrNull { it.value == value }
    }
}

/** A step of the two-step review: the site supervisor's and the company's. */
enum class ApprovalStep(val value: Int) {
    PENDING(1),
    APPROVED(2),
    REJECTED(3),

    /** The site supervisor did not answer in time, or the site has none: the company decides. */
    ESCALATED(4);

    companion object {
        fun of(value: Int?): ApprovalStep = entries.firstOrNull { it.value == value } ?: PENDING
    }
}

/** What a step of a request's history did. */
enum class SelfieHistoryEvent(val value: Int) {
    APPROVED(1),
    REJECTED(2),
    ACTION_UPDATED(3),
    SUPERSEDED(4),
    ESCALATED(5),
    REVOKED(6);

    companion object {
        fun of(value: Int?): SelfieHistoryEvent? = entries.firstOrNull { it.value == value }
    }
}

/** Where a rejection stands among the decisions of the guard's day. */
enum class DayFinalOwnership {
    /** It decides the day now. */
    CURRENT,

    /** A newer decision replaced it. */
    REPLACED,

    /** It was revoked. */
    REVOKED,
}

/** The two steps of a request as they stand. */
data class SelfieReviewSteps(val site: ApprovalStep, val company: ApprovalStep) {

    /** The site supervisor has answered and the company has not yet. */
    val showsSiteRecommendation: Boolean
        get() = (site == ApprovalStep.APPROVED || site == ApprovalStep.REJECTED) && company == ApprovalStep.PENDING

    val escalatedToCompany: Boolean
        get() = site == ApprovalStep.ESCALATED
}

private const val ACTION_RESOLVED = 2

/** The source of a request that a schedule sent, shown as "System". */
private const val SOURCE_SCHEDULED = 1

/**
 * The steps of the request, filled in from who reviewed it when the server leaves them out,
 * and from the decision of a resolved request, as the Flutter helper does.
 */
val SelfieRequest.steps: SelfieReviewSteps
    get() {
        val site = siteStatus?.let(ApprovalStep::of)
            ?: if (!siteReviewedBy.isNullOrBlank()) ApprovalStep.APPROVED else ApprovalStep.PENDING
        var company = companyStatus?.let(ApprovalStep::of)
            ?: if (!companyReviewedBy.isNullOrBlank()) ApprovalStep.APPROVED else ApprovalStep.PENDING
        if (companyStatus == null && actionStatus == ACTION_RESOLVED && reviewDecision != null) {
            company = if (reviewDecision == SelfieReviewDecision.REJECTED.value) ApprovalStep.REJECTED else ApprovalStep.APPROVED
        }
        return SelfieReviewSteps(site, company)
    }

val SelfieRequest.state: SelfieRequestStatus
    get() = SelfieRequestStatus.of(status)

/** The deadline shown: the one after the warning when there was a warning. */
val SelfieRequest.shownDeadline: Instant?
    get() = graceDeadlineAt ?: deadlineAt

/** Who sent the request: a name, or the schedule. */
sealed interface SelfieSender {
    data class Person(val name: String) : SelfieSender

    data object System : SelfieSender

    data object Nobody : SelfieSender
}

val SelfieRequest.sender: SelfieSender
    get() {
        val name = requestedByUser?.name?.trim().orEmpty()
        return when {
            name.isNotEmpty() -> SelfieSender.Person(name)
            source == SOURCE_SCHEDULED -> SelfieSender.System
            else -> SelfieSender.Nobody
        }
    }

/** The penalty of a request rejected with a penalty, when it is above zero. */
val SelfieRequest.penaltyAmount: Double?
    get() {
        if (reviewDecision != SelfieReviewDecision.REJECTED.value || reviewAction != SelfieReviewAction.PENALTY.value) return null
        return (penalty?.sitePenaltyAmount ?: penalty?.companyPenaltyAmount)?.takeIf { it > 0 }
    }

private fun isRevocable(action: Int?): Boolean = SelfieReviewAction.of(action) != null

/** A rejection that decides the guard's day and has not been revoked can be revoked. */
val SelfieRequest.isRevocableDayFinal: Boolean
    get() = dayFinalRevoked != true &&
        isDayFinalAttendanceAction == true &&
        reviewDecision == SelfieReviewDecision.REJECTED.value &&
        isRevocable(reviewAction)

val SelfieRequest.dayFinalOwnership: DayFinalOwnership?
    get() = when {
        isDayFinalAttendanceAction == true -> DayFinalOwnership.CURRENT
        reviewDecision != SelfieReviewDecision.REJECTED.value -> null
        !isRevocable(reviewAction) -> null
        dayFinalRevoked == true -> DayFinalOwnership.REVOKED
        else -> DayFinalOwnership.REPLACED
    }

/**
 * What the signed-in account may do with selfie requests.
 *
 * @property canView the company and site supervisors; a company role needs `missed_selfie_list`.
 * @property canSend the company and site supervisors; a company role needs `missed_selfie_send`.
 * @property canRevoke the company; a company role needs `penalty_review`. Site supervisors never.
 * @property filtersBySite the company and its roles; a site supervisor sees only their sites.
 */
data class SelfieReminderRights(
    val accountType: AccountType?,
    val canView: Boolean,
    val canSend: Boolean,
    val canRevoke: Boolean,
    val filtersBySite: Boolean,
) {
    /**
     * Approve and reject, offered on the Missed tab only. The site supervisor recommends while
     * both steps wait; the company decides once the site supervisor has answered, the request
     * was escalated, or the guard gave a reason.
     */
    fun canReview(row: SelfieRequest, listType: SelfieListType): Boolean {
        if (listType != SelfieListType.MISSED) return false
        val steps = row.steps
        return when (accountType) {
            AccountType.COMPANY, AccountType.COMPANY_ROLE -> {
                if (steps.company != ApprovalStep.PENDING) return false
                row.state == SelfieRequestStatus.REASON_SUBMITTED || steps.site != ApprovalStep.PENDING
            }
            AccountType.SITE_SUPERVISOR -> steps.site == ApprovalStep.PENDING && steps.company == ApprovalStep.PENDING
            else -> false
        }
    }

    fun canRevoke(row: SelfieRequest): Boolean = canRevoke && row.isRevocableDayFinal

    companion object {
        fun of(access: Access): SelfieReminderRights {
            val type = access.accountType
            val company = type == AccountType.COMPANY
            val role = type == AccountType.COMPANY_ROLE
            val supervisor = type == AccountType.SITE_SUPERVISOR
            return SelfieReminderRights(
                accountType = type,
                canView = company || supervisor || (role && access.allows(Permission.MISSED_SELFIE_LIST)),
                canSend = company || supervisor || (role && access.allows(Permission.MISSED_SELFIE_SEND)),
                canRevoke = company || (role && access.allows(Permission.PENALTY_REVIEW)),
                filtersBySite = company || role,
            )
        }
    }
}

/** The filter of the selfie requests. [site] is for the company and its roles only. */
data class SelfieReminderFilter(
    val site: SiteOption? = null,
    val fromDate: LocalDate? = null,
    val toDate: LocalDate? = null,
) {
    val isApplied: Boolean
        get() = site != null || fromDate != null || toDate != null

    fun withFromDate(date: LocalDate?): SelfieReminderFilter =
        copy(fromDate = date, toDate = toDate?.takeUnless { date != null && it.isBefore(date) })

    fun withToDate(date: LocalDate?): SelfieReminderFilter =
        copy(toDate = date, fromDate = fromDate?.takeUnless { date != null && it.isAfter(date) })

    companion object {
        /** The first day offered: the first of January two years back, as the Flutter filter offers. */
        fun earliestDay(today: LocalDate): LocalDate = LocalDate.of(today.year - 2, 1, 1)
    }
}

/**
 * What a tab of the selfie requests asks for. [search] is sent in lower case, as by the Flutter list.
 *
 * @property workforce whose requests; null for everybody the viewer may see.
 */
data class SelfieReminderQuery(
    val listType: SelfieListType = SelfieListType.MISSED,
    val search: String? = null,
    val filter: SelfieReminderFilter = SelfieReminderFilter(),
    val workforce: Workforce? = null,
)

/** Why a review cannot be sent yet. */
enum class SelfieReviewProblem { APPROVE_REASON, REJECT_REASON, PENALTY_OPTION, PENALTY_AMOUNT }

/** The checks of the approve and reject dialogs; the server has the same. */
object SelfieReviewRules {
    const val MIN_NOTES = 5

    fun approveProblem(notes: String): SelfieReviewProblem? =
        SelfieReviewProblem.APPROVE_REASON.takeIf { notes.trim().length < MIN_NOTES }

    /** The first problem of a rejection, in the order the Flutter dialog checks. */
    fun rejectProblem(notes: String, action: SelfieReviewAction, penaltyOptionId: String?, amount: String): SelfieReviewProblem? = when {
        notes.trim().length < MIN_NOTES -> SelfieReviewProblem.REJECT_REASON
        action != SelfieReviewAction.PENALTY -> null
        penaltyOptionId.isNullOrEmpty() -> SelfieReviewProblem.PENALTY_OPTION
        (parseAmount(amount) ?: 0.0) <= 0 -> SelfieReviewProblem.PENALTY_AMOUNT
        else -> null
    }

    /** What may be typed into the amount: digits and points. */
    fun acceptsAmountInput(text: String): Boolean = text.all { it in '0'..'9' || it == '.' }

    fun parseAmount(text: String): Double? = text.trim().toDoubleOrNull()?.takeIf { it.isFinite() }
}

/**
 * The body of `POST selfie-reminders/<id>/review`. An approval carries only the notes; a
 * rejection its action, and with a penalty the option and the amount.
 */
@Serializable
data class SelfieReviewBody(
    val decision: Int,
    val reviewAction: Int? = null,
    val reviewNotes: String? = null,
    val penaltyOptionId: String? = null,
    val penaltyAmount: Double? = null,
) {
    companion object {
        fun approve(notes: String) = SelfieReviewBody(
            decision = SelfieReviewDecision.APPROVED.value,
            reviewNotes = notes.trim().ifEmpty { null },
        )

        fun reject(notes: String, action: SelfieReviewAction, penaltyOptionId: String?, amount: Double?) = SelfieReviewBody(
            decision = SelfieReviewDecision.REJECTED.value,
            reviewAction = action.value,
            reviewNotes = notes.trim().ifEmpty { null },
            penaltyOptionId = penaltyOptionId?.takeIf { action == SelfieReviewAction.PENALTY }?.ifEmpty { null },
            penaltyAmount = amount?.takeIf { action == SelfieReviewAction.PENALTY },
        )
    }
}

/** What the attendance of the day becomes when a rejection is revoked. */
enum class RevokeAttendanceAction(val value: String) {
    APPROVE("approve"),
    KEEP_PREVIOUS("keep_previous"),
}

/** The body of `POST selfie-reminders/<id>/revoke`. */
@Serializable
data class SelfieRevokeBody(val revokeReason: String, val attendanceAction: String)

/**
 * The choices of a revoke dialog that decides what the attendance of the day becomes: that of
 * a selfie request, and that of a penalty that is the final action of its day. Without an
 * earlier decision of the day only "approve this attendance" is offered, and it is chosen
 * already.
 */
data class RevokeChoices(val approveOnly: Boolean, val previousAction: ApprovalActionLabel?) {
    val choices: List<RevokeAttendanceAction>
        get() = if (approveOnly) listOf(RevokeAttendanceAction.APPROVE) else RevokeAttendanceAction.entries

    val preselected: RevokeAttendanceAction?
        get() = RevokeAttendanceAction.APPROVE.takeIf { approveOnly }

    companion object {
        fun of(row: SelfieRequest): RevokeChoices = of(
            hasPreviousAction = row.hasPreviousDayFinalAction,
            previousRejectionActionType = row.previousDayFinalRejectionActionType,
            previousPenaltyAmount = row.previousDayFinalPenaltyAmount,
            previousActionLabel = row.previousDayFinalActionLabel,
        )

        /** The earlier decision is named by its rejection kind when known, else by the label the server wrote. */
        fun of(
            hasPreviousAction: Boolean?,
            previousRejectionActionType: Int?,
            previousPenaltyAmount: Double?,
            previousActionLabel: String?,
        ): RevokeChoices = RevokeChoices(
            approveOnly = hasPreviousAction != true,
            previousAction = when {
                previousRejectionActionType != null -> ApprovalActionLabels.rejection(previousRejectionActionType, previousPenaltyAmount)
                !previousActionLabel.isNullOrBlank() -> ApprovalActionLabels.legacy(previousActionLabel.trim())
                else -> null
            },
        )
    }
}

/** Who a reminder is sent to, as the send sheet offers it. */
enum class SelfieSendTarget {
    /** One checked-in employee. */
    GUARD,

    /** Several checked-in employees, sent as single employees. */
    GUARD_GROUP,

    SITE,
    SITES,
}

/**
 * The body of `POST selfie-reminders/send`.
 *
 * @property targetType 1 employees, 3 one site, 4 several sites. The server's 2 (employee
 *   groups) is never sent: the "Employee group" choice is a pick of employees.
 */
@Serializable
data class SelfieSendBody(
    val targetType: Int,
    val targetId: String? = null,
    val siteIds: List<String>? = null,
    val guardIds: List<String>? = null,
) {
    companion object {
        private const val EMPLOYEES = 1
        private const val ONE_SITE = 3
        private const val SITES = 4

        /** The body for what was picked, or null when nothing was. */
        fun of(target: SelfieSendTarget, targetId: String?, guardIds: Collection<String>, siteIds: Collection<String>): SelfieSendBody? =
            when (target) {
                SelfieSendTarget.GUARD -> targetId?.ifEmpty { null }?.let { SelfieSendBody(EMPLOYEES, targetId = it) }
                SelfieSendTarget.SITE -> targetId?.ifEmpty { null }?.let { SelfieSendBody(ONE_SITE, targetId = it) }
                SelfieSendTarget.GUARD_GROUP -> guardIds.toList().takeIf { it.isNotEmpty() }?.let { ids ->
                    SelfieSendBody(EMPLOYEES, targetId = ids.singleOrNull(), guardIds = ids)
                }
                SelfieSendTarget.SITES -> siteIds.toList().takeIf { it.isNotEmpty() }?.let { SelfieSendBody(SITES, siteIds = it) }
            }
    }
}

/**
 * The name of an action already taken, as the attendance approval screens name them. The app
 * turns each into its text.
 */
sealed interface ApprovalActionLabel {
    data object Pending : ApprovalActionLabel

    data object Approved : ApprovalActionLabel

    data object Rejected : ApprovalActionLabel

    data object Absent : ApprovalActionLabel

    data object HalfDay : ApprovalActionLabel

    /** A half day of a missed selfie, named as the selfie screens name it. */
    data object SelfieHalfDay : ApprovalActionLabel

    data object RejectedPenalty : ApprovalActionLabel

    data class RejectedPenaltyAmount(val amount: String) : ApprovalActionLabel

    data object PartiallyApproved : ApprovalActionLabel

    data object PendingEarlyCheckOut : ApprovalActionLabel

    data object PendingLateCheckIn : ApprovalActionLabel

    data object Revoked : ApprovalActionLabel

    data object Unknown : ApprovalActionLabel

    /** Nothing to name: a dash. */
    data object None : ApprovalActionLabel

    /** A label the server wrote that has no translation. */
    data class Text(val text: String) : ApprovalActionLabel
}

/** The Flutter `AttendanceApprovalActionUiHelper`, for the decisions a selfie request shows. */
object ApprovalActionLabels {

    private const val REJECTION_ABSENT = 1
    private const val REJECTION_HALF_DAY = 2
    private const val REJECTION_PENALTY = 3
    private const val REJECTION_PLAIN = 4
    private const val STATUS_APPROVED = 2
    private const val STATUS_REJECTED = 3

    fun rejection(actionType: Int?, penaltyAmount: Double?): ApprovalActionLabel = when (actionType) {
        null -> ApprovalActionLabel.Pending
        REJECTION_ABSENT -> ApprovalActionLabel.Absent
        REJECTION_HALF_DAY -> ApprovalActionLabel.HalfDay
        REJECTION_PENALTY ->
            penaltyAmount?.let { ApprovalActionLabel.RejectedPenaltyAmount(formatAmount(it)) } ?: ApprovalActionLabel.RejectedPenalty
        REJECTION_PLAIN -> ApprovalActionLabel.Rejected
        else -> ApprovalActionLabel.Unknown
    }

    /** A label the server wrote in English, translated where it is one of the known ones. */
    fun legacy(label: String?): ApprovalActionLabel {
        if (label.isNullOrEmpty()) return ApprovalActionLabel.None
        if (label.startsWith(PENALTY_PREFIX) && label.length > PENALTY_PREFIX.length) {
            return ApprovalActionLabel.RejectedPenaltyAmount(label.substringAfterLast(' '))
        }
        return when (label) {
            "Absent" -> ApprovalActionLabel.Absent
            "Half Day" -> ApprovalActionLabel.HalfDay
            "Rejected" -> ApprovalActionLabel.Rejected
            "Approved" -> ApprovalActionLabel.Approved
            "Pending" -> ApprovalActionLabel.Pending
            "Rejected + Penalty" -> ApprovalActionLabel.RejectedPenalty
            "Partially Approved" -> ApprovalActionLabel.PartiallyApproved
            "Pending Early Check-out" -> ApprovalActionLabel.PendingEarlyCheckOut
            "Pending Late Check-in" -> ApprovalActionLabel.PendingLateCheckIn
            "Unknown" -> ApprovalActionLabel.Unknown
            "Revoked" -> ApprovalActionLabel.Revoked
            "—" -> ApprovalActionLabel.None
            else -> ApprovalActionLabel.Text(label)
        }
    }

    /**
     * The action column of an existing decision. A half day of a missed selfie keeps the selfie
     * screens' own word.
     *
     * @param readsRequestType the approval screens name a pending early check-out by the
     *   request's kind; the selfie screens' rows carry none.
     */
    fun of(action: SelfieExistingAction, readsRequestType: Boolean = false): ApprovalActionLabel {
        val status = action.companyStatus ?: action.status
        if (action.rejectionActionType == REJECTION_HALF_DAY && status == STATUS_REJECTED) return ApprovalActionLabel.SelfieHalfDay
        val decided = action.rejectionActionType != null ||
            action.companyStatus != null ||
            action.siteStatus != null ||
            action.status == STATUS_APPROVED ||
            action.status == STATUS_REJECTED ||
            action.siteApprovedAt != null
        if (decided) return decision(action, readsRequestType)
        return if (!action.actionLabel.isNullOrEmpty()) legacy(action.actionLabel) else ApprovalActionLabel.None
    }

    private fun decision(action: SelfieExistingAction, readsRequestType: Boolean): ApprovalActionLabel {
        val company = action.companyStatus ?: action.status?.takeIf { it == STATUS_APPROVED || it == STATUS_REJECTED } ?: 1
        return when {
            company == STATUS_APPROVED -> ApprovalActionLabel.Approved
            company == STATUS_REJECTED -> when {
                action.rejectionActionType != null -> rejection(action.rejectionActionType, action.penaltyAmount)
                !action.actionLabel.isNullOrEmpty() -> legacy(action.actionLabel)
                else -> ApprovalActionLabel.Rejected
            }
            action.siteApprovedAt != null || action.siteStatus == STATUS_APPROVED -> ApprovalActionLabel.PartiallyApproved
            readsRequestType && action.type == EARLY_CHECK_OUT -> ApprovalActionLabel.PendingEarlyCheckOut
            // The existing actions of a selfie request carry no request kind, so the Flutter helper
            // always falls through to the late check-in wording there.
            else -> ApprovalActionLabel.PendingLateCheckIn
        }
    }

    /** An amount as the Flutter app prints a number: whole numbers without decimals. */
    fun formatAmount(amount: Double): String =
        if (amount == Math.floor(amount) && !amount.isInfinite()) amount.toLong().toString() else amount.toString()

    private const val PENALTY_PREFIX = "Rejected + Penalty "

    private const val EARLY_CHECK_OUT = 2
}

/** The kind of an existing decision of the same shift and day. */
enum class ExistingRequestKind(val value: Int) {
    LATE_CHECK_IN(1),
    EARLY_CHECK_OUT(2),
    MISSED_SELFIE(3);

    companion object {
        fun of(value: Int?): ExistingRequestKind? = entries.firstOrNull { it.value == value }
    }
}

/** True when the server words its warning for several earlier decisions of the shift. */
fun isMultipleActionsWarning(key: String?): Boolean = key == "attendance.Shift_action_warning_multiple"

/**
 * The requests the lists last showed, so that the details start from the same row, as the
 * Flutter screen receives the row itself. A review, a revoke or a sent reminder is counted in
 * [version], so that the list behind loads again. Cleared when the session ends.
 */
class SelfieReminderRecords : SessionEndListener {

    @Volatile
    private var rows: List<SelfieRequest> = emptyList()

    private val changes = MutableStateFlow(0)

    val version: StateFlow<Int> = changes.asStateFlow()

    fun remember(row: SelfieRequest) {
        val id = row.id ?: return
        rows = listOf(row) + rows.filterNot { it.id == id }.take(KEPT - 1)
    }

    fun row(id: String): SelfieRequest? = rows.firstOrNull { it.id == id }

    fun markChanged() = changes.update { it + 1 }

    override suspend fun onSessionEnded() {
        rows = emptyList()
    }

    private companion object {
        const val KEPT = 20
    }
}
