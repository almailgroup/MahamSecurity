package solutions.maham.core.payroll

import java.time.LocalDate
import java.time.ZoneId
import java.util.Locale
import kotlin.time.Instant
import solutions.maham.core.model.User
import solutions.maham.core.time.dayAt

/**
 * Which months a guard or a site supervisor can open a payslip for: from the month they joined
 * to the current month, both included. Days are read on the company's clock.
 */
object PayslipPeriods {

    /**
     * The day the person joined: the join date of the employee record, else the day the account
     * was created. Null when neither is known, and then no payslip can be offered.
     */
    fun joinDay(user: User?, zone: ZoneId): LocalDate? =
        (user?.guardDetails?.joinDate ?: user?.createdAt)?.dayAt(zone)

    /** The years on offer, newest first. */
    fun years(joinDay: LocalDate?, today: LocalDate): List<Int> {
        if (joinDay == null) return emptyList()
        return (today.year downTo joinDay.year).toList()
    }

    /** The months (1 to 12) of [year] on offer, newest first. */
    fun months(joinDay: LocalDate?, year: Int, today: LocalDate): List<Int> {
        if (joinDay == null || year < joinDay.year || year > today.year) return emptyList()
        val first = if (year == joinDay.year) joinDay.monthValue else 1
        val last = if (year == today.year) today.monthValue else MONTHS_IN_YEAR
        return (last downTo first).toList()
    }

    /**
     * Whose payslip the download asks for: the user of the employee record, else the account
     * itself. The record's user is the account for every employee the server creates.
     */
    fun subjectId(user: User?): String? =
        user?.guardDetails?.user?.trim()?.takeIf { it.isNotEmpty() } ?: user?.id?.takeIf { it.isNotEmpty() }

    /** The name the Flutter app saves a downloaded payslip under: `transaction_invoice_<epoch ms>.pdf`. */
    fun fileName(at: Instant): String = "transaction_invoice_${at.toEpochMilliseconds()}.pdf"

    /**
     * An amount as the Flutter payslip prints it, with Latin digits: two decimals, and `0.0`
     * when the record has no amount.
     */
    fun amount(value: Double?): String = if (value == null) "0.0" else String.format(Locale.ROOT, "%.2f", value)

    private const val MONTHS_IN_YEAR = 12
}
