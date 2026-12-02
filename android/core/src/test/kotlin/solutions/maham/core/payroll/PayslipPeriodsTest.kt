package solutions.maham.core.payroll

import java.time.LocalDate
import java.time.ZoneId
import kotlin.time.Instant
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.model.GuardDetails
import solutions.maham.core.model.Payslip
import solutions.maham.core.model.PayslipLeaves
import solutions.maham.core.model.User

class PayslipPeriodsTest {

    private val kuwait = ZoneId.of("Asia/Kuwait")
    private val today = LocalDate.of(2026, 3, 12)

    @Test
    fun `the join date of the employee record comes before the account's creation`() {
        val guard = User(
            createdAt = Instant.parse("2024-01-10T08:00:00Z"),
            guardDetails = GuardDetails(joinDate = Instant.parse("2024-05-31T21:30:00Z")),
        )

        // Half past midnight on the 1st of June in Kuwait.
        assertEquals(LocalDate.of(2024, 6, 1), PayslipPeriods.joinDay(guard, kuwait))
        assertEquals(LocalDate.of(2024, 1, 10), PayslipPeriods.joinDay(User(createdAt = Instant.parse("2024-01-10T08:00:00Z")), kuwait))
        assertNull(PayslipPeriods.joinDay(User(), kuwait))
    }

    @Test
    fun `years run from this one back to the join year`() {
        assertEquals(listOf(2026, 2025, 2024), PayslipPeriods.years(LocalDate.of(2024, 6, 1), today))
        assertTrue(PayslipPeriods.years(null, today).isEmpty())
    }

    @Test
    fun `months run from the current month back to the join month`() {
        val joined = LocalDate.of(2024, 6, 1)

        assertEquals(listOf(3, 2, 1), PayslipPeriods.months(joined, 2026, today))
        assertEquals((12 downTo 1).toList(), PayslipPeriods.months(joined, 2025, today))
        assertEquals(listOf(12, 11, 10, 9, 8, 7, 6), PayslipPeriods.months(joined, 2024, today))
        assertEquals(listOf(3), PayslipPeriods.months(LocalDate.of(2026, 3, 1), 2026, today))
        assertTrue(PayslipPeriods.months(joined, 2023, today).isEmpty())
        assertTrue(PayslipPeriods.months(joined, 2027, today).isEmpty())
        assertTrue(PayslipPeriods.months(null, 2026, today).isEmpty())
    }

    @Test
    fun `the download names the user of the employee record, else the account`() {
        assertEquals("guard-user", PayslipPeriods.subjectId(User(id = "account", guardDetails = GuardDetails(user = " guard-user "))))
        assertEquals("account", PayslipPeriods.subjectId(User(id = "account", guardDetails = GuardDetails(user = " "))))
        assertNull(PayslipPeriods.subjectId(null))
    }

    @Test
    fun `amounts have two decimals and latin digits`() {
        assertEquals("1250.50", PayslipPeriods.amount(1250.5))
        assertEquals("0.00", PayslipPeriods.amount(0.0))
        assertEquals("0.0", PayslipPeriods.amount(null))
    }

    @Test
    fun `the file is named as the flutter app names it`() {
        assertEquals("transaction_invoice_1773313200000.pdf", PayslipPeriods.fileName(Instant.parse("2026-03-12T11:00:00Z")))
    }

    @Test
    fun `the payable days fall back to present days, and the unpaid leaves are the loss of pay`() {
        assertEquals(22, Payslip(totalAttendanceDays = 22, totalPresentDays = 20).actualPayableDays)
        assertEquals(20, Payslip(totalPresentDays = 20).actualPayableDays)
        assertEquals(0, Payslip().actualPayableDays)
        assertEquals(2, Payslip(leaves = PayslipLeaves(paid = 1, unpaid = 2)).lossOfPayDays)
        assertTrue(Payslip().isEmpty)
    }
}
