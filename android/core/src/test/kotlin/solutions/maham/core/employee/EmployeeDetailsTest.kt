package solutions.maham.core.employee

import java.time.LocalDate
import java.time.ZoneId
import kotlin.time.Instant
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.model.Address
import solutions.maham.core.model.AdvanceNotice
import solutions.maham.core.model.GuardDetails
import solutions.maham.core.model.LeaveBalance
import solutions.maham.core.model.SiteOption
import solutions.maham.core.profile.Gender

class EmployeeDetailsTest {

    private val zone = ZoneId.of("Asia/Kuwait")

    private val employee = Employee(
        id = "g-1",
        name = " Omar ",
        email = "omar@example.com",
        mobile = "+965 55512345",
        profileImage = "profile/p.png",
        isActive = 1,
        address = Address(fullAddress = "Block 1", country = "Kuwait", state = "Hawalli", city = "Salmiya"),
        employeeType = EmployeeType(id = "t-1", title = "Guard"),
        details = GuardDetails(
            siteManagementId = "s-1",
            guardNumber = "E-7",
            gender = "male",
            dateOfBirth = Instant.parse("1990-04-30T21:00:00Z"),
            joinDate = Instant.parse("2026-01-03T21:00:00Z"),
            civilId = "123456789012",
            civilIdExpiryDate = Instant.parse("2029-12-31T21:00:00Z"),
            experience = 4,
            weekOffDays = listOf(5, 7, 5),
        ),
        nationalityText = "Kuwaiti",
        leavePolicy = LeavePolicyOption("lp-1", "Standard"),
    )

    private fun EmployeeDetailSection.value(field: EmployeeDetailField) = rows.single { it.field == field }.value

    @Test
    fun theHeader_namesWhereTheEmployeeLives_elseTheirNationality() {
        assertEquals(
            EmployeeHeader("Omar", "profile/p.png", "Guard", "E-7", true, "omar@example.com", "+965 55512345", "Salmiya, Kuwait"),
            EmployeeDetailsRules.header(employee),
        )
        val present = employee.copy(details = employee.details?.copy(presentAddress = Address(city = "Muscat", country = "Oman")))
        assertEquals("the present address goes first", "Muscat, Oman", EmployeeDetailsRules.header(present).location)
        assertEquals("Kuwaiti", EmployeeDetailsRules.header(employee.copy(address = Address(country = "Kuwait"))).location)
        assertFalse(EmployeeDetailsRules.header(employee.copy(isActive = 2)).isActive)
    }

    @Test
    fun theSiteName_isLookedUpOnlyWhenTheRecordNamesTheSiteByIdAlone() {
        assertTrue(EmployeeDetailsRules.needsSiteName(employee))
        assertEquals("Gate", EmployeeDetailsRules.siteName(employee, " Gate "))

        val joined = employee.copy(site = SiteOption(id = "s-1", name = "Tower"))
        assertFalse(EmployeeDetailsRules.needsSiteName(joined))
        assertEquals("Tower", EmployeeDetailsRules.siteName(joined, "Gate"))

        assertFalse(EmployeeDetailsRules.needsSiteName(Employee()))
    }

    @Test
    fun theStats_showExperienceSiteWeekOffAndPolicy() {
        assertEquals(
            listOf(
                EmployeeDetailRow(EmployeeDetailField.EXPERIENCE, EmployeeDetailValue.Text("4")),
                EmployeeDetailRow(EmployeeDetailField.SITE, EmployeeDetailValue.Text("Gate")),
                EmployeeDetailRow(EmployeeDetailField.WEEK_OFF, EmployeeDetailValue.WeekDays(listOf(5, 0))),
                EmployeeDetailRow(EmployeeDetailField.LEAVE_POLICY, EmployeeDetailValue.Text("Standard")),
            ),
            EmployeeDetailsRules.stats(employee, "Gate"),
        )
        assertEquals(listOf(null, null, null, null), EmployeeDetailsRules.stats(Employee(), null).map { it.value })
    }

    @Test
    fun theSections_holdTheRecord_onTheCompanysCalendar() {
        val sections = EmployeeDetailsRules.sections(employee, "Gate", zone)

        assertEquals(
            listOf(
                EmployeeDetailSectionKind.PERSONAL, EmployeeDetailSectionKind.PROFESSIONAL,
                EmployeeDetailSectionKind.IDENTIFICATION, EmployeeDetailSectionKind.PERMANENT_ADDRESS,
            ),
            sections.map { it.kind },
        )
        val personal = sections[0]
        assertEquals(EmployeeDetailValue.Day(LocalDate.of(1990, 5, 1)), personal.value(EmployeeDetailField.DATE_OF_BIRTH))
        assertEquals(EmployeeDetailValue.Sex(Gender.MALE), personal.value(EmployeeDetailField.GENDER))
        assertEquals(EmployeeDetailValue.Text("Kuwaiti"), personal.value(EmployeeDetailField.NATIONALITY))
        assertNull("an empty value shows a dash", personal.value(EmployeeDetailField.QUALIFICATION))
        val professional = sections[1]
        assertEquals(EmployeeDetailValue.Day(LocalDate.of(2026, 1, 4)), professional.value(EmployeeDetailField.JOIN_DATE))
        assertEquals(EmployeeDetailValue.Text("Gate"), professional.value(EmployeeDetailField.SITE))
        assertEquals(EmployeeDetailValue.Text("Salmiya, Kuwait"), professional.value(EmployeeDetailField.WORK_LOCATION))
        assertEquals(EmployeeDetailValue.Day(LocalDate.of(2030, 1, 1)), sections[2].value(EmployeeDetailField.CIVIL_ID_EXPIRY))
        assertNull(sections[2].value(EmployeeDetailField.PASSPORT_NUMBER))
        assertEquals(EmployeeDetailValue.Text("Hawalli"), sections[3].value(EmployeeDetailField.STATE))
    }

    @Test
    fun theBodyAndNotesAndPresentAddress_showOnlyWhenFilled() {
        val full = employee.copy(
            details = employee.details?.copy(height = "180", weight = " ", notes = "Night shift", presentAddress = Address(fullAddress = "Flat 2")),
        )

        val sections = EmployeeDetailsRules.sections(full, null, zone)

        assertEquals(
            listOf(
                EmployeeDetailSectionKind.PERSONAL, EmployeeDetailSectionKind.PROFESSIONAL, EmployeeDetailSectionKind.IDENTIFICATION,
                EmployeeDetailSectionKind.PHYSICAL, EmployeeDetailSectionKind.PERMANENT_ADDRESS, EmployeeDetailSectionKind.PRESENT_ADDRESS,
                EmployeeDetailSectionKind.NOTES,
            ),
            sections.map { it.kind },
        )
        val physical = sections.single { it.kind == EmployeeDetailSectionKind.PHYSICAL }
        assertEquals("no unit is added", EmployeeDetailValue.Text("180"), physical.value(EmployeeDetailField.HEIGHT))
        assertNull(physical.value(EmployeeDetailField.WEIGHT))
        assertEquals(
            EmployeeDetailValue.Text("Night shift"),
            sections.single { it.kind == EmployeeDetailSectionKind.NOTES }.value(EmployeeDetailField.NOTES),
        )
    }

    @Test
    fun theDocumentTiles_sayWhetherEachNumberIsOnRecord() {
        assertEquals(
            listOf(
                EmployeeDocumentTile(EmployeeDocumentKind.CIVIL_ID, EmployeeDocumentStatus.VERIFIED),
                EmployeeDocumentTile(EmployeeDocumentKind.PASSPORT, EmployeeDocumentStatus.NOT_UPLOADED),
                EmployeeDocumentTile(EmployeeDocumentKind.DRIVING_LICENCE, EmployeeDocumentStatus.PENDING),
            ),
            EmployeeDetailsRules.documentTiles(employee),
        )
        assertEquals(
            listOf(EmployeeDocumentStatus.PENDING, EmployeeDocumentStatus.VERIFIED, EmployeeDocumentStatus.VERIFIED),
            EmployeeDetailsRules.documentTiles(
                employee.copy(details = GuardDetails(civilId = " ", passportNumber = "AB123", drivingLicence = "DL-12")),
            ).map { it.status },
        )
    }

    @Test
    fun theWeekOffDays_readSevenAsSunday_andDropTheRest() {
        assertEquals(listOf(0, 6, 3), EmployeeDetailsRules.weekOffDays(listOf(7, 6, 0, 3, 8, -1)))
    }

    @Test
    fun aBalanceLine_worksOutWhatTheServerLeavesOut() {
        val notice = listOf(AdvanceNotice(leaveDays = 3.0, applyBeforeDays = 7))
        val line = EmployeeBalanceLine.of(
            LeaveBalance(
                leaveCode = "AL",
                leaveType = 1,
                allocatedDays = 30.0,
                takenDays = 32.0,
                carryForwardDays = 5,
                medicalDocumentRequired = true,
                advanceNoticeRequired = true,
                advanceNoticeDays = notice,
            ),
        )

        assertEquals(
            EmployeeBalanceLine(
                name = "AL",
                code = "AL",
                isPaid = true,
                allocated = 30.0,
                taken = 32.0,
                remaining = 0.0,
                carryForwardDays = 5,
                eligibleAfterDays = 0,
                documentsRequired = true,
                advanceNoticeRequired = true,
                noticeRules = notice,
            ),
            line,
        )
        val unpaid = EmployeeBalanceLine.of(LeaveBalance(leaveName = "Sick", leaveType = 2, remainingDays = 4.5, advanceNoticeDays = notice))
        assertEquals(false, unpaid.isPaid)
        assertEquals(4.5, unpaid.remaining, 0.0)
        assertEquals("rules show only when notice is required", emptyList<AdvanceNotice>(), unpaid.noticeRules)
        assertNull(EmployeeBalanceLine.of(LeaveBalance()).isPaid)
    }
}
