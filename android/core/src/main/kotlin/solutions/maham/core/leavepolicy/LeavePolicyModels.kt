package solutions.maham.core.leavepolicy

import java.time.LocalDate
import java.time.ZoneOffset
import kotlin.math.abs
import kotlin.time.Instant
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.add
import kotlinx.serialization.json.addJsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonArray
import solutions.maham.core.model.LeaveTypeOption
import solutions.maham.core.model.LenientInstantSerializer
import solutions.maham.core.model.LenientIntSerializer
import solutions.maham.core.model.LenientObjectListSerializer
import solutions.maham.core.model.LenientStringSerializer
import solutions.maham.core.time.dayAt

/** A leave policy's year (`CompanyLeaveYearType`). */
enum class LeaveYearType(val code: Int) {
    CALENDAR(1),
    FINANCIAL(2),
    ANNIVERSARY(3),
    ;

    companion object {
        fun of(code: Int?): LeaveYearType? = entries.firstOrNull { it.code == code }

        /** The number the server writes, or the older names `Calendar year`, `Financial year` and `Anniversary`. */
        fun of(value: String?): LeaveYearType? {
            val text = value?.trim()?.lowercase() ?: return null
            text.toIntOrNull()?.let { return of(it) }
            return when (text) {
                "calendar", "calendar year" -> CALENDAR
                "financial", "financial year" -> FINANCIAL
                "anniversary", "anniversary year" -> ANNIVERSARY
                else -> null
            }
        }
    }
}

/** Who a leave policy is for (`LeavePolicyApplicableFor`). */
enum class LeavePolicyAudience(val code: Int) {
    EMPLOYEE(1),
    SITE(2),
    BOTH(3),
    ;

    companion object {
        /** Older policies have no audience and belong to employees. */
        fun of(code: Int?): LeavePolicyAudience = entries.firstOrNull { it.code == code } ?: EMPLOYEE
    }
}

/**
 * A company's leave policy as the list reads it (`GET company-leave-policy/company-get-leave-policies`).
 *
 * @property financialYearStart the first day of a financial year.
 * @property totalLeaves the days of all the policy's types, as the server adds them up.
 */
@Serializable
data class CompanyLeavePolicy(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val policyName: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val leaveYearType: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val applicableFor: Int? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val financialYearStart: Instant? = null,
    @Serializable(with = LenientIntSerializer::class)
    val totalLeaves: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val totalDaysPerYear: Int? = null,
    @Serializable(with = LeaveTypeOptionListSerializer::class)
    val leaveTypes: List<LeaveTypeOption> = emptyList(),
) {
    val yearType: LeaveYearType?
        get() = LeaveYearType.of(leaveYearType)

    val audience: LeavePolicyAudience
        get() = LeavePolicyAudience.of(applicableFor)

    /** The financial year's first day as the server stored it, which is midnight in UTC. */
    val startDay: LocalDate?
        get() = financialYearStart?.dayAt(ZoneOffset.UTC)

    /** The days the policy gives in a year: the server's total, else the types' days. */
    val totalDays: Int
        get() = totalLeaves?.takeIf { it > 0 }
            ?: totalDaysPerYear?.takeIf { it > 0 }
            ?: leaveTypes.sumOf { (it.numberOfDaysPerYear ?: 0.0).toInt() }
}

internal object LeaveTypeOptionListSerializer : LenientObjectListSerializer<LeaveTypeOption>({ LeaveTypeOption.serializer() })

/** One notice rule of a leave type: leave of [leaveDays] or more is applied for [applyBeforeDays] ahead. */
data class LeaveNoticeRule(val leaveDays: Double, val applyBeforeDays: Int)

/** One leave type of a company policy (`GET company-leave-policy/company-get-leave-types`). */
data class CompanyLeaveType(
    val id: String,
    val name: String,
    val code: String = "",
    val isActive: Boolean = true,
    val isPaid: Boolean = true,
    val eligibleAfterDays: Int = 0,
    val daysPerYear: Int,
    val carryForwardDays: Int = 0,
    val medicalDocumentRequired: Boolean = false,
    val advanceNoticeRequired: Boolean = false,
    val noticeRules: List<LeaveNoticeRule> = emptyList(),
) {
    /** The type as the server takes it; [storedId] names a type that is saved already. */
    fun draft(storedId: String? = null) = CompanyLeaveTypeDraft(
        id = storedId,
        name = name,
        code = code,
        isPaid = isPaid,
        eligibleAfterDays = eligibleAfterDays,
        daysPerYear = daysPerYear,
        carryForwardDays = carryForwardDays,
        medicalDocumentRequired = medicalDocumentRequired,
        advanceNoticeRequired = advanceNoticeRequired,
        noticeRules = noticeRules,
    )

    /** Whether everything the server keeps is the same, the status aside. */
    fun hasSameDetails(other: CompanyLeaveType): Boolean = copy(id = other.id, isActive = other.isActive) == other

    companion object {
        /** The type the server sent; null without an id. Status 1 is active and pay type 1 paid. */
        fun of(option: LeaveTypeOption): CompanyLeaveType? {
            val id = option.id?.takeIf { it.isNotEmpty() } ?: return null
            return CompanyLeaveType(
                id = id,
                name = option.leaveName.orEmpty(),
                code = option.leaveCode.orEmpty(),
                isActive = option.status == 1,
                isPaid = option.leaveType == 1,
                eligibleAfterDays = option.eligibleAfterDays ?: 0,
                daysPerYear = (option.numberOfDaysPerYear ?: 0.0).toInt(),
                carryForwardDays = (option.carryForwardDays ?: 0.0).toInt(),
                medicalDocumentRequired = option.medicalDocumentRequired == true,
                advanceNoticeRequired = option.advanceNoticeRequired == true,
                noticeRules = option.advanceNoticeDays.map { LeaveNoticeRule(it.leaveDays ?: 0.0, it.applyBeforeDays ?: 0) },
            )
        }
    }
}

/** A leave type as "Add Type" and "Save Type" send it (Flutter `LeaveTypeRequest`). */
data class CompanyLeaveTypeDraft(
    val id: String? = null,
    val name: String,
    val code: String,
    val isPaid: Boolean,
    val eligibleAfterDays: Int,
    val daysPerYear: Int,
    val carryForwardDays: Int,
    val medicalDocumentRequired: Boolean,
    val advanceNoticeRequired: Boolean,
    val noticeRules: List<LeaveNoticeRule>,
) {
    internal fun body(): JsonObject = buildJsonObject {
        id?.let { put("_id", it) }
        put("leaveName", name)
        put("leaveCode", code)
        put("leaveType", if (isPaid) 1 else 0)
        put("eligibleAfterDays", eligibleAfterDays)
        put("numberOfDaysPerYear", daysPerYear)
        put("carryForwardDays", carryForwardDays)
        put("medicalDocumentRequired", medicalDocumentRequired)
        put("advanceNoticeRequired", advanceNoticeRequired)
        putJsonArray("advanceNoticeDays") {
            noticeRules.forEach { rule ->
                addJsonObject {
                    val days = rule.leaveDays
                    if (days % 1.0 == 0.0 && abs(days) < 1e15) put("leaveDays", days.toLong()) else put("leaveDays", days)
                    put("applyBeforeDays", rule.applyBeforeDays)
                }
            }
        }
    }
}

/**
 * A new policy as "Add Leave Policy" sends it (Flutter `AddLeavePolicyRequest`).
 *
 * @property financialYearStart the financial year's first day; sent as midnight with no zone, as the Flutter form writes it.
 */
data class CompanyLeavePolicyDraft(
    val policyName: String,
    val yearType: LeaveYearType,
    val audience: LeavePolicyAudience,
    val financialYearStart: LocalDate? = null,
    val leaveTypes: List<CompanyLeaveTypeDraft>,
) {
    internal fun body(): JsonObject = buildJsonObject {
        put("policyName", policyName)
        put("leaveYearType", yearType.code)
        put("applicableFor", audience.code)
        financialYearStart?.let { day -> put("financialYearStart", "%04d-%02d-%02dT00:00:00.000".format(day.year, day.monthValue, day.dayOfMonth)) }
        putJsonArray("leaveTypes") { leaveTypes.forEach { add(it.body()) } }
    }
}

/** What the policy list asks for. */
data class LeavePolicyQuery(val search: String? = null, val yearType: LeaveYearType? = null)
