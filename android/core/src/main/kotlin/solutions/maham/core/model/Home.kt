package solutions.maham.core.model

import kotlin.time.Instant
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

/**
 * The counts of `GET dashboard/get-dashboard`. A company and a company role receive [sites] and
 * [guard]; a site supervisor receives [guard] only.
 *
 * @property isCeoAssigned false when nobody holds the CEO role, which the company is warned
 *   about. Missing means "do not warn".
 */
@Serializable
data class DashboardData(
    @Serializable(with = SiteCountsSerializer::class)
    val sites: SiteCounts? = null,
    @Serializable(with = EmployeeCountsSerializer::class)
    val guard: EmployeeCounts? = null,
    @Serializable(with = LenientBooleanSerializer::class)
    val isCeoAssigned: Boolean? = null,
)

/** @property todaySites the sites created today. */
@Serializable
data class SiteCounts(
    @Serializable(with = LenientIntSerializer::class) val totalSites: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val todaySites: Int? = null,
)

/** @property todayGuards the employees created today. */
@Serializable
data class EmployeeCounts(
    @Serializable(with = LenientIntSerializer::class) val totalGuards: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val todayGuards: Int? = null,
)

/**
 * The schedule a guard or a site supervisor can check in to right now
 * (`GET scheduling/running-schedule`). When there is none the server answers with a message
 * only, which reads as a record without [id].
 */
@Serializable
data class RunningSchedule(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = ScheduleSiteSerializer::class)
    val site: ScheduleSite? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val fromDate: Instant? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val toDate: Instant? = null,
) {
    val isRunning: Boolean
        get() = !id.isNullOrEmpty()
}

/**
 * The site of a schedule, as far as the home screen, a check-in and the schedule screens use it.
 *
 * @property location where the site is; only `GET scheduling/assigned-schedules` sends it.
 * @property allowedRadius how far from [location] a punch is accepted, in kilometres; only
 *   `GET scheduling/running-schedule` sends it.
 * @property email the site's contact address; only `GET scheduling/assigned-schedules` sends it,
 *   and [mobile] likewise.
 */
@Serializable
data class ScheduleSite(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val name: String? = null,
    @Serializable(with = AddressSerializer::class)
    val address: Address? = null,
    @Serializable(with = GeoPointSerializer::class)
    val location: GeoPoint? = null,
    @Serializable(with = LenientDoubleSerializer::class)
    val allowedRadius: Double? = null,
    @Serializable(with = LenientStringSerializer::class)
    val email: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val mobile: String? = null,
)

/**
 * One schedule of the caller from `GET scheduling/assigned-schedules`. The server lists only
 * schedules that are neither cancelled nor deleted.
 *
 * @property guard the person the schedule is for: an employee, or the site supervisor for a
 *   supervisor's own schedule.
 * @property instructions the instructions attached to the schedule; their descriptions are HTML.
 */
@Serializable
data class AssignedShift(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val fromDate: Instant? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val toDate: Instant? = null,
    @Serializable(with = ScheduleSiteSerializer::class)
    val site: ScheduleSite? = null,
    @Serializable(with = ShiftTimesSerializer::class)
    val shift: ShiftTimes? = null,
    @Serializable(with = ScheduleAssigneeSerializer::class)
    val guard: ScheduleAssignee? = null,
    val instructions: List<ScheduleInstruction> = emptyList(),
)

/** The person a schedule is for, as `GET scheduling/assigned-schedules` embeds them. */
@Serializable
data class ScheduleAssignee(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val name: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val email: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val mobile: String? = null,
)

/** An instruction attached to a schedule. [description] is HTML. */
@Serializable
data class ScheduleInstruction(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val title: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val description: String? = null,
)

/** @property startTime the start as `HH:mm` on the company's clock; [endTime] likewise. */
@Serializable
data class ShiftTimes(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val shiftName: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val startTime: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val endTime: String? = null,
)

/**
 * One line of `GET scheduling/employee-availability`.
 *
 * @property status `free` when the person has no schedule; otherwise [daysLeft] counts the days
 *   until the running schedule ends.
 * @property gapFreeDays the free days between the running schedule and the next one.
 * @property siteName the site of the running schedule; [scheduleFrom] and [scheduleTo] are its days.
 */
@Serializable
data class EmployeeAvailability(
    @Serializable(with = LenientStringSerializer::class) val guardId: String? = null,
    @Serializable(with = LenientStringSerializer::class) val guardName: String? = null,
    @Serializable(with = LenientIntSerializer::class) val daysLeft: Int? = null,
    @Serializable(with = LenientStringSerializer::class) val status: String? = null,
    @Serializable(with = LenientIntSerializer::class) val gapFreeDays: Int? = null,
    @Serializable(with = LenientStringSerializer::class) val siteId: String? = null,
    @Serializable(with = LenientStringSerializer::class) val siteName: String? = null,
    @Serializable(with = LenientInstantSerializer::class) val scheduleFrom: Instant? = null,
    @Serializable(with = LenientInstantSerializer::class) val scheduleTo: Instant? = null,
) {
    val isFree: Boolean
        get() = status.equals("free", ignoreCase = true)
}

/** An SOS alert as the socket delivers it (`sosAlert`). */
@Serializable
data class SosAlert(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val message: String? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val alertTime: Instant? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val createdAt: Instant? = null,
    @Serializable(with = AddressSerializer::class)
    val address: Address? = null,
    @Serializable(with = PersonSummarySerializer::class)
    val sender: PersonSummary? = null,
) {
    /** When the alert was raised. */
    val raisedAt: Instant?
        get() = createdAt ?: alertTime
}

/** A user as other records embed it: the sender of an alert or a notification, an approver. */
@Serializable
data class PersonSummary(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val name: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val profileImage: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val userType: Int? = null,
    @Serializable(with = LenientStringSerializer::class)
    val guardTypeTitle: String? = null,
)

internal object SiteCountsSerializer : LenientObjectSerializer<SiteCounts>({ SiteCounts.serializer() })

internal object EmployeeCountsSerializer : LenientObjectSerializer<EmployeeCounts>({ EmployeeCounts.serializer() })

internal object ScheduleSiteSerializer : LenientObjectSerializer<ScheduleSite>({ ScheduleSite.serializer() })

internal object ShiftTimesSerializer : LenientObjectSerializer<ShiftTimes>({ ShiftTimes.serializer() })

internal object PersonSummarySerializer : LenientObjectSerializer<PersonSummary>({ PersonSummary.serializer() })

internal object ScheduleAssigneeSerializer : LenientObjectSerializer<ScheduleAssignee>({ ScheduleAssignee.serializer() })
