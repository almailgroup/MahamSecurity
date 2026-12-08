package solutions.maham.core.employee

import java.time.LocalDate
import java.time.ZoneId
import kotlin.time.Instant
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.country.Countries
import solutions.maham.core.model.Address
import solutions.maham.core.model.AttachedFile
import solutions.maham.core.model.FileBody
import solutions.maham.core.model.GuardDetails
import solutions.maham.core.model.SiteOption
import solutions.maham.core.profile.Gender
import solutions.maham.core.profile.Nationality
import solutions.maham.core.profile.ProfileFieldError
import solutions.maham.core.profile.ProfilePhone
import solutions.maham.core.validation.NewPasswordError

class EmployeeFormTest {

    private val kuwait = listOf(PlaceOption("st-1", "Hawalli"), PlaceOption("st-2", "Capital"))
    private val hawalli = listOf(PlaceOption("ci-1", "Salmiya"))

    private val permanent = EmployeeAddress(
        line = "Block 1",
        countryId = "c-1",
        countryName = "Kuwait",
        stateId = "st-1",
        stateName = "Hawalli",
        cityId = "ci-1",
        cityName = "Salmiya",
        states = kuwait,
        cities = hawalli,
    )

    private val valid = EmployeeFormValues(
        name = "Omar Ali",
        email = "omar@example.com",
        mobile = ProfilePhone(Countries.default, "55512345"),
        password = "Secret#12",
        gender = Gender.MALE,
        dateOfBirth = LocalDate.of(1990, 5, 1),
        employeeTypeId = "t-1",
        joinDate = LocalDate.of(2026, 1, 4),
        permanent = permanent,
        sameAsPermanent = true,
        nationalityId = "c-1",
        civilId = "123456789012",
        civilIdExpiry = LocalDate.of(2030, 1, 1),
        siteId = "s-1",
        leavePolicyId = "lp-1",
    )

    // Addresses

    @Test
    fun anAddress_isCompleteWithItsCountry_andAStateAndCityWhereTheListsHaveAny() {
        assertTrue(permanent.isComplete)
        assertFalse(EmployeeAddress(line = "Block 1").isComplete)
        assertFalse("the states are not read yet", EmployeeAddress(countryId = "c-1", countryName = "Kuwait").isComplete)
        assertTrue(EmployeeAddress(countryId = "c-9", countryName = "Monaco", states = emptyList()).isComplete)
        assertTrue(EmployeeAddress(countryId = "c-1", countryName = "Kuwait", stateName = "Hawalli", states = kuwait, cities = emptyList()).isComplete)
        assertFalse(EmployeeAddress(countryId = "c-1", countryName = "Kuwait", stateName = "Hawalli", states = kuwait, cities = hawalli).isComplete)
    }

    @Test
    fun anUnfinishedAddress_asksForTheCountry_thenTheState_thenTheCity() {
        assertNull(permanent.missingPlace)
        assertEquals(EmployeeChoice.COUNTRY, EmployeeAddress(line = "Block 1").missingPlace)
        assertEquals(EmployeeChoice.STATE, EmployeeAddress(countryId = "c-1", countryName = "Kuwait", states = kuwait).missingPlace)
        assertEquals(
            EmployeeChoice.CITY,
            EmployeeAddress(countryId = "c-1", countryName = "Kuwait", stateName = "Hawalli", states = kuwait, cities = hawalli).missingPlace,
        )
        assertNull("a country without states needs neither", EmployeeAddress(countryId = "c-9", countryName = "Monaco", states = emptyList()).missingPlace)
    }

    @Test
    fun theMissingChoices_nameEveryPickerLeftEmpty_andNoneOnceAllAreMade() {
        assertTrue(valid.missingChoices().isEmpty())
        assertEquals(
            setOf(
                EmployeeChoice.EMPLOYEE_TYPE, EmployeeChoice.SITE, EmployeeChoice.GENDER, EmployeeChoice.BIRTH_DATE,
                EmployeeChoice.JOIN_DATE, EmployeeChoice.NATIONALITY, EmployeeChoice.LEAVE_POLICY, EmployeeChoice.COUNTRY,
            ),
            EmployeeFormValues().missingChoices(),
        )
        assertEquals("a site supervisor has neither type nor single site", 6, EmployeeFormValues().missingPersonChoices().size)
        assertEquals(setOf(EmployeeChoice.CITY), valid.copy(permanent = permanent.copy(cityId = null, cityName = "")).missingChoices())
    }

    @Test
    fun aState_isChosenOnceTheCountryHasSome_andACityOnceTheStateHasSome() {
        val country = EmployeeAddress(countryId = "c-1", countryName = "Kuwait")
        assertFalse(country.canChooseState)
        assertTrue(country.copy(states = kuwait).canChooseState)
        assertFalse(country.copy(states = emptyList()).canChooseState)
        assertTrue(country.copy(states = emptyList()).hasNoCities)
        assertFalse(country.copy(states = kuwait).canChooseCity)
        assertTrue(country.copy(states = kuwait, stateName = "Hawalli", cities = hawalli).canChooseCity)
    }

    @Test
    fun aNewCountryOrState_clearsWhatHangsOffIt() {
        assertEquals(
            EmployeeAddress(line = "Block 1", countryId = "c-2", countryName = "Oman"),
            permanent.withCountry("c-2", "Oman"),
        )
        val state = permanent.withState("st-2", "Capital")
        assertEquals("st-2", state.stateId)
        assertEquals("", state.cityName)
        assertNull(state.cityId)
        assertNull(state.cities)
        assertEquals(kuwait, state.states)
        assertEquals("ci-2", state.withCity("ci-2", "Sharq").cityId)
    }

    @Test
    fun anId_isResolvedFromTheList_byIdThenByName() {
        assertEquals("the stored id while the list is not read", "st-9", EmployeeAddress.resolve("st-9", "Hawalli", null))
        assertEquals("st-1", EmployeeAddress.resolve("st-1", "x", kuwait))
        assertEquals("st-2", EmployeeAddress.resolve("st-9", " capital ", kuwait))
        assertNull(EmployeeAddress.resolve("st-9", "Nowhere", kuwait))
        assertNull(EmployeeAddress.resolve(null, " ", kuwait))
    }

    @Test
    fun twoAddresses_areTheSameWhenEveryNameMatches_andTheLineIsFilled() {
        assertTrue(permanent.isSameAddress(permanent.copy(line = " Block 1 ", states = null, cities = null)))
        assertFalse(permanent.isSameAddress(permanent.copy(cityName = "Sharq")))
        assertFalse(EmployeeAddress().isSameAddress(EmployeeAddress()))
    }

    // Validation

    @Test
    fun aCompleteForm_isValid_andEachMissingChoiceStopsIt() {
        assertTrue(valid.isValid(isEditing = false))
        assertFalse(valid.copy(employeeTypeId = null).isValid(false))
        assertFalse(valid.copy(gender = null).isValid(false))
        assertFalse(valid.copy(dateOfBirth = null).isValid(false))
        assertFalse(valid.copy(joinDate = null).isValid(false))
        assertFalse(valid.copy(nationalityId = null).isValid(false))
        assertFalse(valid.copy(leavePolicyId = null).isValid(false))
        assertFalse(valid.copy(siteId = "").isValid(false))
        assertFalse(valid.copy(permanent = permanent.copy(cityName = "")).isValid(false))
    }

    @Test
    fun aMobileOrAnEmail_andACivilIdOrAPassport_areNeeded() {
        assertTrue(valid.copy(email = "", mobile = ProfilePhone()).needsMobileOrEmail)
        assertFalse(valid.copy(email = "").needsMobileOrEmail)
        assertFalse(valid.copy(email = "", mobile = ProfilePhone()).isValid(false))

        val noIdentity = valid.copy(civilId = "", civilIdExpiry = null)
        assertTrue(noIdentity.needsCivilIdOrPassport)
        assertTrue("an invalid civil ID does not count", noIdentity.copy(civilId = "1234").needsCivilIdOrPassport)
        val passport = noIdentity.copy(passportNumber = "AB12345", passportExpiry = LocalDate.of(2030, 1, 1))
        assertFalse(passport.needsCivilIdOrPassport)
        assertTrue(passport.isValid(false))
    }

    @Test
    fun thePasswordIsAskedForOnlyForANewEmployee_andTheNumberOnlyForAChange() {
        val noPassword = valid.copy(password = "")
        assertEquals(EmployeeFieldError.Password(NewPasswordError.REQUIRED), noPassword.failure(EmployeeFormField.PASSWORD, isEditing = false))
        assertNull(noPassword.failure(EmployeeFormField.PASSWORD, isEditing = true))

        assertNull(valid.failure(EmployeeFormField.EMPLOYEE_NUMBER, isEditing = false))
        assertEquals(EmployeeFieldError.Required, valid.failure(EmployeeFormField.EMPLOYEE_NUMBER, isEditing = true))
        assertFalse(noPassword.isValid(isEditing = true))
        assertTrue(noPassword.copy(employeeNumber = "E-7").isValid(isEditing = true))
    }

    @Test
    fun eachField_followsTheServersRule() {
        fun failure(values: EmployeeFormValues, field: EmployeeFormField) = values.failure(field, isEditing = false)

        assertEquals(EmployeeFieldError.Profile(ProfileFieldError.HEIGHT_FORMAT), failure(valid.copy(height = "300.5"), EmployeeFormField.HEIGHT))
        assertNull(failure(valid.copy(height = "180.25"), EmployeeFormField.HEIGHT))
        assertEquals(EmployeeFieldError.Profile(ProfileFieldError.HEIGHT_FORMAT), failure(valid.copy(height = "180.255"), EmployeeFormField.HEIGHT))
        assertEquals(EmployeeFieldError.Profile(ProfileFieldError.WEIGHT_FORMAT), failure(valid.copy(weight = "501"), EmployeeFormField.WEIGHT))
        assertNull(failure(valid.copy(weight = "500"), EmployeeFormField.WEIGHT))
        assertEquals(EmployeeFieldError.MinLength(2), failure(valid.copy(permanent = permanent.copy(line = "A")), EmployeeFormField.ADDRESS))
        assertEquals(
            EmployeeFieldError.Profile(ProfileFieldError.DRIVING_LICENCE_FORMAT),
            failure(valid.copy(drivingLicence = "AB12"), EmployeeFormField.DRIVING_LICENCE),
        )
        assertNull(failure(valid.copy(drivingLicence = "AB-12"), EmployeeFormField.DRIVING_LICENCE))
        assertTrue("a licence needs no expiry", valid.copy(drivingLicence = "AB-12").isValid(false))
        assertEquals(
            EmployeeFieldError.Profile(ProfileFieldError.PASSPORT_EXPIRY_REQUIRED),
            failure(valid.copy(passportNumber = "AB12345"), EmployeeFormField.PASSPORT_EXPIRY),
        )
        assertEquals(
            EmployeeFieldError.Profile(ProfileFieldError.CIVIL_ID_EXPIRY_REQUIRED),
            failure(valid.copy(civilIdExpiry = null), EmployeeFormField.CIVIL_ID_EXPIRY),
        )
        assertNull("a passed expiry does not stop the save", failure(valid.copy(civilIdExpiry = LocalDate.of(2001, 1, 1)), EmployeeFormField.CIVIL_ID_EXPIRY))
        assertEquals(EmployeeFieldError.Profile(ProfileFieldError.QUALIFICATION_LENGTH), failure(valid.copy(qualification = "B"), EmployeeFormField.QUALIFICATION))
        assertEquals(EmployeeFieldError.Profile(ProfileFieldError.EXPERIENCE_RANGE), failure(valid.copy(experience = "61"), EmployeeFormField.EXPERIENCE))
        assertEquals(EmployeeFieldError.MinLength(2), failure(valid.copy(notes = "x"), EmployeeFormField.NOTES))
        assertEquals(EmployeeFieldError.Profile(ProfileFieldError.MOBILE_INVALID), failure(valid.copy(mobile = ProfilePhone(number = "123")), EmployeeFormField.MOBILE))
    }

    // The request

    @Test
    fun theDraft_ofANewEmployee_sendsThePasswordAndTheFiles() {
        val file = FileBody.uploaded("document/a.pdf", "a.pdf", 10, EMPLOYEE_DOCUMENT_TYPE)
        val values = valid.copy(
            name = " Omar Ali ",
            employeeNumber = " ",
            weekOffDays = setOf(6, 5),
            notes = " Night ",
            qualification = " ",
            experience = "4",
            drivingLicence = " ",
            drivingLicenceExpiry = LocalDate.of(2030, 1, 1),
        )

        val draft = values.draft(isEditing = false, countries = emptyList(), documents = listOf(file), photoPath = "profile/p.png", removedDocumentIds = emptyList())

        assertEquals("Omar Ali", draft.name)
        assertEquals("+965 55512345", draft.mobile)
        assertEquals("Secret#12", draft.password)
        assertNull("an empty number is not sent", draft.employeeNumber)
        assertEquals("Hawalli", draft.state)
        assertEquals("st-1", draft.stateId)
        assertEquals("ci-1", draft.cityId)
        assertEquals(EmployeePresentAddress("Block 1", "Kuwait", "Hawalli", "Salmiya", "c-1", "st-1", "ci-1"), draft.presentAddress)
        assertEquals(listOf(5, 6), draft.weekOffDays)
        assertEquals("Night", draft.notes)
        assertNull(draft.qualification)
        assertEquals(4, draft.experience)
        assertNull(draft.drivingLicence)
        assertNull("no expiry goes without its licence", draft.drivingLicenceExpiry)
        assertEquals(listOf(file), draft.newDocuments)
        assertEquals("profile/p.png", draft.profileImage)
    }

    @Test
    fun theDraft_ofAChange_sendsTheNumberAndNoPassword_andFindsCountriesByName() {
        val values = valid.copy(
            employeeNumber = " E-7 ",
            permanent = EmployeeAddress(line = "Street", countryName = "Oman", stateName = "Muscat", stateId = "st-9", states = kuwait),
            present = EmployeeAddress(line = "Flat", countryName = " oman "),
            sameAsPermanent = false,
        )

        val draft = values.draft(
            isEditing = true,
            countries = listOf(Nationality(id = "c-1", name = "Kuwait"), Nationality(id = "c-2", name = "Oman")),
            documents = emptyList(),
            photoPath = null,
            removedDocumentIds = listOf("d-1"),
        )

        assertNull(draft.password)
        assertEquals("E-7", draft.employeeNumber)
        assertEquals("c-2", draft.countryId)
        assertNull("a state that is not one of the list's goes without its name", draft.state)
        assertNull(draft.stateId)
        assertEquals("c-2", draft.presentAddress.countryId)
        assertEquals("oman", draft.presentAddress.country)
        assertEquals(listOf("d-1"), draft.removedDocumentIds)
    }

    @Test
    fun aClearedIdentity_isSentAsNullOnAChange() {
        val values = valid.copy(civilId = "", civilIdExpiry = LocalDate.of(2030, 1, 1), passportNumber = "AB12345", passportExpiry = LocalDate.of(2031, 1, 1))

        val body = values.draft(true, emptyList(), emptyList(), null, emptyList()).body("g-1")

        assertEquals("null", body["civilId"].toString())
        assertEquals("null", body["civilIdExpiryDate"].toString())
        assertEquals("\"AB12345\"", body["passportNumber"].toString())
        assertEquals("\"2031-01-01\"", body["passportExpiryDate"].toString())
        assertEquals("null", body["drivingLicence"].toString())
        assertFalse("a new employee leaves them out", values.draft(false, emptyList(), emptyList(), null, emptyList()).body(null).containsKey("civilId"))
    }

    @Test
    fun theComparable_changesWithWhatTheUserChanges_includingTheSite() {
        val before = valid.comparable()

        assertEquals(before, valid.copy(name = " Omar Ali ", password = "Other#123").comparable())
        assertNotEquals(before, valid.copy(siteId = "s-2").comparable())
        assertNotEquals(before, valid.copy(weekOffDays = setOf(5)).comparable())
        assertNotEquals(before, valid.copy(sameAsPermanent = false).comparable())
        assertEquals("the lists read later change nothing", before, valid.copy(permanent = permanent.copy(states = null)).comparable())
    }

    // The record

    @Test
    fun aRecord_fillsTheForm_onTheCompanysCalendar() {
        val zone = ZoneId.of("Asia/Kuwait")
        val employee = Employee(
            id = "g-1",
            name = "Omar",
            mobile = "+965 55512345",
            profileImage = " profile/p.png ",
            address = Address(fullAddress = "Block 1", country = "Kuwait", state = "Hawalli", city = "Salmiya"),
            countryId = "c-1",
            stateId = "st-1",
            cityId = "",
            employeeType = EmployeeType(id = "t-1", title = "Guard"),
            details = GuardDetails(
                siteManagementId = "s-1",
                guardNumber = "E-7",
                gender = "female",
                dateOfBirth = Instant.parse("1990-04-30T21:00:00Z"),
                joinDate = Instant.parse("2026-01-03T21:00:00Z"),
                nationality = "c-1",
                passportNumber = "ab123",
                drivingLicence = "dl-1",
                presentAddress = Address(fullAddress = "Block 1", country = "Kuwait", state = "Hawalli", city = "Salmiya"),
                presentAddressCountryId = "c-1",
                experience = 3,
                leavePolicyId = "lp-1",
                weekOffDays = listOf(7, 6, 9),
                assetReturnEnabled = true,
            ),
            documents = listOf(AttachedFile(id = "d-1", fileUrl = "document/a.pdf")),
        )

        val record = EmployeeFormRules.record(employee, zone)

        with(record.values) {
            assertEquals(Gender.FEMALE, gender)
            assertEquals(LocalDate.of(1990, 5, 1), dateOfBirth)
            assertEquals(LocalDate.of(2026, 1, 4), joinDate)
            assertEquals("55512345", mobile.number)
            assertEquals("t-1", employeeTypeId)
            assertEquals("E-7", employeeNumber)
            assertNull(permanent.cityId)
            assertEquals("st-1", permanent.stateId)
            assertTrue(sameAsPermanent)
            assertEquals("AB123", passportNumber)
            assertEquals("DL-1", drivingLicence)
            assertEquals("3", experience)
            assertEquals("the site comes from siteManagementId", "s-1", siteId)
            assertEquals("lp-1", leavePolicyId)
            assertEquals(setOf(0, 6), weekOffDays)
            assertTrue(assetReturnEnabled)
        }
        assertEquals("Guard", record.typeTitle)
        assertEquals("profile/p.png", record.photoPath)
        assertEquals(listOf("d-1"), record.documents.map { it.id })
        assertTrue(record.hadSite)
        assertFalse(EmployeeFormRules.record(Employee(site = SiteOption(name = "Gate")), zone).hadSite)
    }

    // Prerequisites

    @Test
    fun aNewEmployee_needsATypeAPolicyAndAnActiveSite() {
        val active = EmployeeSite(id = "s-1", isActive = 1)
        val inactive = EmployeeSite(id = "s-2", isActive = 2)
        val type = listOf(EmployeeType(id = "t-1"))
        val policy = listOf(LeavePolicyOption(id = "lp-1"))

        assertEquals(
            listOf(EmployeePrerequisite.ADD_EMPLOYEE_TYPE, EmployeePrerequisite.ADD_LEAVE_POLICY, EmployeePrerequisite.ADD_SITE),
            EmployeeFormRules.missingPrerequisites(false, emptyList(), emptyList(), listOf(inactive), null),
        )
        assertEquals(emptyList<EmployeePrerequisite>(), EmployeeFormRules.missingPrerequisites(false, type, policy, listOf(active), null))
        assertEquals(
            "a change asks for neither a type nor a policy, but for an active site of its own",
            listOf(EmployeePrerequisite.INACTIVE_SITE),
            EmployeeFormRules.missingPrerequisites(true, emptyList(), emptyList(), listOf(active, inactive), "s-2"),
        )
        assertEquals(emptyList<EmployeePrerequisite>(), EmployeeFormRules.missingPrerequisites(true, emptyList(), emptyList(), listOf(active), null))
    }

    @Test
    fun theCountryChoices_needANameAndAnId() {
        val countries = listOf(Nationality(id = "c-1", name = "Kuwait"), Nationality(id = "c-2", name = " "), Nationality(name = "Oman"))
        assertEquals(listOf("c-1"), EmployeeFormRules.countryChoices(countries).map { it.id })
    }

    // Leave policy change

    @Test
    fun aPolicyChange_listsTheBalances_theNewDays_andTheDroppedTypes() {
        val preview = LeavePolicyChangePreview(
            currentSummary = listOf(
                LeaveSummaryItem(leaveCode = "AL", leaveName = "Annual", allocated = 30.0, taken = 4.0),
                LeaveSummaryItem(leaveCode = "CL", leaveName = "Casual", allocated = 5.0, taken = 6.0),
            ),
            newBalances = listOf(
                LeavePolicyNewBalance(leaveCode = "AL", leaveName = "Annual", leaveType = 1, allocatedDays = 35.0),
                LeavePolicyNewBalance(leaveCode = "SL", leaveName = "Sick", leaveType = 2, allocatedDays = 2.5),
                LeavePolicyNewBalance(leaveCode = "AL", leaveName = "Twice"),
                LeavePolicyNewBalance(leaveName = "No code"),
            ),
        )

        val change = LeavePolicyChange.of(LeavePolicyOption("lp-2", "Senior"), preview)

        assertEquals(LeavePolicyBalanceRow("Annual", "AL", taken = 4.0, remaining = 26.0, allocated = 30.0), change.currentRows.first())
        assertEquals("never below zero", 0.0, change.currentRows.last().remaining, 0.0)
        assertEquals(
            listOf(LeavePolicyAllocation("AL", "Annual", true, "35"), LeavePolicyAllocation("SL", "Sick", false, "2.5")),
            change.allocations,
        )
        assertEquals(listOf("CL"), change.removedRows.map { it.code })
    }

    @Test
    fun theDays_areTyped_checkedAgainstAYear_andSentAsOverrides() {
        val change = LeavePolicyChange(
            policy = LeavePolicyOption("lp-2"),
            currentRows = emptyList(),
            allocations = listOf(LeavePolicyAllocation("AL", "Annual", true, "35"), LeavePolicyAllocation("SL", "Sick", false, "2")),
            removedRows = emptyList(),
        )

        val tooMany = change.withDays("AL", "366x")
        assertEquals("366", tooMany.allocations.first().days)
        assertTrue(tooMany.exceedsYear("AL"))
        assertFalse(tooMany.isValid)
        assertTrue(change.withDays("AL", "365").isValid)

        val cleared = change.withDays("SL", "")
        assertEquals(listOf(LeaveBalanceOverride("AL", 35.0), LeaveBalanceOverride("SL", 0.0)), cleared.overrides())
        assertFalse(cleared.exceedsYear("SL"))
    }

    @Test
    fun anOverride_sendsWholeDaysAsIntegers() {
        assertEquals("""{"leaveCode":"AL","allocatedDays":35}""", LeaveBalanceOverride("AL", 35.0).toJson().toString())
        assertEquals("""{"leaveCode":"SL","allocatedDays":2.5}""", LeaveBalanceOverride("SL", 2.5).toJson().toString())
    }
}
