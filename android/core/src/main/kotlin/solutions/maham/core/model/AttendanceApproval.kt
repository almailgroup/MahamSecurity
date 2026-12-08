package solutions.maham.core.model

import kotlin.time.Instant
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

/*
 * The records of `attendance/approval/…` and `attendance/manual/…`: late check-ins and early
 * check-outs waiting for approval, and manual entries of a past day. Enumerations are kept as
 * the numbers the server sends and read through `solutions.maham.core.attendance`.
 */

/** The employee or the site supervisor a request is about. */
@Serializable
data class ApprovalPerson(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val name: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val email: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val profileImage: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val userType: Int? = null,
)

/** The check-in and the check-out of the visit a request is about. */
@Serializable
data class ApprovalVisit(
    @Serializable(with = UtcInstantSerializer::class)
    val checkIn: Instant? = null,
    @Serializable(with = UtcInstantSerializer::class)
    val checkOut: Instant? = null,
)

/**
 * A late check-in or an early check-out waiting for the site supervisor and the company.
 *
 * @property type 1 late check-in, 2 early check-out.
 * @property siteStatus the site supervisor's step: 1 pending, 2 approved, 3 rejected, 4 escalated.
 * @property companyStatus the company's step, with the same numbers.
 * @property minutesDeviation how late the check-in or how early the check-out was.
 * @property rejectionActionType what the company's rejection did: 1 absent, 2 half day, 3 penalty.
 * @property isDayFinalAttendanceAction this rejection decides the person's attendance of the day.
 * @property hasPreviousDayFinalAction a decision of the day existed before this one, which a
 *   revoke can fall back to.
 */
@Serializable
data class AttendanceApproval(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val attendanceId: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val guardId: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val schedulingId: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val type: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val siteStatus: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val companyStatus: Int? = null,
    @Serializable(with = UtcInstantSerializer::class)
    val scheduledTime: Instant? = null,
    @Serializable(with = UtcInstantSerializer::class)
    val actualTime: Instant? = null,
    @Serializable(with = LenientIntSerializer::class)
    val graceMinutes: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val minutesDeviation: Int? = null,
    @Serializable(with = LenientStringSerializer::class)
    val rejectionReason: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val rejectionActionType: Int? = null,
    @Serializable(with = LenientDoubleSerializer::class)
    val penaltyAmount: Double? = null,
    @Serializable(with = LenientBooleanSerializer::class)
    val penaltyRevoked: Boolean? = null,
    @Serializable(with = UtcInstantSerializer::class)
    val rejectedAt: Instant? = null,
    @Serializable(with = UtcInstantSerializer::class)
    val createdAt: Instant? = null,
    @SerialName("guard")
    @Serializable(with = ApprovalPersonSerializer::class)
    val person: ApprovalPerson? = null,
    @Serializable(with = ApprovalVisitSerializer::class)
    val attendance: ApprovalVisit? = null,
    @Serializable(with = LenientBooleanSerializer::class)
    val isRepeatCheckIn: Boolean? = null,
    @Serializable(with = LenientBooleanSerializer::class)
    val isRepeatCheckOut: Boolean? = null,
    @Serializable(with = LenientBooleanSerializer::class)
    val isDayFinalAttendanceAction: Boolean? = null,
    @Serializable(with = LenientBooleanSerializer::class)
    val hasPreviousDayFinalAction: Boolean? = null,
    @Serializable(with = LenientStringSerializer::class)
    val previousDayFinalActionLabel: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val previousDayFinalRejectionActionType: Int? = null,
    @Serializable(with = LenientDoubleSerializer::class)
    val previousDayFinalPenaltyAmount: Double? = null,
)

/** Whose shift and which day a request belongs to, with the decisions already taken on it. */
@Serializable
data class ApprovalShiftContext(
    @Serializable(with = LenientStringSerializer::class)
    val guardName: String? = null,
    @Serializable(with = UtcInstantSerializer::class)
    val shiftDate: Instant? = null,
    @Serializable(with = LenientStringSerializer::class)
    val shiftName: String? = null,
    @Serializable(with = SelfieExistingActionListSerializer::class)
    val displayableExistingActions: List<SelfieExistingAction> = emptyList(),
    @Serializable(with = LenientStringSerializer::class)
    val warningMessageKey: String? = null,
) {
    /** The decisions of the shift by their number; the server's order where numbers repeat. */
    val existingActions: List<SelfieExistingAction>
        get() = displayableExistingActions.sortedBy { it.requestNumber ?: 0 }
}

/**
 * One change of a request.
 *
 * @property eventType 4 a revoke; the other numbers are named through the labels.
 * @property previousStatus the request's status before the change: 1 pending, 2 approved, 3 rejected.
 */
@Serializable
data class ApprovalHistoryEntry(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val eventType: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val previousStatus: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val newStatus: Int? = null,
    @Serializable(with = LenientStringSerializer::class)
    val previousActionLabel: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val newActionLabel: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val previousRejectionActionType: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val newRejectionActionType: Int? = null,
    @Serializable(with = LenientDoubleSerializer::class)
    val previousPenaltyAmount: Double? = null,
    @Serializable(with = LenientDoubleSerializer::class)
    val newPenaltyAmount: Double? = null,
    @Serializable(with = LenientStringSerializer::class)
    val remark: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val performedByName: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val performedByUserType: Int? = null,
    @Serializable(with = UtcInstantSerializer::class)
    val performedAt: Instant? = null,
)

/**
 * The changes of one request of the shift: an approval request or a manual entry.
 *
 * @property requestType of an approval request: 1 late check-in, 2 early check-out.
 * @property actionType of a manual entry: what it does to the day.
 * @property supersededByRequestNumber the newer request that replaced this one.
 */
@Serializable
data class ApprovalHistoryGroup(
    @Serializable(with = LenientStringSerializer::class)
    val approvalRequestId: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val manualEntryRequestId: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val requestNumber: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val requestType: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val actionType: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val status: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val displayStatus: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val supersededByRequestNumber: Int? = null,
    @Serializable(with = ApprovalHistoryEntryListSerializer::class)
    val entries: List<ApprovalHistoryEntry> = emptyList(),
) {
    val requestId: String?
        get() = approvalRequestId ?: manualEntryRequestId

    /** Only a manual entry has an action of the day. */
    val isManualEntry: Boolean
        get() = manualEntryRequestId != null || actionType != null

    /** The status as the server shows it, else the stored one. */
    val shownStatus: Int?
        get() = displayStatus ?: status
}

/** What the details of a request add to the request itself. */
@Serializable
internal data class ApprovalDetailExtras(
    @Serializable(with = ApprovalShiftContextSerializer::class)
    val shiftContext: ApprovalShiftContext? = null,
    @Serializable(with = ApprovalHistoryEntryListSerializer::class)
    val requestActionHistory: List<ApprovalHistoryEntry> = emptyList(),
    @Serializable(with = ApprovalHistoryGroupListSerializer::class)
    val shiftActionHistoryByRequest: List<ApprovalHistoryGroup> = emptyList(),
)

/** A late check-in or early check-out request in full (`GET attendance/approval/detail`). */
data class AttendanceApprovalDetail(
    val approval: AttendanceApproval,
    val shiftContext: ApprovalShiftContext? = null,
    val requestHistory: List<ApprovalHistoryEntry> = emptyList(),
    val historyGroups: List<ApprovalHistoryGroup> = emptyList(),
)

/** The site a manual entry was asked for. */
@Serializable
data class ManualEntrySite(
    @Serializable(with = LenientStringSerializer::class)
    val name: String? = null,
)

/**
 * A manual entry request. Times are the server's `HH:mm` on the company's clock.
 *
 * @property actionType what it does to the day: 1 penalty, 2 half day, 3 absent, 4 delete a
 *   visit, 5 change a visit's times; none for check-in and check-out times alone.
 * @property appliedActionType what the company applied, which may differ from what was asked.
 * @property status 1 pending, 2 applied, 3 rejected, 4 withdrawn, 5 replaced, 6 revoked.
 * @property source 1 a site supervisor asked, 2 the company entered it.
 * @property attendanceId the visit a delete or a change is about.
 * @property targetAttendance that visit as it is now; on the list only.
 */
@Serializable
data class ManualEntryRequest(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val guardId: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val siteManagementId: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val schedulingId: String? = null,
    @Serializable(with = UtcInstantSerializer::class)
    val date: Instant? = null,
    @Serializable(with = LenientIntSerializer::class)
    val actionType: Int? = null,
    @Serializable(with = LenientStringSerializer::class)
    val checkInTime: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val checkOutTime: String? = null,
    @Serializable(with = LenientDoubleSerializer::class)
    val penaltyAmount: Double? = null,
    @Serializable(with = LenientIntSerializer::class)
    val appliedActionType: Int? = null,
    @Serializable(with = LenientStringSerializer::class)
    val appliedCheckInTime: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val appliedCheckOutTime: String? = null,
    @Serializable(with = LenientDoubleSerializer::class)
    val appliedPenaltyAmount: Double? = null,
    @Serializable(with = LenientStringSerializer::class)
    val reason: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val status: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val source: Int? = null,
    @Serializable(with = SelfieReminderPersonSerializer::class)
    val requestedByUser: SelfieReminderPerson? = null,
    @Serializable(with = SelfieReminderPersonSerializer::class)
    val appliedByUser: SelfieReminderPerson? = null,
    @Serializable(with = SelfieReminderPersonSerializer::class)
    val rejectedByUser: SelfieReminderPerson? = null,
    @Serializable(with = UtcInstantSerializer::class)
    val appliedAt: Instant? = null,
    @Serializable(with = UtcInstantSerializer::class)
    val rejectedAt: Instant? = null,
    @Serializable(with = LenientStringSerializer::class)
    val rejectionReason: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val attendanceId: String? = null,
    @Serializable(with = UtcInstantSerializer::class)
    val createdAt: Instant? = null,
    @SerialName("guard")
    @Serializable(with = ApprovalPersonSerializer::class)
    val person: ApprovalPerson? = null,
    @Serializable(with = ManualEntrySiteSerializer::class)
    val site: ManualEntrySite? = null,
    @Serializable(with = SelfieReminderShiftSerializer::class)
    val shift: SelfieReminderShift? = null,
    @Serializable(with = ApprovalVisitSerializer::class)
    val targetAttendance: ApprovalVisit? = null,
    @Serializable(with = LenientBooleanSerializer::class)
    val isDayFinalAttendanceAction: Boolean? = null,
    @Serializable(with = LenientBooleanSerializer::class)
    val hasPreviousDayFinalAction: Boolean? = null,
    @Serializable(with = LenientStringSerializer::class)
    val previousDayFinalActionLabel: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val previousDayFinalRejectionActionType: Int? = null,
    @Serializable(with = LenientDoubleSerializer::class)
    val previousDayFinalPenaltyAmount: Double? = null,
) {
    /**
     * The details carry no visit, no day-final flags and no earlier final action; the list's
     * row keeps those, and the person's picture and account type.
     */
    fun keepingListFields(row: ManualEntryRequest?): ManualEntryRequest {
        row ?: return this
        return copy(
            targetAttendance = targetAttendance ?: row.targetAttendance,
            isDayFinalAttendanceAction = isDayFinalAttendanceAction ?: row.isDayFinalAttendanceAction,
            hasPreviousDayFinalAction = hasPreviousDayFinalAction ?: row.hasPreviousDayFinalAction,
            previousDayFinalActionLabel = previousDayFinalActionLabel ?: row.previousDayFinalActionLabel,
            previousDayFinalRejectionActionType = previousDayFinalRejectionActionType ?: row.previousDayFinalRejectionActionType,
            previousDayFinalPenaltyAmount = previousDayFinalPenaltyAmount ?: row.previousDayFinalPenaltyAmount,
            site = site?.takeUnless { it.name.isNullOrBlank() } ?: row.site,
            person = person?.copy(
                profileImage = person.profileImage ?: row.person?.profileImage,
                userType = person.userType ?: row.person?.userType,
            ) ?: row.person,
        )
    }
}

/** One manual entry request of the shift's day as it stands now: an applied one shows what was applied. */
@Serializable
data class ManualDayRequest(
    @Serializable(with = LenientStringSerializer::class)
    val requestId: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val requestNumber: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val actionType: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val status: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val displayStatus: Int? = null,
    @Serializable(with = LenientStringSerializer::class)
    val checkInTime: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val checkOutTime: String? = null,
    @Serializable(with = LenientDoubleSerializer::class)
    val penaltyAmount: Double? = null,
    @Serializable(with = LenientStringSerializer::class)
    val performedByName: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val performedByUserType: Int? = null,
    @Serializable(with = UtcInstantSerializer::class)
    val performedAt: Instant? = null,
) {
    val shownStatus: Int?
        get() = displayStatus ?: status
}

/** The shift's day and its manual entry requests, in the order of their numbers. */
@Serializable
data class ManualShiftContext(
    @Serializable(with = LenientStringSerializer::class)
    val guardName: String? = null,
    @Serializable(with = UtcInstantSerializer::class)
    val shiftDate: Instant? = null,
    @Serializable(with = LenientStringSerializer::class)
    val shiftName: String? = null,
    @Serializable(with = ManualDayRequestListSerializer::class)
    val dayRequests: List<ManualDayRequest> = emptyList(),
)

/** What `GET attendance/manual/shift-context` answers. */
@Serializable
internal data class ManualShiftContextAnswer(
    @Serializable(with = ManualShiftContextSerializer::class)
    val shiftContext: ManualShiftContext? = null,
)

/** What the details of a manual entry add to the request itself. */
@Serializable
internal data class ManualEntryDetailExtras(
    @Serializable(with = ManualShiftContextSerializer::class)
    val shiftContext: ManualShiftContext? = null,
    @Serializable(with = ApprovalHistoryEntryListSerializer::class)
    val requestActionHistory: List<ApprovalHistoryEntry> = emptyList(),
    @Serializable(with = ApprovalHistoryGroupListSerializer::class)
    val shiftActionHistoryByRequest: List<ApprovalHistoryGroup> = emptyList(),
)

/** A manual entry request in full (`GET attendance/manual/detail`). */
data class ManualEntryDetail(
    val request: ManualEntryRequest,
    val shiftContext: ManualShiftContext? = null,
    val requestHistory: List<ApprovalHistoryEntry> = emptyList(),
    val historyGroups: List<ApprovalHistoryGroup> = emptyList(),
)

internal object ApprovalPersonSerializer : LenientObjectSerializer<ApprovalPerson>({ ApprovalPerson.serializer() })

internal object ApprovalVisitSerializer : LenientObjectSerializer<ApprovalVisit>({ ApprovalVisit.serializer() })

internal object ApprovalShiftContextSerializer : LenientObjectSerializer<ApprovalShiftContext>({ ApprovalShiftContext.serializer() })

internal object ManualEntrySiteSerializer : LenientObjectSerializer<ManualEntrySite>({ ManualEntrySite.serializer() })

internal object ManualShiftContextSerializer : LenientObjectSerializer<ManualShiftContext>({ ManualShiftContext.serializer() })

internal object SelfieExistingActionListSerializer :
    LenientObjectListSerializer<SelfieExistingAction>({ SelfieExistingAction.serializer() })

internal object ApprovalHistoryEntryListSerializer :
    LenientObjectListSerializer<ApprovalHistoryEntry>({ ApprovalHistoryEntry.serializer() })

internal object ApprovalHistoryGroupListSerializer :
    LenientObjectListSerializer<ApprovalHistoryGroup>({ ApprovalHistoryGroup.serializer() })

internal object ManualDayRequestListSerializer : LenientObjectListSerializer<ManualDayRequest>({ ManualDayRequest.serializer() })
