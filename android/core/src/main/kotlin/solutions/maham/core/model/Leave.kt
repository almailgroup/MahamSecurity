package solutions.maham.core.model

import kotlin.time.Instant
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

/*
 * The records of `leave/…` and of the look-ups the leave form makes. Enumerations are kept as
 * the numbers the server sends and read through the enums of `solutions.maham.core.leave`, so
 * that a value this version does not know never loses the record.
 */

/**
 * The person a leave is for (`userId`). The details and the site supervisor's list send
 * [userType]; the company list does not.
 *
 * @property isActive 1 active, 2 inactive.
 */
@Serializable
data class LeavePerson(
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
    @Serializable(with = LenientIntSerializer::class)
    val isActive: Int? = null,
)

/**
 * Someone who acted on a leave: applied for it, decided it at site or company level, or
 * cancelled it. The company list sends `{}` for nobody, which reads as an actor without a name.
 */
@Serializable
data class LeaveActor(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val name: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val email: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val userType: Int? = null,
) {
    /** True when the record names somebody, as the Flutter helper tells an empty `{}` apart. */
    val isSomebody: Boolean
        get() = !id.isNullOrBlank() || !name.isNullOrBlank()
}

/**
 * One day of a leave: the day as the server stores it (the start of the day on the company's
 * clock, in UTC) and how much of it is taken.
 *
 * @property durationType 1 first half, 2 second half, 3 full day.
 */
@Serializable
data class LeaveDay(
    @Serializable(with = LenientInstantSerializer::class)
    val date: Instant? = null,
    @Serializable(with = LenientIntSerializer::class)
    val durationType: Int? = null,
)

/** A file attached to a leave: `{_id, name, fileUrl, fileType, fileSize}`. */
@Serializable
data class LeaveDocument(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val name: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val fileUrl: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val fileType: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val fileSize: Int? = null,
)

/**
 * A leave request (`GET leave/leave-list`, `leave/get-site-leave-list`, `leave/leave-details/:id`).
 *
 * @property leaveType 1 paid, 2 unpaid, 3 comp off, 4 floater: derived by the server from the
 *   leave type of the policy.
 * @property status the overall state: 1 pending, 2 approved, 3 rejected, 4 cancelled.
 * @property siteStatus the site supervisor's step: 1 pending, 2 approved, 3 rejected,
 *   4 escalated; [companyStatus] the company's step, with the same values.
 * @property appliedByType the account type of who applied.
 * @property companyLeaveTypeId the leave type of the policy the leave was booked against.
 * @property isSalaryReleased the salary of a month of the leave has been released; the leave can
 *   then no longer be changed.
 * @property isPolicyChanged the person's leave policy changed after the leave was approved.
 * @property document the files as the details send them; the lists send [documents].
 * @property siteName the site of the person's latest schedule, else of their employee record.
 */
@Serializable
data class Leave(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LeavePersonSerializer::class)
    val userId: LeavePerson? = null,
    @Serializable(with = LenientIntSerializer::class)
    val leaveType: Int? = null,
    val leaveDate: List<LeaveDay> = emptyList(),
    @Serializable(with = LenientDoubleSerializer::class)
    val totalDays: Double? = null,
    @Serializable(with = LenientStringSerializer::class)
    val reason: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val status: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val siteStatus: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val companyStatus: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val appliedByType: Int? = null,
    @Serializable(with = LeaveActorSerializer::class)
    val appliedBy: LeaveActor? = null,
    @Serializable(with = LeaveActorSerializer::class)
    val siteActionBy: LeaveActor? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val siteActionAt: Instant? = null,
    @Serializable(with = LenientStringSerializer::class)
    val siteRejectionReason: String? = null,
    @Serializable(with = LeaveActorSerializer::class)
    val companyActionBy: LeaveActor? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val companyActionAt: Instant? = null,
    @Serializable(with = LenientStringSerializer::class)
    val companyRejectionReason: String? = null,
    @Serializable(with = LeaveActorSerializer::class)
    val approvedBy: LeaveActor? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val approvedAt: Instant? = null,
    @Serializable(with = LenientStringSerializer::class)
    val rejectionReason: String? = null,
    @Serializable(with = LeaveActorSerializer::class)
    val cancelledBy: LeaveActor? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val cancelledAt: Instant? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val escalatedAt: Instant? = null,
    @Serializable(with = LenientStringSerializer::class)
    val leaveName: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val leaveCode: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val companyLeaveTypeId: String? = null,
    @Serializable(with = LenientBooleanSerializer::class)
    val isCancelled: Boolean? = null,
    @Serializable(with = LenientBooleanSerializer::class)
    val isPolicyChanged: Boolean? = null,
    @Serializable(with = LenientBooleanSerializer::class)
    val isSalaryReleased: Boolean? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val createdAt: Instant? = null,
    val document: List<LeaveDocument> = emptyList(),
    val documents: List<LeaveDocument> = emptyList(),
    @Serializable(with = LenientStringSerializer::class)
    val siteName: String? = null,
) {
    /** The files of the leave, from whichever member the endpoint used. */
    val attachments: List<LeaveDocument>
        get() = document.ifEmpty { documents }
}

/**
 * One rule of a leave type's advance notice: a leave of [leaveDays] days or more must be applied
 * for at least [applyBeforeDays] days before its first day.
 */
@Serializable
data class AdvanceNotice(
    @Serializable(with = LenientDoubleSerializer::class)
    val leaveDays: Double? = null,
    @Serializable(with = LenientIntSerializer::class)
    val applyBeforeDays: Int? = null,
)

/**
 * A leave type of a leave policy (`GET company-leave-policy/company-get-leave-types`).
 *
 * @property leaveType the paid type of the policy: 1 paid; the Flutter form reads 2 as unlimited.
 * @property status 1 active, 2 inactive.
 */
@Serializable
data class LeaveTypeOption(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val leaveName: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val leaveCode: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val leaveType: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val eligibleAfterDays: Int? = null,
    @Serializable(with = LenientDoubleSerializer::class)
    val numberOfDaysPerYear: Double? = null,
    @Serializable(with = LenientDoubleSerializer::class)
    val carryForwardDays: Double? = null,
    @Serializable(with = LenientBooleanSerializer::class)
    val medicalDocumentRequired: Boolean? = null,
    @Serializable(with = LenientBooleanSerializer::class)
    val advanceNoticeRequired: Boolean? = null,
    val advanceNoticeDays: List<AdvanceNotice> = emptyList(),
    @Serializable(with = LenientIntSerializer::class)
    val status: Int? = null,
)

/**
 * The balance of one leave type of a person's leave policy (`leaveBalances` of
 * `GET gaurd/:id/leave-balances`). The server names the numbers `allocatedDays`, `takenDays` and
 * `remainingDays`; the older names [allowed], [consumed] and [remaining] are read as well.
 */
@Serializable
data class LeaveBalance(
    @Serializable(with = LenientStringSerializer::class)
    val companyLeaveTypeId: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val leaveName: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val leaveCode: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val leaveType: Int? = null,
    @Serializable(with = LenientDoubleSerializer::class)
    val allocatedDays: Double? = null,
    @Serializable(with = LenientDoubleSerializer::class)
    val takenDays: Double? = null,
    @Serializable(with = LenientDoubleSerializer::class)
    val remainingDays: Double? = null,
    @Serializable(with = LenientDoubleSerializer::class)
    val allowed: Double? = null,
    @Serializable(with = LenientDoubleSerializer::class)
    val consumed: Double? = null,
    @Serializable(with = LenientDoubleSerializer::class)
    val remaining: Double? = null,
    @Serializable(with = LenientBooleanSerializer::class)
    val medicalDocumentRequired: Boolean? = null,
    @Serializable(with = LenientBooleanSerializer::class)
    val advanceNoticeRequired: Boolean? = null,
    val advanceNoticeDays: List<AdvanceNotice> = emptyList(),
    /** Days that move on to the next leave year. */
    @Serializable(with = LenientIntSerializer::class)
    val carryForwardDays: Int? = null,
    /** Days of service before the leave can be taken. */
    @Serializable(with = LenientIntSerializer::class)
    val eligibleAfterDays: Int? = null,
) {
    /** The days granted for the year. */
    val quota: Double?
        get() = allowed ?: allocatedDays

    /** The days used so far. */
    val used: Double?
        get() = consumed ?: takenDays

    /** The days left: as sent, else the quota less what was used. */
    val left: Double
        get() = remaining ?: remainingDays ?: ((quota ?: 0.0) - (used ?: 0.0))
}

/** The leave policy a person is on, as the balances name it. */
@Serializable
data class LeaveAssignment(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val policyId: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val policyName: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val leaveYearType: Int? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val effectiveFrom: Instant? = null,
)

/**
 * A person's leave balances (`GET gaurd/:id/leave-balances`). Without a policy the server sends
 * no [assignment] and no balances.
 */
@Serializable
data class LeaveBalances(
    @Serializable(with = LeaveAssignmentSerializer::class)
    val assignment: LeaveAssignment? = null,
    val leaveBalances: List<LeaveBalance> = emptyList(),
) {
    val hasPolicy: Boolean
        get() = assignment != null

    /** The balance of the leave type [typeId], if the policy holds it. */
    fun balanceOf(typeId: String?): LeaveBalance? =
        typeId?.let { id -> leaveBalances.firstOrNull { it.companyLeaveTypeId == id } }

    /**
     * The leave types the balances name, which the form offers until the policy's own list has
     * been read, as the Flutter form does. None without a policy.
     */
    fun leaveTypes(): List<LeaveTypeOption> {
        if (!hasPolicy) return emptyList()
        return leaveBalances.mapNotNull { balance ->
            val id = balance.companyLeaveTypeId?.takeIf { it.isNotEmpty() } ?: return@mapNotNull null
            val type = balance.leaveType ?: return@mapNotNull null
            LeaveTypeOption(
                id = id,
                leaveName = balance.leaveName,
                leaveCode = balance.leaveCode,
                leaveType = type,
                numberOfDaysPerYear = balance.allocatedDays,
                medicalDocumentRequired = balance.medicalDocumentRequired,
                advanceNoticeRequired = balance.advanceNoticeRequired,
                advanceNoticeDays = balance.advanceNoticeDays,
            )
        }
    }
}

/** A day the company does not work (`GET holiday-setting/get-holiday-setting`). */
@Serializable
data class Holiday(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val title: String? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val date: Instant? = null,
)

/** What the leave form reads of a site supervisor's record (`supervisor` of `GET site-supervisor/get`). */
@Serializable
data class SiteSupervisorRecord(
    @Serializable(with = LenientInstantSerializer::class)
    val joinDate: Instant? = null,
    @Serializable(with = LenientIntListSerializer::class)
    val weekOffDays: List<Int> = emptyList(),
    @Serializable(with = LenientStringSerializer::class)
    val leavePolicyId: String? = null,
)

/** A site supervisor's details (`GET site-supervisor/get`), as far as the leave form reads them. */
@Serializable
data class SiteSupervisorDetails(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val name: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val email: String? = null,
    @Serializable(with = SiteSupervisorRecordSerializer::class)
    val supervisor: SiteSupervisorRecord? = null,
)

internal object LeavePersonSerializer : LenientObjectSerializer<LeavePerson>({ LeavePerson.serializer() })

internal object LeaveActorSerializer : LenientObjectSerializer<LeaveActor>({ LeaveActor.serializer() })

internal object LeaveAssignmentSerializer : LenientObjectSerializer<LeaveAssignment>({ LeaveAssignment.serializer() })

internal object SiteSupervisorRecordSerializer :
    LenientObjectSerializer<SiteSupervisorRecord>({ SiteSupervisorRecord.serializer() })
