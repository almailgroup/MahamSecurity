package solutions.maham.core.employee

import java.time.LocalDate
import java.time.ZoneId
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.ActiveStatusFilter
import solutions.maham.core.model.Permission
import solutions.maham.core.session.Access
import solutions.maham.core.time.dayAt

/** What the buttons of an employee card do, in the order the card shows them. */
enum class EmployeeAction {
    PEER_VERIFICATION,
    SELFIE_REMINDER,
    DOCUMENT_NOTIFICATION,
    TOGGLE_STATUS,
    EDIT,
    CHANGE_PASSWORD,
    DELETE,
}

/**
 * The filter of the employee list.
 *
 * @property expiredOnly only employees with an expired document (the Flutter "Expired" switch).
 */
data class EmployeeFilters(
    val status: ActiveStatusFilter = ActiveStatusFilter.ALL,
    val siteId: String? = null,
    val employeeTypeId: String? = null,
    val expiredOnly: Boolean = false,
) {
    /** The request for [search]; a site supervisor's list is of their own sites, whatever is chosen. */
    fun query(search: String?, accountType: AccountType?): EmployeeQuery = EmployeeQuery(
        search = search,
        isActive = status.isActive,
        siteId = if (accountType == AccountType.SITE_SUPERVISOR) null else siteId,
        employeeTypeId = employeeTypeId,
        expiredOnly = expiredOnly,
    )
}

/** A line of an employee card, under the name. */
sealed interface EmployeeCardLine {
    data class Email(val text: String) : EmployeeCardLine

    data class Phone(val text: String) : EmployeeCardLine

    data class Notes(val text: String) : EmployeeCardLine

    /** The birthday, else the join date, on the company's calendar. */
    data class Day(val date: LocalDate) : EmployeeCardLine

    data class Nationality(val text: String) : EmployeeCardLine

    data class Type(val text: String) : EmployeeCardLine

    data class Site(val text: String) : EmployeeCardLine
}

object EmployeeListRules {

    /** The buttons of [employee]'s card. */
    fun actions(access: Access, employee: Employee, selfieSettings: SelfieReminderSettings?, expiredOnly: Boolean): List<EmployeeAction> = buildList {
        if (access.allows(EmployeeRules.PEER_VERIFICATION)) add(EmployeeAction.PEER_VERIFICATION)
        if (access.allows(EmployeeRules.SELFIE_REMINDER) && selfieSettings?.isEnabledAt(employee.siteId) == true) {
            add(EmployeeAction.SELFIE_REMINDER)
        }
        if (access.allows(EmployeeRules.DOCUMENT_NOTIFICATION) && (expiredOnly || employee.isDocumentExpired == true)) {
            add(EmployeeAction.DOCUMENT_NOTIFICATION)
        }
        if (access.allows(EmployeeRules.UPDATE)) {
            add(EmployeeAction.TOGGLE_STATUS)
            add(EmployeeAction.EDIT)
        }
        if (access.allows(EmployeeRules.CHANGE_PASSWORD)) add(EmployeeAction.CHANGE_PASSWORD)
        if (access.allows(EmployeeRules.DELETE)) add(EmployeeAction.DELETE)
    }

    /** Whether the selfie reminder setting is read at all: a site supervisor's list never offers it. */
    fun readsSelfieSettings(accountType: AccountType?): Boolean = accountType?.showsSelfieReminderSettings == true

    /**
     * Whether the setting is asked for as part of the list, so that a role without the setting's
     * own permission still gets it.
     */
    fun selfieSettingsSkipPermission(access: Access): Boolean = when (access.accountType) {
        AccountType.COMPANY -> true
        AccountType.COMPANY_ROLE -> access.allows(Permission.EMPLOYEE_LIST)
        else -> false
    }

    /** The contact, the notes, a day and what the employee is, as the Flutter card lists them. */
    fun cardLines(employee: Employee, zone: ZoneId): List<EmployeeCardLine> = buildList {
        val email = employee.email.filled()
        val mobile = employee.mobile.filled()
        when {
            email != null -> add(EmployeeCardLine.Email(email))
            mobile != null -> add(EmployeeCardLine.Phone(mobile))
        }
        employee.details?.notes.filled()?.let { add(EmployeeCardLine.Notes(it)) }
        (employee.details?.dateOfBirth ?: employee.details?.joinDate)?.let { add(EmployeeCardLine.Day(it.dayAt(zone))) }
        val nationality = employee.nationalityName
        val type = employee.employeeType?.title.filled()
        val site = employee.site?.name.filled()
        when {
            nationality != null -> add(EmployeeCardLine.Nationality(nationality))
            type != null -> add(EmployeeCardLine.Type(type))
            site != null -> add(EmployeeCardLine.Site(site))
        }
    }
}
