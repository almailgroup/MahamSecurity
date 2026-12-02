package solutions.maham.core.model

import kotlin.time.Instant
import kotlinx.serialization.KSerializer
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.descriptors.PrimitiveKind
import kotlinx.serialization.descriptors.PrimitiveSerialDescriptor
import kotlinx.serialization.descriptors.SerialDescriptor
import kotlinx.serialization.descriptors.nullable
import kotlinx.serialization.encoding.Decoder
import kotlinx.serialization.encoding.Encoder

/**
 * What a day of attendance counts as (`status` and `autoAttendanceStatus` of a day record).
 * The values are the server's `DailyAttendanceStatus`.
 */
enum class DailyAttendanceStatus(val value: Int) {
    PRESENT(1),
    ABSENT(2),
    LEAVE(3),
    HOLIDAY(4),

    /** The weekly day off; the server calls it "company not available". */
    WEEK_OFF(5),

    /** A schedule exists for the day and nothing has been recorded yet. */
    SCHEDULED(6);

    companion object {
        fun of(value: Int?): DailyAttendanceStatus? = entries.firstOrNull { it.value == value }
    }
}

/** Where a late check-in or an early check-out stands with the site or with the company. */
enum class ApprovalStatus(val value: Int) {
    PENDING(1),
    APPROVED(2),
    REJECTED(3),

    /** Passed on to the company because the site did not answer in time. */
    ESCALATED(4);

    companion object {
        fun of(value: Int?): ApprovalStatus? = entries.firstOrNull { it.value == value }
    }
}

/** A status the app does not know reads as "no status", as in the Flutter app. */
internal object ApprovalStatusSerializer : KSerializer<ApprovalStatus?> {
    override val descriptor: SerialDescriptor =
        PrimitiveSerialDescriptor("solutions.maham.core.model.ApprovalStatus", PrimitiveKind.INT).nullable

    override fun deserialize(decoder: Decoder): ApprovalStatus? =
        ApprovalStatus.of(LenientIntSerializer.deserialize(decoder))

    override fun serialize(encoder: Encoder, value: ApprovalStatus?) =
        LenientIntSerializer.serialize(encoder, value?.value)
}

/**
 * One day of one person's attendance. `GET attendance/daily-attendance/user-list` sends the
 * caller's own days, `GET attendance/daily-attendance/list` the days of the employees and
 * site supervisors, and `GET attendance/daily-attendance/get-one` a single day. All of them
 * come newest day first.
 *
 * @property date the day; shown on the company's clock.
 * @property status what the day was set to; [autoAttendanceStatus] what the server worked out
 *   from the schedule and the check-ins. Both hold a [DailyAttendanceStatus] value.
 * @property effectiveMinutes the time that counts as worked; [grossMinutes] the time between
 *   the first check-in and the last check-out.
 * @property guard whose day it is: an employee or a site supervisor. Not sent with the
 *   caller's own days.
 * @property attendances the check-ins of the day; one without [AttendancePunch.checkOut] is
 *   still running.
 * @property manualEntrySource 2 when a manual entry of the day was made by the company.
 * @property hasManualEntryAction a manual entry set the day's outcome; [manualEntryActionType]
 *   is 1 for a penalty, 2 for half a day and 3 for absent.
 * @property hasApprovalRejection a rejected approval set the day's outcome;
 *   [approvalRejectionActionType] is 1 for absent, 2 for half a day and 3 for a penalty.
 * @property dayFinalActionType the outcome that stands for the day, counted like
 *   [approvalRejectionActionType]; [dayFinalActionSource] is 1 when it came from an approval
 *   and 2 when it came from a missed selfie; [dayFinalActionApprovalType] is 2 for an early
 *   check-out and anything else for a late check-in.
 */
@Serializable
data class DailyAttendance(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = UtcInstantSerializer::class)
    val date: Instant? = null,
    @Serializable(with = LenientIntSerializer::class)
    val status: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val autoAttendanceStatus: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val grossMinutes: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val effectiveMinutes: Int? = null,
    @Serializable(with = PersonSummarySerializer::class)
    val guard: PersonSummary? = null,
    val attendances: List<AttendancePunch> = emptyList(),
    @Serializable(with = AttendanceScheduleSerializer::class)
    val schedule: AttendanceSchedule? = null,
    @Serializable(with = ScheduleSiteSerializer::class)
    val site: ScheduleSite? = null,
    @Serializable(with = ShiftTimesSerializer::class)
    val shifting: ShiftTimes? = null,
    val pendingManualEntryRequests: List<PendingManualEntryRequest> = emptyList(),
    val selfieReminders: List<SelfieReminder> = emptyList(),
    @Serializable(with = LenientIntSerializer::class)
    val manualEntrySource: Int? = null,
    @Serializable(with = LenientStringSerializer::class)
    val manualEntryRequestedByName: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val manualEntryAppliedByName: String? = null,
    @Serializable(with = LenientBooleanSerializer::class)
    val hasManualEntryAction: Boolean? = null,
    @Serializable(with = LenientIntSerializer::class)
    val manualEntryActionType: Int? = null,
    @Serializable(with = LenientDoubleSerializer::class)
    val manualEntryPenaltyAmount: Double? = null,
    @Serializable(with = LenientBooleanSerializer::class)
    val hasApprovalRejection: Boolean? = null,
    @Serializable(with = LenientIntSerializer::class)
    val approvalRejectionActionType: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val dayFinalActionSource: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val dayFinalActionType: Int? = null,
    @Serializable(with = LenientDoubleSerializer::class)
    val dayFinalActionPenaltyAmount: Double? = null,
    @Serializable(with = LenientIntSerializer::class)
    val dayFinalActionApprovalType: Int? = null,
)

/**
 * One check-in of a day with its check-out.
 *
 * @property autoCheckedOut the server closed it because the user never checked out.
 * @property manualCheckIn the check-in time was entered by hand; [manualCheckInByName] by whom.
 * @property checkInApprovalStatus where the late check-in stands when no request record is
 *   attached; [checkInApprovalRequest] is that record. The check-out members are the same for
 *   an early check-out.
 * @property selfieVerifications the picture taken at check-in; [checkOutSelfieVerifications]
 *   the one taken at check-out.
 */
@Serializable
data class AttendancePunch(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = UtcInstantSerializer::class)
    val checkIn: Instant? = null,
    @Serializable(with = UtcInstantSerializer::class)
    val checkOut: Instant? = null,
    @Serializable(with = LenientBooleanSerializer::class)
    val autoCheckedOut: Boolean? = null,
    @Serializable(with = LenientBooleanSerializer::class)
    val manualCheckIn: Boolean? = null,
    @Serializable(with = LenientBooleanSerializer::class)
    val manualCheckOut: Boolean? = null,
    @Serializable(with = PunchLocationSerializer::class)
    val checkInLocation: PunchLocation? = null,
    @Serializable(with = PunchLocationSerializer::class)
    val checkOutLocation: PunchLocation? = null,
    @Serializable(with = ApprovalStatusSerializer::class)
    val checkInApprovalStatus: ApprovalStatus? = null,
    @Serializable(with = ApprovalStatusSerializer::class)
    val checkOutApprovalStatus: ApprovalStatus? = null,
    @Serializable(with = ApprovalRequestSerializer::class)
    val checkInApprovalRequest: ApprovalRequest? = null,
    @Serializable(with = ApprovalRequestSerializer::class)
    val checkOutApprovalRequest: ApprovalRequest? = null,
    @Serializable(with = SelfieVerificationSerializer::class)
    val selfieVerifications: SelfieVerification? = null,
    @Serializable(with = SelfieVerificationSerializer::class)
    val checkOutSelfieVerifications: SelfieVerification? = null,
    @Serializable(with = LenientStringSerializer::class)
    val manualCheckInByName: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val manualCheckOutByName: String? = null,
    @Serializable(with = LenientDoubleSerializer::class)
    val checkInPenaltyAmount: Double? = null,
    @Serializable(with = LenientDoubleSerializer::class)
    val checkOutPenaltyAmount: Double? = null,
) {
    val isManual: Boolean
        get() = manualCheckIn == true || manualCheckOut == true
}

/** Where a check-in or a check-out was made. */
@Serializable
data class PunchLocation(
    @Serializable(with = AddressSerializer::class)
    val address: Address? = null,
    @Serializable(with = GeoPointSerializer::class)
    val location: GeoPoint? = null,
) {
    /** True when the point can be put on a map. */
    val hasPoint: Boolean
        get() = location?.latitude != null && location.longitude != null
}

/**
 * The request to accept a late check-in or an early check-out. The site answers first, then
 * the company.
 */
@Serializable
data class ApprovalRequest(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = ApprovalStatusSerializer::class)
    val siteStatus: ApprovalStatus? = null,
    @Serializable(with = ApprovalStatusSerializer::class)
    val companyStatus: ApprovalStatus? = null,
)

/** @property imageUrl the stored path of the picture, or a full address. */
@Serializable
data class SelfieVerification(
    @Serializable(with = LenientStringSerializer::class)
    val imageUrl: String? = null,
)

/** The schedule a day belongs to. A day without one cannot take a manual entry. */
@Serializable
data class AttendanceSchedule(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
)

/**
 * A manual change of a day that still waits for an answer.
 *
 * @property actionType 1 penalty, 2 half a day, 3 absent, 4 delete, 5 edited times.
 * @property checkInTime the requested times, as the requester typed them; [checkOutTime] likewise.
 */
@Serializable
data class PendingManualEntryRequest(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val actionType: Int? = null,
    @Serializable(with = LenientStringSerializer::class)
    val checkInTime: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val checkOutTime: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val requestedByName: String? = null,
)

/**
 * A request to send a selfie during the shift, with the answer.
 *
 * @property source 1 when the schedule sent it, 2 when a person did.
 * @property selfieImageUrl the stored path of the picture that was sent back.
 */
@Serializable
data class SelfieReminder(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = UtcInstantSerializer::class)
    val sentAt: Instant? = null,
    @Serializable(with = LenientIntSerializer::class)
    val source: Int? = null,
    @Serializable(with = LenientStringSerializer::class)
    val selfieImageUrl: String? = null,
    @Serializable(with = UtcInstantSerializer::class)
    val selfieUploadedAt: Instant? = null,
)

/** A site as a filter offers it (`GET site/site-list`). */
@Serializable
data class SiteOption(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val name: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val email: String? = null,
) {
    val label: String
        get() = nameWithEmail(name, email)
}

/**
 * An employee as a filter offers it (`GET gaurd/guard-list`).
 *
 * @property siteId the site the employee belongs to: the one on the record, else the one of
 *   the employee details, else the attached site record.
 */
@Serializable
data class EmployeeOption(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val name: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val email: String? = null,
    @SerialName("siteId")
    @Serializable(with = LenientStringSerializer::class)
    val assignedSiteId: String? = null,
    @Serializable(with = EmployeeSiteSerializer::class)
    val guard: EmployeeSite? = null,
    @Serializable(with = EmployeeSiteDetailsSerializer::class)
    val siteDetails: EmployeeSiteDetails? = null,
    /** 1 active, 2 inactive. */
    @Serializable(with = LenientIntSerializer::class)
    val isActive: Int? = null,
) {
    val siteId: String?
        get() = assignedSiteId ?: guard?.siteId ?: siteDetails?.id

    val label: String
        get() = nameWithEmail(name, email)
}

/**
 * The employee details of an employee, as far as a filter and the leave form read them.
 *
 * @property weekOffDays the weekly days off, 0 (Sunday) to 6 (Saturday).
 * @property guardNumber the employee number, which tells apart two employees of the same name.
 */
@Serializable
data class EmployeeSite(
    @Serializable(with = LenientStringSerializer::class)
    val siteId: String? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val joinDate: Instant? = null,
    @Serializable(with = LenientIntListSerializer::class)
    val weekOffDays: List<Int> = emptyList(),
    @Serializable(with = LenientStringSerializer::class)
    val guardNumber: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val leavePolicyId: String? = null,
)

@Serializable
data class EmployeeSiteDetails(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
)

/** "Name (email)", or whichever of the two there is. */
private fun nameWithEmail(name: String?, email: String?): String {
    val cleanName = name?.trim().orEmpty()
    val cleanEmail = email?.trim().orEmpty()
    return when {
        cleanName.isNotEmpty() && cleanEmail.isNotEmpty() -> "$cleanName ($cleanEmail)"
        cleanName.isNotEmpty() -> cleanName
        else -> cleanEmail
    }
}

internal object PunchLocationSerializer : LenientObjectSerializer<PunchLocation>({ PunchLocation.serializer() })

internal object ApprovalRequestSerializer : LenientObjectSerializer<ApprovalRequest>({ ApprovalRequest.serializer() })

internal object SelfieVerificationSerializer :
    LenientObjectSerializer<SelfieVerification>({ SelfieVerification.serializer() })

internal object AttendanceScheduleSerializer :
    LenientObjectSerializer<AttendanceSchedule>({ AttendanceSchedule.serializer() })

internal object EmployeeSiteSerializer : LenientObjectSerializer<EmployeeSite>({ EmployeeSite.serializer() })

internal object EmployeeSiteDetailsSerializer :
    LenientObjectSerializer<EmployeeSiteDetails>({ EmployeeSiteDetails.serializer() })
