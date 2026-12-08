package solutions.maham.core.payroll

import java.time.LocalDate
import java.time.YearMonth
import java.time.ZoneId
import kotlin.time.Instant
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.leave.LeaveStatus
import solutions.maham.core.leave.LeaveStepStatus
import solutions.maham.core.model.Leave
import solutions.maham.core.model.MonthlyPayrollSummary
import solutions.maham.core.model.PayrollBankDetails
import solutions.maham.core.model.PayrollJoinDetails
import solutions.maham.core.model.PayrollMonthState
import solutions.maham.core.model.PayrollMonthStatus
import solutions.maham.core.model.PayrollProfile
import solutions.maham.core.model.PayrollSalaryData
import solutions.maham.core.model.PayrollSalarySetting
import solutions.maham.core.model.PayrollSummaryPerson
import solutions.maham.core.model.PayrollWages
import solutions.maham.core.task.TaskWorkforce

/** The month screens of the company payroll: payslips, dashboard, release, review and editors. */
class PayrollMonthRulesTest {

    private val kuwait = ZoneId.of("Asia/Kuwait")
    private val today = LocalDate.of(2026, 4, 15)

    // Payslip viewer

    @Test
    fun `the viewer opens on last month, and in January on December of the year before`() {
        assertEquals(YearMonth.of(2026, 3), PayrollPayslips.previousMonth(today))
        assertEquals(YearMonth.of(2025, 12), PayrollPayslips.previousMonth(LocalDate.of(2026, 1, 5)))
    }

    @Test
    fun `the join day comes from the person's record before the month's summary`() {
        val profile = PayrollProfile(employeeDetails = PayrollJoinDetails(Instant.parse("2025-05-31T21:30:00Z")))
        val summary = MonthlyPayrollSummary(person = PayrollSummaryPerson(id = "g-1"))

        assertEquals(LocalDate.of(2025, 6, 1), PayrollPayslips.joinDay(profile, summary, kuwait))
        assertNull(PayrollPayslips.joinDay(null, summary, kuwait))
    }

    @Test
    fun `the months run from the join month to the month before the last day`() {
        val join = LocalDate.of(2025, 6, 10)

        assertEquals(listOf(2025, 2026), PayrollPayslips.years(join, today))
        assertEquals(listOf(2026), PayrollPayslips.years(null, today))
        assertEquals((6..12).toList(), PayrollPayslips.months(2025, join, today, today))
        assertEquals(listOf(1, 2, 3), PayrollPayslips.months(2026, join, today, today))
        // A person deleted in February was paid up to January.
        assertEquals(listOf(1), PayrollPayslips.months(2026, join, LocalDate.of(2026, 2, 3), today))
        assertTrue(PayrollPayslips.months(2024, join, today, today).isEmpty())
    }

    @Test
    fun `the picker offers only the years with a month to show`() {
        val join = LocalDate.of(2025, 6, 10)
        val january = LocalDate.of(2027, 1, 10)

        // In January the current year has no month yet.
        assertEquals(listOf(2025, 2026), PayrollPayslips.pickableYears(join, january, january))
        // A person deleted in January 2026 has nothing after December 2025.
        assertEquals(listOf(2025), PayrollPayslips.pickableYears(join, LocalDate.of(2026, 1, 20), january))
        assertEquals(listOf(2025, 2026, 2027), PayrollPayslips.pickableYears(join, LocalDate.of(2027, 3, 1), LocalDate.of(2027, 3, 1)))
    }

    @Test
    fun `a year without the chosen month moves to its last month`() {
        assertEquals(3, PayrollPayslips.monthAfterYearChange(11, listOf(1, 2, 3)))
        assertEquals(2, PayrollPayslips.monthAfterYearChange(2, listOf(1, 2, 3)))
        assertEquals(7, PayrollPayslips.monthAfterYearChange(7, emptyList()))
    }

    @Test
    fun `the pickers wait until a month of the person's has ended`() {
        assertFalse(PayrollPayslips.showsPickers(LocalDate.of(2026, 5, 1), today))
        assertFalse(PayrollPayslips.showsPickers(LocalDate.of(2026, 3, 2), today))
        assertTrue(PayrollPayslips.showsPickers(LocalDate.of(2026, 3, 1), today))
        assertTrue(PayrollPayslips.showsPickers(null, today))
    }

    @Test
    fun `the viewer explains a month without a released payslip`() {
        val released = MonthlyPayrollSummary(isSalaryGiven = true)
        val pending = MonthlyPayrollSummary(isSalaryGiven = false)
        val leftEarly = pending.copy(isEligibleForSalary = false, salarySetting = PayrollSalarySetting(days = 10), deletedDayOfMonth = 4)
        val removed = PayrollProfile(isDeleted = 1, deletedAt = Instant.parse("2026-04-10T08:00:00Z"))
        val joinsLater = LocalDate.of(2026, 5, 1)

        assertEquals(PayrollPayslipNotice.NoPayslip, PayrollPayslips.notice(null, null, null, today, kuwait))
        assertNull(PayrollPayslips.notice(released, null, null, today, kuwait))
        assertEquals(
            PayrollPayslipNotice.NotJoinedYet(joinsLater, LocalDate.of(2026, 4, 10)),
            PayrollPayslips.notice(pending, removed, joinsLater, today, kuwait),
        )
        assertEquals(PayrollPayslipNotice.JoinedRecently, PayrollPayslips.notice(pending, null, LocalDate.of(2026, 3, 20), today, kuwait))
        assertEquals(PayrollPayslipNotice.LeftEarly(4, 10), PayrollPayslips.notice(leftEarly, null, null, today, kuwait))
        assertEquals(PayrollPayslipNotice.NotReleased, PayrollPayslips.notice(pending, null, null, today, kuwait))
        assertTrue(PayrollPayslips.canDownload(released, null, today))
        assertFalse(PayrollPayslips.canDownload(pending, null, today))
    }

    @Test
    fun `a deleted person's last day is the day they left`() {
        val deleted = MonthlyPayrollSummary(deletedAt = Instant.parse("2026-02-02T22:00:00Z"))

        assertEquals(LocalDate.of(2026, 2, 3), PayrollPayslips.lastDay(deleted, today, kuwait))
        assertEquals(today, PayrollPayslips.lastDay(MonthlyPayrollSummary(), today, kuwait))
    }

    // Dashboard

    private val now = YearMonth.of(2026, 4)

    @Test
    fun `the years run back to the company's start, and a year opens on its first or current month`() {
        assertEquals(listOf(2026, 2025, 2024), PayrollDashboard.years(YearMonth.of(2024, 9), now))
        assertEquals(listOf(2026), PayrollDashboard.years(null, now))
        assertEquals(now, PayrollDashboard.monthOfYear(2026, now))
        assertEquals(YearMonth.of(2025, 1), PayrollDashboard.monthOfYear(2025, now))
    }

    @Test
    fun `the month cards compare whole months on the company clock`() {
        val statuses = listOf(
            PayrollMonthStatus(month = 1, year = 2026, status = "COMPLETED"),
            PayrollMonthStatus(month = 2, year = 2026, status = "SOMETHING"),
            PayrollMonthStatus(month = 4, year = 2026),
            PayrollMonthStatus(month = 5, year = 2026),
            PayrollMonthStatus(month = 13, year = 2026),
        )

        val cards = PayrollDashboard.cards(statuses, 2026, YearMonth.of(2026, 2), now, start = YearMonth.of(2026, 2))

        assertEquals(listOf(2, 4, 5), cards.map { it.month.monthValue })
        assertEquals(listOf(PayrollMonthBadge.UNKNOWN, PayrollMonthBadge.CURRENT, PayrollMonthBadge.UPCOMING), cards.map { it.badge })
        assertEquals(listOf(true, false, false), cards.map { it.isSelected })
        assertEquals(listOf(true, true, false), cards.map { it.isSelectable })
        // December of last year is past even though its month number is higher.
        val december = PayrollDashboard.cards(listOf(PayrollMonthStatus(month = 12, year = 2025, status = "PARTIAL")), 2025, now, now, null)
        assertEquals(PayrollMonthBadge.PARTIAL, december.single().badge)
        assertTrue(december.single().isSelectable)
    }

    @Test
    fun `a month is processed once over, and bonuses wait for an unknown current month`() {
        assertFalse(PayrollDashboard.canProcess(now, now))
        assertTrue(PayrollDashboard.canProcess(YearMonth.of(2026, 3), now))
        assertFalse(PayrollDashboard.isEnabled(PayrollDashboardTile.BONUSES, null, now, now))
        assertTrue(PayrollDashboard.isEnabled(PayrollDashboardTile.BONUSES, PayrollMonthState.PENDING, now, now))
        assertTrue(PayrollDashboard.isEnabled(PayrollDashboardTile.PENALTIES, null, now, now))
        assertEquals(PayrollMonthBadge.NO_EMPLOYEES, PayrollDashboard.badgeOf(PayrollMonthState.NO_EMPLOYEES))
    }

    // Release

    private fun summary(id: String, released: Boolean = false, emailed: Boolean = false, wages: PayrollWages? = PayrollWages()) =
        MonthlyPayrollSummary(person = PayrollSummaryPerson(id = id), wages = wages, isSalaryGiven = released, isEmailSent = emailed)

    @Test
    fun `people with wages are chosen for what is still to come`() {
        val open = summary("g-1")
        val released = summary("g-2", released = true)
        val done = summary("g-3", released = true, emailed = true)

        assertTrue(PayrollRelease.isSelectable(open))
        assertTrue(PayrollRelease.isSelectable(released))
        assertFalse(PayrollRelease.isSelectable(done))
        assertFalse(PayrollRelease.isSelectable(summary("g-4", wages = null)))
        assertEquals(listOf("g-1"), PayrollRelease.releasable(listOf(open, released)))
        assertEquals(listOf("g-2"), PayrollRelease.emailable(listOf(open, released, done)))
        assertTrue(PayrollRelease.lacksBankDetails(open))
        assertFalse(PayrollRelease.lacksBankDetails(summary("g-5", wages = PayrollWages(bank = PayrollBankDetails(id = "b-1")))))
    }

    // Monthly salary summary

    @Test
    fun `the review card's basic wage is the three wages added`() {
        val wages = PayrollWages(basicWage = 1000.0, grossWage = 200.0, netWage = 50.5)

        assertEquals(1250.5, MonthlySalaryRules.wageTotal(summary("g-1", wages = wages)), 0.0)
        assertEquals(0.0, MonthlySalaryRules.wageTotal(summary("g-1", wages = null)), 0.0)
    }

    @Test
    fun `a bank detail is its value, empty, or missing without a bank record`() {
        val bank = PayrollBankDetails(id = "b-1", accountHolderName = "ali hassan", bankName = "gulf", accountNumber = "", swiftCode = null)
        val withBank = summary("g-1", wages = PayrollWages(bank = bank))

        assertEquals(PayrollBankValue.Value("Ali hassan"), MonthlySalaryRules.accountHolder(withBank))
        assertEquals(PayrollBankValue.Value("Gulf"), MonthlySalaryRules.bankName(withBank))
        assertEquals(PayrollBankValue.Empty, MonthlySalaryRules.accountNumber(withBank))
        assertEquals(PayrollBankValue.Missing, MonthlySalaryRules.swiftCode(withBank))
        assertEquals(PayrollBankValue.Missing, MonthlySalaryRules.bankName(summary("g-2", wages = null)))
    }

    @Test
    fun `only the current month is worked out again, once it lists someone`() {
        val april = PayrollMonth(4, 2026, TaskWorkforce.EMPLOYEES)

        assertTrue(MonthlySalaryRules.canCalculate(april, now, hasPeople = true))
        assertFalse(MonthlySalaryRules.canCalculate(april, now, hasPeople = false))
        assertFalse(MonthlySalaryRules.canCalculate(april.copy(month = 3), now, hasPeople = true))
    }

    // Incomplete task decisions

    @Test
    fun `an applied penalty needs an amount in range and a comment`() {
        assertEquals(IncompleteTaskAmountError.REQUIRED, IncompleteTaskRules.amountError(" "))
        assertEquals(IncompleteTaskAmountError.INVALID, IncompleteTaskRules.amountError("1.2.3"))
        assertEquals(IncompleteTaskAmountError.OUT_OF_RANGE, IncompleteTaskRules.amountError("0"))
        assertEquals(IncompleteTaskAmountError.OUT_OF_RANGE, IncompleteTaskRules.amountError("100000"))
        assertNull(IncompleteTaskRules.amountError("99999.99"))
        assertEquals(IncompleteTaskCommentError.REQUIRED, IncompleteTaskRules.commentError(""))
        assertEquals(IncompleteTaskCommentError.TOO_SHORT, IncompleteTaskRules.commentError(" late "))
        assertNull(IncompleteTaskRules.commentError("Left early"))
    }

    @Test
    fun `the decisions are sent in the tasks' order once every task is answered`() {
        val ids = listOf("d-1", "d-2")
        val choices = mapOf("d-1" to IncompleteTaskChoice.APPLY, "d-2" to IncompleteTaskChoice.SKIP)

        assertNull(IncompleteTaskRules.decisions(ids, mapOf("d-1" to IncompleteTaskChoice.SKIP), emptyMap(), emptyMap()))
        assertNull(IncompleteTaskRules.decisions(ids, choices, mapOf("d-1" to "5"), mapOf("d-1" to "no")))
        assertEquals(
            listOf(
                IncompleteTaskDecision("d-1", appliesPenalty = true, penaltyAmount = 5.5, comments = "Left early"),
                IncompleteTaskDecision("d-2", appliesPenalty = false),
            ),
            IncompleteTaskRules.decisions(ids, choices, mapOf("d-1" to " 5.5 "), mapOf("d-1" to " Left early ")),
        )
    }

    // Bank and bonus editors

    @Test
    fun `bank fields keep the characters and lengths the Flutter card takes`() {
        assertEquals("Ali Hassan", PayrollBankField.ACCOUNT_HOLDER_NAME.filter("Ali2 Hassan!"))
        assertEquals("GULFKW 12", PayrollBankField.SWIFT_CODE.filter("GULF-KW 12"))
        assertEquals(16, PayrollBankField.SWIFT_CODE.filter("A".repeat(20)).length)
        assertEquals(PayrollBankFieldError.REQUIRED, PayrollBankField.BANK_NAME.error("  "))
        assertEquals(PayrollBankFieldError.TOO_SHORT, PayrollBankField.ACCOUNT_NUMBER.error("123456789012345"))
        assertEquals(PayrollBankFieldError.TOO_LONG, PayrollBankField.ACCOUNT_HOLDER_NAME.error("A".repeat(56)))
        assertNull(PayrollBankField.ACCOUNT_NUMBER.error(" 1234567890123456 "))
    }

    @Test
    fun `a bonus needs a note, and the net pay never falls below zero`() {
        val salary = PayrollSalaryData(presentDaysWage = 500.0, overtimeAmount = 20.0, leaveDeductions = 10.0, penaltyDeductions = 5.0, taxAmount = 5.0)

        assertTrue(PayrollBonusRules.hasNote(0.0, ""))
        assertFalse(PayrollBonusRules.hasNote(10.0, " a "))
        assertTrue(PayrollBonusRules.hasNote(10.0, "ok"))
        assertEquals(525.0, PayrollBonusRules.netPay(salary, 25.0), 0.0)
        assertEquals(0.0, PayrollBonusRules.netPay(PayrollSalaryData(absentDeductions = 50.0), 0.0), 0.0)
    }

    @Test
    fun `a bonus change sends the penalty deduction back as it was`() {
        val original = PayrollSalaryData(bonus = 25.0, bonusNote = "Extra shift", penaltyDeductions = 12.5)

        assertNull(PayrollBonusRules.change("g-1", "25", " Extra shift ", original))
        assertEquals(
            PayrollBonusUpdate("g-1", bonus = 30.25, bonusNote = "Extra shift", penaltyDeductions = 12.5),
            PayrollBonusRules.change("g-1", "30.25", "Extra shift", original),
        )
        // No bonus sends no note.
        assertEquals(PayrollBonusUpdate("g-1", bonus = 0.0, bonusNote = "", penaltyDeductions = 12.5), PayrollBonusRules.change("g-1", "", "kept", original))
        assertNull(PayrollBonusRules.change("g-2", "", "ignored", PayrollSalaryData()))
    }

    // Leave summary

    @Test
    fun `a decision on several leaves needs a reason of two characters`() {
        assertNull(PayrollLeaveRules.bulkReason(" a "))
        assertNull(PayrollLeaveRules.bulkReason(null))
        assertEquals("ok", PayrollLeaveRules.bulkReason(" ok "))
        assertEquals(null, PayrollLeaveRules.STATUS_CHOICES.first())
    }

    @Test
    fun `a decided leave shows both statuses and the company's reason`() {
        val leave = Leave(id = "l-1", status = LeaveStatus.PENDING.value)

        val approved = PayrollLeaveRules.applying(approve = true, reason = null, leave = leave)
        val rejected = PayrollLeaveRules.applying(approve = false, reason = "Short staffed", leave = leave)

        assertEquals(LeaveStatus.APPROVED.value, approved.status)
        assertEquals(LeaveStepStatus.APPROVED.value, approved.companyStatus)
        assertEquals(LeaveStatus.REJECTED.value, rejected.status)
        assertEquals("Short staffed", rejected.rejectionReason)
        assertEquals("Short staffed", rejected.companyRejectionReason)
    }
}
