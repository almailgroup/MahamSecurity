package solutions.maham.core.payroll

import java.time.YearMonth
import solutions.maham.core.model.PayrollSetting
import solutions.maham.core.task.TaskTextError
import solutions.maham.core.task.TaskTextRule

/** The text fields of the wage form, in the Flutter form's order. */
enum class PayrollSettingField {
    BASIC_WAGE,
    GROSS_WAGE,
    NET_WAGE,
    ACCOUNT_NUMBER,
    ACCOUNT_HOLDER_NAME,
    BANK_NAME,
    SWIFT_CODE,
    ;

    val isWage: Boolean
        get() = this == BASIC_WAGE || this == GROSS_WAGE || this == NET_WAGE

    /** The rule once the field was typed in (Flutter `ExtraInput.dirty`). */
    val typedRule: TaskTextRule
        get() = when (this) {
            BASIC_WAGE, GROSS_WAGE, NET_WAGE -> rule(minLength = 1, maxLength = DEFAULT_MAX)
            ACCOUNT_NUMBER -> rule(minLength = ACCOUNT_NUMBER_MIN, maxLength = DEFAULT_MAX)
            ACCOUNT_HOLDER_NAME -> rule(minLength = 2, maxLength = DEFAULT_MAX).copy(personName = true)
            BANK_NAME -> rule(minLength = 2, maxLength = DEFAULT_MAX)
            SWIFT_CODE -> rule(minLength = SWIFT_CODE_MIN, maxLength = DEFAULT_MAX)
        }

    /**
     * The rule of the value the form opened with (Flutter `ExtraInput.pure`). The holder's
     * name is sent again as stored, and the server refuses one that is not a person's name.
     */
    val untouchedRule: TaskTextRule
        get() = when {
            isWage -> rule(minLength = 1, maxLength = UNTOUCHED_MAX)
            this == ACCOUNT_HOLDER_NAME -> TaskTextRule.UNTOUCHED.copy(personName = true)
            else -> TaskTextRule.UNTOUCHED
        }

    private companion object {
        const val DEFAULT_MAX = 500
        const val UNTOUCHED_MAX = 10_000
        const val ACCOUNT_NUMBER_MIN = 16
        const val SWIFT_CODE_MIN = 8

        fun rule(minLength: Int, maxLength: Int) = TaskTextRule(minLength = minLength, maxLength = maxLength, needsLetter = false)
    }
}

/**
 * The rules of the wage form (Flutter `AddPayrollScreen` in edit mode): the effective month,
 * the three wages and the bank account. Wages take up to two decimals, as the iOS app does;
 * the Flutter form drops the decimals when it sends them.
 */
object PayrollSettingForm {

    /** The wages take at most eight characters, as in the Flutter form. */
    const val WAGE_MAX_LENGTH = 8

    /** The last year the month picker offers. */
    const val LAST_YEAR = 2100

    /** What the fields show when the form opens. */
    fun initialTexts(setting: PayrollSetting): Map<PayrollSettingField, String> {
        val bank = setting.bank
        return mapOf(
            PayrollSettingField.BASIC_WAGE to setting.basicWage?.let(PayrollAmountText::amount).orEmpty(),
            PayrollSettingField.GROSS_WAGE to setting.grossWage?.let(PayrollAmountText::amount).orEmpty(),
            PayrollSettingField.NET_WAGE to setting.netWage?.let(PayrollAmountText::amount).orEmpty(),
            PayrollSettingField.ACCOUNT_NUMBER to bank?.accountNumber.orEmpty(),
            PayrollSettingField.ACCOUNT_HOLDER_NAME to bank?.accountHolderName.orEmpty(),
            PayrollSettingField.BANK_NAME to bank?.bankName.orEmpty(),
            PayrollSettingField.SWIFT_CODE to bank?.swiftCode.orEmpty(),
        )
    }

    /** What a field keeps of what was typed or pasted. */
    fun filter(text: String, field: PayrollSettingField): String = when (field) {
        PayrollSettingField.BASIC_WAGE, PayrollSettingField.GROSS_WAGE, PayrollSettingField.NET_WAGE ->
            PayrollInput.decimal(text).take(WAGE_MAX_LENGTH)
        PayrollSettingField.ACCOUNT_NUMBER -> text.filter { it in '0'..'9' }
        PayrollSettingField.ACCOUNT_HOLDER_NAME, PayrollSettingField.BANK_NAME, PayrollSettingField.SWIFT_CODE -> text
    }

    /** The message under a field: none until it was typed in. */
    fun error(field: PayrollSettingField, text: String, touched: Boolean): TaskTextError? =
        if (touched) field.typedRule.check(text) else null

    /**
     * What the rule that applies to the field now refuses, typed in or not: the message a tap on
     * the unfinished form shows, as an empty wage holds the form before anything was typed.
     */
    fun currentError(field: PayrollSettingField, text: String, touched: Boolean): TaskTextError? =
        (if (touched) field.typedRule else field.untouchedRule).check(text)

    /** Whether every field passes the rule that applies to it now. */
    fun isValid(texts: Map<PayrollSettingField, String>, touched: Set<PayrollSettingField>): Boolean =
        PayrollSettingField.entries.all { field -> currentError(field, texts[field].orEmpty(), field in touched) == null }

    /** The months of [year] the picker offers: none before [first], the company's current month. */
    fun months(year: Int, first: YearMonth): List<Int> = when {
        year < first.year || year > LAST_YEAR -> emptyList()
        year == first.year -> (first.monthValue..MONTHS).toList()
        else -> (1..MONTHS).toList()
    }

    /** The years the picker offers, from the current one. */
    fun years(first: YearMonth): List<Int> = (first.year..LAST_YEAR).toList()

    /** The month the picker opens on: the chosen one, unless it is already past. */
    fun pickerStart(chosen: YearMonth?, first: YearMonth): YearMonth =
        if (chosen == null || chosen.isBefore(first)) first else chosen

    /** `2026-03` as a month; anything else is null. */
    fun parseMonth(value: String?): YearMonth? {
        val parts = value?.trim()?.split('-') ?: return null
        if (parts.size != 2) return null
        val year = parts[0].toIntOrNull() ?: return null
        val month = parts[1].toIntOrNull()?.takeIf { it in 1..MONTHS } ?: return null
        return YearMonth.of(year, month)
    }

    /** A month as the server takes it, `yyyy-MM`. */
    fun monthValue(month: YearMonth): String = "%04d-%02d".format(month.year, month.monthValue)

    /** The request, every text trimmed; null without the person's id. */
    fun update(setting: PayrollSetting, texts: Map<PayrollSettingField, String>, effectiveMonth: String): PayrollSettingUpdate? {
        val settingId = setting.id ?: return null
        val personId = setting.personId?.takeIf { it.isNotEmpty() } ?: return null
        fun text(field: PayrollSettingField) = texts[field].orEmpty().trim()
        return PayrollSettingUpdate(
            settingId = settingId,
            personId = personId,
            basicWage = text(PayrollSettingField.BASIC_WAGE).toDoubleOrNull() ?: 0.0,
            grossWage = text(PayrollSettingField.GROSS_WAGE).toDoubleOrNull() ?: 0.0,
            netWage = text(PayrollSettingField.NET_WAGE).toDoubleOrNull() ?: 0.0,
            effectiveMonth = effectiveMonth.trim(),
            accountNumber = text(PayrollSettingField.ACCOUNT_NUMBER),
            accountHolderName = text(PayrollSettingField.ACCOUNT_HOLDER_NAME),
            bankName = text(PayrollSettingField.BANK_NAME),
            swiftCode = text(PayrollSettingField.SWIFT_CODE),
        )
    }

    /**
     * Whether the list may open the form for this person: a deleted person's wages can still
     * change until every month of theirs was paid, and a person without a work period has none.
     */
    fun isEditable(setting: PayrollSetting): Boolean {
        val isDeleted = setting.person?.isDeleted == 1
        val isFullyPaid = setting.isReleasedAllMonthSalary == true
        return (!isDeleted || !isFullyPaid) && setting.hasValidWorkPeriod == true
    }

    private const val MONTHS = 12
}
