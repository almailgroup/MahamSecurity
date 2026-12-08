package solutions.maham.feature.sitesupervisors

import androidx.compose.runtime.snapshots.Snapshot
import java.io.IOException
import java.time.LocalDate
import kotlin.time.Instant
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.employee.EmployeeAddressKind
import solutions.maham.core.employee.EmployeeChanges
import solutions.maham.core.employee.EmployeeChoice
import solutions.maham.core.employee.EmployeeDetailSectionKind
import solutions.maham.core.employee.EmployeeFieldError
import solutions.maham.core.employee.EmployeeFormField
import solutions.maham.core.employee.EmployeePrerequisite
import solutions.maham.core.employee.EmployeeSite
import solutions.maham.core.employee.LeaveBalanceOverride
import solutions.maham.core.employee.LeavePolicyChangeCheck
import solutions.maham.core.employee.LeavePolicyOption
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.ActiveStatusFilter
import solutions.maham.core.model.Address
import solutions.maham.core.model.AttachedFile
import solutions.maham.core.model.FileBody
import solutions.maham.core.model.Permission
import solutions.maham.core.model.User
import solutions.maham.core.profile.Gender
import solutions.maham.core.profile.Nationality
import solutions.maham.core.sitesupervisor.SiteSupervisor
import solutions.maham.core.sitesupervisor.SiteSupervisorAction
import solutions.maham.core.sitesupervisor.SiteSupervisorProfile
import solutions.maham.core.sitesupervisor.SiteSupervisorQuery
import solutions.maham.core.sitesupervisor.SupervisorSite
import solutions.maham.core.task.LocalFile
import solutions.maham.designsystem.component.SEARCH_DELAY
import solutions.maham.designsystem.message.AppMessage
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.httpFailure
import solutions.maham.feature.auth.record
import solutions.maham.feature.auth.type
import solutions.maham.feature.employees.EmployeeDateField
import solutions.maham.feature.employees.PasswordGate
import solutions.maham.feature.employees.PasswordTarget
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.testing.ScriptedAccountRepository
import solutions.maham.testing.ScriptedEmployeeRepository
import solutions.maham.testing.ScriptedProfileRepository
import solutions.maham.testing.ScriptedSiteSupervisorRepository
import solutions.maham.testing.ScriptedUploadRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.kuwaitDay
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls
import solutions.maham.testing.testUser

private val company: User = testUser(AccountType.COMPANY).copy(attendanceTimezone = "Asia/Kuwait")
private val role: User = company.copy(accountType = AccountType.COMPANY_ROLE)

private val kuwait = Nationality("c-1", "Kuwait", "Kuwaiti")
private val gate = EmployeeSite(id = "s-1", name = "Gate", isActive = 1)
private val harbour = EmployeeSite(id = "s-2", name = "Harbour", isActive = 1)
private val closed = EmployeeSite(id = "s-3", name = "Closed", isActive = 2)
private val standard = LeavePolicyOption("lp-1", "Standard")
private val senior = LeavePolicyOption("lp-2", "Senior")

private val sara = SiteSupervisor(
    id = "sv-1",
    name = "Sara Ali",
    email = "sara@example.com",
    mobile = "+965 55512345",
    profileImage = "profile/sara.jpg",
    isActive = 1,
    supervisorNumber = "SV-7",
    sites = listOf(SupervisorSite("s-1", "Gate", 1), SupervisorSite("s-3", "Closed", 2)),
    address = Address(fullAddress = "Block 1", country = "Kuwait", state = "Hawalli", city = "Salmiya"),
    countryId = "c-1",
    stateId = "st-1",
    cityId = "ci-1",
    profile = SiteSupervisorProfile(
        gender = "female",
        dateOfBirth = kuwaitDay(LocalDate.of(1990, 5, 1)),
        joinDate = kuwaitDay(LocalDate.of(2025, 1, 4)),
        nationality = "c-1",
        civilId = "123456789012",
        civilIdExpiryDate = kuwaitDay(LocalDate.of(2030, 1, 1)),
        isPresentSameAsPermanent = true,
        experience = 4,
        weekOffDays = listOf(5),
        leavePolicyId = "lp-9",
    ),
    leavePolicy = LeavePolicyOption("lp-9", "Old"),
    documents = listOf(AttachedFile(id = "d-1", name = "contract.pdf", fileUrl = "document/contract.pdf")),
)
private val omar = SiteSupervisor(id = "sv-2", name = "Omar", isActive = 2)

@OptIn(ExperimentalCoroutinesApi::class)
class SiteSupervisorListViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedSiteSupervisorRepository().apply {
        rows = { query -> listOf(sara, omar).filter { query.isActive == null || it.isActive == query.isActive } }
    }
    private val accounts = ScriptedAccountRepository()
    private val changes = EmployeeChanges()
    private val messenger = AppMessenger()

    private suspend fun viewModel(user: User = company, vararg permissions: Permission) =
        SiteSupervisorListViewModel(server, accounts, changes, signedInSession(user, *permissions), messenger, testMediaUrls)

    @Test
    fun `the company lists, searches and filters the supervisors, with every action`() = runTest {
        val viewModel = viewModel()

        val state = viewModel.state.value
        assertEquals(listOf(sara, omar), state.list.items)
        assertTrue(state.canView && state.canAdd && state.canViewDetails)
        assertEquals(SiteSupervisorAction.entries, state.actions)
        assertEquals(testMediaUrls.fileUrl("profile/sara.jpg"), viewModel.pictureUrl(sara.profileImage))

        viewModel.search.type(" SARA ")
        advanceTimeBy(SEARCH_DELAY)
        runCurrent()
        assertEquals(SiteSupervisorQuery(search = "sara"), server.queries.last())

        viewModel.openStatusFilter()
        viewModel.chooseStatus(ActiveStatusFilter.INACTIVE)
        viewModel.applyStatusFilter()
        assertEquals(SiteSupervisorQuery(search = "sara", isActive = 2), server.queries.last())
        assertEquals(listOf(omar), viewModel.state.value.list.items)
    }

    @Test
    fun `a role opens a supervisor with the list and either the view or the update key`() = runTest {
        val lister = viewModel(role, Permission.SITE_SUPERVISOR_LIST)
        assertFalse(lister.state.value.canViewDetails || lister.state.value.canAdd)
        assertTrue(lister.state.value.actions.isEmpty())

        val updater = viewModel(role, Permission.SITE_SUPERVISOR_LIST, Permission.SITE_SUPERVISOR_UPDATE)
        assertTrue(updater.state.value.canViewDetails)
        assertEquals(listOf(SiteSupervisorAction.TOGGLE_STATUS, SiteSupervisorAction.EDIT), updater.state.value.actions)
        updater.open(sara)
        assertEquals(SiteSupervisorListEvent.OpenDetails("sv-1"), updater.events.first())

        val deleter = viewModel(role, Permission.SITE_SUPERVISOR_LIST, Permission.SITE_SUPERVISOR_DELETE)
        assertEquals(listOf(SiteSupervisorAction.DELETE), deleter.state.value.actions)

        server.calls.clear()
        assertFalse(viewModel(role, Permission.SITE_SUPERVISOR_VIEW).state.value.canView)
        assertTrue(server.calls.isEmpty())
    }

    @Test
    fun `switching and deleting ask first, then change the row`() = runTest {
        val viewModel = viewModel()
        val shown = record(messenger)

        viewModel.act(sara, SiteSupervisorAction.TOGGLE_STATUS)
        assertEquals(SiteSupervisorQuestion(SiteSupervisorAction.TOGGLE_STATUS, sara), viewModel.state.value.question)
        viewModel.confirmQuestion()
        assertTrue("toggleStatus(sv-1)" in server.calls)
        assertEquals(2, viewModel.state.value.list.items.first().isActive)

        server.changeFailure = httpFailure(400, "Supervisor has open tasks")
        viewModel.act(omar, SiteSupervisorAction.DELETE)
        viewModel.confirmQuestion()
        assertEquals(2, viewModel.state.value.list.items.size)
        assertEquals(MessageKind.ERROR, shown.last().kind)

        server.changeFailure = null
        viewModel.act(omar, SiteSupervisorAction.DELETE)
        viewModel.confirmQuestion()
        assertEquals(listOf("sv-1"), viewModel.state.value.list.items.map { it.id })
        assertEquals(AppMessage(uiText(R.string.site_supervisor_deleted_successfully), MessageKind.SUCCESS), shown.last())
    }

    @Test
    fun `editing opens the form, a new password goes through two-factor, and a change elsewhere reads the list again`() = runTest {
        val viewModel = viewModel()

        viewModel.act(sara, SiteSupervisorAction.EDIT)
        assertEquals(SiteSupervisorListEvent.OpenForm("sv-1"), viewModel.events.first())
        viewModel.act(sara, SiteSupervisorAction.CHANGE_PASSWORD)
        assertEquals(PasswordGate(PasswordTarget("sv-1", "Sara Ali"), needsTwoFactor = true), viewModel.state.value.password.gate)
        viewModel.openTwoFactorSetup()
        assertEquals(SiteSupervisorListEvent.OpenTwoFactorSetup, viewModel.events.first())

        val reads = server.calls.count { it == "supervisors(1)" }
        changes.markChanged()
        assertEquals(reads + 1, server.calls.count { it == "supervisors(1)" })
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class SiteSupervisorDetailsViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedSiteSupervisorRepository().apply { details = { sara } }
    private val changes = EmployeeChanges()
    private val messenger = AppMessenger()

    private suspend fun viewModel(user: User = company, vararg permissions: Permission) =
        SiteSupervisorDetailsViewModel("sv-1", server, changes, signedInSession(user, *permissions), messenger, testMediaUrls)

    @Test
    fun `the details show the record, its sites with their status, and its files`() = runTest {
        val viewModel = viewModel()

        val state = viewModel.state.value
        assertEquals(sara, state.supervisor)
        assertEquals(listOf("Gate", "Closed"), state.assignedSites.map { it.name })
        assertEquals(listOf(true, false), state.assignedSites.map { it.isActiveSite })
        assertEquals(EmployeeDetailSectionKind.PERSONAL, state.sections.first().kind)
        assertEquals(3, state.documentTiles.size)
        assertEquals(4, state.stats.size)
        assertEquals(testMediaUrls.fileUrl("document/contract.pdf"), viewModel.fileUrl(" document/contract.pdf "))
        assertEquals(listOf("supervisor(sv-1)"), server.calls)
    }

    @Test
    fun `a role reads a supervisor with the update key too, and nothing without the list`() = runTest {
        assertTrue(viewModel(role, Permission.SITE_SUPERVISOR_LIST, Permission.SITE_SUPERVISOR_UPDATE).state.value.canView)
        server.calls.clear()
        assertFalse(viewModel(role, Permission.SITE_SUPERVISOR_VIEW).state.value.canView)
        assertTrue(server.calls.isEmpty())
    }

    @Test
    fun `a change elsewhere reads the record again, and a later failure keeps it on screen`() = runTest {
        val viewModel = viewModel()
        val shown = record(messenger)
        server.details = { throw httpFailure(500, "Server error") }

        changes.markChanged()

        assertEquals(sara, viewModel.state.value.supervisor)
        assertNull(viewModel.state.value.error)
        assertEquals(MessageKind.ERROR, shown.single().kind)
        viewModel.numberCopied()
        assertEquals(AppMessage(uiText(R.string.copied_to_clipboard), MessageKind.SUCCESS), shown.last())
    }

    @Test
    fun `a first read that fails shows the failure and retries`() = runTest {
        var fails = true
        server.details = { if (fails) throw httpFailure(500) else sara }
        val viewModel = viewModel()

        assertNotNull(viewModel.state.value.error)
        fails = false
        viewModel.load()
        assertEquals(sara, viewModel.state.value.supervisor)
        assertNull(viewModel.state.value.error)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class SiteSupervisorFormViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedSiteSupervisorRepository().apply {
        details = { sara }
        policies = { listOf(standard, senior) }
    }
    private val employees = ScriptedEmployeeRepository().apply { sites = { listOf(gate, harbour, closed) } }
    private val profiles = ScriptedProfileRepository().apply { nationalities = listOf(kuwait) }
    private val uploads = ScriptedUploadRepository()
    private val changes = EmployeeChanges()
    private val messenger = AppMessenger()
    private val time = TestTime(Instant.parse("2026-12-07T08:00:00Z"))

    private suspend fun viewModel(supervisorId: String? = null, user: User = company, vararg permissions: Permission) =
        SiteSupervisorFormViewModel(
            supervisorId,
            server,
            employees,
            profiles,
            uploads,
            changes,
            signedInSession(user, *permissions),
            messenger,
            testMediaUrls,
            time,
        ).also { Snapshot.sendApplyNotifications() }

    @Test
    fun `a new site supervisor joins today and lives in Kuwait until changed`() = runTest {
        val viewModel = viewModel()

        assertEquals(LocalDate.of(2026, 12, 7), viewModel.state.value.person.joinDate)
        assertEquals("c-1", viewModel.state.value.person.permanent.countryId)
    }

    private fun SiteSupervisorFormViewModel.pickDate(field: EmployeeDateField, date: LocalDate) {
        openDatePicker(field)
        chooseDate(date)
    }

    private fun SiteSupervisorFormViewModel.fillNewSupervisor() {
        input(EmployeeFormField.NAME).type("Sara Ali")
        input(EmployeeFormField.EMAIL).type("sara@example.com")
        input(EmployeeFormField.PASSWORD).type("Secret#12")
        chooseGender(Gender.FEMALE)
        pickDate(EmployeeDateField.BIRTH, LocalDate.of(1990, 5, 1))
        pickDate(EmployeeDateField.JOIN, LocalDate.of(2026, 12, 1))
        input(EmployeeFormField.ADDRESS).type("Block 1")
        chooseCountry(EmployeeAddressKind.PERMANENT, kuwait)
        setSameAsPermanent(true)
        chooseNationality("Kuwaiti")
        input(EmployeeFormField.CIVIL_ID).type("123456789012")
        pickDate(EmployeeDateField.CIVIL_ID_EXPIRY, LocalDate.of(2030, 1, 1))
        toggleSite(gate)
        chooseLeavePolicy(standard)
    }

    @Test
    fun `a new supervisor's form reads its lists, offers active sites only, and saves once every rule passes`() = runTest {
        val viewModel = viewModel()
        val shown = record(messenger)

        val opened = viewModel.state.value
        assertTrue(opened.canUse && opened.isLoaded && opened.optionsLoaded)
        assertEquals(listOf("leavePolicies"), server.calls)
        assertTrue("sites" in employees.calls)
        assertEquals("a switched-off site is not offered to a new supervisor", listOf(gate, harbour), opened.offeredSites)
        assertFalse(opened.canToggle(closed))
        assertTrue(opened.prerequisites.isEmpty())
        assertFalse(opened.canSave)

        viewModel.fillNewSupervisor()
        viewModel.toggleSite(closed)
        viewModel.toggleSite(harbour)
        assertEquals(setOf("s-1", "s-2"), viewModel.state.value.values.siteIds)
        assertEquals("Gate, Harbour", viewModel.state.value.sitesTitle)
        assertTrue(viewModel.state.value.errors.isEmpty())
        assertTrue(viewModel.state.value.canSave)

        viewModel.save()

        val draft = server.created.single()
        assertEquals("Sara Ali", draft.name)
        assertEquals("Secret#12", draft.password)
        assertEquals(Gender.FEMALE, draft.gender)
        assertEquals(LocalDate.of(2026, 12, 1), draft.joinDate)
        assertEquals(listOf("s-1", "s-2"), draft.siteIds)
        assertEquals("lp-1", draft.leavePolicyId)
        assertEquals("c-1", draft.nationalityId)
        assertEquals("", draft.supervisorNumber)
        assertNull(draft.profileImage)
        assertEquals(SiteSupervisorFormEvent.Saved, viewModel.events.first())
        assertEquals(listOf(AppMessage(uiText(R.string.site_supervisor_created_successfully), MessageKind.SUCCESS)), shown)
        assertEquals(1, changes.version.value)
    }

    @Test
    fun `without a site leave policy the form waits, and a cleared site list keeps it from saving`() = runTest {
        server.policies = { emptyList() }
        val viewModel = viewModel()

        assertEquals(listOf(EmployeePrerequisite.ADD_LEAVE_POLICY), viewModel.state.value.prerequisites)
        viewModel.fillNewSupervisor()
        assertFalse(viewModel.state.value.canSave)

        server.policies = { listOf(standard) }
        viewModel.refresh()
        viewModel.chooseLeavePolicy(standard)
        assertTrue(viewModel.state.value.canSave)
        viewModel.toggleSite(gate)
        assertTrue(viewModel.state.value.values.siteIds.isEmpty())
        assertFalse("a supervisor looks after at least one site", viewModel.state.value.canSave)
    }

    @Test
    fun `a tap on the unfinished form asks for the sites and every other missing choice, and saves nothing`() = runTest {
        val viewModel = viewModel()
        viewModel.showAllErrors()

        val state = viewModel.state.value
        assertEquals(EmployeeFieldError.Required, state.errors[EmployeeFormField.NAME])
        assertTrue(state.missing(EmployeeChoice.SITE))
        assertTrue(state.missing(EmployeeChoice.LEAVE_POLICY))
        assertFalse("a supervisor has no employee type", state.missing(EmployeeChoice.EMPLOYEE_TYPE))
        assertNull("the supervisor's ID may stay empty", state.errors[EmployeeFormField.EMPLOYEE_NUMBER])

        viewModel.toggleSite(gate)
        assertFalse(viewModel.state.value.missing(EmployeeChoice.SITE))
        viewModel.save()
        assertTrue(server.created.isEmpty())
    }

    @Test
    fun `the supervisor's ID is optional and follows the employee number's rule`() = runTest {
        val viewModel = viewModel()

        viewModel.input(EmployeeFormField.EMPLOYEE_NUMBER).type("SV 7")
        assertEquals(EmployeeFieldError.EmployeeNumberFormat, viewModel.state.value.errors[EmployeeFormField.EMPLOYEE_NUMBER])
        viewModel.input(EmployeeFormField.EMPLOYEE_NUMBER).type("")
        assertNull(viewModel.state.value.errors[EmployeeFormField.EMPLOYEE_NUMBER])
    }

    @Test
    fun `any picture is taken, and it is stored with the files when the form is saved`() = runTest {
        var keys = listOf("document/a.pdf", "profile/p.jpg")
        uploads.answer = { keys.first().also { keys = keys.drop(1) } }
        val viewModel = viewModel()

        viewModel.onPhotoPicked(LocalFile("/tmp/p.jpg", "p.jpg", "image/jpeg", 100))
        assertEquals("file:///tmp/p.jpg", viewModel.state.value.photoUrl)
        assertFalse(viewModel.state.value.isProcessingPhoto)
        viewModel.onFilesPicked(listOf(LocalFile("/tmp/a.pdf", "a.pdf", "application/pdf", 2048)))
        viewModel.fillNewSupervisor()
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
        viewModel.fillNewSupervisor()

        viewModel.save()

        assertTrue(server.created.isEmpty())
        assertEquals(
            listOf(AppMessage(uiText(R.string.something_went_wrong_in_uploading_document_please_try_again), MessageKind.ERROR)),
            shown,
        )
        assertFalse(viewModel.state.value.isSaving)
    }

    @Test
    fun `a change opens with the record, keeps switched-off sites, locks nothing and is always sent`() = runTest {
        val viewModel = viewModel("sv-1")
        val shown = record(messenger)

        val state = viewModel.state.value
        assertTrue(state.isEditing && state.isLoaded)
        assertEquals("Sara Ali", viewModel.input(EmployeeFormField.NAME).text.toString())
        assertEquals("SV-7", viewModel.input(EmployeeFormField.EMPLOYEE_NUMBER).text.toString())
        assertEquals("4", viewModel.input(EmployeeFormField.EXPERIENCE).text.toString())
        assertEquals(setOf("s-1", "s-3"), state.values.siteIds)
        assertEquals("Gate, Closed", state.sitesTitle)
        assertEquals("the supervisor's own policy stays choosable", listOf("lp-9", "lp-1", "lp-2"), state.policies.map { it.id })
        assertEquals("Old", state.policyTitle)
        assertEquals("Kuwaiti", state.nationalityTitle)
        assertEquals(testMediaUrls.fileUrl("profile/sara.jpg"), state.photoUrl)
        assertTrue(state.errors.isEmpty())
        assertTrue(state.canSave)

        viewModel.chooseGender(Gender.MALE)
        viewModel.pickDate(EmployeeDateField.JOIN, LocalDate.of(2025, 2, 1))
        assertEquals(Gender.MALE, viewModel.state.value.person.gender)
        assertEquals(LocalDate.of(2025, 2, 1), viewModel.state.value.person.joinDate)
        viewModel.removeStoredDocument(sara.documents.single())

        viewModel.save()

        val (id, draft) = server.updated.single()
        assertEquals("sv-1", id)
        assertNull(draft.password)
        assertEquals("SV-7", draft.supervisorNumber)
        assertEquals("the switched-off site the supervisor has is sent too", listOf("s-1", "s-3"), draft.siteIds)
        assertEquals(listOf("d-1"), draft.removedDocumentIds)
        assertNull("the stored picture is kept", draft.profileImage)
        assertEquals(listOf(AppMessage(uiText(R.string.site_supervisor_updated_successfully), MessageKind.SUCCESS)), shown)

        server.updated.clear()
        viewModel.save()
        assertEquals("an unchanged form is sent too", 1, server.updated.size)
    }

    @Test
    fun `a switched-off site the supervisor has can be let go, and not ticked again while off`() = runTest {
        employees.sites = { listOf(gate, harbour, closed, EmployeeSite(id = "s-4", name = "Shut", isActive = 2)) }
        val viewModel = viewModel("sv-1")

        val opened = viewModel.state.value
        assertEquals("a switched-off site the supervisor lacks is not offered", listOf(gate, harbour, closed), opened.offeredSites)
        assertTrue(opened.canToggle(closed))

        viewModel.toggleSite(closed)
        assertEquals(setOf("s-1"), viewModel.state.value.values.siteIds)
        assertEquals("still listed, to show it was let go", listOf(gate, harbour, closed), viewModel.state.value.offeredSites)
        assertFalse(viewModel.state.value.canToggle(closed))

        viewModel.toggleSite(closed)
        assertEquals(setOf("s-1"), viewModel.state.value.values.siteIds)

        viewModel.toggleSite(gate)
        assertTrue(viewModel.state.value.values.siteIds.isEmpty())
        assertFalse("a supervisor looks after at least one site", viewModel.state.value.canSave)
        viewModel.toggleSite(harbour)
        viewModel.save()

        assertEquals(listOf("s-2"), server.updated.single().second.siteIds)
    }

    @Test
    fun `a supervisor left with switched-off sites only can still be saved`() = runTest {
        val viewModel = viewModel("sv-1")

        viewModel.toggleSite(gate)
        assertEquals(setOf("s-3"), viewModel.state.value.values.siteIds)
        assertTrue(viewModel.state.value.canSave)
        viewModel.save()

        assertEquals(listOf("s-3"), server.updated.single().second.siteIds)
    }

    @Test
    fun `a change of leave policy is checked and confirmed for the supervisor`() = runTest {
        val viewModel = viewModel("sv-1")
        val shown = record(messenger)

        employees.policyCheck = { LeavePolicyChangeCheck(canChange = false) }
        viewModel.chooseLeavePolicy(senior)
        assertEquals(listOf(AppMessage(uiText(R.string.cannot_change_leave_policy), MessageKind.ERROR)), shown)
        assertTrue("leavePolicyChangeCheck(sv-1)" in employees.calls)

        employees.policyCheck = { LeavePolicyChangeCheck(canChange = true) }
        viewModel.chooseLeavePolicy(senior)
        assertNotNull(viewModel.state.value.policyChange)
        viewModel.confirmPolicyChange()

        assertEquals(ScriptedEmployeeRepository.PolicyConfirmation("sv-1", "lp-2", emptyList<LeaveBalanceOverride>()), employees.confirmations.single())
        assertEquals("lp-2", viewModel.state.value.person.leavePolicyId)
        assertEquals(1, changes.version.value)
    }

    @Test
    fun `a role needs the list with the add or update key, and a record that cannot be read retries`() = runTest {
        assertFalse(viewModel(null, role, Permission.SITE_SUPERVISOR_ADD).state.value.canUse)
        assertTrue(viewModel(null, role, Permission.SITE_SUPERVISOR_LIST, Permission.SITE_SUPERVISOR_ADD).state.value.canUse)
        server.calls.clear()
        assertFalse(viewModel("sv-1", role, Permission.SITE_SUPERVISOR_LIST, Permission.SITE_SUPERVISOR_ADD).state.value.canUse)
        assertTrue(server.calls.isEmpty())

        var fails = true
        server.details = { if (fails) throw httpFailure(500) else sara }
        val viewModel = viewModel("sv-1")
        assertNotNull(viewModel.state.value.loadError)
        fails = false
        viewModel.load()
        assertTrue(viewModel.state.value.isLoaded)
    }
}
