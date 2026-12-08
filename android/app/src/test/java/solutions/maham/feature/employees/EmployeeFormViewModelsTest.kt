package solutions.maham.feature.employees

import androidx.compose.runtime.snapshots.Snapshot
import java.io.IOException
import java.time.LocalDate
import kotlin.time.Instant
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.employee.Employee
import solutions.maham.core.employee.EmployeeAddressKind
import solutions.maham.core.employee.EmployeeBalanceLine
import solutions.maham.core.employee.EmployeeChanges
import solutions.maham.core.employee.EmployeeChoice
import solutions.maham.core.employee.EmployeeDetailValue
import solutions.maham.core.employee.EmployeeFieldError
import solutions.maham.core.employee.EmployeeFormDefaults
import solutions.maham.core.employee.EmployeeFormField
import solutions.maham.core.employee.EmployeePrerequisite
import solutions.maham.core.employee.EmployeeSite
import solutions.maham.core.employee.EmployeeType
import solutions.maham.core.employee.LeaveBalanceOverride
import solutions.maham.core.employee.LeavePolicyChangeCheck
import solutions.maham.core.employee.LeavePolicyChangePreview
import solutions.maham.core.employee.LeavePolicyNewBalance
import solutions.maham.core.employee.LeavePolicyOption
import solutions.maham.core.employee.PlaceOption
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Address
import solutions.maham.core.model.AttachedFile
import solutions.maham.core.model.FileBody
import solutions.maham.core.model.GuardDetails
import solutions.maham.core.model.LeaveAssignment
import solutions.maham.core.model.LeaveBalance
import solutions.maham.core.model.LeaveBalances
import solutions.maham.core.model.Permission
import solutions.maham.core.model.SiteOption
import solutions.maham.core.model.User
import solutions.maham.core.profile.Gender
import solutions.maham.core.profile.Nationality
import solutions.maham.core.profile.ProfileFieldError
import solutions.maham.core.task.LocalFile
import solutions.maham.designsystem.message.AppMessage
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.httpFailure
import solutions.maham.feature.auth.record
import solutions.maham.feature.auth.type
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.testing.FakeFaceDetector
import solutions.maham.testing.ScriptedEmployeeRepository
import solutions.maham.testing.ScriptedLeaveRepository
import solutions.maham.testing.ScriptedProfileRepository
import solutions.maham.testing.ScriptedUploadRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.kuwaitDay
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls
import solutions.maham.testing.testUser

private val company: User = testUser(AccountType.COMPANY).copy(attendanceTimezone = "Asia/Kuwait")

private val kuwait = Nationality("c-1", "Kuwait", "Kuwaiti")
private val guardType = EmployeeType(id = "t-1", title = "Guard", isActive = 1)
private val gate = EmployeeSite(id = "s-1", name = "Gate", isActive = 1)
private val tower = EmployeeSite(id = "s-2", name = "Tower", isActive = 1)
private val standard = LeavePolicyOption("lp-1", "Standard")
private val senior = LeavePolicyOption("lp-2", "Senior")

private val stored = Employee(
    id = "g-1",
    name = "Omar Ali",
    email = "omar@example.com",
    mobile = "+965 55512345",
    address = Address(fullAddress = "Block 1", country = "Kuwait", state = "Hawalli", city = "Salmiya"),
    countryId = "c-1",
    stateId = "st-1",
    cityId = "ci-1",
    employeeType = EmployeeType(id = "t-1", title = "Guard"),
    details = GuardDetails(
        siteManagementId = "s-1",
        guardNumber = "E-7",
        gender = "male",
        dateOfBirth = kuwaitDay(LocalDate.of(1990, 5, 1)),
        joinDate = kuwaitDay(LocalDate.of(2025, 1, 4)),
        height = "180",
        nationality = "c-1",
        civilId = "123456789012",
        civilIdExpiryDate = kuwaitDay(LocalDate.of(2024, 1, 1)),
        leavePolicyId = "lp-1",
        weekOffDays = listOf(5),
    ),
    documents = listOf(AttachedFile(id = "d-1", name = "contract.pdf", fileUrl = "document/contract.pdf")),
)

@OptIn(ExperimentalCoroutinesApi::class)
class EmployeeFormViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedEmployeeRepository().apply {
        typeRows = listOf(guardType, EmployeeType(id = "t-9", title = "Old", isActive = 2))
        sites = { listOf(gate, tower) }
        policies = listOf(standard, senior)
        states = { listOf(PlaceOption("st-1", "Hawalli")) }
        cities = { listOf(PlaceOption("ci-1", "Salmiya")) }
        details = { stored }
    }
    private val profiles = ScriptedProfileRepository().apply { nationalities = listOf(kuwait) }
    private val uploads = ScriptedUploadRepository()
    private val faces = FakeFaceDetector()
    private val changes = EmployeeChanges()
    private val messenger = AppMessenger()
    private val time = TestTime(Instant.parse("2026-12-07T08:00:00Z"))

    private suspend fun viewModel(employeeId: String? = null, user: User = company, vararg permissions: Permission) =
        EmployeeFormViewModel(
            employeeId,
            server,
            profiles,
            uploads,
            faces,
            changes,
            signedInSession(user, *permissions),
            messenger,
            testMediaUrls,
            time,
        ).also {
            // A change fills the fields from the record; outside a running UI nothing sends that on.
            Snapshot.sendApplyNotifications()
        }

    private fun EmployeeFormViewModel.pickDate(field: EmployeeDateField, date: LocalDate) {
        openDatePicker(field)
        chooseDate(date)
    }

    private fun EmployeeFormViewModel.fillNewEmployee() {
        input(EmployeeFormField.NAME).type("Omar Ali")
        input(EmployeeFormField.EMAIL).type("omar@example.com")
        input(EmployeeFormField.PASSWORD).type("Secret#12")
        chooseType(guardType)
        chooseGender(Gender.MALE)
        pickDate(EmployeeDateField.BIRTH, LocalDate.of(1990, 5, 1))
        pickDate(EmployeeDateField.JOIN, LocalDate.of(2026, 12, 1))
        input(EmployeeFormField.ADDRESS).type("Block 1")
        chooseCountry(EmployeeAddressKind.PERMANENT, kuwait)
        chooseState(EmployeeAddressKind.PERMANENT, "st-1")
        chooseCity(EmployeeAddressKind.PERMANENT, "ci-1")
        setSameAsPermanent(true)
        chooseNationality("Kuwaiti")
        input(EmployeeFormField.CIVIL_ID).type("123456789012")
        pickDate(EmployeeDateField.CIVIL_ID_EXPIRY, LocalDate.of(2030, 1, 1))
        chooseSite(gate)
        chooseLeavePolicy(standard)
    }

    // A new employee

    @Test
    fun `a new employee's form reads its lists, and saves once every rule passes`() = runTest {
        server.defaults = { EmployeeFormDefaults(assetReturnEnabled = true) }
        val viewModel = viewModel()
        val shown = record(messenger)

        assertTrue(viewModel.state.value.canUse && viewModel.state.value.isLoaded)
        // Kuwait is preset as the permanent address's country, so its states are read once.
        assertEquals(listOf("allTypes(1)", "sites", "leavePolicies", "formDefaults", "states(c-1)"), server.calls)
        assertEquals("c-1", viewModel.state.value.values.permanent.countryId)
        assertEquals(LocalDate.of(2026, 12, 7), viewModel.state.value.values.joinDate)
        assertEquals(listOf(guardType), viewModel.state.value.typeChoices)
        assertEquals(listOf("Kuwaiti"), viewModel.state.value.nationalityNames)
        assertTrue("the company's setting starts the switch", viewModel.state.value.values.assetReturnEnabled)
        assertTrue(viewModel.state.value.prerequisites.isEmpty())
        assertFalse(viewModel.state.value.canSave)

        viewModel.fillNewEmployee()

        assertEquals("Salmiya", viewModel.state.value.values.permanent.cityName)
        assertTrue(viewModel.state.value.errors.isEmpty())
        assertTrue(viewModel.state.value.canSave)
        viewModel.save()

        val draft = server.created.single()
        assertEquals("Omar Ali", draft.name)
        assertEquals("Secret#12", draft.password)
        assertNull("an empty employee number is not sent", draft.employeeNumber)
        assertEquals("t-1", draft.employeeTypeId)
        assertEquals(LocalDate.of(1990, 5, 1), draft.dateOfBirth)
        assertEquals("st-1", draft.stateId)
        assertEquals("ci-1", draft.cityId)
        assertEquals("Block 1", draft.presentAddress.fullAddress)
        assertEquals("c-1", draft.nationalityId)
        assertEquals("s-1", draft.siteId)
        assertEquals("lp-1", draft.leavePolicyId)
        assertTrue(draft.assetReturnEnabled)
        assertEquals(EmployeeFormEvent.Saved, viewModel.events.first())
        assertEquals(listOf(AppMessage(uiText(R.string.employee_created_successfully), MessageKind.SUCCESS)), shown)
        assertEquals(1, changes.version.value)
    }

    @Test
    fun `a field shows its message once the user changed it`() = runTest {
        val viewModel = viewModel()

        assertTrue(viewModel.state.value.errors.isEmpty())
        viewModel.input(EmployeeFormField.NAME).type("O")
        viewModel.input(EmployeeFormField.HEIGHT).type("301")
        viewModel.input(EmployeeFormField.NOTES).type("x")
        viewModel.input(EmployeeFormField.EMPLOYEE_NUMBER).type("E 7")

        assertEquals(
            mapOf(
                EmployeeFormField.NAME to EmployeeFieldError.Profile(ProfileFieldError.NAME_TOO_SHORT),
                EmployeeFormField.HEIGHT to EmployeeFieldError.Profile(ProfileFieldError.HEIGHT_FORMAT),
                EmployeeFormField.NOTES to EmployeeFieldError.MinLength(2),
                EmployeeFormField.EMPLOYEE_NUMBER to EmployeeFieldError.EmployeeNumberFormat,
            ),
            viewModel.state.value.errors,
        )

        viewModel.pickDate(EmployeeDateField.CIVIL_ID_EXPIRY, LocalDate.of(2030, 1, 1))
        viewModel.clearDate(EmployeeDateField.CIVIL_ID_EXPIRY)
        assertFalse("an expiry without its number asks for nothing", EmployeeFormField.CIVIL_ID_EXPIRY in viewModel.state.value.errors)
        viewModel.input(EmployeeFormField.CIVIL_ID).type("123456789012")
        assertEquals(
            EmployeeFieldError.Profile(ProfileFieldError.CIVIL_ID_EXPIRY_REQUIRED),
            viewModel.state.value.errors[EmployeeFormField.CIVIL_ID_EXPIRY],
        )
    }

    @Test
    fun `a wrong field under Optional keeps the fold open, and an empty one does not`() = runTest {
        val viewModel = viewModel()
        viewModel.showAllErrors()
        assertFalse("empty optional fields ask for nothing", viewModel.state.value.hasOptionalError)

        viewModel.input(EmployeeFormField.HEIGHT).type("301")

        assertTrue(viewModel.state.value.hasOptionalError)
    }

    @Test
    fun `a tap on the unfinished form shows every field's and picker's message and saves nothing`() = runTest {
        val viewModel = viewModel()
        assertTrue(viewModel.state.value.canAskForMissing)
        assertTrue("nothing is asked for before the tap", viewModel.state.value.missingChoices.isEmpty())

        viewModel.showAllErrors()

        val state = viewModel.state.value
        assertEquals(EmployeeFieldError.Required, state.errors[EmployeeFormField.NAME])
        assertEquals(EmployeeFieldError.Required, state.errors[EmployeeFormField.ADDRESS])
        assertTrue(EmployeeFormField.PASSWORD in state.errors)
        assertEquals(
            "the only type and the preset join date and country are not asked for",
            setOf(EmployeeChoice.GENDER, EmployeeChoice.BIRTH_DATE, EmployeeChoice.NATIONALITY, EmployeeChoice.SITE, EmployeeChoice.LEAVE_POLICY, EmployeeChoice.STATE),
            state.missingChoices,
        )
        viewModel.chooseGender(Gender.MALE)
        assertFalse("a choice made stops asking", viewModel.state.value.missing(EmployeeChoice.GENDER))
        viewModel.save()
        assertTrue(server.created.isEmpty())
    }

    @Test
    fun `a new employee takes the only type, active site and leave policy by themselves`() = runTest {
        server.sites = { listOf(gate, tower.copy(isActive = 2)) }
        server.policies = listOf(standard)
        val viewModel = viewModel()

        val state = viewModel.state.value
        assertEquals("t-1", state.values.employeeTypeId)
        assertEquals("Guard", state.typeTitle)
        assertEquals("s-1", state.values.siteId)
        assertEquals("lp-1", state.values.leavePolicyId)
        assertTrue(state.hasOnlyType && state.hasOnlySite && state.hasOnlyPolicy)
    }

    @Test
    fun `two active sites or two policies are left to choose`() = runTest {
        val viewModel = viewModel()

        val state = viewModel.state.value
        assertNull(state.values.siteId)
        assertNull(state.values.leavePolicyId)
        assertFalse(state.hasOnlySite || state.hasOnlyPolicy)
        viewModel.chooseSite(tower)
        assertFalse("a choice among two stays changeable", viewModel.state.value.hasOnlySite)
    }

    @Test
    fun `a change keeps the employee's own choices, and no policy change is started by itself`() = runTest {
        server.policies = listOf(senior)
        val viewModel = viewModel("g-1")

        assertEquals("lp-1", viewModel.state.value.values.leavePolicyId)
        assertFalse(viewModel.state.value.hasOnlyPolicy)
        assertNull(viewModel.state.value.policyChange)
        assertTrue(server.calls.none { it.startsWith("leavePolicyChangeCheck") })
    }

    @Test
    fun `the form cannot be saved while the company lacks a type, a policy or an active site`() = runTest {
        server.typeRows = emptyList()
        server.policies = emptyList()
        server.sites = { listOf(gate.copy(isActive = 2)) }
        val viewModel = viewModel()

        assertEquals(
            listOf(EmployeePrerequisite.ADD_EMPLOYEE_TYPE, EmployeePrerequisite.ADD_LEAVE_POLICY, EmployeePrerequisite.ADD_SITE),
            viewModel.state.value.prerequisites,
        )
        viewModel.chooseSite(gate.copy(isActive = 2))
        assertNull("an inactive site cannot be chosen", viewModel.state.value.values.siteId)
    }

    @Test
    fun `the lists that cannot be read keep the form from saving`() = runTest {
        server.sites = { throw httpFailure(500, "Server error") }
        val viewModel = viewModel()
        val shown = record(messenger)

        viewModel.fillNewEmployee()

        assertFalse(viewModel.state.value.optionsLoaded)
        assertFalse(viewModel.state.value.canSave)
        assertEquals(MessageKind.ERROR, shown.single().kind)
        server.sites = { listOf(gate) }
        viewModel.refresh()
        assertTrue(viewModel.state.value.optionsLoaded)
        assertTrue(viewModel.state.value.canSave)
    }

    @Test
    fun `at most five days off are chosen`() = runTest {
        val viewModel = viewModel()
        val shown = record(messenger)

        (0..4).forEach(viewModel::toggleWeekOff)
        viewModel.toggleWeekOff(5)

        assertEquals(setOf(0, 1, 2, 3, 4), viewModel.state.value.values.weekOffDays)
        assertEquals(listOf(AppMessage(uiText(R.string.week_off_days_max), MessageKind.ERROR)), shown)
        viewModel.toggleWeekOff(0)
        viewModel.toggleWeekOff(5)
        assertEquals(setOf(1, 2, 3, 4, 5), viewModel.state.value.values.weekOffDays)
    }

    @Test
    fun `the present address follows the permanent one while the switch is on, and keeps a copy once off`() = runTest {
        val viewModel = viewModel()
        viewModel.input(EmployeeFormField.ADDRESS).type("Block 1")
        viewModel.chooseCountry(EmployeeAddressKind.PERMANENT, kuwait)

        viewModel.setSameAsPermanent(true)
        assertEquals("Kuwait", viewModel.state.value.address(EmployeeAddressKind.PRESENT).countryName)
        viewModel.chooseCountry(EmployeeAddressKind.PRESENT, Nationality("c-2", "Oman"))
        assertEquals("the present address is locked", "c-1", viewModel.state.value.address(EmployeeAddressKind.PRESENT).countryId)

        viewModel.setSameAsPermanent(false)
        assertEquals("Block 1", viewModel.presentLine.text.toString())
        assertEquals("Kuwait", viewModel.state.value.address(EmployeeAddressKind.PRESENT).countryName)
        viewModel.chooseCountry(EmployeeAddressKind.PRESENT, Nationality("c-2", "Oman"))
        assertEquals("Oman", viewModel.state.value.values.present.countryName)
        assertEquals("Kuwait", viewModel.state.value.values.permanent.countryName)
    }

    @Test
    fun `a picture needs a face, and is stored with the files when the form is saved`() = runTest {
        var keys = listOf("document/a.pdf", "profile/p.jpg")
        uploads.answer = { keys.first().also { keys = keys.drop(1) } }
        val viewModel = viewModel()
        val shown = record(messenger)
        val photo = LocalFile("/tmp/p.jpg", "p.jpg", "image/jpeg", 100)

        faces.hasFace = false
        viewModel.onPhotoPicked(photo)
        assertEquals(listOf(AppMessage(uiText(R.string.face_not_detected_please_upload_a_profile_with_your_face), MessageKind.ERROR)), shown)
        assertNull(viewModel.state.value.photoUrl)

        faces.hasFace = true
        viewModel.onPhotoPicked(photo)
        assertEquals("file:///tmp/p.jpg", viewModel.state.value.photoUrl)
        viewModel.onFilesPicked(listOf(LocalFile("/tmp/a.pdf", "a.pdf", "application/pdf", 2048)))
        assertEquals(1, viewModel.state.value.fileCount)

        viewModel.fillNewEmployee()
        viewModel.save()

        assertEquals(
            listOf(
                ScriptedUploadRepository.Upload("a.pdf", "application/pdf", "document"),
                ScriptedUploadRepository.Upload("p.jpg", "image/jpeg", "profile"),
            ),
            uploads.uploads,
        )
        val draft = server.created.single()
        assertEquals(listOf(FileBody.uploaded("document/a.pdf", "a.pdf", 2048, "document")), draft.newDocuments)
        assertEquals("profile/p.jpg", draft.profileImage)
    }

    @Test
    fun `a failed upload saves nothing`() = runTest {
        uploads.answer = { throw IOException("offline") }
        val viewModel = viewModel()
        val shown = record(messenger)
        viewModel.onFilesPicked(listOf(LocalFile("/tmp/a.pdf", "a.pdf", "application/pdf", 2048)))
        viewModel.fillNewEmployee()

        viewModel.save()

        assertTrue(server.created.isEmpty())
        assertEquals(
            listOf(AppMessage(uiText(R.string.something_went_wrong_in_uploading_document_please_try_again), MessageKind.ERROR)),
            shown,
        )
        assertFalse(viewModel.state.value.isSaving)
    }

    @Test
    fun `a role opens the add form with the add key only`() = runTest {
        val role = company.copy(accountType = AccountType.COMPANY_ROLE)
        assertTrue(viewModel(null, role, Permission.EMPLOYEE_ADD).state.value.canUse)

        server.calls.clear()
        val edit = viewModel("g-1", role, Permission.EMPLOYEE_ADD)
        assertFalse(edit.state.value.canUse)
        assertTrue("nothing is read without the right", server.calls.isEmpty())
        assertFalse(viewModel(user = testUser(AccountType.SITE_SUPERVISOR)).state.value.canUse)
    }

    // A change

    @Test
    fun `a change opens with the record, locks what Flutter locks, and closes at once when nothing changed`() = runTest {
        val viewModel = viewModel("g-1")
        val shown = record(messenger)

        val state = viewModel.state.value
        assertTrue(state.isEditing && state.isLoaded)
        assertEquals("Omar Ali", viewModel.input(EmployeeFormField.NAME).text.toString())
        assertEquals("55512345", viewModel.input(EmployeeFormField.MOBILE).text.toString())
        assertEquals("E-7", viewModel.input(EmployeeFormField.EMPLOYEE_NUMBER).text.toString())
        assertEquals(LocalDate.of(1990, 5, 1), state.values.dateOfBirth)
        assertEquals(listOf(PlaceOption("ci-1", "Salmiya")), state.values.permanent.cities)
        assertEquals("Kuwaiti", state.nationalityTitle)
        assertEquals("Gate", state.siteTitle)
        assertEquals("Standard", state.policyTitle)
        assertEquals("Guard", state.typeTitle)
        assertTrue(state.errors.isEmpty())
        assertTrue(state.locksPersonalDetails)
        assertFalse("the site of an employee with one is not changed here", state.showsSiteField)
        assertEquals(
            "a passed expiry stays choosable",
            LocalDate.of(2024, 1, 1)..LocalDate.of(2046, 12, 7),
            state.range(EmployeeDateField.CIVIL_ID_EXPIRY),
        )
        assertTrue("a passed expiry does not stop the save", state.canSave)

        viewModel.chooseGender(Gender.FEMALE)
        viewModel.openDatePicker(EmployeeDateField.JOIN)
        viewModel.chooseSite(tower)
        assertEquals(Gender.MALE, viewModel.state.value.values.gender)
        assertNull(viewModel.state.value.datePicker)
        assertEquals("s-1", viewModel.state.value.values.siteId)

        viewModel.save()

        assertTrue(server.updated.isEmpty())
        assertEquals(EmployeeFormEvent.Saved, viewModel.events.first())
        assertEquals(listOf(AppMessage(uiText(R.string.employee_updated_successfully), MessageKind.SUCCESS)), shown)
    }

    @Test
    fun `a change sends the number, no password, the removed files and nulls for a cleared document`() = runTest {
        val viewModel = viewModel("g-1")

        viewModel.input(EmployeeFormField.NAME).type("Omar Hassan")
        viewModel.input(EmployeeFormField.PASSPORT_NUMBER).type("AB12345")
        viewModel.pickDate(EmployeeDateField.PASSPORT_EXPIRY, LocalDate.of(2031, 1, 1))
        viewModel.input(EmployeeFormField.CIVIL_ID).type("")
        viewModel.removeStoredDocument(stored.documents.single())
        viewModel.input(EmployeeFormField.EMPLOYEE_NUMBER).type("")
        assertEquals(EmployeeFieldError.Required, viewModel.state.value.errors[EmployeeFormField.EMPLOYEE_NUMBER])
        assertFalse(viewModel.state.value.canSave)
        viewModel.input(EmployeeFormField.EMPLOYEE_NUMBER).type("E-7")
        viewModel.save()

        val update = server.updated.single()
        assertEquals("g-1", update.employeeId)
        assertEquals("Omar Hassan", update.draft.name)
        assertNull(update.draft.password)
        assertEquals("E-7", update.draft.employeeNumber)
        assertEquals(listOf("d-1"), update.draft.removedDocumentIds)
        val body = update.draft.body("g-1")
        assertEquals("null", body["civilId"].toString())
        assertEquals("\"AB12345\"", body["passportNumber"].toString())
        assertEquals(1, changes.version.value)
    }

    @Test
    fun `an employee without a site is given one`() = runTest {
        server.details = { stored.copy(details = stored.details?.copy(siteManagementId = null)) }
        val viewModel = viewModel("g-1")

        assertTrue(viewModel.state.value.showsSiteField)
        assertFalse(viewModel.state.value.canSave)
        viewModel.chooseSite(tower)
        viewModel.save()

        assertEquals("s-2", server.updated.single().draft.siteId)
    }

    @Test
    fun `a change on an inactive site waits for the site`() = runTest {
        server.sites = { listOf(gate.copy(isActive = 2), tower) }
        val viewModel = viewModel("g-1")

        assertEquals(listOf(EmployeePrerequisite.INACTIVE_SITE), viewModel.state.value.prerequisites)
        assertFalse(viewModel.state.value.canSave)
    }

    @Test
    fun `a refused leave policy change says so, and an allowed one is confirmed with the days`() = runTest {
        server.policyCheck = { LeavePolicyChangeCheck(canChange = false, reason = "PENDING_LEAVES") }
        server.preview = {
            LeavePolicyChangePreview(newBalances = listOf(LeavePolicyNewBalance(leaveCode = "AL", leaveName = "Annual", leaveType = 1, allocatedDays = 35.0)))
        }
        val viewModel = viewModel("g-1")
        val shown = record(messenger)

        viewModel.chooseLeavePolicy(senior)
        assertEquals(listOf(AppMessage(uiText(R.string.cannot_change_leave_policy), MessageKind.ERROR)), shown)
        assertNull(viewModel.state.value.policyChange)
        assertFalse(server.calls.any { it.startsWith("previewLeavePolicyChange") })

        server.policyCheck = { LeavePolicyChangeCheck(canChange = true) }
        viewModel.chooseLeavePolicy(senior)
        assertEquals("35", viewModel.policyDays.getValue("AL").text.toString())
        viewModel.policyDays.getValue("AL").type("400")
        assertFalse(viewModel.state.value.policyChange!!.isValid)
        viewModel.confirmPolicyChange()
        assertTrue(server.confirmations.isEmpty())

        viewModel.policyDays.getValue("AL").type("40")
        viewModel.confirmPolicyChange()

        assertEquals(
            ScriptedEmployeeRepository.PolicyConfirmation("g-1", "lp-2", listOf(LeaveBalanceOverride("AL", 40.0))),
            server.confirmations.single(),
        )
        assertEquals("lp-2", viewModel.state.value.values.leavePolicyId)
        assertNull(viewModel.state.value.policyChange)
        assertEquals(1, changes.version.value)
    }

    @Test
    fun `a change whose employee cannot be read shows the failure and retries`() = runTest {
        var fails = true
        server.details = { if (fails) throw httpFailure(500, "Server error") else stored }
        val viewModel = viewModel("g-1")

        assertTrue(viewModel.state.value.loadError != null)
        assertFalse(viewModel.state.value.isLoaded)

        fails = false
        viewModel.load()
        assertTrue(viewModel.state.value.isLoaded)
        assertNull(viewModel.state.value.loadError)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class EmployeeDetailsViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedEmployeeRepository().apply {
        details = { stored }
        sites = { listOf(gate) }
    }
    private val leaves = ScriptedLeaveRepository()
    private val changes = EmployeeChanges()
    private val messenger = AppMessenger()

    private suspend fun viewModel(user: User = company, vararg permissions: Permission) =
        EmployeeDetailsViewModel("g-1", server, leaves, changes, signedInSession(user, *permissions), messenger, testMediaUrls)

    @Test
    fun `the details show the record, with the site's name looked up by its id`() = runTest {
        val viewModel = viewModel()

        val state = viewModel.state.value
        assertEquals(stored, state.employee)
        assertEquals("Gate", state.siteName)
        assertEquals("Omar Ali", state.header?.name)
        assertEquals("E-7", state.header?.employeeNumber)
        assertEquals(LocalDate.of(1990, 5, 1), (state.sections.first().rows.first().value as? EmployeeDetailValue.Day)?.date)
        assertEquals(listOf("employee(g-1)", "sites"), server.calls)
    }

    @Test
    fun `a joined site needs no lookup, and a site list that cannot be read leaves the name out`() = runTest {
        server.details = { stored.copy(site = SiteOption(id = "s-1", name = "Main gate")) }
        assertEquals("Main gate", viewModel().state.value.siteName)
        assertFalse("sites" in server.calls)

        server.details = { stored }
        server.sites = { throw httpFailure(500) }
        val failed = viewModel()
        assertNull(failed.state.value.siteName)
        assertNull(failed.state.value.error)
    }

    @Test
    fun `a change made elsewhere reads the record again, and a later failure keeps it on screen`() = runTest {
        val viewModel = viewModel()
        val shown = record(messenger)
        server.details = { throw httpFailure(500, "Server error") }

        changes.markChanged()

        assertEquals(stored, viewModel.state.value.employee)
        assertNull(viewModel.state.value.error)
        assertEquals(MessageKind.ERROR, shown.single().kind)
    }

    @Test
    fun `a first read that fails replaces the screen until it is tried again`() = runTest {
        server.details = { throw httpFailure(500, "Server error") }
        val viewModel = viewModel()
        assertTrue(viewModel.state.value.error != null)

        server.details = { stored }
        viewModel.load()
        assertNull(viewModel.state.value.error)
        assertEquals(stored, viewModel.state.value.employee)
    }

    @Test
    fun `the leave balances name the assigned policy`() = runTest {
        server.details = { stored.copy(leavePolicy = standard) }
        var refuse = true
        leaves.balances = { id ->
            if (refuse) throw httpFailure(500, "Server error")
            assertEquals("g-1", id)
            LeaveBalances(
                assignment = LeaveAssignment(policyName = "Senior"),
                leaveBalances = listOf(LeaveBalance(leaveCode = "AL", leaveName = "Annual", allocatedDays = 30.0, takenDays = 4.0)),
            )
        }
        val viewModel = viewModel()

        viewModel.openBalances()
        assertTrue(viewModel.state.value.balances?.error != null)
        assertEquals("the record's policy until the balances say", "Standard", viewModel.state.value.balances?.policyName)

        refuse = false
        viewModel.retryBalances()
        val balances = viewModel.state.value.balances!!
        assertEquals("Senior", balances.policyName)
        assertEquals(listOf(EmployeeBalanceLine.of(LeaveBalance(leaveCode = "AL", leaveName = "Annual", allocatedDays = 30.0, takenDays = 4.0))), balances.lines)
        assertFalse(balances.loading)

        viewModel.closeBalances()
        assertNull(viewModel.state.value.balances)
    }

    @Test
    fun `the copied number is confirmed`() = runTest {
        val viewModel = viewModel()
        val shown = record(messenger)

        viewModel.numberCopied()

        assertEquals(listOf(AppMessage(uiText(R.string.copied_to_clipboard), MessageKind.SUCCESS)), shown)
    }

    @Test
    fun `a role without the view key reads nothing`() = runTest {
        val viewModel = viewModel(company.copy(accountType = AccountType.COMPANY_ROLE), Permission.EMPLOYEE_LIST)

        assertFalse(viewModel.state.value.canView)
        assertTrue(server.calls.isEmpty())
        assertTrue(viewModel(testUser(AccountType.SITE_SUPERVISOR)).state.value.canView)
    }
}
