package solutions.maham.core.model

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

/**
 * The salary record of the signed-in guard or site supervisor for one month (`GET payroll`).
 * The server answers an empty object when the month has no record, which reads as a payslip
 * without [month]; see [isEmpty]. Amounts are in Kuwaiti dinars.
 *
 * @property assignee whose salary it is; the server fills in the name, email and mobile.
 * @property totalAttendanceDays the days paid for; older records carry [totalPresentDays] instead.
 * @property finalSalary what is paid out: the "payable salary".
 */
@Serializable
data class Payslip(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @SerialName("assigneeId")
    @Serializable(with = PayslipPersonSerializer::class)
    val assignee: PayslipPerson? = null,
    @Serializable(with = LenientIntSerializer::class) val month: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val year: Int? = null,
    @Serializable(with = LenientDoubleSerializer::class) val basicWage: Double? = null,
    @Serializable(with = LenientDoubleSerializer::class) val grossWage: Double? = null,
    @Serializable(with = LenientDoubleSerializer::class) val netWage: Double? = null,
    @Serializable(with = LenientIntSerializer::class) val totalWorkingDays: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val totalAttendanceDays: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val totalPresentDays: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val totalHolidays: Int? = null,
    @Serializable(with = LenientDoubleSerializer::class) val presentDaysWage: Double? = null,
    @Serializable(with = LenientDoubleSerializer::class) val overtimeAmount: Double? = null,
    @Serializable(with = LenientDoubleSerializer::class) val leaveDeductions: Double? = null,
    @Serializable(with = LenientDoubleSerializer::class) val penaltyDeductions: Double? = null,
    @Serializable(with = PayslipLeavesSerializer::class) val leaves: PayslipLeaves? = null,
    @Serializable(with = BankDetailsSerializer::class) val bankDetails: BankDetails? = null,
    @Serializable(with = LenientDoubleSerializer::class) val bonus: Double? = null,
    @Serializable(with = LenientStringSerializer::class) val bonusNote: String? = null,
    @Serializable(with = LenientDoubleSerializer::class) val finalSalary: Double? = null,
    @Serializable(with = LenientIntSerializer::class) val status: Int? = null,
) {
    /** True when the server has no salary record for the month. */
    val isEmpty: Boolean
        get() = month == null

    /** The days paid for, as the payslip shows them. */
    val actualPayableDays: Int
        get() = totalAttendanceDays ?: totalPresentDays ?: 0

    /** The unpaid leave days of the month. */
    val lossOfPayDays: Int
        get() = leaves?.unpaid ?: 0
}

@Serializable
data class PayslipPerson(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class) val name: String? = null,
    @Serializable(with = LenientStringSerializer::class) val email: String? = null,
    @Serializable(with = LenientStringSerializer::class) val mobile: String? = null,
)

/** Leave days of the month by kind. */
@Serializable
data class PayslipLeaves(
    @Serializable(with = LenientIntSerializer::class) val paid: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val unpaid: Int? = null,
)

/** The bank account the salary is paid into. [swiftCode] is shown as the IBAN code. */
@Serializable
data class BankDetails(
    @Serializable(with = LenientStringSerializer::class) val accountNumber: String? = null,
    @Serializable(with = LenientStringSerializer::class) val accountHolderName: String? = null,
    @Serializable(with = LenientStringSerializer::class) val bankName: String? = null,
    @Serializable(with = LenientStringSerializer::class) val swiftCode: String? = null,
)

internal object PayslipPersonSerializer : LenientObjectSerializer<PayslipPerson>({ PayslipPerson.serializer() })

internal object PayslipLeavesSerializer : LenientObjectSerializer<PayslipLeaves>({ PayslipLeaves.serializer() })

internal object BankDetailsSerializer : LenientObjectSerializer<BankDetails>({ BankDetails.serializer() })
