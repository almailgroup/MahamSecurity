package solutions.maham.core.profile

import java.time.LocalDate
import kotlin.time.Instant
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.accountdeletion.AccountDeletionReason
import solutions.maham.core.accountdeletion.AccountDeletionReasonKind
import solutions.maham.core.accountdeletion.AccountDeletionRules
import solutions.maham.core.country.Countries
import solutions.maham.core.feedback.FeedbackDraft
import solutions.maham.core.feedback.FeedbackRating
import solutions.maham.core.feedback.FeedbackTopic
import solutions.maham.core.model.AccountDeleteRequest
import solutions.maham.core.model.AccountDeletionStatus
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.AttachedFile
import solutions.maham.core.model.GuardDetails
import solutions.maham.core.model.Note
import solutions.maham.core.model.Permission
import solutions.maham.core.model.PersonRef
import solutions.maham.core.model.ProfileUpdateRequest
import solutions.maham.core.model.ProfileUpdateStatus
import solutions.maham.core.model.User
import solutions.maham.core.note.NoteDraft
import solutions.maham.core.note.NoteFileBody
import solutions.maham.core.note.NoteQuery
import solutions.maham.core.note.NoteRules
import solutions.maham.core.profileupdate.ProfileUpdateFilter
import solutions.maham.core.profileupdate.ProfileUpdateReasons
import solutions.maham.core.profileupdate.ProfileUpdateRights
import solutions.maham.core.profileupdate.RejectionReasonError
import solutions.maham.core.session.Access
import solutions.maham.core.task.LocalFile

/** The rules of feedback, account delete requests, profile update requests, notes and the own profile. */
class ProfileContentRulesTest {

    private fun access(type: AccountType, vararg permissions: Permission) = Access(type, permissions.map { it.key }.toSet())

    // Feedback

    @Test
    fun `Kuwait is found by its English name in the server's country list, or nothing is preset`() {
        val kuwait = Nationality("c-1", " kuwait ", "Kuwaiti")
        assertEquals(kuwait, listOf(Nationality("c-2", "Oman", "Omani"), kuwait).homeCountry())
        assertNull(listOf(Nationality("c-2", "Oman", "Omani")).homeCountry())
        assertNull("a country without an id cannot be chosen", listOf(Nationality(null, "Kuwait", "Kuwaiti")).homeCountry())
    }

    @Test
    fun `a country is found by its name in any letter case, and an empty name finds none`() {
        val oman = Nationality("c-2", "Oman", "Omani")
        assertEquals(oman, listOf(Nationality("c-1", "Kuwait", "Kuwaiti"), oman).named(" OMAN"))
        assertNull(listOf(oman).named("Qatar"))
        assertNull(listOf(Nationality("c-9", "", "")).named(""))
    }

    @Test
    fun feedbackNeedsATopicARatingAndAFewWords() {
        assertFalse(FeedbackDraft().isValid)
        assertFalse(FeedbackDraft(FeedbackTopic.BUG, FeedbackRating.SAD, "   ").isValid)
        assertFalse(FeedbackDraft(FeedbackTopic.BUG, null, "Crash").isValid)
        assertFalse(FeedbackDraft(FeedbackTopic.BUG, FeedbackRating.SAD, "x".repeat(301)).isValid)
        val draft = FeedbackDraft(FeedbackTopic.BUG, FeedbackRating.HAPPY, "  Crash on start  ")
        assertTrue(draft.isValid)
        val request = draft.request(LocalDate.of(2026, 12, 2))
        assertEquals(4, request.rating)
        assertEquals(3, request.topic)
        assertEquals("Crash on start", request.description)
        assertEquals("2026-12-02", request.date)
    }

    // Account delete requests

    private val employeeRequest = AccountDeleteRequest(id = "r-1", requesterUserType = 5, companyStatus = 1, siteStatus = 1)

    @Test
    fun theCompanyActsWhileItsStepWaits() {
        val rules = AccountDeletionRules(access(AccountType.COMPANY), requesterType = 5)
        assertTrue(rules.canAct(employeeRequest))
        assertFalse(rules.canAct(employeeRequest.copy(companyStatus = AccountDeletionStatus.APPROVED.value)))
        assertTrue(rules.canAct(employeeRequest.copy(requesterUserType = AccountType.COMPANY_ROLE.value)))
    }

    @Test
    fun aRoleActsOnEmployeesSitesAndSupervisorsWithItsKey() {
        val rules = AccountDeletionRules(access(AccountType.COMPANY_ROLE, Permission.ACCOUNT_DELETE_REQUEST_LIST, Permission.ACCOUNT_DELETE_REQUEST_APPROVE_REJECT), null)
        assertTrue(rules.canView)
        assertTrue(rules.canAct(employeeRequest))
        assertTrue(rules.canAct(employeeRequest.copy(requesterUserType = null)))
        assertFalse(rules.canAct(employeeRequest.copy(requesterUserType = AccountType.COMPANY_ROLE.value)))
        val withoutKey = AccountDeletionRules(access(AccountType.COMPANY_ROLE, Permission.ACCOUNT_DELETE_REQUEST_LIST), null)
        assertFalse(withoutKey.canAct(employeeRequest))
        assertFalse(AccountDeletionRules(access(AccountType.COMPANY_ROLE), null).canView)
    }

    @Test
    fun aSiteSupervisorActsOnEmployeesWhileTheSiteStepWaits() {
        val rules = AccountDeletionRules(access(AccountType.SITE_SUPERVISOR), null)
        assertTrue(rules.canAct(employeeRequest))
        assertFalse(rules.canAct(employeeRequest.copy(siteStatus = AccountDeletionStatus.APPROVED.value)))
        assertFalse(rules.canAct(employeeRequest.copy(requesterUserType = AccountType.SITE_MANAGEMENT.value)))
        assertFalse(AccountDeletionRules(access(AccountType.GUARD), null).canAct(employeeRequest))
    }

    @Test
    fun theSiteAndItsStepShowForWhoAsked() {
        val all = AccountDeletionRules(access(AccountType.COMPANY), null)
        assertTrue(all.showsSiteStatus(AccountDeleteRequest(requesterUserType = null)))
        assertFalse(all.showsSiteStatus(AccountDeleteRequest(requesterUserType = 6)))
        assertFalse(all.showsSite(AccountDeleteRequest(requesterUserType = 8)))
        assertTrue(all.showsSite(AccountDeleteRequest(requesterUserType = 6)))
        // The list's own type wins over the request's.
        assertFalse(AccountDeletionRules(access(AccountType.COMPANY), 8).showsSite(AccountDeleteRequest(requesterUserType = 5)))
    }

    @Test
    fun reasonsAreTrimmedAndEmptyOnesLeftOut() {
        val request = AccountDeleteRequest(accountDeleteReason = " Leaving ", siteRejectReason = "  ", companyRejectReason = "Owes assets")
        assertEquals(
            listOf(
                AccountDeletionReason(AccountDeletionReasonKind.REQUESTED, "Leaving"),
                AccountDeletionReason(AccountDeletionReasonKind.COMPANY_REJECTED, "Owes assets"),
            ),
            AccountDeletionRules.reasonsOf(request),
        )
    }

    @Test
    fun anUnknownDeletionStepReadsAsPending() {
        assertNull(AccountDeletionStatus.of(null))
        assertEquals(AccountDeletionStatus.PENDING, AccountDeletionStatus.of(4))
        assertEquals(AccountDeletionStatus.REJECTED, AccountDeletionStatus.of(3))
    }

    // Profile update requests

    @Test
    fun theCompanySideActsWhileItsStepWaitsAndARoleNeedsItsKeys() {
        val company = ProfileUpdateRights.of(access(AccountType.COMPANY))
        assertTrue(company.canAct(ProfileUpdateRequest(companyStatus = 0)))
        assertTrue(company.canAct(ProfileUpdateRequest(companyStatus = null)))
        assertFalse(company.canAct(ProfileUpdateRequest(companyStatus = 1)))
        assertTrue(company.filtersBySite)

        val viewer = ProfileUpdateRights.of(access(AccountType.COMPANY_ROLE, Permission.PROFILE_UPDATE_REQUEST_LIST))
        assertTrue(viewer.canView)
        assertFalse(viewer.canAct(ProfileUpdateRequest(companyStatus = 0)))
        assertFalse(ProfileUpdateRights.of(access(AccountType.COMPANY_ROLE)).canView)
    }

    @Test
    fun aSiteSupervisorActsWhileTheSiteStepWaits() {
        val supervisor = ProfileUpdateRights.of(access(AccountType.SITE_SUPERVISOR))
        assertTrue(supervisor.canAct(ProfileUpdateRequest(siteStatus = 0, companyStatus = 0)))
        assertFalse(supervisor.canAct(ProfileUpdateRequest(siteStatus = 1, companyStatus = 0)))
        assertFalse(supervisor.filtersBySite)
        assertFalse(ProfileUpdateRights.of(access(AccountType.GUARD)).canAct(ProfileUpdateRequest(siteStatus = 0)))
    }

    @Test
    fun theStepsReadUnknownValuesAsTheFlutterAppDoes() {
        assertEquals(ProfileUpdateStatus.PENDING, ProfileUpdateStatus.ofCompany(3))
        assertEquals(ProfileUpdateStatus.ESCALATED, ProfileUpdateStatus.ofSite(3))
        assertEquals(ProfileUpdateStatus.APPROVED, ProfileUpdateStatus.ofSite(7))
        assertNull(ProfileUpdateStatus.ofSite(null))
    }

    @Test
    fun aRejectionNeedsTenCharacters() {
        assertEquals(RejectionReasonError.REQUIRED, ProfileUpdateReasons.check("   "))
        assertEquals(RejectionReasonError.TOO_SHORT, ProfileUpdateReasons.check(" too short "))
        assertNull(ProfileUpdateReasons.check("Photo is unclear"))
    }

    @Test
    fun theFilterCountsAsAppliedWithAnyChoiceAndOffersFiveYears() {
        assertFalse(ProfileUpdateFilter().isApplied)
        assertTrue(ProfileUpdateFilter(toDate = LocalDate.of(2026, 1, 1)).isApplied)
        assertEquals(LocalDate.of(2021, 1, 1), ProfileUpdateFilter.earliestDay(LocalDate.of(2026, 12, 2)))
    }

    // Notes

    @Test
    fun theTabsFollowTheAccountType() {
        val company = listOf(AccountType.COMPANY, AccountType.SITE_MANAGEMENT, AccountType.SITE_SUPERVISOR, AccountType.GUARD)
        assertEquals(company, NoteRules(access(AccountType.COMPANY), "u-1").tabs)
        assertEquals(company, NoteRules(access(AccountType.COMPANY_ROLE, Permission.EMPLOYEE_LIST_NOTES), "u-1").tabs)
        assertEquals(listOf(AccountType.SITE_SUPERVISOR, AccountType.GUARD), NoteRules(access(AccountType.SITE_SUPERVISOR), "u-1").tabs)
        assertEquals(listOf(AccountType.GUARD), NoteRules(access(AccountType.GUARD), "u-1").tabs)
        assertEquals(
            listOf(AccountType.SITE_MANAGEMENT, AccountType.SITE_SUPERVISOR, AccountType.GUARD),
            NoteRules(access(AccountType.COMPANY), "u-1", siteId = "s-1").tabs,
        )
        assertFalse(NoteRules(access(AccountType.COMPANY_ROLE, Permission.ADD_NOTES), "u-1").canView)
    }

    @Test
    fun aTabAsksForTheNotesOfItsWritersAndTheSite() {
        assertEquals(NoteQuery(userType = 8, siteId = null, search = "gate"), NoteRules(access(AccountType.COMPANY), "u-1").query(AccountType.SITE_SUPERVISOR, "gate"))
        assertEquals(NoteQuery(userType = 5, siteId = "s-1"), NoteRules(access(AccountType.COMPANY), "u-1", "s-1").query(AccountType.GUARD, null))
    }

    @Test
    fun whoMayWriteChangeAndBeInvited() {
        val company = NoteRules(access(AccountType.COMPANY), "u-1")
        assertTrue(company.canAdd(AccountType.COMPANY))
        assertFalse(company.canAdd(AccountType.GUARD))
        assertTrue(company.invitesToAdd(AccountType.COMPANY))
        assertFalse(NoteRules(access(AccountType.COMPANY_ROLE, Permission.EMPLOYEE_LIST_NOTES), "u-2").canAdd(AccountType.COMPANY))
        assertTrue(NoteRules(access(AccountType.SITE_SUPERVISOR), "u-3").canAdd(AccountType.SITE_SUPERVISOR))
        val guard = NoteRules(access(AccountType.GUARD), "u-4")
        assertTrue(guard.canAdd(AccountType.GUARD))
        assertFalse(guard.invitesToAdd(AccountType.GUARD))
        assertTrue(company.canChange(Note(createdBy = PersonRef(id = "u-1"))))
        assertTrue(company.canChange(Note(userId = PersonRef(id = "u-1"))))
        assertFalse(company.canChange(Note(createdBy = PersonRef(id = "u-9"))))
        assertFalse(NoteRules(access(AccountType.COMPANY), null).canChange(Note()))
    }

    @Test
    fun theSiteAndTheEmployeeShowWhereTheyAddSomething() {
        val company = NoteRules(access(AccountType.COMPANY), "u-1")
        val note = Note(siteName = "North Gate", guardName = "Omar", createdBy = PersonRef(name = "Sara"))
        assertTrue(company.showsSite(note, AccountType.SITE_SUPERVISOR))
        assertFalse(company.showsSite(note, AccountType.GUARD))
        assertFalse(NoteRules(access(AccountType.SITE_SUPERVISOR), "u-1").showsSite(note, AccountType.SITE_SUPERVISOR))
        assertFalse(company.showsSite(note.copy(createdBy = PersonRef(name = "North Gate")), AccountType.SITE_MANAGEMENT))
        assertTrue(company.showsEmployee(note, AccountType.GUARD))
        assertFalse(NoteRules(access(AccountType.GUARD), "u-1").showsEmployee(note, AccountType.GUARD))
        assertFalse(company.showsEmployee(note.copy(guardName = "Sara"), AccountType.GUARD))
    }

    @Test
    fun aNoteNeedsATitleAndADescriptionAndKeepsItsDay() {
        assertFalse(NoteDraft(title = " ", description = "x").isValid)
        assertFalse(NoteDraft(title = "x", description = "").isValid)
        val now = Instant.parse("2026-12-02T08:00:00Z")
        val newNote = NoteDraft(title = "  Gate  ", description = " Locked ", newFiles = listOf(LocalFile("/c/a.pdf", "a.pdf", "application/pdf", 5)))
        val request = newNote.request(now, listOf(NoteFileBody.uploaded("document/a.pdf", newNote.newFiles.single())))
        assertNull(request.noteId)
        assertEquals("Gate", request.title)
        assertEquals("Locked", request.description)
        assertEquals("2026-12-02T08:00:00Z", request.date)
        assertEquals(listOf(NoteFileBody("document/a.pdf", "document/a.pdf", "a.pdf", 5, "document")), request.documents)

        val stored = Note(
            id = "n-1",
            title = "Gate",
            description = "Locked",
            date = Instant.parse("2026-11-30T21:00:00Z"),
            documents = listOf(AttachedFile(name = "b.png", fileUrl = "document/b.png", fileType = "document", fileSize = 7, thumbnail = "t.png")),
        )
        val edited = NoteDraft.of(stored).request(now, emptyList())
        assertEquals("n-1", edited.noteId)
        assertEquals("2026-11-30T21:00:00Z", edited.date)
        assertEquals(listOf(NoteFileBody("document/b.png", "document/b.png", "b.png", 7, "document", "t.png")), edited.documents)
    }

    // The own profile

    @Test
    fun aStoredNumberIsReadWithOrWithoutItsSpace() {
        assertEquals(ProfilePhone(Countries.byDialCode("965")!!, "51234567"), ProfilePhone.parse("+965 51234567"))
        assertEquals(ProfilePhone(Countries.byDialCode("965")!!, "51234567"), ProfilePhone.parse("+96551234567"))
        assertEquals(ProfilePhone(), ProfilePhone.parse(null))
        assertEquals("+965 51234567", ProfilePhone(Countries.byDialCode("965")!!, " 51234567 ").formatted)
        assertEquals("", ProfilePhone().formatted)
    }

    private val today = LocalDate.of(2026, 12, 2)

    @Test
    fun theLiveChecksKeepSaveOff() {
        val fields = ProfileFields(name = "A", email = "not-an-email", mobile = ProfilePhone(Countries.default, "123"), civilId = "123")
        assertEquals(
            mapOf(
                ProfileField.NAME to ProfileFieldError.NAME_TOO_SHORT,
                ProfileField.EMAIL to ProfileFieldError.EMAIL_INVALID,
                ProfileField.MOBILE to ProfileFieldError.MOBILE_INVALID,
                ProfileField.CIVIL_ID to ProfileFieldError.CIVIL_ID_FORMAT,
                ProfileField.CIVIL_ID_EXPIRY to ProfileFieldError.CIVIL_ID_EXPIRY_REQUIRED,
            ),
            ProfileRules.liveErrors(fields, ProfileFormKind.EMPLOYEE, today),
        )
        // The account form has no identity documents.
        assertEquals(setOf(ProfileField.NAME, ProfileField.EMAIL, ProfileField.MOBILE), ProfileRules.liveErrors(fields, ProfileFormKind.ACCOUNT, today).keys)
        assertTrue(ProfileRules.liveErrors(ProfileFields(name = "Omar Hassan", email = "omar@example.org"), ProfileFormKind.EMPLOYEE, today).isEmpty())
        assertEquals(ProfileFieldError.NAME_LETTERS_ONLY, ProfileRules.nameError("Omar 2"))
        assertEquals(ProfileFieldError.EMAIL_TOO_LONG, ProfileRules.emailError("a".repeat(95) + "@x.com"))
    }

    @Test
    fun saveAlsoChecksTheOtherFields() {
        val fields = ProfileFields(
            dateOfBirth = today.plusDays(1),
            height = "180.555",
            weight = "501",
            qualification = "B",
            experience = "61",
            civilIdExpiry = today.minusDays(1),
            passportNumber = "AB12",
            passportExpiry = today.minusDays(3),
            drivingLicence = "AB_12",
        )
        assertEquals(
            mapOf(
                ProfileField.PASSPORT_NUMBER to ProfileFieldError.PASSPORT_TOO_SHORT,
                ProfileField.PASSPORT_EXPIRY to ProfileFieldError.DATE_IN_PAST,
                ProfileField.DRIVING_LICENCE to ProfileFieldError.DRIVING_LICENCE_FORMAT,
                ProfileField.DRIVING_LICENCE_EXPIRY to ProfileFieldError.DRIVING_LICENCE_EXPIRY_REQUIRED,
                ProfileField.DATE_OF_BIRTH to ProfileFieldError.DATE_OF_BIRTH_IN_FUTURE,
                ProfileField.HEIGHT to ProfileFieldError.HEIGHT_FORMAT,
                ProfileField.WEIGHT to ProfileFieldError.WEIGHT_FORMAT,
                ProfileField.QUALIFICATION to ProfileFieldError.QUALIFICATION_LENGTH,
                ProfileField.EXPERIENCE to ProfileFieldError.EXPERIENCE_RANGE,
                ProfileField.CIVIL_ID_EXPIRY to ProfileFieldError.DATE_IN_PAST,
            ),
            ProfileRules.saveErrors(fields, ProfileFormKind.EMPLOYEE, today),
        )
        assertTrue(ProfileRules.saveErrors(ProfileFields(height = "175.5", weight = "80", experience = "5"), ProfileFormKind.EMPLOYEE, today).isEmpty())
    }

    private val employee = User(
        id = "g-1",
        name = "Omar",
        email = "omar@example.com",
        mobile = "+965 51234567",
        accountType = AccountType.GUARD,
        guardDetails = GuardDetails(
            gender = "male",
            dateOfBirth = Instant.parse("1990-05-01T00:00:00Z"),
            height = "175",
            nationality = "c-1",
            experience = 3,
            civilId = "123456789012",
            civilIdExpiryDate = Instant.parse("2027-01-31T00:00:00Z"),
        ),
    )

    @Test
    fun anEmployeeSendsOnlyWhatChanged() {
        val untouched = ProfileFields.of(employee)
        assertEquals(Gender.MALE, untouched.gender)
        assertEquals(LocalDate.of(1990, 5, 1), untouched.dateOfBirth)
        assertTrue(ProfileRequests.employeeChanges(untouched, employee, picturePath = null).isEmpty)

        val changed = untouched.copy(name = "Omar Hassan", experience = "5", nationalityId = "c-2", civilId = "210987654321", passportNumber = "")
        assertEquals(
            ProfileChangeRequestBody(
                profileImage = "profile/new.jpg",
                name = "Omar Hassan",
                nationalityId = "c-2",
                experience = 5,
                civilId = "210987654321",
                // The expiry goes along with a changed civil ID.
                civilIdExpiryDate = "2027-01-31",
            ),
            ProfileRequests.employeeChanges(changed, employee, picturePath = "profile/new.jpg"),
        )
        val newNumber = untouched.copy(mobile = ProfilePhone(Countries.byDialCode("965")!!, "59999999"), gender = Gender.FEMALE)
        assertEquals(ProfileChangeRequestBody(mobile = "+965 59999999", gender = "female"), ProfileRequests.employeeChanges(newNumber, employee, null))
    }

    @Test
    fun anAccountSendsItsNameAndOnlyProvedCredentials() {
        val fields = ProfileFields(name = "Sara", gender = Gender.MALE, dateOfBirth = LocalDate.of(1990, 1, 1))
        assertEquals(AccountProfileBody(name = "Sara"), ProfileRequests.accountProfile(fields, null, null, null))
        assertEquals(
            AccountProfileBody(profileImage = "profile/p.jpg", name = "Sara", email = "new@example.com", mobile = "+965 51111111", emailToken = "t-e", mobileToken = "t-m"),
            ProfileRequests.accountProfile(
                fields,
                "profile/p.jpg",
                VerifiedCredential(CredentialKind.EMAIL, "t-e", "new@example.com"),
                VerifiedCredential(CredentialKind.MOBILE, "t-m", "+965 51111111"),
            ),
        )
    }

    @Test
    fun aNewValueIsAcceptedAsTheFlutterScreenChecksIt() {
        assertTrue(CredentialKind.EMAIL.accepts("a@b"))
        assertFalse(CredentialKind.EMAIL.accepts("ab.com"))
        assertTrue(CredentialKind.MOBILE.accepts("5123456"))
        assertFalse(CredentialKind.MOBILE.accepts("512345"))
        assertEquals(ProfileFormKind.ACCOUNT, ProfileFormKind.of(AccountType.SITE_SUPERVISOR))
        assertEquals(ProfileFormKind.EMPLOYEE, ProfileFormKind.of(AccountType.GUARD))
    }

    @Test
    fun theNationalityPickerListsEachNameOnce() {
        val list = listOf(Nationality("c-2", "India", "Indian"), Nationality("c-1", "Kuwait", "Kuwaiti"), Nationality("c-3", "Other", "Indian"))
        assertEquals(listOf("Indian", "Kuwaiti"), list.pickerNames())
        assertEquals("c-2", list.idOf("indian"))
        assertEquals("Kuwaiti", list.nameOf("c-1"))
        assertNull(list.nameOf("c-9"))
    }
}
