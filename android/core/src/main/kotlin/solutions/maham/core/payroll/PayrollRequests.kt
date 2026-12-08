package solutions.maham.core.payroll

import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import solutions.maham.core.task.TaskWorkforce

/**
 * An amount as the server reads it: a whole amount as an integer, a fraction as a decimal,
 * so that `1200` is not sent as `1200.0`.
 */
internal fun payrollAmount(value: Double): JsonPrimitive {
    val whole = value.toLong()
    return if (value.isFinite() && whole.toDouble() == value) JsonPrimitive(whole) else JsonPrimitive(value)
}

/**
 * A change to a person's wages and bank account (`PUT payroll/payroll-setting/update`). Every
 * text is sent trimmed.
 *
 * @property effectiveMonth `yyyy-MM`.
 */
data class PayrollSettingUpdate(
    val settingId: String,
    val personId: String,
    val basicWage: Double,
    val grossWage: Double,
    val netWage: Double,
    val effectiveMonth: String,
    val accountNumber: String,
    val accountHolderName: String,
    val bankName: String,
    val swiftCode: String,
) {
    internal fun toJson(): JsonObject = buildJsonObject {
        put("payrollSettingId", settingId)
        put("guardId", personId)
        put("basicWage", payrollAmount(basicWage))
        put("grossWage", payrollAmount(grossWage))
        put("netWage", payrollAmount(netWage))
        put("effectedDate", effectiveMonth)
        put("accountNumber", accountNumber.trim())
        put("accountHolderName", accountHolderName.trim())
        put("bankName", bankName.trim())
        put("swiftCode", swiftCode.trim())
    }
}

/** New bank details of one person of a month. */
data class PayrollBankUpdate(
    val personId: String,
    val accountNumber: String,
    val accountHolderName: String,
    val bankName: String,
    val swiftCode: String,
) {
    internal fun toJson(): JsonObject = buildJsonObject {
        put("guardId", personId)
        put("accountNumber", accountNumber)
        put("accountHolderName", accountHolderName)
        put("bankName", bankName)
        put("swiftCode", swiftCode)
    }
}

/**
 * A new bonus of one person of a month. The penalty deduction goes back unchanged, as the
 * Flutter editor sends it.
 */
data class PayrollBonusUpdate(
    val personId: String,
    val bonus: Double,
    val bonusNote: String,
    val penaltyDeductions: Double,
) {
    internal fun toJson(): JsonObject = buildJsonObject {
        put("id", personId)
        put("bonus", payrollAmount(bonus))
        put("bonusNote", bonusNote)
        put("penaltyDeductions", payrollAmount(penaltyDeductions))
    }
}

/**
 * Whether an incomplete task day costs its employee a penalty. [penaltyAmount] and [comments]
 * are sent only with a penalty.
 */
data class IncompleteTaskDecision(
    val scheduledTaskId: String,
    val appliesPenalty: Boolean,
    val penaltyAmount: Double? = null,
    val comments: String? = null,
) {
    internal fun toJson(): JsonObject = buildJsonObject {
        put("scheduledTaskId", scheduledTaskId)
        put("applyPenalty", appliesPenalty)
        if (appliesPenalty) {
            penaltyAmount?.let { put("penaltyAmount", payrollAmount(it)) }
            comments?.let { put("comments", it) }
        }
    }
}

/** One person whose salary the server would not release, with its reason. */
data class PayrollReleaseFailure(val name: String, val reason: String)

/** What releasing payslips came to. */
sealed interface PayrollReleaseOutcome {
    data object Released : PayrollReleaseOutcome

    /** The month changed since its salaries were worked out; they must be worked out again first. */
    data object RecalculationRequired : PayrollReleaseOutcome

    /** Some salaries were released, these were not. */
    data class PartiallyReleased(val failures: List<PayrollReleaseFailure>) : PayrollReleaseOutcome
}

/** Which people of a month `payroll/bulk-monthly-summary` lists. */
data class MonthlyPayrollQuery(
    val month: Int,
    val year: Int,
    val workforce: TaskWorkforce,
    val search: String? = null,
    val employeeTypeId: String? = null,
)
