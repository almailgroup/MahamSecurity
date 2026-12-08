package solutions.maham.core.payroll

import java.time.LocalDate
import java.time.YearMonth
import java.util.Locale
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.PayrollSetting
import solutions.maham.core.model.Permission
import solutions.maham.core.session.Access
import solutions.maham.core.session.AccessRule
import solutions.maham.core.session.SessionEndListener
import solutions.maham.core.task.TaskWorkforce

/**
 * Who may do what with the company's payroll. Only the company's own accounts reach it; the
 * owner may do everything, a staff role what its permissions allow. The server checks the
 * same keys.
 */
object PayrollAccess {
    private val COMPANY = setOf(AccountType.COMPANY, AccountType.COMPANY_ROLE)

    /** The payroll list. */
    val LIST = AccessRule(COMPANY, listOf(Permission.PAYROLL_SETTING_LIST))

    /** "Edit" on a person's wages. */
    val UPDATE = AccessRule(COMPANY, listOf(Permission.PAYROLL_SETTING_UPDATE))

    /** The history of a person's wages. */
    val HISTORY = AccessRule(COMPANY, listOf(Permission.PAYROLL_SETTING_HISTORY_LIST))

    /** A person's payslips. */
    val PAYSLIPS = AccessRule(COMPANY, listOf(Permission.PAYROLL_SUMMARY))

    /** The month dashboard and everything under it: the server's routes need both keys. */
    val MANAGE = AccessRule(COMPANY, listOf(Permission.PAYROLL_RELEASE, Permission.PAYROLL_SETTING_LIST))

    /** Approving and rejecting a leave from the month's leave summary. */
    val DECIDE_LEAVE = AccessRule(COMPANY, listOf(Permission.LEAVE_STATUS_UPDATE))
}

/** What the signed-in account may do with the payroll, as one value. */
data class PayrollRights(
    val canList: Boolean = false,
    val canUpdate: Boolean = false,
    val canSeeHistory: Boolean = false,
    val canSeePayslips: Boolean = false,
    val canManage: Boolean = false,
) {
    companion object {
        fun of(access: Access) = PayrollRights(
            canList = access.allows(PayrollAccess.LIST),
            canUpdate = access.allows(PayrollAccess.UPDATE),
            canSeeHistory = access.allows(PayrollAccess.HISTORY),
            canSeePayslips = access.allows(PayrollAccess.PAYSLIPS),
            canManage = access.allows(PayrollAccess.MANAGE),
        )
    }
}

/** One month of one workforce: what the month dashboard opens its lists with. Months are 1 to 12. */
data class PayrollMonth(val month: Int, val year: Int, val workforce: TaskWorkforce) {
    val yearMonth: YearMonth
        get() = YearMonth.of(year, month)

    val firstDay: LocalDate
        get() = yearMonth.atDay(1)

    val lastDay: LocalDate
        get() = yearMonth.atEndOfMonth()
}

/** The workforce of a payroll record: user type 8 is a site supervisor, anything else an employee. */
fun payrollWorkforce(userType: Int?): TaskWorkforce =
    if (userType == TaskWorkforce.SITE_SUPERVISORS.userType) TaskWorkforce.SITE_SUPERVISORS else TaskWorkforce.EMPLOYEES

/**
 * The amounts of the payroll screens, written as the Flutter screens write them, with Latin
 * digits. The screens put "KWD" before them in every language.
 */
object PayrollAmountText {

    /** A whole amount without decimals, any other with two (Dart `toAmountString`). */
    fun amount(value: Double?): String {
        val number = value ?: 0.0
        return whole(number)?.toString() ?: String.format(Locale.ROOT, "%.2f", number)
    }

    /** A whole amount without decimals, any other as it came (Dart `toRound`). */
    fun rounded(value: Double?): String {
        val number = value ?: 0.0
        return whole(number)?.toString() ?: if (number.isFinite()) number.toBigDecimal().toPlainString() else "0"
    }

    /** Two decimals, always. */
    fun decimal(value: Double?): String = String.format(Locale.ROOT, "%.2f", value ?: 0.0)

    /** An amount as a field shows it to be changed: empty for none, else as [amount] writes it. */
    fun editable(value: Double?): String = if (value == null || value == 0.0) "" else amount(value)

    /** What an amount field holds, rounded to two decimals; anything unreadable is zero. */
    fun parse(text: String): Double {
        val value = text.trim().toDoubleOrNull()?.takeIf { it.isFinite() } ?: return 0.0
        return Math.round(value * CENTS) / CENTS
    }

    private fun whole(value: Double): Long? {
        if (!value.isFinite()) return null
        val whole = value.toLong()
        return whole.takeIf { it.toDouble() == value }
    }

    private const val CENTS = 100.0
}

/** What the amount fields of the payroll screens accept as the user types or pastes. */
object PayrollInput {

    /**
     * Digits with at most one decimal point and two decimals; a comma is read as the point
     * and anything else is dropped.
     */
    fun decimal(text: String): String {
        val result = StringBuilder()
        var hasPoint = false
        var decimals = 0
        for (character in text) {
            when {
                character == '.' || character == ',' -> if (!hasPoint) {
                    hasPoint = true
                    result.append('.')
                }
                character in '0'..'9' -> if (!hasPoint) {
                    result.append(character)
                } else if (decimals < 2) {
                    decimals++
                    result.append(character)
                }
            }
        }
        return result.toString()
    }

    /**
     * A bonus: one to five digits, then at most two decimals. Typing that breaks the pattern is
     * refused, so the field keeps what it had.
     */
    fun acceptsBonus(text: String): Boolean {
        if (text.isEmpty()) return true
        val parts = text.split('.', limit = 2)
        val whole = parts[0]
        if (whole.length !in 1..BONUS_WHOLE_DIGITS || !whole.all { it in '0'..'9' }) return false
        val fraction = parts.getOrNull(1) ?: return true
        return fraction.length <= 2 && fraction.all { it in '0'..'9' }
    }

    private const val BONUS_WHOLE_DIGITS = 5
}

/**
 * The payroll settings the list last showed, so that the wage form starts from the same record,
 * as the Flutter form receives the record itself; and a count of changes saved on a screen
 * above a payroll list, so that the list loads again when the user comes back to it. Cleared
 * when the session ends.
 */
class PayrollRecords : SessionEndListener {

    @Volatile
    private var settings: List<PayrollSetting> = emptyList()

    private val counter = MutableStateFlow(0)

    /** Goes up by one with every change. */
    val version: StateFlow<Int> = counter.asStateFlow()

    fun remember(setting: PayrollSetting) {
        val id = setting.id ?: return
        settings = listOf(setting) + settings.filterNot { it.id == id }.take(KEPT - 1)
    }

    fun setting(id: String): PayrollSetting? = settings.firstOrNull { it.id == id }

    /** Wages, bank details, bonuses, releases or a month's leave and penalties changed. */
    fun markChanged() = counter.update { it + 1 }

    override suspend fun onSessionEnded() {
        settings = emptyList()
    }

    private companion object {
        const val KEPT = 20
    }
}
