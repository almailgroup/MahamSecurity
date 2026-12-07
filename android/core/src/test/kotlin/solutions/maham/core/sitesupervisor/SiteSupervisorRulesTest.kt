package solutions.maham.core.sitesupervisor

import java.time.LocalDate
import java.time.ZoneId
import kotlin.time.Instant
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.employee.EmployeeDetailField
import solutions.maham.core.employee.EmployeeDetailSectionKind
import solutions.maham.core.employee.EmployeeDetailValue
import solutions.maham.core.employee.EmployeeDocumentKind
import solutions.maham.core.employee.EmployeeDocumentStatus
import solutions.maham.core.employee.LeavePolicyOption
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Address
import solutions.maham.core.model.Permission
import solutions.maham.core.profile.Gender
import solutions.maham.core.session.Access

class SiteSupervisorRulesTest {

    private fun access(type: AccountType, vararg permissions: Permission) = Access(type, permissions.map { it.key }.toSet())

    // Who may do what

    @Test
    fun theCompanyDoesEverything_otherAccountsNothing() {
        val company = access(AccountType.COMPANY)
        assertTrue(company.allows(SiteSupervisorRules.LIST))
        assertTrue(SiteSupervisorRules.canView(company))
        assertTrue(SiteSupervisorRules.canUseForm(company, isEditing = false))
        assertTrue(SiteSupervisorRules.canUseForm(company, isEditing = true))
        assertEquals(SiteSupervisorAction.entries, SiteSupervisorRules.actions(company))

        listOf(access(AccountType.SITE_SUPERVISOR), access(AccountType.GUARD), Access.NONE).forEach { other ->
            assertFalse(other.allows(SiteSupervisorRules.LIST))
            assertFalse(SiteSupervisorRules.canView(other))
            assertFalse(SiteSupervisorRules.canUseForm(other, isEditing = false))
            assertTrue(SiteSupervisorRules.actions(other).isEmpty())
        }
    }

    @Test
    fun aRole_opensASupervisorWithTheListAndEitherTheViewOrTheUpdateKey() {
        val role = AccountType.COMPANY_ROLE
        assertFalse(SiteSupervisorRules.canView(access(role, Permission.SITE_SUPERVISOR_LIST)))
        assertFalse("the server asks the list key of every call", SiteSupervisorRules.canView(access(role, Permission.SITE_SUPERVISOR_VIEW)))
        assertTrue(SiteSupervisorRules.canView(access(role, Permission.SITE_SUPERVISOR_LIST, Permission.SITE_SUPERVISOR_VIEW)))
        assertTrue(SiteSupervisorRules.canView(access(role, Permission.SITE_SUPERVISOR_LIST, Permission.SITE_SUPERVISOR_UPDATE)))
    }

    @Test
    fun aRolesButtons_followItsKeys_andEachNeedsTheList() {
        val role = AccountType.COMPANY_ROLE
        assertTrue(SiteSupervisorRules.actions(access(role, Permission.SITE_SUPERVISOR_UPDATE, Permission.SITE_SUPERVISOR_DELETE)).isEmpty())
        assertEquals(
            listOf(SiteSupervisorAction.TOGGLE_STATUS, SiteSupervisorAction.EDIT),
            SiteSupervisorRules.actions(access(role, Permission.SITE_SUPERVISOR_LIST, Permission.SITE_SUPERVISOR_UPDATE)),
        )
        assertEquals(
            listOf(SiteSupervisorAction.DELETE),
            SiteSupervisorRules.actions(access(role, Permission.SITE_SUPERVISOR_LIST, Permission.SITE_SUPERVISOR_DELETE)),
        )
        assertEquals(
            listOf(SiteSupervisorAction.CHANGE_PASSWORD),
            SiteSupervisorRules.actions(access(role, Permission.SITE_SUPERVISOR_CHANGES_PASSWORD)),
        )
        assertTrue(access(role, Permission.SITE_SUPERVISOR_LIST, Permission.SITE_SUPERVISOR_ADD).allows(SiteSupervisorRules.ADD))
        assertFalse(SiteSupervisorRules.canUseForm(access(role, Permission.SITE_SUPERVISOR_ADD), isEditing = false))
        assertFalse(SiteSupervisorRules.canUseForm(access(role, Permission.SITE_SUPERVISOR_LIST, Permission.SITE_SUPERVISOR_ADD), isEditing = true))
    }

    // The record

    @Test
    fun theNumber_isTheRecordsElseTheProfiles_andAListedSiteCountsAsOn() {
        assertEquals("S-1", SiteSupervisor(supervisorNumber = " S-1 ", profile = SiteSupervisorProfile(supervisorNumber = "S-2")).number)
        assertEquals("S-2", SiteSupervisor(supervisorNumber = " ", profile = SiteSupervisorProfile(supervisorNumber = "S-2")).number)
        assertNull(SiteSupervisor().number)
        assertTrue(SupervisorSite(id = "s-1").isActiveSite)
        assertTrue(SupervisorSite(id = "s-1", isActive = 1).isActiveSite)
        assertFalse(SupervisorSite(id = "s-1", isActive = 2).isActiveSite)
        assertEquals(listOf("Gate", "Harbour"), SiteSupervisor(sites = listOf(SupervisorSite(name = "Gate"), SupervisorSite(name = " "), SupervisorSite(name = "Harbour"))).siteNames)
    }

    // Details

    private val zone = ZoneId.of("Asia/Kuwait")

    private val supervisor = SiteSupervisor(
        id = "sv-1",
        name = "Sara",
        email = "sara@example.com",
        mobile = "+965 55512345",
        profileImage = "profile/sara.jpg",
        isActive = 1,
        supervisorNumber = "SV-7",
        sites = listOf(SupervisorSite("s-1", "Gate", 1), SupervisorSite("s-2", "Harbour", 2)),
        address = Address(fullAddress = "Block 1", country = "Kuwait", state = "Hawalli", city = "Salmiya"),
        nationalityText = "Kuwaiti",
        profile = SiteSupervisorProfile(
            gender = "female",
            dateOfBirth = Instant.parse("1990-04-30T21:00:00Z"),
            joinDate = Instant.parse("2026-01-03T21:00:00Z"),
            civilId = "123456789012",
            experience = 6,
            weekOffDays = listOf(6, 5),
            presentAddress = Address(fullAddress = "Tower 2", country = "Kuwait", city = "Kuwait City"),
            notes = " Night shifts ",
        ),
        leavePolicy = LeavePolicyOption(id = "lp-1", policyName = "Standard"),
    )

    @Test
    fun theHeader_namesTheTypeAndTheWorkPlace() {
        val header = SiteSupervisorDetailsRules.header(supervisor, "Site Supervisor")
        assertEquals("Sara", header.name)
        assertEquals("Site Supervisor", header.typeTitle)
        assertEquals("SV-7", header.employeeNumber)
        assertTrue(header.isActive)
        assertEquals("the present address comes first", "Kuwait City, Kuwait", header.location)
        assertEquals(
            "Kuwaiti",
            SiteSupervisorDetailsRules.header(supervisor.copy(address = null, profile = null), null).location,
        )
    }

    @Test
    fun theStats_areExperienceSitesWeekOffAndPolicy() {
        val stats = SiteSupervisorDetailsRules.stats(supervisor).associate { it.field to it.value }
        assertEquals(EmployeeDetailValue.Text("6"), stats[EmployeeDetailField.EXPERIENCE])
        assertEquals(EmployeeDetailValue.Text("Gate, Harbour"), stats[EmployeeDetailField.SITE])
        assertEquals(EmployeeDetailValue.Text("Standard"), stats[EmployeeDetailField.LEAVE_POLICY])
        assertTrue(stats[EmployeeDetailField.WEEK_OFF] is EmployeeDetailValue.WeekDays)
    }

    @Test
    fun theSections_leaveOutTheBodyWithoutMeasures_andShowTheNotes() {
        val sections = SiteSupervisorDetailsRules.sections(supervisor, zone)
        assertEquals(
            listOf(
                EmployeeDetailSectionKind.PERSONAL, EmployeeDetailSectionKind.PROFESSIONAL, EmployeeDetailSectionKind.IDENTIFICATION,
                EmployeeDetailSectionKind.PERMANENT_ADDRESS, EmployeeDetailSectionKind.PRESENT_ADDRESS, EmployeeDetailSectionKind.NOTES,
            ),
            sections.map { it.kind },
        )
        val personal = sections.first().rows.associate { it.field to it.value }
        assertEquals("days are on the company's calendar", EmployeeDetailValue.Day(LocalDate.of(1990, 5, 1)), personal[EmployeeDetailField.DATE_OF_BIRTH])
        assertEquals(EmployeeDetailValue.Sex(Gender.FEMALE), personal[EmployeeDetailField.GENDER])
        assertEquals(EmployeeDetailValue.Text("SV-7"), personal[EmployeeDetailField.EMPLOYEE_NUMBER])
        val work = sections[1].rows.associate { it.field to it.value }
        assertEquals(EmployeeDetailValue.Day(LocalDate.of(2026, 1, 4)), work[EmployeeDetailField.JOIN_DATE])
        assertEquals(EmployeeDetailValue.Text("Night shifts"), sections.last().rows.single().value)

        val measured = supervisor.copy(profile = supervisor.profile?.copy(height = "170"))
        assertTrue(SiteSupervisorDetailsRules.sections(measured, zone).any { it.kind == EmployeeDetailSectionKind.PHYSICAL })
    }

    @Test
    fun theDocumentTiles_sayWhichNumbersAreOnRecord() {
        val tiles = SiteSupervisorDetailsRules.documentTiles(supervisor).associate { it.kind to it.status }
        assertEquals(EmployeeDocumentStatus.VERIFIED, tiles[EmployeeDocumentKind.CIVIL_ID])
        assertEquals(EmployeeDocumentStatus.NOT_UPLOADED, tiles[EmployeeDocumentKind.PASSPORT])
        assertEquals(EmployeeDocumentStatus.PENDING, tiles[EmployeeDocumentKind.DRIVING_LICENCE])
    }
}
