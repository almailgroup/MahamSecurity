package solutions.maham.feature.payroll

import kotlinx.serialization.Serializable
import solutions.maham.core.payroll.PayrollMonth
import solutions.maham.core.task.TaskWorkforce

/*
 * The routes under `/home/profile/company-payroll`. A workforce travels as its user type, and a
 * month as its number (1 to 12) and year.
 */

/** `add-payroll` in edit mode: the wage form of the setting the list remembered. */
@Serializable
data class PayrollSettingFormRoute(val settingId: String, val userType: Int)

/** `release-salary`: the payslips of one person, opened from the list's row. */
@Serializable
data class PayrollPayslipRoute(val personId: String, val userType: Int)

/** `manage-payslips`: the month dashboard of one workforce. */
@Serializable
data class ManagePayslipsRoute(val userType: Int)

/** `process-payroll`: the month's people, their release and their emailed payslips. */
@Serializable
data class ProcessPayrollRoute(val month: Int, val year: Int, val userType: Int)

/** `review-all-employees`: the month's salary summary, read only. */
@Serializable
data class MonthlySalarySummaryRoute(val month: Int, val year: Int, val userType: Int)

/** `bank-bonus-overtime` in bank mode. */
@Serializable
data class PayrollBankDetailsRoute(val month: Int, val year: Int, val userType: Int)

/** `bank-bonus-overtime` in bonus mode: "Bonus and Penalty Deductions". */
@Serializable
data class PayrollBonusesRoute(val month: Int, val year: Int, val userType: Int)

/** `leave-summary`. */
@Serializable
data class PayrollLeaveSummaryRoute(val month: Int, val year: Int, val userType: Int)

/** `payroll-penalty-list`. */
@Serializable
data class PayrollPenaltyListRoute(val month: Int, val year: Int, val userType: Int)

/** The workforce a route names; an unknown user type is the employees, as in the Flutter screens. */
internal fun workforceOf(userType: Int): TaskWorkforce = TaskWorkforce.of(userType) ?: TaskWorkforce.EMPLOYEES

internal fun payrollMonth(month: Int, year: Int, userType: Int) = PayrollMonth(month, year, workforceOf(userType))

/** Where a dashboard tile or button goes. */
sealed interface PayrollMonthDestination {
    val period: PayrollMonth

    data class Process(override val period: PayrollMonth) : PayrollMonthDestination

    data class Review(override val period: PayrollMonth) : PayrollMonthDestination

    data class BankDetails(override val period: PayrollMonth) : PayrollMonthDestination

    data class Bonuses(override val period: PayrollMonth) : PayrollMonthDestination

    data class LeaveSummary(override val period: PayrollMonth) : PayrollMonthDestination

    data class Penalties(override val period: PayrollMonth) : PayrollMonthDestination

    /** The route to push. */
    fun route(): Any {
        val (month, year, workforce) = period
        val userType = workforce.userType
        return when (this) {
            is Process -> ProcessPayrollRoute(month, year, userType)
            is Review -> MonthlySalarySummaryRoute(month, year, userType)
            is BankDetails -> PayrollBankDetailsRoute(month, year, userType)
            is Bonuses -> PayrollBonusesRoute(month, year, userType)
            is LeaveSummary -> PayrollLeaveSummaryRoute(month, year, userType)
            is Penalties -> PayrollPenaltyListRoute(month, year, userType)
        }
    }
}
