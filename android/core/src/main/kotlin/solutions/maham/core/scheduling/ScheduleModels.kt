package solutions.maham.core.scheduling

import java.time.LocalDate
import java.time.ZoneId
import kotlin.time.Instant
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.Transient
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import solutions.maham.core.model.LenientInstantSerializer
import solutions.maham.core.model.LenientIntSerializer
import solutions.maham.core.model.LenientObjectListSerializer
import solutions.maham.core.model.LenientObjectSerializer
import solutions.maham.core.model.LenientStringSerializer
import solutions.maham.core.model.ScheduleInstruction
import solutions.maham.core.repository.Workforce
import solutions.maham.core.time.dayAt

/**
 * A person or a site a schedule points to, with the flags that decide what can still be done
 * with the schedule.
 *
 * @property isActive 1 active, 2 inactive.
 */
@Serializable
data class ScheduleParty(
    @Serializable(with = LenientStringSerializer::class)
    val name: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val email: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val mobile: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val isActive: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val isDeleted: Int? = null,
) {
    val isDeletedRecord: Boolean
        get() = isDeleted == 1

    val isInactive: Boolean
        get() = isActive == 2
}

/** The shift of a schedule: its name and hours, `HH:mm`. */
@Serializable
data class ScheduleShift(
    @Serializable(with = LenientStringSerializer::class)
    val shiftName: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val startTime: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val endTime: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val isActive: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val isDeleted: Int? = null,
) {
    val isDeletedRecord: Boolean
        get() = isDeleted == 1

    val isInactive: Boolean
        get() = isActive == 2
}

/**
 * One schedule of the company (`GET scheduling/scheduling-list`): a person at a site in a shift
 * between two days.
 *
 * @property assigneeUserType the person's account type; older schedules leave it out, which
 *   means an employee.
 * @property isCancel 1 active; every other value is cancelled, as on the web panel.
 * @property guard the person, also for a site supervisor.
 */
@Serializable
data class CompanySchedule(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val shiftId: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val assigneeId: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val assigneeUserType: Int? = null,
    @Serializable(with = LenientStringSerializer::class)
    val siteManagementId: String? = null,
    @SerialName("siteId")
    @Serializable(with = LenientStringSerializer::class)
    val siteIdAlias: String? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val fromDate: Instant? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val toDate: Instant? = null,
    @Serializable(with = LenientIntSerializer::class)
    val isCancel: Int? = null,
    @Serializable(with = ScheduleInstructionListSerializer::class)
    val instructions: List<ScheduleInstruction> = emptyList(),
    @Serializable(with = SchedulePartySerializer::class)
    val guard: ScheduleParty? = null,
    @Serializable(with = SchedulePartySerializer::class)
    val site: ScheduleParty? = null,
    @Serializable(with = ScheduleShiftSerializer::class)
    val shift: ScheduleShift? = null,
) {
    val siteId: String?
        get() = siteManagementId?.takeIf { it.isNotBlank() } ?: siteIdAlias?.takeIf { it.isNotBlank() }

    val isActiveSchedule: Boolean
        get() = isCancel == ACTIVE_SCHEDULE

    /** A schedule without a type is an employee's. */
    val workforce: Workforce
        get() = Workforce.entries.firstOrNull { it.accountType.value == assigneeUserType } ?: Workforce.EMPLOYEES

    fun fromDay(zone: ZoneId): LocalDate? = fromDate?.dayAt(zone)

    fun toDay(zone: ZoneId): LocalDate? = toDate?.dayAt(zone)

    val instructionIds: List<String>
        get() = instructions.mapNotNull { it.id?.takeIf(String::isNotBlank) }

    companion object {
        const val ACTIVE_SCHEDULE = 1
        const val CANCELLED_SCHEDULE = 2
    }
}

/**
 * Which schedules to list. Days are `yyyy-MM-dd` on the company's calendar.
 *
 * @property search matched by the server against the person, the site and the shift.
 * @property isCancel 1 active, 2 cancelled, null both.
 */
data class CompanyScheduleQuery(
    val search: String? = null,
    val isCancel: Int? = null,
    val siteId: String? = null,
    val assigneeId: String? = null,
    val fromDate: String? = null,
    val toDate: String? = null,
    val workforce: Workforce? = null,
)

/** What the schedule form sends (`POST scheduling/add-scheduling`, `PUT scheduling/update-scheduling`). */
data class ScheduleDraft(
    val siteId: String,
    val shiftId: String,
    val assigneeId: String,
    val workforce: Workforce,
    val fromDate: LocalDate,
    val toDate: LocalDate,
    val instructionIds: List<String>,
) {
    fun body(scheduleId: String?): JsonObject = JsonObject(
        buildMap {
            put("siteId", JsonPrimitive(siteId))
            put("shiftId", JsonPrimitive(shiftId))
            put("assigneeId", JsonPrimitive(assigneeId))
            put("assigneeUserType", JsonPrimitive(workforce.accountType.value))
            put("fromDate", JsonPrimitive(fromDate.toString()))
            put("toDate", JsonPrimitive(toDate.toString()))
            put("instructions", JsonArray(instructionIds.map(::JsonPrimitive)))
            if (scheduleId != null) put("schedulingId", JsonPrimitive(scheduleId))
        },
    )
}

/**
 * What "Change Period" sends (`POST scheduling/change-period`): new hours for some days of one
 * schedule, for one or more people.
 *
 * @property startTime `HH:mm`; [endTime] likewise.
 * @property shiftName Morning, Afternoon or Evening; null lets the server name a shift with hours of its own.
 */
data class PeriodChangeDraft(
    val assigneeIds: List<String>,
    val scheduleId: String?,
    val siteId: String?,
    val workforce: Workforce,
    val fromDate: LocalDate,
    val toDate: LocalDate,
    val startTime: String,
    val endTime: String,
    val shiftName: String?,
) {
    fun body(): JsonObject = JsonObject(
        buildMap {
            put("assigneeIds", JsonArray(assigneeIds.map(::JsonPrimitive)))
            put("assigneeUserType", JsonPrimitive(workforce.accountType.value))
            put("fromDate", JsonPrimitive(fromDate.toString()))
            put("toDate", JsonPrimitive(toDate.toString()))
            put("startTime", JsonPrimitive(startTime))
            put("endTime", JsonPrimitive(endTime))
            scheduleId?.takeIf { it.isNotEmpty() }?.let { put("schedulingId", JsonPrimitive(it)) }
            siteId?.takeIf { it.isNotEmpty() }?.let { put("siteId", JsonPrimitive(it)) }
            shiftName?.takeIf { it.isNotEmpty() }?.let { put("shiftName", JsonPrimitive(it)) }
        },
    )
}

/**
 * How a change of period went. The server changes what it can and says how much.
 *
 * @property message the server's own sentence, in the user's language.
 */
@Serializable
data class PeriodChangeOutcome(
    @Serializable(with = LenientIntSerializer::class)
    val successCount: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val total: Int? = null,
    @Transient
    val message: String? = null,
) {
    /** Some of the people kept their old hours. */
    val isPartial: Boolean
        get() = successCount != null && total != null && successCount < total
}

/**
 * A site without anyone of one kind on it (`GET dashboard/sites-without-assigned-guard`,
 * `GET dashboard/unassigned-site-managements`).
 */
@Serializable
data class UnstaffedSite(
    @Serializable(with = LenientStringSerializer::class)
    val siteManagementId: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val siteName: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val email: String? = null,
)

internal object SchedulePartySerializer : LenientObjectSerializer<ScheduleParty>({ ScheduleParty.serializer() })

internal object ScheduleShiftSerializer : LenientObjectSerializer<ScheduleShift>({ ScheduleShift.serializer() })

internal object ScheduleInstructionListSerializer : LenientObjectListSerializer<ScheduleInstruction>({ ScheduleInstruction.serializer() })
