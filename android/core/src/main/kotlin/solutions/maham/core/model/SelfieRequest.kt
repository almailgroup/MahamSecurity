package solutions.maham.core.model

import kotlin.time.Instant
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

/*
 * The records of `selfie-reminders/…`, the reviewer's side of selfie reminders. Enumerations are
 * kept as the numbers the server sends and read through `solutions.maham.core.selfie`.
 */

/**
 * One selfie request: a guard asked for a selfie during a shift, and what became of it.
 *
 * @property status 2 sent, 3 answered on time, 4 missed, 5 warned, 6 reason given, 7 resolved.
 * @property source 1 a scheduled reminder, 2 one sent by hand.
 * @property graceDeadlineAt the deadline after the warning, which replaces [deadlineAt] when set.
 * @property reviewDecision the company's decision: 1 approved, 2 rejected.
 * @property reviewAction what a rejection does: 1 absent, 2 half day, 3 penalty.
 * @property siteStatus the site supervisor's step: 1 pending, 2 approved, 3 rejected, 4 escalated.
 * @property companyStatus the company's step, with the same numbers.
 * @property actionStatus 1 pending, 2 resolved.
 * @property isDayFinalAttendanceAction this request decides the guard's attendance of the day.
 * @property hasPreviousDayFinalAction a decision of the day existed before this one, which a
 *   revoke can fall back to.
 */
@Serializable
data class SelfieRequest(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = UtcInstantSerializer::class)
    val sentAt: Instant? = null,
    @Serializable(with = UtcInstantSerializer::class)
    val deadlineAt: Instant? = null,
    @Serializable(with = UtcInstantSerializer::class)
    val graceDeadlineAt: Instant? = null,
    @Serializable(with = LenientStringSerializer::class)
    val guardReason: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val selfieImageUrl: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val reviewNotes: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val siteReviewNotes: String? = null,
    @Serializable(with = UtcInstantSerializer::class)
    val reviewedAt: Instant? = null,
    @Serializable(with = LenientIntSerializer::class)
    val source: Int? = null,
    @Serializable(with = SelfieReminderPenaltySerializer::class)
    val penalty: SelfieReminderPenalty? = null,
    @Serializable(with = LenientStringSerializer::class)
    val siteReviewedBy: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val companyReviewedBy: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val reviewDecision: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val reviewAction: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val siteReviewDecision: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val siteReviewAction: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val siteStatus: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val companyStatus: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val actionStatus: Int? = null,
    @Serializable(with = SelfieReminderPersonSerializer::class)
    val guard: SelfieReminderPerson? = null,
    @Serializable(with = SelfieReminderPersonSerializer::class)
    val site: SelfieReminderPerson? = null,
    @Serializable(with = SelfieReminderShiftSerializer::class)
    val shift: SelfieReminderShift? = null,
    @Serializable(with = SelfieReminderPersonSerializer::class)
    val requestedByUser: SelfieReminderPerson? = null,
    @Serializable(with = LenientIntSerializer::class)
    val status: Int? = null,
    @Serializable(with = LenientBooleanSerializer::class)
    val isDayFinalAttendanceAction: Boolean? = null,
    @Serializable(with = LenientBooleanSerializer::class)
    val dayFinalRevoked: Boolean? = null,
    @Serializable(with = LenientBooleanSerializer::class)
    val hasPreviousDayFinalAction: Boolean? = null,
    @Serializable(with = LenientStringSerializer::class)
    val previousDayFinalActionLabel: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val previousDayFinalRejectionActionType: Int? = null,
    @Serializable(with = LenientDoubleSerializer::class)
    val previousDayFinalPenaltyAmount: Double? = null,
)

/** The guard, the site or who sent a request; the guard also has a picture. */
@Serializable
data class SelfieReminderPerson(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val name: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val profileImage: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val userType: Int? = null,
)

/** The shift a request was sent in, with its times as `HH:mm`. */
@Serializable
data class SelfieReminderShift(
    @Serializable(with = LenientStringSerializer::class)
    val shiftName: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val startTime: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val endTime: String? = null,
)

/** The penalty a rejection applied: the site's amount, else the company's. */
@Serializable
data class SelfieReminderPenalty(
    @Serializable(with = LenientDoubleSerializer::class)
    val sitePenaltyAmount: Double? = null,
    @Serializable(with = LenientDoubleSerializer::class)
    val companyPenaltyAmount: Double? = null,
)

/**
 * One step of a request's history.
 *
 * @property eventType 1 approved, 2 rejected, 3 action changed, 4 superseded, 5 escalated, 6 revoked.
 */
@Serializable
data class SelfieReminderHistoryEntry(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val eventType: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val newReviewAction: Int? = null,
    @Serializable(with = LenientDoubleSerializer::class)
    val newPenaltyAmount: Double? = null,
    @Serializable(with = LenientStringSerializer::class)
    val remark: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val performedByName: String? = null,
    @Serializable(with = UtcInstantSerializer::class)
    val performedAt: Instant? = null,
)

/**
 * A decision already taken on the same guard, shift and day: a late check-in, an early
 * check-out or another missed selfie.
 *
 * @property type 1 late check-in, 2 early check-out, 3 missed selfie.
 * @property rejectionActionType 1 absent, 2 half day, 3 penalty, 4 rejected.
 * @property status the request's own state: 1 pending, 2 approved, 3 rejected.
 */
@Serializable
data class SelfieExistingAction(
    @Serializable(with = LenientIntSerializer::class)
    val requestNumber: Int? = null,
    @Serializable(with = LenientStringSerializer::class)
    val requestLabel: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val type: Int? = null,
    @Serializable(with = UtcInstantSerializer::class)
    val scheduledTime: Instant? = null,
    @Serializable(with = UtcInstantSerializer::class)
    val actualTime: Instant? = null,
    @Serializable(with = LenientStringSerializer::class)
    val actionLabel: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val rejectionActionType: Int? = null,
    @Serializable(with = LenientDoubleSerializer::class)
    val penaltyAmount: Double? = null,
    @Serializable(with = LenientIntSerializer::class)
    val status: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val companyStatus: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val siteStatus: Int? = null,
    @Serializable(with = LenientStringSerializer::class)
    val performedByName: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val performedByUserType: Int? = null,
    @Serializable(with = UtcInstantSerializer::class)
    val performedAt: Instant? = null,
    @Serializable(with = UtcInstantSerializer::class)
    val siteApprovedAt: Instant? = null,
)

/** What `GET selfie-reminders/<id>/action-history` adds to a request. */
@Serializable
data class SelfieReminderActions(
    val history: List<SelfieReminderHistoryEntry> = emptyList(),
    @Serializable(with = SelfieShiftContextSerializer::class)
    val shiftContext: SelfieShiftContext? = null,
) {
    /** The decisions of the same shift and day, by their number. */
    val existingActions: List<SelfieExistingAction>
        get() = shiftContext?.displayableExistingActions.orEmpty().sortedBy { it.requestNumber ?: 0 }

    val warningMessageKey: String?
        get() = shiftContext?.warningMessageKey
}

@Serializable
data class SelfieShiftContext(
    val displayableExistingActions: List<SelfieExistingAction> = emptyList(),
    @Serializable(with = LenientStringSerializer::class)
    val warningMessageKey: String? = null,
)

/** A guard who is checked in right now, as the send sheet offers them. */
@Serializable
data class CheckedInGuard(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val name: String? = null,
)

internal object SelfieReminderPersonSerializer : LenientObjectSerializer<SelfieReminderPerson>({ SelfieReminderPerson.serializer() })

internal object SelfieReminderShiftSerializer : LenientObjectSerializer<SelfieReminderShift>({ SelfieReminderShift.serializer() })

internal object SelfieReminderPenaltySerializer : LenientObjectSerializer<SelfieReminderPenalty>({ SelfieReminderPenalty.serializer() })

internal object SelfieShiftContextSerializer : LenientObjectSerializer<SelfieShiftContext>({ SelfieShiftContext.serializer() })
