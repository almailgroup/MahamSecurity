package solutions.maham.core.leavepolicy

import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.math.abs
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Permission
import solutions.maham.core.session.AccessRule
import solutions.maham.core.shifting.ChangeLog

/**
 * Who may read and change the company's leave policies. The server reads them with
 * `leave_policy_list` and changes them with `leave_policy_list` and `leave_policy_upsert`.
 */
object LeavePolicyRules {

    private val COMPANY_SIDE = setOf(AccountType.COMPANY, AccountType.COMPANY_ROLE)

    val VIEW = AccessRule(COMPANY_SIDE, listOf(Permission.LEAVE_POLICY_LIST))
    val MANAGE = AccessRule(COMPANY_SIDE, listOf(Permission.LEAVE_POLICY_LIST, Permission.LEAVE_POLICY_UPSERT))

    /** The longest leave code the field takes. */
    const val CODE_LIMIT = 6

    /** The days the start date offers, as the Flutter picker: 2000 to 2100. */
    val FIRST_START_DAY: LocalDate = LocalDate.of(2000, 1, 1)
    val LAST_START_DAY: LocalDate = LocalDate.of(2100, 12, 31)

    private val DAY_FORMAT: DateTimeFormatter = DateTimeFormatter.ofPattern("dd/MM/yyyy", Locale.ROOT)

    /** `01/04/2026`, as the policy screens write a day. */
    fun dayText(day: LocalDate): String = day.format(DAY_FORMAT)

    /**
     * The financial year's last day: a year after the first, less a day. The same day next year
     * overflows as Dart's `DateTime` does, so 29 February ends on 28 February.
     */
    fun endDay(start: LocalDate): LocalDate = start.withDayOfMonth(1).plusYears(1).plusDays(start.dayOfMonth - 2L)

    /** A leave name takes English letters and spaces, as the Flutter field does. */
    fun leaveName(text: String): String = text.filter { (it in 'a'..'z' || it in 'A'..'Z') || it.isWhitespace() }

    /** A leave code takes up to six English letters. */
    fun leaveCode(text: String): String = text.filter { it in 'a'..'z' || it in 'A'..'Z' }.take(CODE_LIMIT)

    /** A whole number without decimals and any other as it is; zero when there is none. */
    fun number(value: Double?): String {
        if (value == null || !value.isFinite()) return "0"
        return if (value % 1.0 == 0.0 && abs(value) < 1e15) value.toLong().toString() else value.toString()
    }
}

/** Policies saved on the form and types changed on the details, so that the list reads them again. */
class LeavePolicyChanges : ChangeLog()

/** The leave type filter's status choice. */
enum class LeaveTypeStatusFilter {
    ALL,
    ACTIVE,
    INACTIVE,
    ;

    fun matches(type: CompanyLeaveType): Boolean = when (this) {
        ALL -> true
        ACTIVE -> type.isActive
        INACTIVE -> !type.isActive
    }
}

/** The leave type filter's pay choice. */
enum class LeaveTypePayFilter {
    ALL,
    PAID,
    UNPAID,
    ;

    fun matches(type: CompanyLeaveType): Boolean = when (this) {
        ALL -> true
        PAID -> type.isPaid
        UNPAID -> !type.isPaid
    }
}

/** The details screen's search and filters, applied on the phone as the Flutter screen does. */
data class LeaveTypeFilter(val status: LeaveTypeStatusFilter = LeaveTypeStatusFilter.ALL, val pay: LeaveTypePayFilter = LeaveTypePayFilter.ALL) {
    val isApplied: Boolean
        get() = status != LeaveTypeStatusFilter.ALL || pay != LeaveTypePayFilter.ALL

    /** The types whose name or code holds [search] and that pass both choices. */
    fun apply(types: List<CompanyLeaveType>, search: String): List<CompanyLeaveType> {
        val wanted = search.trim().lowercase(Locale.ROOT)
        return types.filter { type ->
            val found = wanted.isEmpty() || type.name.lowercase(Locale.ROOT).contains(wanted) || type.code.lowercase(Locale.ROOT).contains(wanted)
            found && status.matches(type) && pay.matches(type)
        }
    }
}

/** One notice rule of the leave type form, as typed. */
data class NoticeRuleText(val leaveDays: String = "", val applyBeforeDays: String = "") {
    /** Both days are typed, so the rule can be put in words. */
    val isComplete: Boolean
        get() = leaveDays.isNotBlank() && applyBeforeDays.isNotBlank()
}

/** What the leave type form found wrong once "Add Type" or "Save Type" was tapped. */
enum class LeaveTypeFormError { NAME_REQUIRED, DAYS_INVALID }

/**
 * "Add Leave Type" and "Edit Leave Type" (Flutter `AddLeaveTypeScreen`) as typed: a type's
 * name, code, pay, days and rules.
 */
data class LeaveTypeFormValues(
    val name: String,
    val code: String,
    val isPaid: Boolean,
    val daysPerYear: String,
    val eligibleAfterDays: String,
    val carryForwardDays: String,
    val medicalDocumentRequired: Boolean,
    val advanceNoticeRequired: Boolean,
    val rules: List<NoticeRuleText>,
) {
    val errors: Set<LeaveTypeFormError>
        get() = buildSet {
            if (name.trim().isEmpty()) add(LeaveTypeFormError.NAME_REQUIRED)
            if ((daysPerYear.trim().toIntOrNull() ?: 0) <= 0) add(LeaveTypeFormError.DAYS_INVALID)
        }

    /**
     * The finished type, or null while the name or the days are missing. Notice rules count only
     * while notice is required, and only whole ones.
     *
     * @param original the stored type being changed, which keeps its id and status.
     * @param newId the id of a type that is not stored yet.
     */
    fun build(original: CompanyLeaveType?, newId: () -> String): CompanyLeaveType? {
        if (errors.isNotEmpty()) return null
        val rules = if (advanceNoticeRequired) {
            rules.mapNotNull { rule ->
                val days = rule.leaveDays.trim().toIntOrNull() ?: return@mapNotNull null
                val before = rule.applyBeforeDays.trim().toIntOrNull() ?: return@mapNotNull null
                LeaveNoticeRule(days.toDouble(), before)
            }
        } else {
            emptyList()
        }
        return CompanyLeaveType(
            id = original?.id ?: newId(),
            name = name.trim(),
            code = code.trim().uppercase(Locale.ROOT),
            isActive = original?.isActive ?: true,
            isPaid = isPaid,
            eligibleAfterDays = eligibleAfterDays.trim().toIntOrNull() ?: 0,
            daysPerYear = daysPerYear.trim().toInt(),
            carryForwardDays = carryForwardDays.trim().toIntOrNull() ?: 0,
            medicalDocumentRequired = medicalDocumentRequired,
            advanceNoticeRequired = advanceNoticeRequired,
            noticeRules = rules,
        )
    }

    companion object {
        /** The form for [type], or a new paid type with zero days and one empty rule. */
        fun of(type: CompanyLeaveType?) = LeaveTypeFormValues(
            name = type?.name.orEmpty(),
            code = type?.code.orEmpty(),
            isPaid = type?.isPaid ?: true,
            daysPerYear = (type?.daysPerYear ?: 0).toString(),
            eligibleAfterDays = (type?.eligibleAfterDays ?: 0).toString(),
            carryForwardDays = (type?.carryForwardDays ?: 0).toString(),
            medicalDocumentRequired = type?.medicalDocumentRequired ?: false,
            advanceNoticeRequired = type?.advanceNoticeRequired ?: false,
            rules = type?.noticeRules.orEmpty()
                .map { NoticeRuleText(LeavePolicyRules.number(it.leaveDays), it.applyBeforeDays.toString()) }
                .ifEmpty { listOf(NoticeRuleText()) },
        )
    }
}
