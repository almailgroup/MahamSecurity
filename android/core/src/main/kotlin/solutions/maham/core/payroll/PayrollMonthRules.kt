package solutions.maham.core.payroll

import java.time.LocalDate
import java.time.YearMonth
import java.time.ZoneId
import solutions.maham.core.leave.LeaveStatus
import solutions.maham.core.leave.LeaveStepStatus
import solutions.maham.core.model.Leave
import solutions.maham.core.model.MonthlyPayrollSummary
import solutions.maham.core.model.PayrollMonthState
import solutions.maham.core.model.PayrollMonthStatus
import solutions.maham.core.model.PayrollProfile
import solutions.maham.core.model.PayrollSalaryData
import solutions.maham.core.time.dayAt
import solutions.maham.core.validation.Validators

/** Why a month of the company's payslip viewer has no payslip to show. */
sealed interface PayrollPayslipNotice {
    /** The server has no record of the month. */
    data object NoPayslip : PayrollPayslipNotice

    /**
     * The person joins after today. [deletedDay] is set when the person was deleted before that.
     */
    data class NotJoinedYet(val joinDay: LocalDate, val deletedDay: LocalDate?) : PayrollPayslipNotice

    /** The person joined after the first day of last month: no month of theirs has ended. */
    data object JoinedRecently : PayrollPayslipNotice

    /** The person was deleted on [deletedDayOfMonth], before the [days] that earn a salary. */
    data class LeftEarly(val deletedDayOfMonth: Int, val days: Int) : PayrollPayslipNotice

    /** The salary of the month was not released yet. */
    data object NotReleased : PayrollPayslipNotice
}

/**
 * The months of the company's payslip viewer of one person (Flutter `ReleaseSalaryScreen`):
 * from the month the person joined to the month before the last day that counts. Days are
 * read on the company's clock.
 */
object PayrollPayslips {

    /** The month the viewer opens on: the one before [today]'s; in January, December of the year before. */
    fun previousMonth(today: LocalDate): YearMonth = YearMonth.from(today).minusMonths(1)

    /** The join date of the person's record, else the one of the month's summary. */
    fun joinDay(profile: PayrollProfile?, summary: MonthlyPayrollSummary?, zone: ZoneId): LocalDate? =
        (profile?.joinDate ?: summary?.person?.details?.joinDate)?.dayAt(zone)

    fun hasNotJoinedYet(joinDay: LocalDate?, today: LocalDate): Boolean = joinDay != null && joinDay.isAfter(today)

    fun joinedRecently(joinDay: LocalDate?, today: LocalDate): Boolean =
        joinDay != null && joinDay.isAfter(previousMonth(today).atDay(1))

    /** The pickers are hidden until a month of the person's has ended. */
    fun showsPickers(joinDay: LocalDate?, today: LocalDate): Boolean =
        !hasNotJoinedYet(joinDay, today) && !joinedRecently(joinDay, today)

    /** The last day that counts: the day a deleted person left, else today. */
    fun lastDay(summary: MonthlyPayrollSummary?, today: LocalDate, zone: ZoneId): LocalDate {
        val deletedAt = summary?.deletedAt
        return if (deletedAt != null) deletedAt.dayAt(zone) else today
    }

    /** From the year the person joined to the current one. */
    fun years(joinDay: LocalDate?, today: LocalDate): List<Int> {
        val first = joinDay?.year ?: return listOf(today.year)
        return if (first > today.year) emptyList() else (first..today.year).toList()
    }

    /** The months of [year]: from the join month in the year of joining, up to the month before [lastDay]'s. */
    fun months(year: Int, joinDay: LocalDate?, lastDay: LocalDate, today: LocalDate): List<Int> {
        val join = YearMonth.from(joinDay ?: today)
        val end = YearMonth.from(lastDay)
        if (year < join.year || year > end.year) return emptyList()
        val first = if (year == join.year) join.monthValue else 1
        val last = if (year == end.year) end.monthValue - 1 else MONTHS
        return if (first > last) emptyList() else (first..last).toList()
    }

    /**
     * The years the picker offers: those with a month to show. The Flutter picker also offers
     * the current year in January, and a deleted person's later years, which have none and
     * would open on a month still to come.
     */
    fun pickableYears(joinDay: LocalDate?, lastDay: LocalDate, today: LocalDate): List<Int> =
        years(joinDay, today).filter { months(it, joinDay, lastDay, today).isNotEmpty() }

    /** A year whose months do not include [month] moves to its last month. */
    fun monthAfterYearChange(month: Int, available: List<Int>): Int =
        if (available.isEmpty() || month in available) month else available.last()

    /** What the viewer says instead of a payslip; null when the salary was released. */
    fun notice(
        summary: MonthlyPayrollSummary?,
        profile: PayrollProfile?,
        joinDay: LocalDate?,
        today: LocalDate,
        zone: ZoneId,
    ): PayrollPayslipNotice? {
        if (summary == null) return PayrollPayslipNotice.NoPayslip
        if (summary.isReleased) return null
        if (joinDay != null && hasNotJoinedYet(joinDay, today)) {
            val deletedDay = profile?.takeIf { it.isRemoved }?.deletedAt?.dayAt(zone)
            return PayrollPayslipNotice.NotJoinedYet(joinDay, deletedDay)
        }
        if (joinedRecently(joinDay, today)) return PayrollPayslipNotice.JoinedRecently
        val days = summary.salarySetting?.days
        val deletedDay = summary.deletedDayOfMonth
        if (summary.isEligibleForSalary != true && days != null && deletedDay != null) {
            return PayrollPayslipNotice.LeftEarly(deletedDayOfMonth = deletedDay, days = days)
        }
        return PayrollPayslipNotice.NotReleased
    }

    /** Only a released salary has a PDF, and only once a month of the person's has ended. */
    fun canDownload(summary: MonthlyPayrollSummary?, joinDay: LocalDate?, today: LocalDate): Boolean =
        summary?.isReleased == true && showsPickers(joinDay, today)

    private const val MONTHS = 12
}

/** The badge of a month card: the server's state of a past month, "Current" and "Upcoming" otherwise. */
enum class PayrollMonthBadge { COMPLETED, PARTIAL, NO_EMPLOYEES, PENDING, CURRENT, UPCOMING, UNKNOWN }

/** One month of the dashboard's month strip. A month that has not begun cannot be chosen. */
data class PayrollMonthCard(
    val month: YearMonth,
    val badge: PayrollMonthBadge,
    val isSelected: Boolean,
    val isSelectable: Boolean,
)

/** The tiles under the month strip, in the Flutter dashboard's order. */
enum class PayrollDashboardTile { LEAVE_SUMMARY, BANK_DETAILS, BONUSES, PENALTIES }

/**
 * The month dashboard (Flutter `ManagePayslipsScreen`). Months are compared by year and month
 * on the company's clock; the Flutter screen compares the month numbers only.
 */
object PayrollDashboard {

    /** From the current year back to the year the company's account was created. */
    fun years(start: YearMonth?, now: YearMonth): List<Int> {
        val first = start?.year?.takeIf { it <= now.year } ?: return listOf(now.year)
        return (now.year downTo first).toList()
    }

    /** The current year opens on the current month, any other on January. */
    fun monthOfYear(year: Int, now: YearMonth): YearMonth = if (year == now.year) now else YearMonth.of(year, 1)

    /** The months the server answered, from the month the company started. */
    fun cards(statuses: List<PayrollMonthStatus>, selectedYear: Int, selected: YearMonth, now: YearMonth, start: YearMonth?): List<PayrollMonthCard> =
        statuses.mapNotNull { status ->
            val month = status.month?.takeIf { it in 1..MONTHS } ?: return@mapNotNull null
            val position = YearMonth.of(status.year ?: selectedYear, month)
            if (start != null && position.isBefore(start)) return@mapNotNull null
            val badge = when {
                position == now -> PayrollMonthBadge.CURRENT
                position.isAfter(now) -> PayrollMonthBadge.UPCOMING
                else -> badgeOf(status.state)
            }
            PayrollMonthCard(month = position, badge = badge, isSelected = position == selected, isSelectable = !position.isAfter(now))
        }

    fun badgeOf(state: PayrollMonthState?): PayrollMonthBadge = when (state) {
        PayrollMonthState.COMPLETED -> PayrollMonthBadge.COMPLETED
        PayrollMonthState.PARTIAL -> PayrollMonthBadge.PARTIAL
        PayrollMonthState.NO_EMPLOYEES -> PayrollMonthBadge.NO_EMPLOYEES
        PayrollMonthState.PENDING -> PayrollMonthBadge.PENDING
        null -> PayrollMonthBadge.UNKNOWN
    }

    /** A month is processed once it is over. */
    fun canProcess(selected: YearMonth, now: YearMonth): Boolean = selected != now

    /** Bonuses wait until the month is over; a month the server does not know counts as the current one when it is. */
    fun isEnabled(tile: PayrollDashboardTile, selectedState: PayrollMonthState?, selected: YearMonth, now: YearMonth): Boolean = when (tile) {
        PayrollDashboardTile.LEAVE_SUMMARY, PayrollDashboardTile.BANK_DETAILS, PayrollDashboardTile.PENALTIES -> true
        PayrollDashboardTile.BONUSES -> !(selectedState == null && selected == now)
    }

    private const val MONTHS = 12
}

/** Who can be chosen on "Process payroll", and for what. */
object PayrollRelease {

    /** A person with wages whose salary or email is still to come. */
    fun isSelectable(summary: MonthlyPayrollSummary): Boolean =
        summary.wages != null && (!summary.isReleased || !summary.isEmailed)

    /** The chosen people whose salary is not released yet. */
    fun releasable(chosen: List<MonthlyPayrollSummary>): List<String> = chosen.filter { !it.isReleased }.mapNotNull { it.id }

    /** The chosen people whose payslip was released and not emailed yet. */
    fun emailable(chosen: List<MonthlyPayrollSummary>): List<String> =
        chosen.filter { it.isReleased && !it.isEmailed }.mapNotNull { it.id }

    /** The bank account counts once the server has a record of it. */
    fun lacksBankDetails(summary: MonthlyPayrollSummary): Boolean = summary.wages?.bank?.isRecorded != true
}

/** A bank detail of a salary summary card: its value, empty ("Not available"), or no bank record at all ("-"). */
sealed interface PayrollBankValue {
    data class Value(val text: String) : PayrollBankValue

    data object Empty : PayrollBankValue

    data object Missing : PayrollBankValue

    companion object {
        fun of(text: String?): PayrollBankValue = when {
            text == null -> Missing
            text.isEmpty() -> Empty
            else -> Value(text)
        }
    }
}

/** The rules of "Monthly Salary Summary" (Flutter `ReviewAllEmployeesScreen`). */
object MonthlySalaryRules {

    /** The Flutter card adds the three wages and shows the sum as "Basic Wage". */
    fun wageTotal(summary: MonthlyPayrollSummary): Double =
        summary.wages.let { (it?.basicWage ?: 0.0) + (it?.grossWage ?: 0.0) + (it?.netWage ?: 0.0) }

    /** The first letter in capitals and the rest as it was, as Dart's `capitalize` writes it. */
    fun capitalized(text: String): String = text.replaceFirstChar { it.uppercase() }

    fun accountHolder(summary: MonthlyPayrollSummary): PayrollBankValue =
        PayrollBankValue.of(summary.wages?.bank?.accountHolderName?.let(::capitalized))

    fun bankName(summary: MonthlyPayrollSummary): PayrollBankValue = PayrollBankValue.of(summary.wages?.bank?.bankName?.let(::capitalized))

    fun accountNumber(summary: MonthlyPayrollSummary): PayrollBankValue = PayrollBankValue.of(summary.wages?.bank?.accountNumber)

    fun swiftCode(summary: MonthlyPayrollSummary): PayrollBankValue = PayrollBankValue.of(summary.wages?.bank?.swiftCode)

    /** Only the company's current month is worked out again from the summary, once it lists someone. */
    fun canCalculate(period: PayrollMonth, now: YearMonth, hasPeople: Boolean): Boolean = hasPeople && period.yearMonth == now
}

/** Whether an incomplete task day costs a penalty. */
enum class IncompleteTaskChoice { APPLY, SKIP }

enum class IncompleteTaskAmountError { REQUIRED, INVALID, OUT_OF_RANGE }

enum class IncompleteTaskCommentError { REQUIRED, TOO_SHORT }

/** The rules of the incomplete task decisions asked before a release. */
object IncompleteTaskRules {
    const val MAXIMUM_AMOUNT = 99_999.99
    const val COMMENT_MIN_LENGTH = 5

    fun amountError(text: String): IncompleteTaskAmountError? {
        val trimmed = text.trim()
        if (trimmed.isEmpty()) return IncompleteTaskAmountError.REQUIRED
        val amount = trimmed.toDoubleOrNull()?.takeIf { it.isFinite() } ?: return IncompleteTaskAmountError.INVALID
        return if (amount <= 0 || amount > MAXIMUM_AMOUNT) IncompleteTaskAmountError.OUT_OF_RANGE else null
    }

    fun commentError(text: String): IncompleteTaskCommentError? {
        val trimmed = text.trim()
        return when {
            trimmed.isEmpty() -> IncompleteTaskCommentError.REQUIRED
            trimmed.length < COMMENT_MIN_LENGTH -> IncompleteTaskCommentError.TOO_SHORT
            else -> null
        }
    }

    /**
     * The decisions to send, in the order of [taskIds]; null while a task has no choice or an
     * applied penalty lacks a valid amount or comment.
     */
    fun decisions(
        taskIds: List<String>,
        choices: Map<String, IncompleteTaskChoice>,
        amounts: Map<String, String>,
        comments: Map<String, String>,
    ): List<IncompleteTaskDecision>? = taskIds.map { id ->
        when (choices[id]) {
            null -> return null
            IncompleteTaskChoice.SKIP -> IncompleteTaskDecision(scheduledTaskId = id, appliesPenalty = false)
            IncompleteTaskChoice.APPLY -> {
                val amount = amounts[id].orEmpty()
                val comment = comments[id].orEmpty()
                if (amountError(amount) != null || commentError(comment) != null) return null
                IncompleteTaskDecision(
                    scheduledTaskId = id,
                    appliesPenalty = true,
                    penaltyAmount = amount.trim().toDouble(),
                    comments = comment.trim(),
                )
            }
        }
    }
}

/** The fields of one person's bank details on the month's bank editor, in the Flutter card's order. */
enum class PayrollBankField(val minLength: Int, val maxLength: Int) {
    ACCOUNT_HOLDER_NAME(2, 55),
    ACCOUNT_NUMBER(16, 30),
    BANK_NAME(2, 55),
    SWIFT_CODE(8, 16),
    ;

    /**
     * The holder's name takes the characters of a person's name ([Validators.isPersonName]);
     * the others Latin letters, digits and spaces.
     */
    fun filter(text: String): String {
        if (this == ACCOUNT_HOLDER_NAME) return Validators.personNameCharacters(text).take(maxLength)
        return text.filter { it in 'A'..'Z' || it in 'a'..'z' || it == ' ' || it in '0'..'9' }.take(maxLength)
    }

    /** Required, then the shortest, then the longest length, on the trimmed text; then a holder's name. */
    fun error(text: String): PayrollBankFieldError? {
        val trimmed = text.trim()
        return when {
            trimmed.isEmpty() -> PayrollBankFieldError.REQUIRED
            trimmed.length < minLength -> PayrollBankFieldError.TOO_SHORT
            trimmed.length > maxLength -> PayrollBankFieldError.TOO_LONG
            this == ACCOUNT_HOLDER_NAME && !Validators.isPersonName(trimmed) -> PayrollBankFieldError.NOT_A_NAME
            else -> null
        }
    }
}

enum class PayrollBankFieldError { REQUIRED, TOO_SHORT, TOO_LONG, NOT_A_NAME }

/** The bonus editor's rules, from the Flutter `BonusAmountInputFormatter` and save checks. */
object PayrollBonusRules {
    const val NOTE_MAX_LENGTH = 200

    /** A bonus above zero needs a note of at least this many characters. */
    const val NOTE_MIN_LENGTH = 2

    fun hasNote(bonus: Double, note: String): Boolean = bonus <= 0 || note.trim().length >= NOTE_MIN_LENGTH

    /**
     * What the person is paid with this bonus: wages for the days present and overtime, plus
     * the bonus, less leave, absence, penalties and tax, never below zero.
     */
    fun netPay(salary: PayrollSalaryData?, bonus: Double): Double {
        val net = (salary?.presentDaysWage ?: 0.0) + (salary?.overtimeAmount ?: 0.0) + bonus -
            (salary?.leaveDeductions ?: 0.0) - (salary?.absentDeductions ?: 0.0) -
            (salary?.penaltyDeductions ?: 0.0) - (salary?.taxAmount ?: 0.0)
        return maxOf(0.0, net)
    }

    /**
     * The update for a person, or null when neither the bonus nor its note changed. A bonus of
     * zero sends no note; the penalties go back as they were.
     */
    fun change(personId: String, bonusText: String, noteText: String, original: PayrollSalaryData?): PayrollBonusUpdate? {
        val bonus = PayrollAmountText.parse(bonusText)
        val note = if (bonus > 0) noteText.trim() else ""
        val originalBonus = PayrollAmountText.parse(PayrollAmountText.editable(original?.bonus))
        val originalNote = if (originalBonus > 0) original?.bonusNote.orEmpty().trim() else ""
        if (bonus == originalBonus && note == originalNote) return null
        val penalty = PayrollAmountText.parse(PayrollAmountText.editable(original?.penaltyDeductions))
        return PayrollBonusUpdate(personId = personId, bonus = bonus, bonusNote = note, penaltyDeductions = penalty)
    }
}

/** The rules of a payroll month's leave summary (Flutter `LeaveSummaryView`). */
object PayrollLeaveRules {

    /** A rejection in a decision on several leaves needs this many characters, as the server's validator does. */
    const val MINIMUM_BULK_REASON_LENGTH = 2

    /** The status filter: "All", then each status. */
    val STATUS_CHOICES: List<LeaveStatus?> = listOf(null, LeaveStatus.PENDING, LeaveStatus.APPROVED, LeaveStatus.REJECTED, LeaveStatus.CANCELLED)

    /** A trimmed reason long enough for a decision on several leaves. */
    fun bulkReason(text: String?): String? = text?.trim()?.takeIf { it.length >= MINIMUM_BULK_REASON_LENGTH }

    /**
     * The leave as the summary shows it after the company's decision, until the list loads
     * again: both statuses set, and a rejection's reason as the company's.
     */
    fun applying(approve: Boolean, reason: String?, leave: Leave): Leave = if (approve) {
        leave.copy(status = LeaveStatus.APPROVED.value, companyStatus = LeaveStepStatus.APPROVED.value)
    } else {
        leave.copy(
            status = LeaveStatus.REJECTED.value,
            companyStatus = LeaveStepStatus.REJECTED.value,
            rejectionReason = reason,
            companyRejectionReason = reason,
        )
    }
}
