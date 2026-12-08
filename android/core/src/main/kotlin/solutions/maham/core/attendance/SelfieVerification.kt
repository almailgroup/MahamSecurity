package solutions.maham.core.attendance

import solutions.maham.core.location.DevicePosition
import solutions.maham.core.model.AccountType

/**
 * The selfie a notification asks for during a shift, as the server takes it. A selfie reminder
 * and its warning carry the reminder (and the check-in it belongs to); an attendance alert
 * carries the check-in only.
 */
sealed interface SelfieVerificationRequest {

    /**
     * `POST attendance/selfie-verification`: confirms the check-in that is still open. The
     * server takes it from a guard and a site supervisor, and measures the distance to the site
     * from [position].
     */
    data class Visit(val attendanceId: String, val selfieKey: String, val position: DevicePosition) : SelfieVerificationRequest

    /**
     * `POST selfie-reminders/upload`: answers a reminder. The server takes it from a guard only.
     *
     * @property selfieKey null when [reason] stands in for the selfie.
     * @property position where the phone was when the selfie was taken; the server needs it
     *   with a selfie and reads none without one.
     * @property reason why no selfie can be taken now, or what the warning asks for besides it.
     */
    data class Reminder(
        val reminderId: String,
        val selfieKey: String? = null,
        val position: DevicePosition? = null,
        val reason: String? = null,
    ) : SelfieVerificationRequest
}

/** What the selfie is sent for, before it is taken. */
sealed interface SelfieVerificationTarget {
    data class Visit(val attendanceId: String) : SelfieVerificationTarget

    data class Reminder(val reminderId: String) : SelfieVerificationTarget
}

/** Why the reason cannot be sent. */
enum class SelfieReasonError {
    /** Shorter than [SelfieVerificationRules.REASON_MIN] characters once trimmed. */
    TOO_SHORT,

    /** Longer than [SelfieVerificationRules.REASON_MAX] characters once trimmed. */
    TOO_LONG,
}

/**
 * The rules of the selfie a notification asks for (the Flutter `SelfieVerificationView`), with
 * the server's limits.
 *
 * A guard answers the reminder the notification names: with a selfie, or, when no selfie can
 * be taken now, with a reason, which the warning asks for in any case. Otherwise the selfie
 * confirms a visit: the one the notification names, else the one open now. A site supervisor's
 * selfie always confirms the visit, because the server takes answers to reminders from guards
 * only; the owner has decided that site supervisors give photos as guards do.
 */
object SelfieVerificationRules {

    /** The reason's shortest length, as the Flutter form and the server count it. */
    const val REASON_MIN = 5

    /** The reason's longest length, as the Flutter form and the server count it. */
    const val REASON_MAX = 2000

    /** Only the people who take attendance selfies may send one. */
    fun mayUse(accountType: AccountType?): Boolean =
        accountType == AccountType.GUARD || accountType == AccountType.SITE_SUPERVISOR

    /** The reminder a guard answers; null for anybody else, or when the notification names none. */
    fun reminderId(accountType: AccountType?, selfieReminderId: String?): String? =
        selfieReminderId.filled()?.takeIf { accountType == AccountType.GUARD }

    /** The warning wants a reason with the selfie. Only a reminder can carry one. */
    fun requiresReason(reminderId: String?, isWarning: Boolean): Boolean = reminderId != null && isWarning

    /** A reminder that is not a warning may be answered with a reason in place of the selfie. */
    fun offersUnableNow(reminderId: String?, isWarning: Boolean): Boolean = reminderId != null && !isWarning

    /**
     * What the selfie is sent for: the reminder, else the visit the notification names, else the
     * open visit. Null when there is none of these, as for somebody who is not checked in.
     */
    fun target(reminderId: String?, attendanceId: String?, openAttendanceId: String?): SelfieVerificationTarget? {
        reminderId.filled()?.let { return SelfieVerificationTarget.Reminder(it) }
        val visit = attendanceId.filled() ?: openAttendanceId.filled() ?: return null
        return SelfieVerificationTarget.Visit(visit)
    }

    /** What is wrong with [reason], counted after trimming as the Flutter form and the server count it. */
    fun reasonError(reason: String): SelfieReasonError? {
        val length = reason.trim().length
        return when {
            length < REASON_MIN -> SelfieReasonError.TOO_SHORT
            length > REASON_MAX -> SelfieReasonError.TOO_LONG
            else -> null
        }
    }

    private fun String?.filled(): String? = this?.trim()?.takeIf { it.isNotEmpty() }
}
