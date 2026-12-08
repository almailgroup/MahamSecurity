package solutions.maham.core.sitesupervisor

import java.time.LocalDate
import java.time.ZoneId
import kotlin.time.Instant
import kotlinx.serialization.json.JsonNull
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.country.Countries
import solutions.maham.core.employee.EmployeeAddress
import solutions.maham.core.employee.EmployeeFieldError
import solutions.maham.core.employee.EmployeeFormField
import solutions.maham.core.employee.EmployeeFormValues
import solutions.maham.core.employee.EmployeePrerequisite
import solutions.maham.core.employee.EmployeeSite
import solutions.maham.core.employee.LeavePolicyOption
import solutions.maham.core.employee.PlaceOption
import solutions.maham.core.model.Address
import solutions.maham.core.model.AttachedFile
import solutions.maham.core.model.FileBody
import solutions.maham.core.profile.Gender
import solutions.maham.core.profile.Nationality
import solutions.maham.core.profile.ProfilePhone

class SiteSupervisorFormTest {

    private val permanent = EmployeeAddress(
        line = "Block 1",
        countryId = "c-1",
        countryName = "Kuwait",
        stateId = "st-1",
        stateName = "Hawalli",
        cityId = "ci-1",
        cityName = "Salmiya",
        states = listOf(PlaceOption("st-1", "Hawalli")),
        cities = listOf(PlaceOption("ci-1", "Salmiya")),
    )

    private val person = EmployeeFormValues(
        name = "Sara Ali",
        email = "sara@example.com",
        mobile = ProfilePhone(Countries.default, "55512345"),
        password = "Secret#12",
        gender = Gender.FEMALE,
        dateOfBirth = LocalDate.of(1990, 5, 1),
        joinDate = LocalDate.of(2026, 1, 4),
        permanent = permanent,
        sameAsPermanent = true,
        nationalityId = "c-1",
        civilId = "123456789012",
        civilIdExpiry = LocalDate.of(2030, 1, 1),
        leavePolicyId = "lp-1",
        weekOffDays = setOf(6, 5),
        experience = "4",
    )

    private val active = setOf("s-1", "s-2")
    private val valid = SiteSupervisorFormValues(person, siteIds = setOf("s-2", "s-1"))

    private val gate = EmployeeSite(id = "s-1", name = "Gate", isActive = 1)
    private val harbour = EmployeeSite(id = "s-2", name = "Harbour", isActive = 1)
    private val port = EmployeeSite(id = "s-3", name = "Port", isActive = 2)
    private val dock = EmployeeSite(id = "s-4", name = "Dock", isActive = 2)

    // Rules

    @Test
    fun aValidForm_needsAtLeastOneOfTheOfferedSites() {
        assertTrue(valid.isValid(isEditing = false, offeredSiteIds = active))
        assertFalse(valid.copy(siteIds = emptySet()).isValid(isEditing = false, offeredSiteIds = active))
        assertFalse("a site the checklist does not offer cannot be sent", valid.copy(siteIds = setOf("s-9")).isValid(isEditing = false, offeredSiteIds = active))
        assertFalse("nothing is chosen before the sites are read", valid.isValid(isEditing = false, offeredSiteIds = emptySet()))
        assertEquals(listOf("s-1"), valid.copy(siteIds = setOf("s-9", "s-1")).chosenSites(active))
    }

    @Test
    fun aNewSupervisor_isOfferedActiveSitesOnly() {
        val offered = SiteSupervisorFormRules.offeredSites(listOf(gate, port, harbour, EmployeeSite(id = " ", isActive = 1)), emptySet())

        assertEquals(listOf(gate, harbour), offered)
        assertFalse(SiteSupervisorFormRules.canToggleSite(port, isChosen = false, assignedSiteIds = emptySet()))
    }

    @Test
    fun aSupervisorKeepsTheSwitchedOffSitesTheyHave_andTheyAreSent() {
        val assigned = setOf("s-1", "s-3")
        val offered = SiteSupervisorFormRules.offeredSites(listOf(gate, harbour, port, dock), assigned)
        val offeredIds = offered.mapNotNull { it.id }.toSet()
        val kept = valid.copy(siteIds = assigned)

        assertEquals("a switched-off site the supervisor does not have is not offered", listOf(gate, harbour, port), offered)
        assertEquals(listOf("s-1", "s-3"), kept.chosenSites(offeredIds))
        assertTrue(
            "a supervisor left with switched-off sites only can still be saved",
            kept.copy(siteIds = setOf("s-3")).isValid(isEditing = true, offeredSiteIds = offeredIds),
        )
    }

    @Test
    fun aSwitchedOffSite_canBeLetGo_butNotTickedAgain() {
        val assigned = setOf("s-3")

        assertTrue(SiteSupervisorFormRules.canToggleSite(port, isChosen = true, assignedSiteIds = assigned))
        assertFalse(SiteSupervisorFormRules.canToggleSite(port, isChosen = false, assignedSiteIds = assigned))
        assertTrue(SiteSupervisorFormRules.canToggleSite(gate, isChosen = false, assignedSiteIds = assigned))
        assertTrue(SiteSupervisorFormRules.canToggleSite(gate, isChosen = true, assignedSiteIds = assigned))
        assertFalse(SiteSupervisorFormRules.canToggleSite(EmployeeSite(id = " ", isActive = 1), isChosen = false, assignedSiteIds = assigned))
    }

    @Test
    fun theSupervisorId_isOptional_evenOnAChange() {
        assertNull(valid.failure(EmployeeFormField.EMPLOYEE_NUMBER, isEditing = true))
        val bad = valid.copy(person = person.copy(employeeNumber = "SV 1"))
        assertEquals(EmployeeFieldError.EmployeeNumberFormat, bad.failure(EmployeeFormField.EMPLOYEE_NUMBER, isEditing = false))
        assertFalse(bad.isValid(isEditing = false, offeredSiteIds = active))
    }

    @Test
    fun theRequiredChoices_mustBeMade() {
        fun without(change: (EmployeeFormValues) -> EmployeeFormValues) = valid.copy(person = change(person)).isValid(isEditing = true, offeredSiteIds = active)
        assertFalse(without { it.copy(gender = null) })
        assertFalse(without { it.copy(dateOfBirth = null) })
        assertFalse(without { it.copy(joinDate = null) })
        assertFalse(without { it.copy(nationalityId = null) })
        assertFalse(without { it.copy(leavePolicyId = null) })
        assertFalse(without { it.copy(permanent = permanent.copy(countryId = null, countryName = "")) })
        assertFalse(without { it.copy(email = "", mobile = it.mobile.copy(number = "")) })
        assertFalse(without { it.copy(civilId = "", passportNumber = "") })
        assertTrue("no password on a change", without { it.copy(password = "") })
        assertFalse(valid.copy(person = person.copy(password = "")).isValid(isEditing = false, offeredSiteIds = active))
    }

    // The request

    @Test
    fun aNewSupervisor_sendsThePasswordAndTheActiveSites_andLeavesOutWhatIsEmpty() {
        val documents = listOf(FileBody.uploaded("document/a.pdf", "a.pdf", 2048, "document"))
        val body = valid.copy(siteIds = setOf("s-2", "s-9", "s-1"))
            .draft(isEditing = false, offeredSiteIds = active, countries = emptyList(), documents = documents, photoPath = "profile/new.jpg", removedDocumentIds = emptyList())
            .body(supervisorId = null)

        assertEquals("\"Secret#12\"", body["password"].toString())
        assertEquals("[\"s-1\",\"s-2\"]", body["siteManagementIds"].toString())
        assertEquals("\"profile/new.jpg\"", body["profileImage"].toString())
        assertEquals("[5,6]", body["weekOffDays"].toString())
        assertEquals("4", body["experience"].toString())
        assertEquals("\"female\"", body["gender"].toString())
        assertEquals("\"2026-01-04\"", body["joinDate"].toString())
        assertEquals("\"Hawalli\"", body["state"].toString())
        assertEquals("\"ci-1\"", body["cityId"].toString())
        assertEquals("\"2030-01-01\"", body["civilIdExpiryDate"].toString())
        assertEquals(JsonNull, body["passportNumber"])
        assertEquals(JsonNull, body["qualification"])
        assertEquals("true", body["isPresentSameAsPermanent"].toString())
        assertEquals(
            "[{\"path\":\"document/a.pdf\",\"fileUrl\":\"document/a.pdf\",\"name\":\"a.pdf\",\"size\":2048,\"type\":\"document\"}]",
            body["siteSupervisorDocument"].toString(),
        )
        listOf("siteSupervisorId", "supervisorNumber", "height", "weight", "notes", "removeDocument").forEach { key ->
            assertFalse("$key is left out", body.containsKey(key))
        }
    }

    @Test
    fun aChange_sendsItsIdAndRemovedFiles_keepsTheStoredPicture_andNoPassword() {
        val values = valid.copy(person = person.copy(employeeNumber = " SV-7 ", height = "170", notes = "Night"))
        val body = values
            .draft(isEditing = true, offeredSiteIds = active, countries = emptyList(), documents = emptyList(), photoPath = null, removedDocumentIds = listOf("d-1"))
            .body(supervisorId = "sv-1")

        assertEquals("\"sv-1\"", body["siteSupervisorId"].toString())
        assertEquals("\"SV-7\"", body["supervisorNumber"].toString())
        assertEquals("[\"d-1\"]", body["removeDocument"].toString())
        assertEquals("\"170\"", body["height"].toString())
        assertEquals("\"Night\"", body["notes"].toString())
        assertFalse(body.containsKey("password"))
        assertFalse("the server would clear a picture sent empty", body.containsKey("profileImage"))
    }

    @Test
    fun aCountryNamedOnly_isFoundInTheCountries() {
        val named = valid.copy(person = person.copy(permanent = EmployeeAddress(line = "Main road", countryName = "Monaco", states = emptyList())))
        val draft = named.draft(
            isEditing = true,
            offeredSiteIds = active,
            countries = listOf(Nationality(id = "c-9", name = "monaco ")),
            documents = emptyList(),
            photoPath = null,
            removedDocumentIds = emptyList(),
        )
        assertEquals("c-9", draft.countryId)
        assertEquals("", draft.state)
        assertEquals("", draft.stateId)
    }

    // A change as it opens

    @Test
    fun aChange_opensWithTheRecord_andKeepsSitesThatAreOff() {
        val supervisor = SiteSupervisor(
            id = "sv-1",
            name = "Sara Ali",
            email = "sara@example.com",
            mobile = "+965 55512345",
            profileImage = " profile/sara.jpg ",
            supervisorNumber = "SV-7",
            sites = listOf(SupervisorSite("s-1", "Gate", 1), SupervisorSite("s-2", "Harbour", 2), SupervisorSite("s-3", "Port")),
            address = Address(fullAddress = "Block 1", country = "Kuwait", state = "Hawalli", city = "Salmiya"),
            countryId = "c-1",
            stateId = "st-1",
            cityId = "ci-1",
            profile = SiteSupervisorProfile(
                gender = "female",
                dateOfBirth = Instant.parse("1990-04-30T21:00:00Z"),
                joinDate = Instant.parse("2026-01-03T21:00:00Z"),
                passportNumber = "ab123",
                presentAddress = Address(fullAddress = "Block 1", country = "Kuwait", state = "Hawalli", city = "Salmiya"),
                presentAddressCountryId = "c-1",
                presentAddressStateId = "st-1",
                presentAddressCityId = "ci-1",
                experience = 4,
                weekOffDays = listOf(5),
                nationality = "c-1",
            ),
            leavePolicy = LeavePolicyOption(id = "lp-1", policyName = "Standard"),
            documents = listOf(AttachedFile(id = "d-1", fileUrl = "document/a.pdf", name = "a.pdf")),
        )

        val record = SiteSupervisorFormRules.record(supervisor, ZoneId.of("Asia/Kuwait"))
        val values = record.values.person
        assertEquals(setOf("s-1", "s-2", "s-3"), record.values.siteIds)
        assertEquals(setOf("s-1", "s-2", "s-3"), record.assignedSiteIds)
        assertEquals(LocalDate.of(1990, 5, 1), values.dateOfBirth)
        assertEquals(LocalDate.of(2026, 1, 4), values.joinDate)
        assertEquals("SV-7", values.employeeNumber)
        assertEquals("AB123", values.passportNumber)
        assertEquals("4", values.experience)
        assertEquals(setOf(5), values.weekOffDays)
        assertEquals("lp-1", values.leavePolicyId)
        assertEquals("c-1", values.nationalityId)
        assertTrue("the same address on both sides", values.sameAsPermanent)
        assertEquals("profile/sara.jpg", record.photoPath)
        assertEquals("lp-1", record.leavePolicy?.id)
        assertEquals(listOf("d-1"), record.documents.map { it.id })
    }

    // Choices

    @Test
    fun theSupervisorsPolicy_staysChoosable_andTheBannerAsksForAPolicyOnly() {
        val standard = LeavePolicyOption(id = "lp-1", policyName = "Standard")
        val old = LeavePolicyOption(id = "lp-9", policyName = "Old")
        assertEquals(listOf(old, standard), SiteSupervisorFormRules.policyChoices(listOf(standard), old))
        assertEquals(listOf(standard), SiteSupervisorFormRules.policyChoices(listOf(standard), standard))
        assertEquals(listOf(standard), SiteSupervisorFormRules.policyChoices(listOf(standard), LeavePolicyOption(id = " ")))
        assertEquals(listOf(standard), SiteSupervisorFormRules.policyChoices(listOf(standard), null))

        assertEquals(listOf(EmployeePrerequisite.ADD_LEAVE_POLICY), SiteSupervisorFormRules.missingPrerequisites(emptyList()))
        assertTrue(SiteSupervisorFormRules.missingPrerequisites(listOf(standard)).isEmpty())
    }
}
