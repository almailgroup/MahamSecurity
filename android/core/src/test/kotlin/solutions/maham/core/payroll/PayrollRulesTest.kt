package solutions.maham.core.payroll

import java.time.LocalDate
import java.time.YearMonth
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.PayrollBankDetails
import solutions.maham.core.model.PayrollPersonSummary
import solutions.maham.core.model.PayrollSetting
import solutions.maham.core.model.Permission
import solutions.maham.core.session.Access
import solutions.maham.core.task.TaskWorkforce
import solutions.maham.core.task.TaskTextError

/** The amounts, the wage form and the access of the company payroll. */
class PayrollRulesTest {

    @Test
    fun `amounts are written as the Flutter screens write them`() {
        assertEquals("1200", PayrollAmountText.amount(1200.0))
        assertEquals("12.50", PayrollAmountText.amount(12.5))
        assertEquals("0", PayrollAmountText.amount(null))
        assertEquals("12.5", PayrollAmountText.rounded(12.5))
        assertEquals("7", PayrollAmountText.rounded(7.0))
        assertEquals("3.00", PayrollAmountText.decimal(3.0))
        assertEquals("", PayrollAmountText.editable(0.0))
        assertEquals("", PayrollAmountText.editable(null))
        assertEquals("15.25", PayrollAmountText.editable(15.25))
    }

    @Test
    fun `an amount field reads two decimals and anything unreadable as zero`() {
        assertEquals(12.35, PayrollAmountText.parse(" 12.346 "), 0.0)
        assertEquals(0.0, PayrollAmountText.parse("abc"), 0.0)
        assertEquals(0.0, PayrollAmountText.parse(""), 0.0)
    }

    @Test
    fun `amount fields keep digits, one point and two decimals`() {
        assertEquals("1.23", PayrollInput.decimal("1,2.345a"))
        assertEquals("1200", PayrollInput.decimal("1 200"))
        assertEquals(".5", PayrollInput.decimal(".5"))
    }

    @Test
    fun `a bonus takes up to five digits and two decimals`() {
        assertTrue(PayrollInput.acceptsBonus(""))
        assertTrue(PayrollInput.acceptsBonus("12345.67"))
        assertTrue(PayrollInput.acceptsBonus("5."))
        assertFalse(PayrollInput.acceptsBonus("123456"))
        assertFalse(PayrollInput.acceptsBonus("1.234"))
        assertFalse(PayrollInput.acceptsBonus("1a"))
        assertFalse(PayrollInput.acceptsBonus(".5"))
    }

    @Test
    fun `the payroll screens need the release and list keys, and leave decisions their own`() {
        val owner = Access(AccountType.COMPANY, emptySet())
        val staff = Access(AccountType.COMPANY_ROLE, setOf(Permission.PAYROLL_RELEASE.key, Permission.PAYROLL_SETTING_LIST.key))
        val listOnly = Access(AccountType.COMPANY_ROLE, setOf(Permission.PAYROLL_SETTING_LIST.key))
        val supervisor = Access(AccountType.SITE_SUPERVISOR, emptySet())

        assertTrue(owner.allows(PayrollAccess.MANAGE))
        assertTrue(owner.allows(PayrollAccess.DECIDE_LEAVE))
        assertTrue(staff.allows(PayrollAccess.MANAGE))
        assertFalse(staff.allows(PayrollAccess.DECIDE_LEAVE))
        assertFalse(listOnly.allows(PayrollAccess.MANAGE))
        assertFalse(supervisor.allows(PayrollAccess.LIST))
    }

    @Test
    fun `a site supervisor's user type opens the supervisors, anything else the employees`() {
        assertEquals(TaskWorkforce.SITE_SUPERVISORS, payrollWorkforce(8))
        assertEquals(TaskWorkforce.EMPLOYEES, payrollWorkforce(5))
        assertEquals(TaskWorkforce.EMPLOYEES, payrollWorkforce(null))
        assertEquals(LocalDate.of(2024, 2, 29), PayrollMonth(2, 2024, TaskWorkforce.EMPLOYEES).lastDay)
    }

    private val setting = PayrollSetting(
        id = "s-1",
        personId = "g-1",
        basicWage = 1200.0,
        grossWage = 1350.5,
        netWage = null,
        bank = PayrollBankDetails(id = "b-1", accountNumber = "1234567890123456", accountHolderName = "Ali", bankName = "Gulf", swiftCode = "GULFKWKW"),
        hasValidWorkPeriod = true,
    )

    @Test
    fun `the wage form opens with the record's values`() {
        val texts = PayrollSettingForm.initialTexts(setting)

        assertEquals("1200", texts[PayrollSettingField.BASIC_WAGE])
        assertEquals("1350.50", texts[PayrollSettingField.GROSS_WAGE])
        assertEquals("", texts[PayrollSettingField.NET_WAGE])
        assertEquals("GULFKWKW", texts[PayrollSettingField.SWIFT_CODE])
    }

    @Test
    fun `wages take two decimals and eight characters, the account number digits only`() {
        assertEquals("12345.67", PayrollSettingForm.filter("12345.678", PayrollSettingField.BASIC_WAGE))
        assertEquals("12345678", PayrollSettingForm.filter("123456789", PayrollSettingField.NET_WAGE))
        assertEquals("1234", PayrollSettingForm.filter("12-34ab", PayrollSettingField.ACCOUNT_NUMBER))
        assertEquals("Ali 2", PayrollSettingForm.filter("Ali 2", PayrollSettingField.ACCOUNT_HOLDER_NAME))
    }

    @Test
    fun `a field shows its problem once typed in, and the form is valid by the rule that applies`() {
        val texts = PayrollSettingForm.initialTexts(setting).toMutableMap()

        assertNull(PayrollSettingForm.error(PayrollSettingField.NET_WAGE, "", touched = false))
        assertEquals(TaskTextError.REQUIRED, PayrollSettingForm.error(PayrollSettingField.NET_WAGE, "", touched = true))
        assertEquals(TaskTextError.TOO_SHORT, PayrollSettingForm.error(PayrollSettingField.SWIFT_CODE, "ABC", touched = true))
        // An empty wage fails even untouched; an untouched swift code is held to the looser rule.
        assertFalse(PayrollSettingForm.isValid(texts, emptySet()))
        texts[PayrollSettingField.NET_WAGE] = "1100.25"
        texts[PayrollSettingField.SWIFT_CODE] = "ABC"
        assertTrue(PayrollSettingForm.isValid(texts, emptySet()))
        assertFalse(PayrollSettingForm.isValid(texts, setOf(PayrollSettingField.SWIFT_CODE)))
    }

    @Test
    fun `asked for every message, a field is checked by the rule that applies to it now, typed in or not`() {
        assertEquals(TaskTextError.REQUIRED, PayrollSettingForm.currentError(PayrollSettingField.BASIC_WAGE, "", touched = false))
        assertEquals(TaskTextError.REQUIRED, PayrollSettingForm.currentError(PayrollSettingField.BANK_NAME, "", touched = false))
        // A stored wage is held to the looser limit until it is typed in.
        val long = "1".repeat(600)
        assertNull(PayrollSettingForm.currentError(PayrollSettingField.BASIC_WAGE, long, touched = false))
        assertEquals(TaskTextError.TOO_LONG, PayrollSettingForm.currentError(PayrollSettingField.BASIC_WAGE, long, touched = true))
        assertNull(PayrollSettingForm.error(PayrollSettingField.BASIC_WAGE, "", touched = false))
    }

    @Test
    fun `the month picker starts at the company's current month`() {
        val first = YearMonth.of(2026, 10)

        assertEquals((10..12).toList(), PayrollSettingForm.months(2026, first))
        assertEquals((1..12).toList(), PayrollSettingForm.months(2027, first))
        assertTrue(PayrollSettingForm.months(2025, first).isEmpty())
        assertEquals(2026, PayrollSettingForm.years(first).first())
        assertEquals(first, PayrollSettingForm.pickerStart(YearMonth.of(2026, 1), first))
        assertEquals(YearMonth.of(2027, 2), PayrollSettingForm.pickerStart(YearMonth.of(2027, 2), first))
        assertEquals(YearMonth.of(2026, 3), PayrollSettingForm.parseMonth(" 2026-03 "))
        assertNull(PayrollSettingForm.parseMonth("2026-13"))
        assertNull(PayrollSettingForm.parseMonth("March"))
        assertEquals("2026-03", PayrollSettingForm.monthValue(YearMonth.of(2026, 3)))
    }

    @Test
    fun `the update keeps the decimals of the wages and trims every text`() {
        val texts = PayrollSettingForm.initialTexts(setting) + mapOf(
            PayrollSettingField.NET_WAGE to " 1100.25 ",
            PayrollSettingField.BANK_NAME to " Gulf Bank ",
        )

        val update = PayrollSettingForm.update(setting, texts, " 2026-12 ")

        assertEquals(1350.5, update!!.grossWage, 0.0)
        assertEquals(1100.25, update.netWage, 0.0)
        assertEquals("Gulf Bank", update.bankName)
        assertEquals("2026-12", update.effectiveMonth)
        assertNull(PayrollSettingForm.update(setting.copy(personId = ""), texts, "2026-12"))
    }

    @Test
    fun `wages can change until a deleted person was fully paid, and never without a work period`() {
        val deleted = PayrollPersonSummary(isDeleted = 1)

        assertTrue(PayrollSettingForm.isEditable(setting))
        assertTrue(PayrollSettingForm.isEditable(setting.copy(person = deleted, isReleasedAllMonthSalary = false)))
        assertFalse(PayrollSettingForm.isEditable(setting.copy(person = deleted, isReleasedAllMonthSalary = true)))
        assertFalse(PayrollSettingForm.isEditable(setting.copy(hasValidWorkPeriod = false)))
    }
}
