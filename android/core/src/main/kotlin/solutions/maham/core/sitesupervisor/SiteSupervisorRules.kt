package solutions.maham.core.sitesupervisor

import java.time.ZoneId
import kotlin.time.Instant
import solutions.maham.core.employee.EmployeeDetailField
import solutions.maham.core.employee.EmployeeDetailRow
import solutions.maham.core.employee.EmployeeDetailSection
import solutions.maham.core.employee.EmployeeDetailSectionKind
import solutions.maham.core.employee.EmployeeDetailValue
import solutions.maham.core.employee.EmployeeDetailsRules
import solutions.maham.core.employee.EmployeeDocumentKind
import solutions.maham.core.employee.EmployeeDocumentStatus
import solutions.maham.core.employee.EmployeeDocumentTile
import solutions.maham.core.employee.EmployeeHeader
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Address
import solutions.maham.core.model.Permission
import solutions.maham.core.profile.Gender
import solutions.maham.core.session.Access
import solutions.maham.core.session.AccessRule
import solutions.maham.core.time.dayAt

/** What the buttons of a site supervisor card do, in the order the card shows them. */
enum class SiteSupervisorAction { TOGGLE_STATUS, EDIT, CHANGE_PASSWORD, DELETE }

/**
 * Who may do what with site supervisors. The server checks the same keys
 * (`siteSupervisorRouter`): every call needs `site_supervisor_list` and each action its own
 * key; reading one supervisor takes `site_supervisor_view` or `site_supervisor_update`.
 */
object SiteSupervisorRules {

    private val COMPANY_SIDE = setOf(AccountType.COMPANY, AccountType.COMPANY_ROLE)

    val LIST = AccessRule(COMPANY_SIDE, listOf(Permission.SITE_SUPERVISOR_LIST))

    /** With [LIST], either key opens a supervisor: the form of a change reads it too. */
    val VIEW_KEYS = AccessRule(COMPANY_SIDE, listOf(Permission.SITE_SUPERVISOR_VIEW, Permission.SITE_SUPERVISOR_UPDATE), needsAll = false)
    val ADD = AccessRule(COMPANY_SIDE, listOf(Permission.SITE_SUPERVISOR_LIST, Permission.SITE_SUPERVISOR_ADD))
    val UPDATE = AccessRule(COMPANY_SIDE, listOf(Permission.SITE_SUPERVISOR_LIST, Permission.SITE_SUPERVISOR_UPDATE))
    val DELETE = AccessRule(COMPANY_SIDE, listOf(Permission.SITE_SUPERVISOR_LIST, Permission.SITE_SUPERVISOR_DELETE))
    val CHANGE_PASSWORD = AccessRule(COMPANY_SIDE, listOf(Permission.SITE_SUPERVISOR_CHANGES_PASSWORD))

    fun canView(access: Access): Boolean = access.allows(LIST) && access.allows(VIEW_KEYS)

    fun canUseForm(access: Access, isEditing: Boolean): Boolean = access.allows(if (isEditing) UPDATE else ADD)

    /** The buttons of a supervisor card. */
    fun actions(access: Access): List<SiteSupervisorAction> = buildList {
        if (access.allows(UPDATE)) {
            add(SiteSupervisorAction.TOGGLE_STATUS)
            add(SiteSupervisorAction.EDIT)
        }
        if (access.allows(CHANGE_PASSWORD)) add(SiteSupervisorAction.CHANGE_PASSWORD)
        if (access.allows(DELETE)) add(SiteSupervisorAction.DELETE)
    }
}

/**
 * What the details screen shows of a site supervisor (Flutter `SiteSupervisorDetailsView`), in
 * the layout of an employee's details.
 */
object SiteSupervisorDetailsRules {

    /** [typeTitle] is "Site Supervisor" in the viewer's language. */
    fun header(supervisor: SiteSupervisor, typeTitle: String?): EmployeeHeader = EmployeeHeader(
        name = supervisor.name.filled(),
        imagePath = supervisor.profileImage.filled(),
        typeTitle = typeTitle,
        employeeNumber = supervisor.number,
        isActive = supervisor.isActiveSupervisor,
        email = supervisor.email.filled(),
        mobile = supervisor.mobile.filled(),
        location = workLocation(supervisor) ?: supervisor.nationalityText.filled(),
    )

    /** The strip under the header: experience, sites, week off and leave policy. */
    fun stats(supervisor: SiteSupervisor): List<EmployeeDetailRow> = listOf(
        EmployeeDetailRow(EmployeeDetailField.EXPERIENCE, supervisor.profile?.experience?.let { EmployeeDetailValue.Text(it.toString()) }),
        row(EmployeeDetailField.SITE, sitesText(supervisor)),
        EmployeeDetailRow(EmployeeDetailField.WEEK_OFF, weekOff(supervisor)),
        row(EmployeeDetailField.LEAVE_POLICY, supervisor.leavePolicy?.policyName),
    )

    fun sections(supervisor: SiteSupervisor, zone: ZoneId): List<EmployeeDetailSection> {
        val profile = supervisor.profile
        val sections = mutableListOf(
            EmployeeDetailSection(
                EmployeeDetailSectionKind.PERSONAL,
                listOf(
                    day(EmployeeDetailField.DATE_OF_BIRTH, profile?.dateOfBirth, zone),
                    row(EmployeeDetailField.NATIONALITY, supervisor.nationalityText),
                    EmployeeDetailRow(EmployeeDetailField.GENDER, Gender.of(profile?.gender)?.let(EmployeeDetailValue::Sex)),
                    row(EmployeeDetailField.QUALIFICATION, profile?.qualification),
                    row(EmployeeDetailField.EMPLOYEE_NUMBER, supervisor.number),
                    row(EmployeeDetailField.PHONE, supervisor.mobile),
                    row(EmployeeDetailField.EMAIL, supervisor.email),
                ),
            ),
            EmployeeDetailSection(
                EmployeeDetailSectionKind.PROFESSIONAL,
                listOf(
                    row(EmployeeDetailField.SITE, sitesText(supervisor)),
                    day(EmployeeDetailField.JOIN_DATE, profile?.joinDate ?: supervisor.joinDate, zone),
                    EmployeeDetailRow(EmployeeDetailField.WEEK_OFF, weekOff(supervisor)),
                    row(EmployeeDetailField.LEAVE_POLICY, supervisor.leavePolicy?.policyName),
                    row(EmployeeDetailField.WORK_LOCATION, workLocation(supervisor)),
                ),
            ),
            EmployeeDetailSection(
                EmployeeDetailSectionKind.IDENTIFICATION,
                listOf(
                    row(EmployeeDetailField.CIVIL_ID, profile?.civilId),
                    day(EmployeeDetailField.CIVIL_ID_EXPIRY, profile?.civilIdExpiryDate, zone),
                    row(EmployeeDetailField.PASSPORT_NUMBER, profile?.passportNumber),
                    day(EmployeeDetailField.PASSPORT_EXPIRY, profile?.passportExpiryDate, zone),
                    row(EmployeeDetailField.DRIVING_LICENCE, profile?.drivingLicence),
                    day(EmployeeDetailField.DRIVING_LICENCE_EXPIRY, profile?.drivingLicenceExpiryDate, zone),
                ),
            ),
        )
        if (profile?.height.filled() != null || profile?.weight.filled() != null) {
            sections += EmployeeDetailSection(
                EmployeeDetailSectionKind.PHYSICAL,
                listOf(row(EmployeeDetailField.HEIGHT, profile?.height), row(EmployeeDetailField.WEIGHT, profile?.weight)),
            )
        }
        supervisor.permanentAddress?.let { sections += EmployeeDetailSection(EmployeeDetailSectionKind.PERMANENT_ADDRESS, addressRows(it)) }
        supervisor.presentAddress?.let { sections += EmployeeDetailSection(EmployeeDetailSectionKind.PRESENT_ADDRESS, addressRows(it)) }
        profile?.notes.filled()?.let { notes ->
            sections += EmployeeDetailSection(EmployeeDetailSectionKind.NOTES, listOf(row(EmployeeDetailField.NOTES, notes)))
        }
        return sections
    }

    /** Whether each identity document's number is on record, as the employee details show it. */
    fun documentTiles(supervisor: SiteSupervisor): List<EmployeeDocumentTile> {
        val profile = supervisor.profile
        fun status(number: String?, missing: EmployeeDocumentStatus) = if (number.filled() == null) missing else EmployeeDocumentStatus.VERIFIED
        return listOf(
            EmployeeDocumentTile(EmployeeDocumentKind.CIVIL_ID, status(profile?.civilId, EmployeeDocumentStatus.PENDING)),
            EmployeeDocumentTile(EmployeeDocumentKind.PASSPORT, status(profile?.passportNumber, EmployeeDocumentStatus.NOT_UPLOADED)),
            EmployeeDocumentTile(EmployeeDocumentKind.DRIVING_LICENCE, status(profile?.drivingLicence, EmployeeDocumentStatus.PENDING)),
        )
    }

    private fun sitesText(supervisor: SiteSupervisor): String? = supervisor.siteNames.joinToString(", ").filled()

    private fun weekOff(supervisor: SiteSupervisor): EmployeeDetailValue? =
        EmployeeDetailsRules.weekOffDays(supervisor.profile?.weekOffDays.orEmpty()).takeIf { it.isNotEmpty() }?.let(EmployeeDetailValue::WeekDays)

    /** "City, Country" of the present address, else of the permanent one. */
    private fun workLocation(supervisor: SiteSupervisor): String? = cityAndCountry(supervisor.presentAddress) ?: cityAndCountry(supervisor.permanentAddress)

    private fun cityAndCountry(address: Address?): String? {
        val city = address?.city.filled() ?: return null
        return city + ", " + address?.country.filled().orEmpty()
    }

    private fun addressRows(address: Address): List<EmployeeDetailRow> = listOf(
        row(EmployeeDetailField.FULL_ADDRESS, address.fullAddress),
        row(EmployeeDetailField.COUNTRY, address.country),
        row(EmployeeDetailField.STATE, address.state),
        row(EmployeeDetailField.CITY, address.city),
    )

    private fun row(field: EmployeeDetailField, text: String?) = EmployeeDetailRow(field, text.filled()?.let(EmployeeDetailValue::Text))

    private fun day(field: EmployeeDetailField, at: Instant?, zone: ZoneId) = EmployeeDetailRow(field, at?.dayAt(zone)?.let(EmployeeDetailValue::Day))
}
