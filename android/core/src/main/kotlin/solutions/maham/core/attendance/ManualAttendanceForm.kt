package solutions.maham.core.attendance

import java.time.LocalTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlinx.serialization.Serializable
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.AttendancePunch
import solutions.maham.core.model.DailyAttendance
import solutions.maham.core.model.Permission
import solutions.maham.core.session.Access
import solutions.maham.core.time.at
import solutions.maham.core.time.dayAt

/*
 * Adding a visit to a past day by hand, or changing a visit's times, with an optional action on
 * the day (Flutter `AddManualAttendanceView`). Without an action the times are written at once;
 * with one a request is filed, which the company's own entries apply straight away.
 */

/** A manual entry with an action for the day (`POST attendance/manual/create`). */
@Serializable
data class ManualCreateBody(
    val guardId: String,
    val schedulingId: String,
    val date: String,
    val actionType: Int,
    val checkInTime: String? = null,
    val checkOutTime: String? = null,
    val penaltyAmount: Double? = null,
    val reason: String,
    val attendanceId: String? = null,
)

/** A new visit with its two times and no action (`POST attendance/manual/times`). A check-out at or before the check-in ends the next day. */
@Serializable
data class ManualTimesBody(
    val guardId: String,
    val schedulingId: String,
    val date: String,
    val checkInTime: String,
    val checkOutTime: String,
)

/**
 * One time of an existing visit (`POST attendance/manual/update`). The company's change is
 * applied at once; a site supervisor's becomes an edit request.
 *
 * @property type 1 the check-in, 2 the check-out.
 */
@Serializable
data class ManualUpdateBody(val attendanceId: String, val type: Int, val date: String, val time: String) {
    companion object {
        const val CHECK_IN = 1
        const val CHECK_OUT = 2
    }
}

/** What the form sends once everything it needs is there. */
sealed interface ManualAttendanceSubmission {
    /** A new visit. */
    data class Visit(val body: ManualTimesBody) : ManualAttendanceSubmission

    /** The two times of a visit, one after the other; the second is not sent when the first fails. */
    data class Times(val changes: List<ManualUpdateBody>) : ManualAttendanceSubmission

    /** An action on the day. */
    data class Request(val body: ManualCreateBody) : ManualAttendanceSubmission
}

/** What the day's notice says about the manual entries already on it. */
enum class ManualDayNotice {
    /** A request waits for the company; a site user may still add times or another action. */
    PENDING,

    /** An action was applied; a site user's new request replaces it once approved. */
    APPLIED_SITE,

    /** An action was applied; the company's new one replaces it at once. */
    APPLIED_COMPANY,
}

/**
 * What the user has filled in.
 *
 * @property action null for check-in and check-out times alone.
 */
data class ManualAttendanceInput(
    val action: ManualEntryAction? = null,
    val checkIn: LocalTime? = null,
    val checkOut: LocalTime? = null,
    val amount: String = "",
    val reason: String = "",
) {
    /** An absence has no times. */
    val showsTimes: Boolean
        get() = action != ManualEntryAction.ABSENT

    val showsPenalty: Boolean
        get() = action == ManualEntryAction.PENALTY

    /** An action needs a reason. */
    val showsReason: Boolean
        get() = action != null

    val timesMissing: Boolean
        get() = showsTimes && (checkIn == null || checkOut == null)

    val amountProblem: RequestAmountProblem?
        get() = if (showsPenalty) AttendanceRequestRules.amountProblem(amount) else null

    val reasonProblem: RequestReasonProblem?
        get() = if (showsReason) AttendanceRequestRules.reasonProblem(reason) else null

    val isComplete: Boolean
        get() = !timesMissing && amountProblem == null && reasonProblem == null
}

object ManualAttendanceRules {

    /** Times alone, then the day's actions. */
    val ACTION_CHOICES: List<ManualEntryAction?> = listOf<ManualEntryAction?>(null) + ManualEntryAction.DAY_ACTIONS

    private val TIME = DateTimeFormatter.ofPattern("HH:mm", Locale.ROOT)

    /** The company and site supervisors; staff need `attendance_upsert_manual`. */
    fun canSubmit(access: Access): Boolean = when (access.accountType) {
        AccountType.COMPANY, AccountType.SITE_SUPERVISOR -> true
        AccountType.COMPANY_ROLE -> access.allows(Permission.ATTENDANCE_UPSERT_MANUAL)
        else -> false
    }

    /** A site user files requests the company answers; the company's entries apply at once. */
    fun dayNotice(accountType: AccountType?, day: DailyAttendance): ManualDayNotice? {
        val isSiteUser = accountType == AccountType.SITE_SUPERVISOR || accountType == AccountType.SITE_MANAGEMENT
        val hasPending = day.pendingManualEntryRequests.isNotEmpty()
        if (hasPending && isSiteUser) return ManualDayNotice.PENDING
        if (day.hasManualEntryAction != true || hasPending) return null
        return if (isSiteUser) ManualDayNotice.APPLIED_SITE else ManualDayNotice.APPLIED_COMPANY
    }

    /** The visit whose times change: the one tapped, or the day's last one. */
    fun editedVisit(day: DailyAttendance, recordId: String?): AttendancePunch? =
        recordId?.let { id -> day.sessions.firstOrNull { it.id == id } } ?: day.sessions.lastOrNull()

    /** The times an edit starts from. An automatic check-out is not a time anybody entered; it is chosen again. */
    fun prefill(visit: AttendancePunch?, zone: ZoneId): Pair<LocalTime?, LocalTime?> {
        val checkIn = visit?.checkIn?.at(zone)?.toLocalTime()?.withSecond(0)?.withNano(0)
        val checkOut = visit?.checkOut?.takeUnless { visit.autoCheckedOut == true }?.at(zone)?.toLocalTime()?.withSecond(0)?.withNano(0)
        return checkIn to checkOut
    }

    fun timeText(time: LocalTime): String = time.format(TIME)

    /**
     * What [input] sends for [day], or null while something is missing: a problem of the input,
     * or the person, the schedule or the day of [day].
     *
     * @param editedVisitId the visit being changed; null when a visit is added.
     */
    fun submission(day: DailyAttendance, zone: ZoneId, editedVisitId: String?, isEditing: Boolean, input: ManualAttendanceInput): ManualAttendanceSubmission? {
        if (!input.isComplete) return null
        val guardId = day.guard?.id?.ifEmpty { null } ?: return null
        val scheduleId = day.schedule?.id?.ifEmpty { null } ?: return null
        val date = day.date?.dayAt(zone)?.toString() ?: return null
        val action = input.action
        val checkIn = input.checkIn?.let(::timeText)
        val checkOut = input.checkOut?.let(::timeText)
        val visitId = editedVisitId?.ifEmpty { null }.takeIf { isEditing }
        if (action == null) {
            if (checkIn == null || checkOut == null) return null
            if (!isEditing) return ManualAttendanceSubmission.Visit(ManualTimesBody(guardId, scheduleId, date, checkIn, checkOut))
            visitId ?: return null
            return ManualAttendanceSubmission.Times(
                listOf(
                    ManualUpdateBody(visitId, ManualUpdateBody.CHECK_IN, date, checkIn),
                    ManualUpdateBody(visitId, ManualUpdateBody.CHECK_OUT, date, checkOut),
                ),
            )
        }
        return ManualAttendanceSubmission.Request(
            ManualCreateBody(
                guardId = guardId,
                schedulingId = scheduleId,
                date = date,
                actionType = action.value,
                checkInTime = checkIn.takeIf { input.showsTimes },
                checkOutTime = checkOut.takeIf { input.showsTimes },
                penaltyAmount = AttendanceRequestRules.parseAmount(input.amount).takeIf { input.showsPenalty },
                reason = input.reason.trim(),
                attendanceId = visitId,
            ),
        )
    }
}
