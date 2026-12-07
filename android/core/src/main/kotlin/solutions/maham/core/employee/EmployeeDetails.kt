package solutions.maham.core.employee

import java.time.LocalDate
import java.time.ZoneId
import kotlin.time.Instant
import solutions.maham.core.model.Address
import solutions.maham.core.model.AdvanceNotice
import solutions.maham.core.model.LeaveBalance
import solutions.maham.core.profile.Gender
import solutions.maham.core.time.dayAt

/** A value of the details screen, each shown under its own label. */
enum class EmployeeDetailField {
    DATE_OF_BIRTH, NATIONALITY, GENDER, QUALIFICATION, EMPLOYEE_NUMBER, PHONE, EMAIL,
    EMPLOYEE_TYPE, SITE, JOIN_DATE, WEEK_OFF, LEAVE_POLICY, WORK_LOCATION,
    CIVIL_ID, CIVIL_ID_EXPIRY, PASSPORT_NUMBER, PASSPORT_EXPIRY, DRIVING_LICENCE, DRIVING_LICENCE_EXPIRY,
    HEIGHT, WEIGHT, FULL_ADDRESS, COUNTRY, STATE, CITY, NOTES, EXPERIENCE,
}

/** What a row of the details screen holds; the screen writes each in the viewer's language. */
sealed interface EmployeeDetailValue {
    data class Text(val text: String) : EmployeeDetailValue

    /** A day of the record, in the company's time zone. */
    data class Day(val date: LocalDate) : EmployeeDetailValue

    data class Sex(val gender: Gender) : EmployeeDetailValue

    /** Days of the week, 0 for Sunday to 6 for Saturday. */
    data class WeekDays(val days: List<Int>) : EmployeeDetailValue
}

/** One row of a section; a null [value] shows a dash. */
data class EmployeeDetailRow(val field: EmployeeDetailField, val value: EmployeeDetailValue?)

enum class EmployeeDetailSectionKind { PERSONAL, PROFESSIONAL, IDENTIFICATION, PHYSICAL, PERMANENT_ADDRESS, PRESENT_ADDRESS, NOTES }

data class EmployeeDetailSection(val kind: EmployeeDetailSectionKind, val rows: List<EmployeeDetailRow>)

enum class EmployeeDocumentKind { CIVIL_ID, PASSPORT, DRIVING_LICENCE }

enum class EmployeeDocumentStatus { VERIFIED, PENDING, NOT_UPLOADED }

/**
 * Whether one of the three identity documents is on record. It only says whether the number is
 * filled in: the server keeps no check of the documents (Flutter `docStatusItems`).
 */
data class EmployeeDocumentTile(val kind: EmployeeDocumentKind, val status: EmployeeDocumentStatus)

/**
 * The card at the top of the details screen.
 *
 * @property location where the employee lives ("City, Country"), else their nationality.
 */
data class EmployeeHeader(
    val name: String?,
    val imagePath: String?,
    val typeTitle: String?,
    val employeeNumber: String?,
    val isActive: Boolean,
    val email: String?,
    val mobile: String?,
    val location: String?,
)

/**
 * One leave type of an employee's balances, as the Flutter balance dialog shows it.
 *
 * @property isPaid true for a paid type, false for an unpaid one, null when the type does not say.
 */
data class EmployeeBalanceLine(
    val name: String,
    val code: String?,
    val isPaid: Boolean?,
    val allocated: Double,
    val taken: Double,
    val remaining: Double,
    val carryForwardDays: Int,
    val eligibleAfterDays: Int,
    val documentsRequired: Boolean,
    val advanceNoticeRequired: Boolean,
    val noticeRules: List<AdvanceNotice>,
) {
    companion object {
        /** The remaining days are worked out, never below zero, when the server leaves them out. */
        fun of(balance: LeaveBalance): EmployeeBalanceLine {
            val allocated = balance.allocatedDays ?: 0.0
            val taken = balance.takenDays ?: 0.0
            val advanceNotice = balance.advanceNoticeRequired == true
            return EmployeeBalanceLine(
                name = balance.leaveName.filled() ?: balance.leaveCode.filled().orEmpty(),
                code = balance.leaveCode.filled(),
                isPaid = when (balance.leaveType) {
                    1 -> true
                    0, 2 -> false
                    else -> null
                },
                allocated = allocated,
                taken = taken,
                remaining = balance.remainingDays ?: (allocated - taken).coerceAtLeast(0.0),
                carryForwardDays = balance.carryForwardDays ?: 0,
                eligibleAfterDays = balance.eligibleAfterDays ?: 0,
                documentsRequired = balance.medicalDocumentRequired == true,
                advanceNoticeRequired = advanceNotice,
                noticeRules = if (advanceNotice) balance.advanceNoticeDays else emptyList(),
            )
        }
    }
}

/** What the details screen shows of an employee (Flutter `GuardDetailsView`). */
object EmployeeDetailsRules {

    fun header(employee: Employee): EmployeeHeader = EmployeeHeader(
        name = employee.name.filled(),
        imagePath = employee.profileImage.filled(),
        typeTitle = employee.employeeType?.title.filled(),
        employeeNumber = employee.details?.guardNumber.filled(),
        isActive = employee.isActiveEmployee,
        email = employee.email.filled(),
        mobile = employee.mobile.filled(),
        location = workLocation(employee) ?: employee.nationalityName,
    )

    /** The site's name: the joined record's, else [listedName] found in the site list by id. */
    fun siteName(employee: Employee, listedName: String?): String? = employee.site?.name.filled() ?: listedName.filled()

    /** Whether the site's name has to be looked up: the record names the site by id only. */
    fun needsSiteName(employee: Employee): Boolean = employee.site?.name.filled() == null && employee.siteId != null

    /** The strip under the header: experience, site, week off and leave policy. */
    fun stats(employee: Employee, siteName: String?): List<EmployeeDetailRow> = listOf(
        EmployeeDetailRow(EmployeeDetailField.EXPERIENCE, employee.details?.experience?.let { EmployeeDetailValue.Text(it.toString()) }),
        row(EmployeeDetailField.SITE, siteName),
        EmployeeDetailRow(EmployeeDetailField.WEEK_OFF, weekOff(employee)),
        row(EmployeeDetailField.LEAVE_POLICY, employee.leavePolicy?.policyName),
    )

    fun sections(employee: Employee, siteName: String?, zone: ZoneId): List<EmployeeDetailSection> {
        val details = employee.details
        val sections = mutableListOf(
            EmployeeDetailSection(
                EmployeeDetailSectionKind.PERSONAL,
                listOf(
                    day(EmployeeDetailField.DATE_OF_BIRTH, details?.dateOfBirth, zone),
                    row(EmployeeDetailField.NATIONALITY, employee.nationalityName),
                    EmployeeDetailRow(EmployeeDetailField.GENDER, Gender.of(details?.gender)?.let(EmployeeDetailValue::Sex)),
                    row(EmployeeDetailField.QUALIFICATION, details?.qualification),
                    row(EmployeeDetailField.EMPLOYEE_NUMBER, details?.guardNumber),
                    row(EmployeeDetailField.PHONE, employee.mobile),
                    row(EmployeeDetailField.EMAIL, employee.email),
                ),
            ),
            EmployeeDetailSection(
                EmployeeDetailSectionKind.PROFESSIONAL,
                listOf(
                    row(EmployeeDetailField.EMPLOYEE_TYPE, employee.employeeType?.title),
                    row(EmployeeDetailField.SITE, siteName),
                    day(EmployeeDetailField.JOIN_DATE, details?.joinDate, zone),
                    EmployeeDetailRow(EmployeeDetailField.WEEK_OFF, weekOff(employee)),
                    row(EmployeeDetailField.LEAVE_POLICY, employee.leavePolicy?.policyName),
                    row(EmployeeDetailField.WORK_LOCATION, workLocation(employee)),
                ),
            ),
            EmployeeDetailSection(
                EmployeeDetailSectionKind.IDENTIFICATION,
                listOf(
                    row(EmployeeDetailField.CIVIL_ID, details?.civilId),
                    day(EmployeeDetailField.CIVIL_ID_EXPIRY, details?.civilIdExpiryDate, zone),
                    row(EmployeeDetailField.PASSPORT_NUMBER, details?.passportNumber),
                    day(EmployeeDetailField.PASSPORT_EXPIRY, details?.passportExpiryDate, zone),
                    row(EmployeeDetailField.DRIVING_LICENCE, details?.drivingLicence),
                    day(EmployeeDetailField.DRIVING_LICENCE_EXPIRY, details?.drivingLicenceExpiryDate, zone),
                ),
            ),
        )
        if (details?.height.filled() != null || details?.weight.filled() != null) {
            sections += EmployeeDetailSection(
                EmployeeDetailSectionKind.PHYSICAL,
                listOf(row(EmployeeDetailField.HEIGHT, details?.height), row(EmployeeDetailField.WEIGHT, details?.weight)),
            )
        }
        employee.permanentAddress?.let { sections += EmployeeDetailSection(EmployeeDetailSectionKind.PERMANENT_ADDRESS, addressRows(it)) }
        employee.presentAddress?.let { sections += EmployeeDetailSection(EmployeeDetailSectionKind.PRESENT_ADDRESS, addressRows(it)) }
        details?.notes.filled()?.let { notes ->
            sections += EmployeeDetailSection(EmployeeDetailSectionKind.NOTES, listOf(row(EmployeeDetailField.NOTES, notes)))
        }
        return sections
    }

    fun documentTiles(employee: Employee): List<EmployeeDocumentTile> {
        val details = employee.details
        fun status(number: String?, missing: EmployeeDocumentStatus) =
            if (number.filled() == null) missing else EmployeeDocumentStatus.VERIFIED
        return listOf(
            EmployeeDocumentTile(EmployeeDocumentKind.CIVIL_ID, status(details?.civilId, EmployeeDocumentStatus.PENDING)),
            EmployeeDocumentTile(EmployeeDocumentKind.PASSPORT, status(details?.passportNumber, EmployeeDocumentStatus.NOT_UPLOADED)),
            EmployeeDocumentTile(EmployeeDocumentKind.DRIVING_LICENCE, status(details?.drivingLicence, EmployeeDocumentStatus.PENDING)),
        )
    }

    /**
     * The days off of a list, each once. The server numbers them 0 for Sunday to 6 for Saturday;
     * some records hold 7 for Sunday.
     */
    fun weekOffDays(days: List<Int>): List<Int> = days.map { if (it == 7) 0 else it }.filter { it in 0..6 }.distinct()

    /** "City, Country" of the present address, else of the permanent one. */
    private fun workLocation(employee: Employee): String? = cityAndCountry(employee.presentAddress) ?: cityAndCountry(employee.permanentAddress)

    private fun cityAndCountry(address: Address?): String? {
        val city = address?.city.filled() ?: return null
        return city + ", " + address?.country.filled().orEmpty()
    }

    private fun weekOff(employee: Employee): EmployeeDetailValue? =
        weekOffDays(employee.details?.weekOffDays.orEmpty()).takeIf { it.isNotEmpty() }?.let(EmployeeDetailValue::WeekDays)

    private fun addressRows(address: Address) = listOf(
        row(EmployeeDetailField.FULL_ADDRESS, address.fullAddress),
        row(EmployeeDetailField.COUNTRY, address.country),
        row(EmployeeDetailField.STATE, address.state),
        row(EmployeeDetailField.CITY, address.city),
    )

    private fun row(field: EmployeeDetailField, text: String?) = EmployeeDetailRow(field, text.filled()?.let(EmployeeDetailValue::Text))

    private fun day(field: EmployeeDetailField, instant: Instant?, zone: ZoneId) =
        EmployeeDetailRow(field, instant?.dayAt(zone)?.let(EmployeeDetailValue::Day))
}
