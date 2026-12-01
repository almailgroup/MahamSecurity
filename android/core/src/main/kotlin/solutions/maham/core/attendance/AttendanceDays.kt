package solutions.maham.core.attendance

import java.time.LocalDate
import java.time.YearMonth
import java.time.ZoneId
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.ApprovalRequest
import solutions.maham.core.model.ApprovalStatus
import solutions.maham.core.model.AttendancePunch
import solutions.maham.core.model.DailyAttendance
import solutions.maham.core.model.DailyAttendanceStatus
import solutions.maham.core.model.Permission
import solutions.maham.core.session.Access
import solutions.maham.core.time.dayAt

/*
 * How a day of attendance is read: which status it shows, what its outcome was, what still
 * waits for an approval, and who may change it. The rules are the Flutter app's.
 */

/**
 * The status a day is shown with: leave, holiday and week off as they were set, anything else
 * as the server worked it out.
 */
val DailyAttendance.shownStatus: DailyAttendanceStatus?
    get() = DailyAttendanceStatus.of(
        if (status in DailyAttendanceStatus.LEAVE.value..DailyAttendanceStatus.WEEK_OFF.value) status else autoAttendanceStatus,
    )

/** True for the statuses a list marks: absent, leave, holiday and week off. */
val DailyAttendanceStatus.isMarked: Boolean
    get() = this != DailyAttendanceStatus.PRESENT && this != DailyAttendanceStatus.SCHEDULED

/** The check-ins of the day in the order they were made; one without a check-in time comes last. */
val DailyAttendance.sessions: List<AttendancePunch>
    get() = attendances.sortedWith(compareBy(nullsLast()) { it.checkIn })

/**
 * `1h 05m`, as the user's own list writes the time worked.
 *
 * @param padHours true for `01h 05m`, as the employees' list writes it.
 */
fun formatWorkedMinutes(totalMinutes: Int?, padHours: Boolean = false): String {
    val minutes = totalMinutes ?: 0
    val hours = (minutes / 60).toString().let { if (padHours) it.padStart(2, '0') else it }
    return "${hours}h ${(minutes % 60).toString().padStart(2, '0')}m"
}

/** A penalty amount without a needless fraction: `5`, `2.5`. */
fun formatPenaltyAmount(amount: Double): String =
    if (amount % 1.0 == 0.0) amount.toLong().toString() else amount.toString()

/**
 * A line of the user's own attendance list.
 */
sealed interface OwnAttendanceLine {

    /** The status that tints the line, or null for a plain one. */
    val mark: DailyAttendanceStatus?

    /** A day without work to show: the line carries the status alone. */
    data class Outcome(val status: DailyAttendanceStatus?, override val mark: DailyAttendanceStatus?) : OwnAttendanceLine

    /**
     * @property label written next to the date: leave on a day that was worked all the same,
     *   or week off.
     * @property hasPunches whether there are check-ins to show on the map.
     */
    data class Worked(
        val label: DailyAttendanceStatus?,
        val hasPunches: Boolean,
        val effectiveMinutes: Int,
        override val mark: DailyAttendanceStatus?,
    ) : OwnAttendanceLine

    companion object {
        fun of(day: DailyAttendance): OwnAttendanceLine {
            val status = day.shownStatus
            val mark = status?.takeIf { it.isMarked }
            val auto = DailyAttendanceStatus.of(day.autoAttendanceStatus)
            val hasPunches = day.attendances.isNotEmpty()
            val withoutWork = auto == DailyAttendanceStatus.HOLIDAY ||
                auto == DailyAttendanceStatus.ABSENT ||
                (auto == DailyAttendanceStatus.LEAVE && !hasPunches)
            if (withoutWork) return Outcome(status, mark)
            val labelled = (auto == DailyAttendanceStatus.LEAVE && hasPunches) || auto == DailyAttendanceStatus.WEEK_OFF
            return Worked(
                label = status.takeIf { labelled },
                hasPunches = hasPunches,
                effectiveMinutes = day.effectiveMinutes ?: 0,
                mark = mark,
            )
        }
    }
}

/**
 * A stretch of days the user's own list can show.
 *
 * @property month the calendar month, or null for the last thirty days.
 */
data class AttendancePeriod(val from: LocalDate, val to: LocalDate, val month: YearMonth? = null) {

    companion object {
        private const val MONTHS_BACK = 6
        private const val RECENT_DAYS = 30L

        /** The last thirty days up to [today], then the six months before the current one. */
        fun choices(today: LocalDate): List<AttendancePeriod> = buildList {
            add(AttendancePeriod(from = today.minusDays(RECENT_DAYS), to = today))
            for (back in 1..MONTHS_BACK) {
                val month = YearMonth.from(today).minusMonths(back.toLong())
                add(AttendancePeriod(from = month.atDay(1), to = month.atEndOfMonth(), month = month))
            }
        }
    }
}

/** What a day ended with, when an approval was rejected or a manual entry decided it. */
enum class DayOutcome { PENALTY, HALF_DAY, ABSENT }

/** What led to the outcome of a day. */
enum class DayOutcomeSource { MANUAL_ENTRY, MISSED_SELFIE, EARLY_CHECK_OUT, LATE_CHECK_IN }

/**
 * The outcome of a day as it is announced.
 *
 * @property penaltyAmount the amount of a [DayOutcome.PENALTY] in Kuwaiti dinar, when known.
 * @property source set for the details of a day; the list does not name it.
 */
data class DayAction(val outcome: DayOutcome, val penaltyAmount: Double? = null, val source: DayOutcomeSource? = null) {

    companion object {
        private const val SOURCE_APPROVAL = 1
        private const val SOURCE_MISSED_SELFIE = 2
        private const val APPROVAL_EARLY_CHECK_OUT = 2

        /** What a card of the employees' list announces. */
        fun onCard(day: DailyAttendance): DayAction? = when {
            day.hasManualEntryAction == true && day.manualEntryActionType != null ->
                manualOutcome(day.manualEntryActionType)?.let { outcome ->
                    DayAction(outcome, day.manualEntryPenaltyAmount.takeIf { outcome == DayOutcome.PENALTY })
                }
            day.hasApprovalRejection == true && day.approvalRejectionActionType != null ->
                approvalOutcome(day.approvalRejectionActionType)?.let { outcome ->
                    DayAction(outcome, day.highestPunchPenalty().takeIf { outcome == DayOutcome.PENALTY })
                }
            else -> null
        }

        /** What the details of a day announce as its final action. */
        fun ofDay(day: DailyAttendance): DayAction? {
            if (day.hasManualEntryAction == true) {
                val outcome = manualOutcome(day.manualEntryActionType) ?: return null
                return DayAction(
                    outcome = outcome,
                    penaltyAmount = day.manualEntryPenaltyAmount.takeIf { outcome == DayOutcome.PENALTY },
                    source = DayOutcomeSource.MANUAL_ENTRY,
                )
            }
            val rejected = day.hasApprovalRejection == true
            val type = day.dayFinalActionType ?: day.approvalRejectionActionType.takeIf { rejected }
            val outcome = approvalOutcome(type) ?: return null
            val source = when {
                day.dayFinalActionSource == SOURCE_MISSED_SELFIE -> DayOutcomeSource.MISSED_SELFIE
                day.dayFinalActionSource == SOURCE_APPROVAL || rejected ->
                    if (day.dayFinalActionApprovalType == APPROVAL_EARLY_CHECK_OUT) {
                        DayOutcomeSource.EARLY_CHECK_OUT
                    } else {
                        DayOutcomeSource.LATE_CHECK_IN
                    }
                else -> null
            }
            val amount = (day.dayFinalActionPenaltyAmount ?: day.highestPunchPenalty()).takeIf { outcome == DayOutcome.PENALTY }
            return DayAction(outcome, amount, source)
        }

        // A manual entry and a rejected approval number the same three outcomes differently.
        private fun manualOutcome(type: Int?): DayOutcome? = when (type) {
            1 -> DayOutcome.PENALTY
            2 -> DayOutcome.HALF_DAY
            3 -> DayOutcome.ABSENT
            else -> null
        }

        private fun approvalOutcome(type: Int?): DayOutcome? = when (type) {
            1 -> DayOutcome.ABSENT
            2 -> DayOutcome.HALF_DAY
            3 -> DayOutcome.PENALTY
            else -> null
        }

        private fun DailyAttendance.highestPunchPenalty(): Double? =
            attendances.flatMap { listOfNotNull(it.checkInPenaltyAmount, it.checkOutPenaltyAmount) }.maxOrNull()
    }
}

/** What a pending manual change of a day asks for. */
enum class ManualRequestKind {
    PENALTY,
    HALF_DAY,
    ABSENT,
    DELETE,
    EDITED,

    /** A kind this version does not know. */
    OTHER;

    companion object {
        fun of(actionType: Int?): ManualRequestKind = when (actionType) {
            1 -> PENALTY
            2 -> HALF_DAY
            3 -> ABSENT
            4 -> DELETE
            5 -> EDITED
            else -> OTHER
        }
    }
}

/**
 * How many approvals of a day are still open.
 *
 * @property sitePending waiting for the site; [awaitingCompany] accepted by the site and
 *   waiting for the company.
 */
data class ApprovalPendingSummary(val sitePending: Int = 0, val awaitingCompany: Int = 0) {
    val hasPending: Boolean
        get() = sitePending > 0 || awaitingCompany > 0
}

/** The late check-in and early check-out approvals of a day: what is still open, and for whom. */
object ApprovalPending {

    fun summarize(day: DailyAttendance): ApprovalPendingSummary =
        day.attendances.fold(ApprovalPendingSummary()) { total, punch ->
            val own = summarize(punch)
            ApprovalPendingSummary(total.sitePending + own.sitePending, total.awaitingCompany + own.awaitingCompany)
        }

    /** True while the check-in or the check-out of [punch] waits for an answer. */
    fun isOpen(punch: AttendancePunch): Boolean = summarize(punch).hasPending

    /**
     * Whether the two-step state of [request] is still worth showing: not decided, and waiting
     * for the site or for the company.
     */
    fun isInProgress(request: ApprovalRequest, topLevelStatus: ApprovalStatus?): Boolean {
        if (isDecided(request, topLevelStatus)) return false
        return request.siteStatus == ApprovalStatus.PENDING || request.isAwaitingCompany
    }

    /** Whether an account of [accountType] is the one that has to answer [request] now. */
    fun canAnswer(request: ApprovalRequest, accountType: AccountType?): Boolean = when (accountType) {
        AccountType.COMPANY, AccountType.COMPANY_ROLE, AccountType.ADMIN, AccountType.SUB_ADMIN ->
            request.companyStatus == ApprovalStatus.PENDING
        AccountType.SITE_SUPERVISOR ->
            request.siteStatus == ApprovalStatus.PENDING && request.companyStatus == ApprovalStatus.PENDING
        else -> false
    }

    private fun summarize(punch: AttendancePunch): ApprovalPendingSummary {
        val sides = listOf(
            side(punch.checkInApprovalRequest, punch.checkInApprovalStatus),
            side(punch.checkOutApprovalRequest, punch.checkOutApprovalStatus),
        )
        return ApprovalPendingSummary(
            sitePending = sides.count { it == Side.SITE_PENDING },
            awaitingCompany = sides.count { it == Side.AWAITING_COMPANY },
        )
    }

    private enum class Side { SITE_PENDING, AWAITING_COMPANY }

    private fun side(request: ApprovalRequest?, topLevelStatus: ApprovalStatus?): Side? = when {
        isDecided(request, topLevelStatus) -> null
        request != null -> when {
            request.siteStatus == ApprovalStatus.PENDING -> Side.SITE_PENDING
            request.isAwaitingCompany -> Side.AWAITING_COMPANY
            else -> null
        }
        topLevelStatus == ApprovalStatus.PENDING -> Side.SITE_PENDING
        else -> null
    }

    private fun isDecided(request: ApprovalRequest?, topLevelStatus: ApprovalStatus?): Boolean =
        topLevelStatus == ApprovalStatus.APPROVED ||
            topLevelStatus == ApprovalStatus.REJECTED ||
            (request?.siteStatus == ApprovalStatus.APPROVED && request.companyStatus == ApprovalStatus.APPROVED)

    private val ApprovalRequest.isAwaitingCompany: Boolean
        get() = siteStatus == ApprovalStatus.APPROVED && companyStatus == ApprovalStatus.PENDING
}

/**
 * What the signed-in user may do with a day of an employee or a site supervisor.
 *
 * @param today the current day on the company's clock. The running day is never changed by hand.
 */
class AttendanceDayRights(private val access: Access, private val today: LocalDate, private val zone: ZoneId) {

    private val accountType: AccountType?
        get() = access.accountType

    /** May see the employees' attendance at all: a company role needs the list permission. */
    val canViewList: Boolean
        get() = access.allows(Permission.ATTENDANCE_LIST)

    /** A company role answers approvals only with the permission to; everybody else by account type. */
    val canAnswerApprovals: Boolean
        get() = accountType != AccountType.COMPANY_ROLE || access.allows(Permission.ATTENDANCE_APPROVAL_ADD)

    /** Whether approve and reject are offered for [request]. */
    fun canAnswer(request: ApprovalRequest?): Boolean =
        request != null && !request.id.isNullOrEmpty() && canAnswerApprovals && ApprovalPending.canAnswer(request, accountType)

    /** Whether a manual entry can be added to [day]. */
    fun canAddManualEntry(day: DailyAttendance): Boolean {
        if (!holds(Permission.ATTENDANCE_UPSERT_MANUAL) || day.isToday()) return false
        if (day.attendances.any(ApprovalPending::isOpen)) return false
        val companySide = accountType == AccountType.COMPANY || accountType == AccountType.COMPANY_ROLE
        if (day.pendingManualEntryRequests.isNotEmpty() && companySide) return false
        return !day.schedule?.id.isNullOrEmpty()
    }

    fun canEdit(day: DailyAttendance, punch: AttendancePunch): Boolean =
        canChange(day, punch, Permission.ATTENDANCE_UPSERT_MANUAL)

    fun canDelete(day: DailyAttendance, punch: AttendancePunch): Boolean =
        canChange(day, punch, Permission.ATTENDANCE_DELETE)

    private fun canChange(day: DailyAttendance, punch: AttendancePunch, permission: Permission): Boolean {
        if (!holds(permission) || day.isToday()) return false
        val enteredByCompany = punch.isManual && day.manualEntrySource == MANUAL_ENTRY_BY_COMPANY
        if (accountType == AccountType.SITE_SUPERVISOR && enteredByCompany) return false
        if (day.pendingManualEntryRequests.isNotEmpty()) return false
        return !ApprovalPending.isOpen(punch)
    }

    // The company and a site supervisor may by account type, a company role by permission,
    // and nobody else: a guard must not pass, although key checks never refuse a guard.
    private fun holds(permission: Permission): Boolean = when (accountType) {
        AccountType.COMPANY, AccountType.SITE_SUPERVISOR -> true
        AccountType.COMPANY_ROLE -> access.allows(permission)
        else -> false
    }

    private fun DailyAttendance.isToday(): Boolean = date?.dayAt(zone) == today

    private companion object {
        const val MANUAL_ENTRY_BY_COMPANY = 2
    }
}

/**
 * The day that was tapped in a list, kept for the screen that opens next so that it can show
 * the day at once and load the fresh record behind it.
 */
class OpenedAttendanceDay {

    @Volatile
    private var day: DailyAttendance? = null

    fun remember(day: DailyAttendance) {
        this.day = day
    }

    /** The remembered day when it is the one with [attendanceId]. */
    fun find(attendanceId: String): DailyAttendance? = day?.takeIf { it.id == attendanceId }

    fun clear() {
        day = null
    }
}

/**
 * The short form of the name of whoever entered a time by hand, as the badge next to that time
 * shows it: `A RAHMAN` for "Aisha Rahman", `AK` for "Aisha Khalifah", `AISH` for "Aisha". A
 * name with a second spelling after a slash is read up to the slash.
 */
fun manualEntryInitials(name: String?): String {
    val parts = name.orEmpty().substringBefore('/').trim().split(Regex("\\s+")).filter { it.isNotEmpty() }
    if (parts.isEmpty()) return "?"
    val first = parts.first()
    if (parts.size == 1) return (if (first.length <= SHORT_NAME) first else first.take(3)).uppercase()
    val last = parts.last()
    val initial = first.take(1).uppercase()
    return if (last.length <= SHORT_NAME) "$initial ${last.uppercase()}" else initial + last.take(1).uppercase()
}

private const val SHORT_NAME = 4
