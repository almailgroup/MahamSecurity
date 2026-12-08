package solutions.maham.core.model

import kotlin.time.Instant
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

/*
 * The company's payroll as the `payroll/...` routes send it. Amounts are in Kuwaiti dinars.
 * Every member is read leniently, as the Flutter models read them one by one.
 */

/** A person's bank account. [isRecorded] is false for the blank record the server fills in. */
@Serializable
data class PayrollBankDetails(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class) val accountNumber: String? = null,
    @Serializable(with = LenientStringSerializer::class) val accountHolderName: String? = null,
    @Serializable(with = LenientStringSerializer::class) val bankName: String? = null,
    @Serializable(with = LenientStringSerializer::class) val swiftCode: String? = null,
) {
    val isRecorded: Boolean
        get() = !id.isNullOrEmpty()
}

/** The person of a payroll setting. [userType] 8 is a site supervisor. */
@Serializable
data class PayrollPersonSummary(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class) val name: String? = null,
    @Serializable(with = LenientStringSerializer::class) val email: String? = null,
    @Serializable(with = LenientStringSerializer::class) val profileImage: String? = null,
    @Serializable(with = LenientIntSerializer::class) val isDeleted: Int? = null,
    @Serializable(with = LenientInstantSerializer::class) val deletedAt: Instant? = null,
    @Serializable(with = LenientIntSerializer::class) val userType: Int? = null,
)

/**
 * The wages and bank account of one person (`payroll/payroll-setting/list`).
 *
 * @property personId the person's user id (`guard`).
 * @property effectiveMonth the month the wages apply from, `yyyy-MM`.
 * @property hasValidWorkPeriod false while the person cannot be paid at all; the wages are then
 *   not edited.
 */
@Serializable
data class PayrollSetting(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @SerialName("guard")
    @Serializable(with = LenientStringSerializer::class)
    val personId: String? = null,
    @Serializable(with = LenientDoubleSerializer::class) val basicWage: Double? = null,
    @Serializable(with = LenientDoubleSerializer::class) val grossWage: Double? = null,
    @Serializable(with = LenientDoubleSerializer::class) val netWage: Double? = null,
    @SerialName("effectedDate")
    @Serializable(with = LenientStringSerializer::class)
    val effectiveMonth: String? = null,
    @SerialName("bankDetails")
    @Serializable(with = PayrollBankDetailsSerializer::class)
    val bank: PayrollBankDetails? = null,
    @SerialName("guardDetails")
    @Serializable(with = PayrollPersonSummarySerializer::class)
    val person: PayrollPersonSummary? = null,
    @Serializable(with = LenientBooleanSerializer::class) val isReleasedAllMonthSalary: Boolean? = null,
    @Serializable(with = LenientBooleanSerializer::class) val hasValidWorkPeriod: Boolean? = null,
    @Serializable(with = LenientIntSerializer::class) val employeeUserType: Int? = null,
    @Serializable(with = LenientInstantSerializer::class) val joinDate: Instant? = null,
)

/** One change of a person's wages. The server marks the one in force with [isCurrent]. */
@Serializable
data class PayrollRevision(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientDoubleSerializer::class) val basicWage: Double? = null,
    @Serializable(with = LenientDoubleSerializer::class) val grossWage: Double? = null,
    @Serializable(with = LenientDoubleSerializer::class) val netWage: Double? = null,
    @SerialName("effectedDate")
    @Serializable(with = LenientInstantSerializer::class)
    val effectiveDate: Instant? = null,
    @Serializable(with = LenientInstantSerializer::class) val createdAt: Instant? = null,
    @Serializable(with = LenientBooleanSerializer::class) val isCurrent: Boolean? = null,
)

/** A person's wage revisions (`payroll/payroll-setting/history`), newest first. */
@Serializable
data class PayrollHistory(
    @SerialName("employee")
    @Serializable(with = PayslipPersonSerializer::class)
    val person: PayslipPerson? = null,
    @SerialName("records")
    @Serializable(with = PayrollRevisionListSerializer::class)
    val revisions: List<PayrollRevision> = emptyList(),
)

/** How far a month's payroll got, as the server names it. */
enum class PayrollMonthState { NO_EMPLOYEES, PENDING, PARTIAL, COMPLETED }

/** One month of `payroll/monthly-status`. */
@Serializable
data class PayrollMonthStatus(
    @Serializable(with = LenientIntSerializer::class) val month: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val year: Int? = null,
    @SerialName("totalGuards")
    @Serializable(with = LenientIntSerializer::class)
    val totalPeople: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val paid: Int? = null,
    @Serializable(with = LenientStringSerializer::class) val status: String? = null,
) {
    val state: PayrollMonthState?
        get() = PayrollMonthState.entries.firstOrNull { it.name == status }
}

/** The totals of a month (`payroll/dashboard-summary`). */
@Serializable
data class PayrollDashboardSummary(
    @SerialName("totalGuards")
    @Serializable(with = LenientIntSerializer::class)
    val totalPeople: Int? = null,
    @SerialName("guardToBePaid")
    @Serializable(with = LenientIntSerializer::class)
    val peopleToBePaid: Int? = null,
    @Serializable(with = LenientDoubleSerializer::class) val totalBankTransfer: Double? = null,
)

/** The wages and bank account a month's salary was worked out with. */
@Serializable
data class PayrollWages(
    @Serializable(with = LenientDoubleSerializer::class) val basicWage: Double? = null,
    @Serializable(with = LenientDoubleSerializer::class) val grossWage: Double? = null,
    @Serializable(with = LenientDoubleSerializer::class) val netWage: Double? = null,
    @SerialName("bankDetails")
    @Serializable(with = PayrollBankDetailsSerializer::class)
    val bank: PayrollBankDetails? = null,
)

/** The days of a month a salary was worked out from. */
@Serializable
data class PayrollAttendanceSummary(
    @Serializable(with = LenientIntSerializer::class) val totalWorkingDays: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val totalPresentDays: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val totalLeaves: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val totalHolidays: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val overtimeMinutes: Int? = null,
    @Serializable(with = PayslipLeavesSerializer::class) val leaves: PayslipLeaves? = null,
)

/** The salary of a month and how it was reached. */
@Serializable
data class PayrollSalaryFigures(
    @Serializable(with = LenientDoubleSerializer::class) val perDayWage: Double? = null,
    @Serializable(with = LenientDoubleSerializer::class) val presentDaysWage: Double? = null,
    @SerialName("overTimeAmount")
    @Serializable(with = LenientDoubleSerializer::class)
    val overtimeAmount: Double? = null,
    @Serializable(with = LenientDoubleSerializer::class) val unpaidLeaveCut: Double? = null,
    @Serializable(with = LenientDoubleSerializer::class) val leaveDeductions: Double? = null,
    @Serializable(with = LenientDoubleSerializer::class) val absentDeductions: Double? = null,
    @Serializable(with = LenientDoubleSerializer::class) val penaltyDeductions: Double? = null,
    @Serializable(with = LenientDoubleSerializer::class) val taxAmount: Double? = null,
    @Serializable(with = LenientDoubleSerializer::class) val finalPay: Double? = null,
    @Serializable(with = LenientDoubleSerializer::class) val netSalary: Double? = null,
)

@Serializable
data class PayrollEmployeeTypeRef(@Serializable(with = LenientStringSerializer::class) val title: String? = null)

/** The employee record of a month summary's person. */
@Serializable
data class PayrollPersonDetails(
    @Serializable(with = LenientStringSerializer::class) val guardNumber: String? = null,
    @Serializable(with = LenientInstantSerializer::class) val joinDate: Instant? = null,
    @Serializable(with = PayrollEmployeeTypeRefSerializer::class) val guardType: PayrollEmployeeTypeRef? = null,
)

/** The person of a month summary. */
@Serializable
data class PayrollSummaryPerson(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class) val name: String? = null,
    @Serializable(with = LenientStringSerializer::class) val email: String? = null,
    @Serializable(with = LenientStringSerializer::class) val mobile: String? = null,
    @Serializable(with = LenientStringSerializer::class) val profileImage: String? = null,
    @SerialName("guardDetails")
    @Serializable(with = PayrollPersonDetailsSerializer::class)
    val details: PayrollPersonDetails? = null,
)

@Serializable
data class PayrollCompanyDetails(@Serializable(with = LenientInstantSerializer::class) val salaryUpdateAt: Instant? = null)

@Serializable
data class PayrollCompany(
    @Serializable(with = LenientStringSerializer::class) val name: String? = null,
    @Serializable(with = PayrollCompanyDetailsSerializer::class) val companyDetails: PayrollCompanyDetails? = null,
)

@Serializable
data class PayrollSalarySetting(@Serializable(with = LenientIntSerializer::class) val days: Int? = null)

/**
 * One person's month (`payroll/bulk-monthly-summary`, `payroll/monthly-summary`).
 *
 * @property wages the wages the salary was worked out with; null while the person has none.
 * @property salarySetting the days after which a deleted person is still paid.
 * @property deletedDayOfMonth the day of the month a deleted person left.
 */
@Serializable
data class MonthlyPayrollSummary(
    @SerialName("guard")
    @Serializable(with = PayrollSummaryPersonSerializer::class)
    val person: PayrollSummaryPerson? = null,
    @Serializable(with = PayrollCompanySerializer::class) val company: PayrollCompany? = null,
    @SerialName("payrollSetting")
    @Serializable(with = PayrollWagesSerializer::class)
    val wages: PayrollWages? = null,
    @SerialName("summary")
    @Serializable(with = PayrollAttendanceSummarySerializer::class)
    val attendance: PayrollAttendanceSummary? = null,
    @SerialName("payrollSummary")
    @Serializable(with = PayrollSalaryFiguresSerializer::class)
    val salary: PayrollSalaryFigures? = null,
    @Serializable(with = LenientBooleanSerializer::class) val isSalaryGiven: Boolean? = null,
    @Serializable(with = LenientBooleanSerializer::class) val isEmailSent: Boolean? = null,
    @Serializable(with = LenientDoubleSerializer::class) val bonus: Double? = null,
    @Serializable(with = LenientStringSerializer::class) val bonusNote: String? = null,
    @Serializable(with = LenientIntSerializer::class) val isDeleted: Int? = null,
    @Serializable(with = LenientInstantSerializer::class) val deletedAt: Instant? = null,
    @Serializable(with = PayrollSalarySettingSerializer::class) val salarySetting: PayrollSalarySetting? = null,
    @Serializable(with = LenientIntSerializer::class) val deletedDayOfMonth: Int? = null,
    @Serializable(with = LenientBooleanSerializer::class) val isEligibleForSalary: Boolean? = null,
) {
    /** The person's user id; a summary without one is not listed. */
    val id: String?
        get() = person?.id?.takeIf { it.isNotEmpty() }

    val isReleased: Boolean
        get() = isSalaryGiven == true

    val isEmailed: Boolean
        get() = isEmailSent == true
}

/** The salary figures of a person of `payroll/guard-list`, which a bonus is added to. */
@Serializable
data class PayrollSalaryData(
    @Serializable(with = LenientDoubleSerializer::class) val bonus: Double? = null,
    @Serializable(with = LenientStringSerializer::class) val bonusNote: String? = null,
    @Serializable(with = LenientDoubleSerializer::class) val presentDaysWage: Double? = null,
    @Serializable(with = LenientDoubleSerializer::class) val overtimeAmount: Double? = null,
    @Serializable(with = LenientDoubleSerializer::class) val leaveDeductions: Double? = null,
    @Serializable(with = LenientDoubleSerializer::class) val absentDeductions: Double? = null,
    @Serializable(with = LenientDoubleSerializer::class) val penaltyDeductions: Double? = null,
    @Serializable(with = LenientDoubleSerializer::class) val taxAmount: Double? = null,
    @Serializable(with = LenientBooleanSerializer::class) val isSalaryGiven: Boolean? = null,
    @Serializable(with = LenientBooleanSerializer::class) val isEmailSent: Boolean? = null,
)

/** A person of a month with their bank account and salary figures (`payroll/guard-list`). */
@Serializable
data class PayrollPerson(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class) val name: String? = null,
    @Serializable(with = LenientStringSerializer::class) val email: String? = null,
    @Serializable(with = LenientIntSerializer::class) val userType: Int? = null,
    @Serializable(with = LenientStringSerializer::class) val profileImage: String? = null,
    @SerialName("bankDetails")
    @Serializable(with = PayrollBankDetailsSerializer::class)
    val bank: PayrollBankDetails? = null,
    @SerialName("payslipReleased")
    @Serializable(with = LenientBooleanSerializer::class)
    val payslipReleased: Boolean? = null,
    @SerialName("salaryData")
    @Serializable(with = PayrollSalaryDataSerializer::class)
    val salary: PayrollSalaryData? = null,
) {
    val isPayslipReleased: Boolean
        get() = payslipReleased == true
}

@Serializable
data class PayrollJoinDetails(@Serializable(with = LenientInstantSerializer::class) val joinDate: Instant? = null)

/**
 * The person a payslip viewer is for (`gaurd/get-guard` or `site-supervisor/get`). An employee
 * keeps the join date under `guard`, a site supervisor under `supervisor`.
 */
@Serializable
data class PayrollProfile(
    @Serializable(with = LenientStringSerializer::class) val name: String? = null,
    @Serializable(with = LenientStringSerializer::class) val email: String? = null,
    @Serializable(with = LenientIntSerializer::class) val isDeleted: Int? = null,
    @Serializable(with = LenientInstantSerializer::class) val deletedAt: Instant? = null,
    @SerialName("joinDate")
    @Serializable(with = LenientInstantSerializer::class)
    val ownJoinDate: Instant? = null,
    @SerialName("guard")
    @Serializable(with = PayrollJoinDetailsSerializer::class)
    val employeeDetails: PayrollJoinDetails? = null,
    @SerialName("supervisor")
    @Serializable(with = PayrollJoinDetailsSerializer::class)
    val supervisorDetails: PayrollJoinDetails? = null,
) {
    val joinDate: Instant?
        get() = employeeDetails?.joinDate ?: supervisorDetails?.joinDate ?: ownJoinDate

    val isRemoved: Boolean
        get() = isDeleted == 1
}

/** An incomplete task day that needs a decision before a salary is released. */
@Serializable
data class IncompleteTaskPenalty(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientInstantSerializer::class) val startDate: Instant? = null,
    @Serializable(with = LenientInstantSerializer::class) val endDate: Instant? = null,
    @Serializable(with = LenientInstantSerializer::class) val deadlineAt: Instant? = null,
    @Serializable(with = LenientStringSerializer::class) val status: String? = null,
    @SerialName("guardId")
    @Serializable(with = LenientStringSerializer::class)
    val personId: String? = null,
    @SerialName("guardName")
    @Serializable(with = LenientStringSerializer::class)
    val personName: String? = null,
    @Serializable(with = LenientStringSerializer::class) val taskTitle: String? = null,
    @SerialName("taskId")
    @Serializable(with = LenientStringSerializer::class)
    val taskId: String? = null,
)

/** A row of a release or calculation answer. */
@Serializable
internal data class PayrollResultRow(
    @Serializable(with = LenientStringSerializer::class) val name: String? = null,
    @Serializable(with = LenientStringSerializer::class) val error: String? = null,
    @Serializable(with = LenientStringSerializer::class) val code: String? = null,
)

internal object PayrollBankDetailsSerializer : LenientObjectSerializer<PayrollBankDetails>({ PayrollBankDetails.serializer() })

internal object PayrollPersonSummarySerializer : LenientObjectSerializer<PayrollPersonSummary>({ PayrollPersonSummary.serializer() })

internal object PayrollRevisionListSerializer : LenientObjectListSerializer<PayrollRevision>({ PayrollRevision.serializer() })

internal object PayrollWagesSerializer : LenientObjectSerializer<PayrollWages>({ PayrollWages.serializer() })

internal object PayrollAttendanceSummarySerializer :
    LenientObjectSerializer<PayrollAttendanceSummary>({ PayrollAttendanceSummary.serializer() })

internal object PayrollSalaryFiguresSerializer : LenientObjectSerializer<PayrollSalaryFigures>({ PayrollSalaryFigures.serializer() })

internal object PayrollEmployeeTypeRefSerializer : LenientObjectSerializer<PayrollEmployeeTypeRef>({ PayrollEmployeeTypeRef.serializer() })

internal object PayrollPersonDetailsSerializer : LenientObjectSerializer<PayrollPersonDetails>({ PayrollPersonDetails.serializer() })

internal object PayrollSummaryPersonSerializer : LenientObjectSerializer<PayrollSummaryPerson>({ PayrollSummaryPerson.serializer() })

internal object PayrollCompanyDetailsSerializer : LenientObjectSerializer<PayrollCompanyDetails>({ PayrollCompanyDetails.serializer() })

internal object PayrollCompanySerializer : LenientObjectSerializer<PayrollCompany>({ PayrollCompany.serializer() })

internal object PayrollSalarySettingSerializer : LenientObjectSerializer<PayrollSalarySetting>({ PayrollSalarySetting.serializer() })

internal object PayrollSalaryDataSerializer : LenientObjectSerializer<PayrollSalaryData>({ PayrollSalaryData.serializer() })

internal object PayrollJoinDetailsSerializer : LenientObjectSerializer<PayrollJoinDetails>({ PayrollJoinDetails.serializer() })
