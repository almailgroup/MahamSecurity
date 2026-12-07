package solutions.maham.core.employee

import java.time.LocalDate
import java.time.ZoneId
import kotlin.time.Instant
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.ActiveStatusFilter
import solutions.maham.core.model.GuardDetails
import solutions.maham.core.model.Permission
import solutions.maham.core.model.SiteOption
import solutions.maham.core.profile.Nationality
import solutions.maham.core.profile.ProfileFieldError
import solutions.maham.core.session.Access
import solutions.maham.core.validation.NewPasswordError

class EmployeeRulesTest {

    private fun access(type: AccountType, vararg permissions: Permission) = Access(type, permissions.map { it.key }.toSet())

    // Who may do what

    @Test
    fun theCompanyDoesEverything_aSiteSupervisorOnlyListsAndViews_aGuardNothing() {
        val company = access(AccountType.COMPANY)
        val rules = listOf(
            EmployeeRules.LIST, EmployeeRules.VIEW, EmployeeRules.ADD, EmployeeRules.ADD_FORM, EmployeeRules.UPDATE,
            EmployeeRules.DELETE, EmployeeRules.CHANGE_PASSWORD, EmployeeRules.PEER_VERIFICATION,
            EmployeeRules.DOCUMENT_NOTIFICATION, EmployeeRules.SELFIE_REMINDER, EmployeeRules.TYPE_LIST,
            EmployeeRules.TYPE_ADD, EmployeeRules.TYPE_UPDATE, EmployeeRules.TYPE_DELETE,
        )
        assertTrue(rules.all(company::allows))

        val supervisor = access(AccountType.SITE_SUPERVISOR)
        assertEquals(listOf(EmployeeRules.LIST, EmployeeRules.VIEW), rules.filter(supervisor::allows))

        assertTrue(rules.none(access(AccountType.GUARD)::allows))
        assertTrue(rules.none(Access.NONE::allows))
    }

    @Test
    fun aCompanyRole_needsTheKeyOfEachStep() {
        val lister = access(AccountType.COMPANY_ROLE, Permission.EMPLOYEE_LIST)
        assertTrue(lister.allows(EmployeeRules.LIST))
        assertFalse(lister.allows(EmployeeRules.VIEW))
        assertFalse("the add button needs the list and the add", lister.allows(EmployeeRules.ADD))

        val adder = access(AccountType.COMPANY_ROLE, Permission.EMPLOYEE_ADD)
        assertTrue("the home shortcut opens the form without the list", adder.allows(EmployeeRules.ADD_FORM))
        assertFalse(adder.allows(EmployeeRules.ADD))
        assertTrue(access(AccountType.COMPANY_ROLE, Permission.EMPLOYEE_LIST, Permission.EMPLOYEE_ADD).allows(EmployeeRules.ADD))

        assertTrue(access(AccountType.COMPANY_ROLE, Permission.SUPERVISOR_EMPLOYEE_CHANGES_PASSWORD).allows(EmployeeRules.CHANGE_PASSWORD))
        assertFalse(access(AccountType.COMPANY_ROLE, Permission.EMPLOYEE_CHANGE_PASSWORD).allows(EmployeeRules.CHANGE_PASSWORD))
    }

    @Test
    fun aTypeIsSwitchedOnlyWithTheUpdateKey() {
        val lister = access(AccountType.COMPANY_ROLE, Permission.EMPLOYEE_TYPE_LIST)
        assertTrue(lister.allows(EmployeeRules.TYPE_LIST))
        assertFalse(lister.allows(EmployeeRules.TYPE_UPDATE))
        assertFalse(lister.allows(EmployeeRules.TYPE_ADD))
        assertTrue(access(AccountType.COMPANY_ROLE, Permission.EMPLOYEE_TYPE_UPDATE).allows(EmployeeRules.TYPE_UPDATE))
        assertTrue(access(AccountType.COMPANY_ROLE, Permission.EMPLOYEE_TYPE_DELETE).allows(EmployeeRules.TYPE_DELETE))
    }

    // Fields

    @Test
    fun aName_isRequired_andFollowsTheServersLetters() {
        assertEquals(EmployeeFieldError.Required, EmployeeRules.nameError("  "))
        assertEquals(EmployeeFieldError.Profile(ProfileFieldError.NAME_TOO_SHORT), EmployeeRules.nameError("A"))
        assertEquals(EmployeeFieldError.Profile(ProfileFieldError.NAME_TOO_LONG), EmployeeRules.nameError("A".repeat(51)))
        assertEquals(EmployeeFieldError.Profile(ProfileFieldError.NAME_LETTERS_ONLY), EmployeeRules.nameError("Omar A. Ali"))
        assertNull(EmployeeRules.nameError("عمر علي"))
        assertNull(EmployeeRules.nameError("Omar Ali"))
    }

    @Test
    fun anEmail_isOptional_andAtMostAHundredCharacters() {
        assertNull(EmployeeRules.emailError(""))
        assertNull(EmployeeRules.emailError("omar@example.com"))
        assertEquals(EmployeeFieldError.Profile(ProfileFieldError.EMAIL_INVALID), EmployeeRules.emailError("omar@"))
        assertEquals(
            EmployeeFieldError.Profile(ProfileFieldError.EMAIL_TOO_LONG),
            EmployeeRules.emailError("a".repeat(90) + "@example.com"),
        )
    }

    @Test
    fun aPassword_hasEightToTwentyCharactersOfEachKind() {
        assertEquals(NewPasswordError.REQUIRED, EmployeeRules.passwordError(""))
        assertEquals(NewPasswordError.INVALID_PATTERN, EmployeeRules.passwordError("Short#1"))
        assertEquals(NewPasswordError.INVALID_PATTERN, EmployeeRules.passwordError("nouppercase#12"))
        assertEquals(NewPasswordError.INVALID_PATTERN, EmployeeRules.passwordError("NOLOWERCASE#12"))
        assertEquals(NewPasswordError.INVALID_PATTERN, EmployeeRules.passwordError("NoDigits#here"))
        assertEquals(NewPasswordError.INVALID_PATTERN, EmployeeRules.passwordError("NoSymbol1234"))
        assertEquals(NewPasswordError.INVALID_PATTERN, EmployeeRules.passwordError("Secret#12" + "x".repeat(12)))
        assertNull(EmployeeRules.passwordError("Secret#12"))
        assertNull("a space counts as the other character", EmployeeRules.passwordError("Secret 12"))
    }

    @Test
    fun anEmployeeNumber_isRequiredOnlyForAChange() {
        assertNull(EmployeeRules.employeeNumberError(" ", isRequired = false))
        assertEquals(EmployeeFieldError.Required, EmployeeRules.employeeNumberError(" ", isRequired = true))
        assertEquals(EmployeeFieldError.EmployeeNumberFormat, EmployeeRules.employeeNumberError("E 7", isRequired = false))
        assertEquals(EmployeeFieldError.MaxLength(30), EmployeeRules.employeeNumberError("E".repeat(31), isRequired = true))
        assertNull(EmployeeRules.employeeNumberError("E-007", isRequired = true))
    }

    @Test
    fun anAddress_hasTwoTo255Characters_andNotesTwoOrNone() {
        assertEquals(EmployeeFieldError.Required, EmployeeRules.addressError(" "))
        assertEquals(EmployeeFieldError.MinLength(2), EmployeeRules.addressError("A"))
        assertEquals(EmployeeFieldError.MaxLength(255), EmployeeRules.addressError("A".repeat(256)))
        assertNull(EmployeeRules.addressError("A".repeat(255)))

        assertNull(EmployeeRules.notesError(""))
        assertEquals(EmployeeFieldError.MinLength(2), EmployeeRules.notesError(" a "))
        assertNull("no letter is needed", EmployeeRules.notesError("12"))
    }

    @Test
    fun anExpiry_isAskedForOnceItsNumberIsFilled_andAPassedOneMayStay() {
        val error = ProfileFieldError.CIVIL_ID_EXPIRY_REQUIRED
        assertNull(EmployeeRules.expiryRequired("", null, error))
        assertEquals(EmployeeFieldError.Profile(error), EmployeeRules.expiryRequired("123456789012", null, error))
        assertNull(EmployeeRules.expiryRequired("123456789012", LocalDate.of(2001, 1, 1), error))
    }

    @Test
    fun aTypeTitle_hasFiveToFiftyLettersOfAnyScript() {
        assertNull("nothing shows while empty", EmployeeRules.typeTitleError(""))
        assertFalse(EmployeeRules.isValidTypeTitle(""))
        assertEquals(EmployeeFieldError.MinLength(5), EmployeeRules.typeTitleError("Gua"))
        assertEquals(EmployeeFieldError.MaxLength(50), EmployeeRules.typeTitleError("G".repeat(51)))
        assertTrue(EmployeeRules.isValidTypeTitle("حارس ليلي"))

        assertEquals("Night guard ", EmployeeRules.typeTitleInput("Night guard 2"))
        assertEquals("Nightguard", EmployeeRules.typeTitleInput("Night_guard#1"))
        assertEquals("हिन्दी", EmployeeRules.typeTitleInput("हिन्दी"))
        assertEquals(50, EmployeeRules.typeTitleInput("G".repeat(60)).length)
    }

    @Test
    fun theInputs_keepWhatTheServerTakes() {
        assertEquals("AB12345", EmployeeRules.passportInput("ab-123 45"))
        assertEquals("P".repeat(20), EmployeeRules.passportInput("p".repeat(25)))
        assertEquals("DL-12AB", EmployeeRules.drivingLicenceInput("dl-12 ab!"))
        assertEquals("e-7x", EmployeeRules.employeeNumberInput("e-7 x!"))
        assertEquals("a second point is dropped", "12.53", EmployeeRules.daysInput("1a2.5.3"))
        assertEquals("123456", EmployeeRules.daysInput("1234567"))
        assertEquals("180.5", EmployeeRules.measureInput("180.5cm"))
    }

    @Test
    fun theDateRanges_widenToTheStoredDay() {
        val today = LocalDate.of(2026, 12, 7)

        assertEquals(LocalDate.of(1950, 1, 1)..LocalDate.of(2008, 12, 7), EmployeeRules.birthRange(today, null))
        assertEquals(
            "a stored day before 1950 stays choosable",
            LocalDate.of(1949, 3, 1)..LocalDate.of(2008, 12, 7),
            EmployeeRules.birthRange(today, LocalDate.of(1949, 3, 1)),
        )
        assertEquals(
            "so does one under eighteen",
            LocalDate.of(1950, 1, 1)..LocalDate.of(2010, 6, 1),
            EmployeeRules.birthRange(today, LocalDate.of(2010, 6, 1)),
        )
        assertEquals(LocalDate.of(1950, 1, 1)..LocalDate.of(2031, 12, 31), EmployeeRules.joinRange(today, null))
        assertEquals(today..LocalDate.of(2046, 12, 7), EmployeeRules.expiryRange(today, null))
        assertEquals(
            "a passed expiry stays choosable",
            LocalDate.of(2020, 2, 2)..LocalDate.of(2046, 12, 7),
            EmployeeRules.expiryRange(today, LocalDate.of(2020, 2, 2)),
        )
    }

    @Test
    fun aChange_isCounted() {
        val changes = EmployeeChanges()
        assertEquals(0, changes.version.value)
        changes.markChanged()
        changes.markChanged()
        assertEquals(2, changes.version.value)
    }

    // The list

    @Test
    fun theQuery_carriesTheFilters_butASiteSupervisorNeverPicksASite() {
        val filters = EmployeeFilters(status = ActiveStatusFilter.INACTIVE, siteId = "s-1", employeeTypeId = "t-1", expiredOnly = true)

        assertEquals(
            EmployeeQuery(search = "omar", isActive = 2, siteId = "s-1", employeeTypeId = "t-1", expiredOnly = true),
            filters.query("omar", AccountType.COMPANY),
        )
        assertNull(filters.query(null, AccountType.SITE_SUPERVISOR).siteId)
        assertNull(EmployeeFilters().query(null, AccountType.COMPANY).isActive)
    }

    @Test
    fun theCardButtons_followThePermissions_andTheSettings() {
        val onSite = Employee(id = "g-1", details = GuardDetails(siteManagementId = "s-1"))
        val reminders = SelfieReminderSettings(isEnabled = false, siteOverrides = mapOf("s-1" to true))

        assertEquals(
            listOf(
                EmployeeAction.PEER_VERIFICATION, EmployeeAction.SELFIE_REMINDER, EmployeeAction.TOGGLE_STATUS,
                EmployeeAction.EDIT, EmployeeAction.CHANGE_PASSWORD, EmployeeAction.DELETE,
            ),
            EmployeeListRules.actions(access(AccountType.COMPANY), onSite, reminders, expiredOnly = false),
        )
        assertEquals(
            "an expired document, or the expired filter, offers the notification",
            listOf(EmployeeAction.DOCUMENT_NOTIFICATION),
            EmployeeListRules.actions(
                access(AccountType.COMPANY_ROLE, Permission.EXPIRE_DOCUMENT_NOTIFICATION),
                onSite.copy(isDocumentExpired = true),
                reminders,
                expiredOnly = false,
            ),
        )
        assertEquals(
            listOf(EmployeeAction.DOCUMENT_NOTIFICATION),
            EmployeeListRules.actions(access(AccountType.COMPANY_ROLE, Permission.EXPIRE_DOCUMENT_NOTIFICATION), onSite, null, expiredOnly = true),
        )
        assertEquals(
            "without the settings there is no reminder",
            emptyList<EmployeeAction>(),
            EmployeeListRules.actions(access(AccountType.COMPANY_ROLE, Permission.MISSED_SELFIE_SEND), onSite, null, expiredOnly = false),
        )
        assertEquals(emptyList<EmployeeAction>(), EmployeeListRules.actions(access(AccountType.SITE_SUPERVISOR), onSite, reminders, expiredOnly = true))
    }

    @Test
    fun theSelfieSettings_areNotReadForASiteSupervisor_andSkipThePermissionForTheList() {
        assertTrue(EmployeeListRules.readsSelfieSettings(AccountType.COMPANY))
        assertFalse(EmployeeListRules.readsSelfieSettings(AccountType.SITE_SUPERVISOR))
        assertFalse(EmployeeListRules.readsSelfieSettings(null))

        assertTrue(EmployeeListRules.selfieSettingsSkipPermission(access(AccountType.COMPANY)))
        assertTrue(EmployeeListRules.selfieSettingsSkipPermission(access(AccountType.COMPANY_ROLE, Permission.EMPLOYEE_LIST)))
        assertFalse(EmployeeListRules.selfieSettingsSkipPermission(access(AccountType.COMPANY_ROLE)))
    }

    @Test
    fun theCardLines_pickOneContactOneDayAndOneDescription() {
        val zone = ZoneId.of("Asia/Kuwait")
        val full = Employee(
            email = " omar@example.com ",
            mobile = "+965 55512345",
            details = GuardDetails(notes = "Night shift", dateOfBirth = Instant.parse("1990-04-30T22:00:00Z"), joinDate = Instant.parse("2026-01-04T00:00:00Z")),
            nationalityText = "Kuwaiti",
            employeeType = EmployeeType(title = "Guard"),
            site = SiteOption(name = "Gate"),
        )

        assertEquals(
            listOf(
                EmployeeCardLine.Email("omar@example.com"),
                EmployeeCardLine.Notes("Night shift"),
                EmployeeCardLine.Day(LocalDate.of(1990, 5, 1)),
                EmployeeCardLine.Nationality("Kuwaiti"),
            ),
            EmployeeListRules.cardLines(full, zone),
        )
        val bare = full.copy(email = null, details = GuardDetails(joinDate = Instant.parse("2026-01-04T00:00:00Z")), nationalityText = null)
        assertEquals(
            listOf(EmployeeCardLine.Phone("+965 55512345"), EmployeeCardLine.Day(LocalDate.of(2026, 1, 4)), EmployeeCardLine.Type("Guard")),
            EmployeeListRules.cardLines(bare, zone),
        )
        assertEquals(
            listOf(EmployeeCardLine.Site("Gate")),
            EmployeeListRules.cardLines(Employee(site = SiteOption(name = "Gate"), nationalityCountry = Nationality(name = " ")), zone),
        )
    }
}
