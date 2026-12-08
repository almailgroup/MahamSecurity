package solutions.maham.feature.employees

import androidx.compose.runtime.snapshots.Snapshot
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.employee.Employee
import solutions.maham.core.employee.EmployeeAction
import solutions.maham.core.employee.EmployeeChanges
import solutions.maham.core.employee.EmployeeFieldError
import solutions.maham.core.employee.EmployeeFilters
import solutions.maham.core.employee.EmployeeQuery
import solutions.maham.core.employee.EmployeeSite
import solutions.maham.core.employee.EmployeeType
import solutions.maham.core.employee.SelfieReminderSettings
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.ActiveStatusFilter
import solutions.maham.core.model.GuardDetails
import solutions.maham.core.model.Permission
import solutions.maham.core.model.User
import solutions.maham.core.selfie.SelfieSendBody
import solutions.maham.core.selfie.SelfieSendTarget
import solutions.maham.designsystem.component.SEARCH_DELAY
import solutions.maham.designsystem.message.AppMessage
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.httpFailure
import solutions.maham.feature.auth.record
import solutions.maham.feature.auth.type
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.testing.ScriptedAccountPasswordRepository
import solutions.maham.testing.ScriptedAccountRepository
import solutions.maham.testing.ScriptedEmployeeRepository
import solutions.maham.testing.ScriptedSelfieReminderRepository
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls
import solutions.maham.testing.testUser

private val guard = EmployeeType(id = "t-1", title = "Night guard", isActive = 1)
private val driver = EmployeeType(id = "t-2", title = "Driver", isActive = 2)

private val omar = Employee(id = "g-1", name = "Omar", isActive = 1, details = GuardDetails(siteManagementId = "s-1"))
private val sara = Employee(id = "g-2", name = "Sara", isActive = 2, isDocumentExpired = true)

private val gate = EmployeeSite(id = "s-1", name = "Gate", isActive = 1)

@OptIn(ExperimentalCoroutinesApi::class)
class EmployeeTypesViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedEmployeeRepository().apply { typeRows = listOf(guard, driver) }
    private val messenger = AppMessenger()

    private suspend fun viewModel(type: AccountType, vararg permissions: Permission) =
        EmployeeTypesViewModel(server, signedInSession(testUser(type), *permissions), messenger)

    @Test
    fun `the company lists, searches and narrows the types`() = runTest {
        val viewModel = viewModel(AccountType.COMPANY)

        assertEquals(listOf(guard, driver), viewModel.state.value.list.items)
        assertTrue(viewModel.state.value.canAdd && viewModel.state.value.canUpdate && viewModel.state.value.canDelete)

        viewModel.search.type(" NIGHT ")
        advanceTimeBy(SEARCH_DELAY)
        runCurrent()
        assertEquals("night" to null, server.typeQueries.last())

        viewModel.openStatusFilter()
        viewModel.chooseStatus(ActiveStatusFilter.INACTIVE)
        viewModel.applyStatusFilter()
        assertEquals("night" to 2, server.typeQueries.last())
        assertEquals(listOf(driver), viewModel.state.value.list.items)

        viewModel.clearStatusFilter()
        assertEquals("night" to null, server.typeQueries.last())
    }

    @Test
    fun `a new type needs five to fifty letters, and is listed once saved`() = runTest {
        val viewModel = viewModel(AccountType.COMPANY)
        val shown = record(messenger)

        viewModel.add()
        assertTrue(viewModel.state.value.form?.isEditing == false)
        assertNull("nothing shows while the title is empty", viewModel.state.value.titleError)
        assertFalse(viewModel.state.value.canSave)

        viewModel.title.type("Gua")
        assertEquals(EmployeeFieldError.MinLength(5), viewModel.state.value.titleError)
        assertFalse(viewModel.state.value.canSave)

        viewModel.title.type(" Supervisor ")
        assertTrue(viewModel.state.value.canSave)
        val listed = server.calls.count { it == "types(1)" }
        viewModel.saveForm()

        assertEquals(listOf("Supervisor"), server.createdTypes)
        assertNull(viewModel.state.value.form)
        assertEquals(listed + 1, server.calls.count { it == "types(1)" })
        assertEquals(listOf(AppMessage(uiText(R.string.employee_type_created_successfully), MessageKind.SUCCESS)), shown)
    }

    @Test
    fun `a tap on Create with an empty title says the title is required and sends nothing`() = runTest {
        val viewModel = viewModel(AccountType.COMPANY)
        viewModel.add()

        viewModel.showFormErrors()

        assertEquals(EmployeeFieldError.Required, viewModel.state.value.titleError)
        viewModel.title.type("Gua")
        assertEquals("a short title keeps its own message", EmployeeFieldError.MinLength(5), viewModel.state.value.titleError)
        assertTrue(server.createdTypes.isEmpty())
        viewModel.closeForm()
        viewModel.add()
        Snapshot.sendApplyNotifications()
        assertNull("a new sheet starts quiet", viewModel.state.value.titleError)
    }

    @Test
    fun `a renamed type keeps its status, and a refusal keeps the sheet open`() = runTest {
        val viewModel = viewModel(AccountType.COMPANY)
        val shown = record(messenger)

        viewModel.edit(guard)
        assertEquals("Night guard", viewModel.title.text.toString())
        viewModel.title.type("Day guard")
        server.changeFailure = httpFailure(409, "Title already exists")
        viewModel.saveForm()
        assertEquals(MessageKind.ERROR, shown.single().kind)
        assertFalse(viewModel.state.value.form!!.isSaving)

        server.changeFailure = null
        viewModel.saveForm()
        assertEquals(guard to "Day guard", server.renamedTypes.single())
        assertEquals("Day guard", viewModel.state.value.list.items.first().title)
        assertEquals(AppMessage(uiText(R.string.employee_type_updated_successfully), MessageKind.SUCCESS), shown.last())
    }

    @Test
    fun `switching and deleting ask first, and change the row`() = runTest {
        val viewModel = viewModel(AccountType.COMPANY)

        viewModel.askToToggle(guard)
        assertEquals(EmployeeTypeQuestion.Toggle(guard), viewModel.state.value.question)
        viewModel.confirmQuestion()
        assertTrue("toggleType(t-1)" in server.calls)
        assertEquals(2, viewModel.state.value.list.items.first().isActive)

        viewModel.askToDelete(driver)
        viewModel.confirmQuestion()
        assertTrue("deleteType(t-2)" in server.calls)
        assertEquals(listOf("t-1"), viewModel.state.value.list.items.map { it.id })
        assertNull(viewModel.state.value.question)
    }

    @Test
    fun `a role lists with the list key, and switches only with the update key`() = runTest {
        val lister = viewModel(AccountType.COMPANY_ROLE, Permission.EMPLOYEE_TYPE_LIST)
        assertTrue(lister.state.value.canView)
        assertFalse(lister.state.value.canAdd || lister.state.value.canUpdate || lister.state.value.canDelete)
        lister.askToToggle(guard)
        lister.edit(guard)
        lister.add()
        assertNull(lister.state.value.question)
        assertNull(lister.state.value.form)

        val updater = viewModel(AccountType.COMPANY_ROLE, Permission.EMPLOYEE_TYPE_LIST, Permission.EMPLOYEE_TYPE_UPDATE)
        updater.askToToggle(guard)
        assertEquals(EmployeeTypeQuestion.Toggle(guard), updater.state.value.question)

        server.calls.clear()
        assertFalse(viewModel(AccountType.SITE_SUPERVISOR).state.value.canView)
        assertTrue("nothing is read without the right", server.calls.isEmpty())
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class EmployeeListViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedEmployeeRepository().apply {
        rows = { listOf(omar, sara) }
        typeRows = listOf(guard, driver)
        sites = { listOf(gate) }
        selfieSettings = { SelfieReminderSettings(siteOverrides = mapOf("s-1" to true)) }
    }
    private val reminders = ScriptedSelfieReminderRepository()
    private val accounts = ScriptedAccountRepository()
    private val changes = EmployeeChanges()
    private val messenger = AppMessenger()

    private suspend fun viewModel(
        user: User,
        vararg permissions: Permission,
        siteId: String? = null,
        siteName: String? = null,
    ) = EmployeeListViewModel(
        siteId,
        siteName,
        server,
        reminders,
        accounts,
        changes,
        signedInSession(user, *permissions, accounts = accounts),
        messenger,
        testMediaUrls,
    )

    @Test
    fun `the company's list reads the employees, the filter lists and the selfie setting`() = runTest {
        val viewModel = viewModel(testUser(AccountType.COMPANY))

        assertEquals(listOf(omar, sara), viewModel.state.value.list.items)
        assertEquals(EmployeeQuery(), server.queries.single())
        assertTrue("allTypes(null)" in server.calls && "sites" in server.calls && "selfieReminderSettings(true)" in server.calls)
        assertEquals(
            listOf(
                EmployeeAction.PEER_VERIFICATION, EmployeeAction.SELFIE_REMINDER, EmployeeAction.TOGGLE_STATUS,
                EmployeeAction.EDIT, EmployeeAction.CHANGE_PASSWORD, EmployeeAction.DELETE,
            ),
            viewModel.state.value.actions(omar),
        )
        assertTrue(EmployeeAction.DOCUMENT_NOTIFICATION in viewModel.state.value.actions(sara))

        viewModel.search.type(" OMAR ")
        advanceTimeBy(SEARCH_DELAY)
        runCurrent()
        assertEquals("omar", server.queries.last().search)
    }

    @Test
    fun `the filter sends the status, site, type and expired switch, and clears back`() = runTest {
        val viewModel = viewModel(testUser(AccountType.COMPANY))

        viewModel.openFilter()
        val sheet = viewModel.state.value.filterSheet!!
        assertTrue(sheet.showsSiteFilter)
        assertEquals(listOf(gate), sheet.sites)
        viewModel.chooseStatus(ActiveStatusFilter.ACTIVE)
        viewModel.chooseSite(gate)
        viewModel.chooseType(guard)
        viewModel.setExpiredOnly(true)
        assertEquals("Gate", viewModel.state.value.filterSheet?.siteLabel)
        assertEquals("Night guard", viewModel.state.value.filterSheet?.typeTitle)
        viewModel.applyFilter()

        assertEquals(EmployeeQuery(isActive = 1, siteId = "s-1", employeeTypeId = "t-1", expiredOnly = true), server.queries.last())
        assertTrue(viewModel.state.value.isFilterApplied)
        assertTrue("the expired filter offers the notification", EmployeeAction.DOCUMENT_NOTIFICATION in viewModel.state.value.actions(omar))

        viewModel.clearFilter()
        assertEquals(EmployeeQuery(), server.queries.last())
        assertFalse(viewModel.state.value.isFilterApplied)
    }

    @Test
    fun `a site's list stays on its site, and a site supervisor never picks one`() = runTest {
        val site = viewModel(testUser(AccountType.COMPANY), siteId = "s-9", siteName = "Tower")
        assertEquals("Tower", site.state.value.fixedSiteName)
        assertEquals("s-9", server.queries.last().siteId)
        site.openFilter()
        assertFalse(site.state.value.filterSheet!!.showsSiteFilter)
        site.chooseSite(gate)
        site.applyFilter()
        assertEquals("s-9", server.queries.last().siteId)
        assertFalse(site.state.value.isFilterApplied)

        server.calls.clear()
        val supervisor = viewModel(testUser(AccountType.SITE_SUPERVISOR))
        assertNull(server.queries.last().siteId)
        assertFalse("sites" in server.calls)
        assertFalse("a site supervisor's list never offers the reminder", server.calls.any { it.startsWith("selfieReminderSettings") })
        assertTrue(supervisor.state.value.actions(omar).isEmpty())
        assertFalse(supervisor.state.value.canAdd)
        assertTrue(supervisor.state.value.canViewDetails)
    }

    @Test
    fun `the add button, a card and edit open their screens`() = runTest {
        val viewModel = viewModel(testUser(AccountType.COMPANY))

        viewModel.add()
        assertEquals(EmployeeListEvent.OpenForm(null), viewModel.events.first())
        viewModel.open(omar)
        assertEquals(EmployeeListEvent.OpenDetails("g-1"), viewModel.events.first())
        viewModel.act(omar, EmployeeAction.EDIT)
        assertEquals(EmployeeListEvent.OpenForm("g-1"), viewModel.events.first())
        viewModel.act(omar, EmployeeAction.PEER_VERIFICATION)
        assertEquals(EmployeeListEvent.OpenPeerVerification("g-1", "Omar"), viewModel.events.first())
    }

    @Test
    fun `a role without the keys only lists`() = runTest {
        val viewModel = viewModel(testUser(AccountType.COMPANY_ROLE), Permission.EMPLOYEE_LIST)

        assertTrue(viewModel.state.value.canView)
        assertFalse(viewModel.state.value.canAdd || viewModel.state.value.canViewDetails)
        assertTrue(viewModel.state.value.actions(omar).isEmpty())
        assertTrue("the list's selfie setting skips its own permission", "selfieReminderSettings(true)" in server.calls)
        viewModel.act(omar, EmployeeAction.DELETE)
        assertNull(viewModel.state.value.question)

        server.calls.clear()
        assertFalse(viewModel(testUser(AccountType.COMPANY_ROLE)).state.value.canView)
        assertTrue(server.calls.isEmpty())
    }

    @Test
    fun `the actions that change something ask first, and update the card`() = runTest {
        val viewModel = viewModel(testUser(AccountType.COMPANY))
        val shown = record(messenger)

        viewModel.act(omar, EmployeeAction.TOGGLE_STATUS)
        assertEquals(EmployeeQuestion(EmployeeAction.TOGGLE_STATUS, omar), viewModel.state.value.question)
        viewModel.confirmQuestion()
        assertTrue("toggleStatus(g-1)" in server.calls)
        assertEquals(2, viewModel.state.value.list.items.first().isActive)

        viewModel.act(omar, EmployeeAction.SELFIE_REMINDER)
        viewModel.confirmQuestion()
        assertEquals(SelfieSendBody.of(SelfieSendTarget.GUARD, "g-1", emptyList(), emptyList()), reminders.sends.single())

        viewModel.act(sara, EmployeeAction.DOCUMENT_NOTIFICATION)
        viewModel.confirmQuestion()
        assertTrue("sendDocumentNotification(g-2)" in server.calls)

        viewModel.act(sara, EmployeeAction.DELETE)
        viewModel.confirmQuestion()
        assertEquals(listOf("g-1"), viewModel.state.value.list.items.map { it.id })
        assertEquals(
            listOf(
                AppMessage(uiText(R.string.selfie_reminder_sent_to, "Omar"), MessageKind.SUCCESS),
                AppMessage(uiText(R.string.notification_sent_successfully), MessageKind.SUCCESS),
                AppMessage(uiText(R.string.employee_deleted_successfully), MessageKind.SUCCESS),
            ),
            shown,
        )
        assertNull(viewModel.state.value.question)
    }

    @Test
    fun `a change made elsewhere reads the list again`() = runTest {
        viewModel(testUser(AccountType.COMPANY))
        val reads = server.queries.size

        changes.markChanged()

        assertEquals(reads + 1, server.queries.size)
    }

    @Test
    fun `a new password needs two-factor on, then a code, then opens the password screen`() = runTest {
        val withoutTwoFactor = viewModel(testUser(AccountType.COMPANY))
        withoutTwoFactor.act(omar, EmployeeAction.CHANGE_PASSWORD)
        assertEquals(PasswordGate(PasswordTarget("g-1", "Omar"), needsTwoFactor = true), withoutTwoFactor.state.value.passwordGate)
        withoutTwoFactor.openTwoFactorSetup()
        assertEquals(EmployeeListEvent.OpenTwoFactorSetup, withoutTwoFactor.events.first())
        assertNull(withoutTwoFactor.state.value.passwordGate)

        accounts.verifyAnswer = {}
        val viewModel = viewModel(testUser(AccountType.COMPANY, twoFactor = true))
        viewModel.act(omar, EmployeeAction.CHANGE_PASSWORD)
        assertFalse(viewModel.state.value.passwordGate!!.needsTwoFactor)
        assertFalse(viewModel.state.value.canVerifyCode)
        viewModel.passwordCode.type("12345")
        assertFalse(viewModel.state.value.canVerifyCode)
        viewModel.passwordCode.type("123456")
        assertTrue(viewModel.state.value.canVerifyCode)
        viewModel.verifyCode()

        assertTrue("verifyTwoFactorCode(123456)" in accounts.calls)
        assertEquals(EmployeeListEvent.OpenPasswordReset(PasswordTarget("g-1", "Omar")), viewModel.events.first())
        assertNull(viewModel.state.value.passwordGate)
    }

    @Test
    fun `Verify before the code is whole says what the code needs, and a new change starts quiet`() = runTest {
        val viewModel = viewModel(testUser(AccountType.COMPANY, twoFactor = true))
        viewModel.act(omar, EmployeeAction.CHANGE_PASSWORD)
        assertNull(viewModel.state.value.passwordCodeError)

        viewModel.showPasswordCodeError()
        assertEquals(R.string.please_enter_verification_code, viewModel.state.value.passwordCodeError)
        viewModel.passwordCode.type("123")
        assertEquals(R.string.please_enter_valid_verification_code, viewModel.state.value.passwordCodeError)
        assertTrue(accounts.calls.none { it.startsWith("verifyTwoFactorCode") })

        viewModel.cancelPasswordChange()
        viewModel.act(omar, EmployeeAction.CHANGE_PASSWORD)
        assertNull(viewModel.state.value.passwordCodeError)
    }

    @Test
    fun `a refused code ends the password change`() = runTest {
        accounts.verifyAnswer = { throw httpFailure(400, "Invalid code") }
        val viewModel = viewModel(testUser(AccountType.COMPANY, twoFactor = true))
        val shown = record(messenger)

        viewModel.act(omar, EmployeeAction.CHANGE_PASSWORD)
        viewModel.passwordCode.type("123456")
        viewModel.verifyCode()

        assertEquals(MessageKind.ERROR, shown.single().kind)
        assertNull(viewModel.state.value.passwordGate)
        assertEquals("", viewModel.passwordCode.text.toString())
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class EmployeePasswordViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedAccountPasswordRepository()
    private val changes = EmployeeChanges()
    private val messenger = AppMessenger()

    @Test
    fun `the new password follows the server's rule and is sent twice for the user`() = runTest {
        val viewModel = EmployeePasswordViewModel("g-1", " Omar ", server, changes, messenger)

        assertEquals("Omar", viewModel.state.value.name)
        assertNull("nothing shows before typing", viewModel.state.value.newPasswordError)
        assertFalse(viewModel.state.value.canSubmit)

        viewModel.newPasswordField.type("secret12")
        assertEquals(R.string.error_password_invalid_pattern, viewModel.state.value.newPasswordError)
        viewModel.newPasswordField.type("Secret#12")
        viewModel.confirmPasswordField.type("Secret#13")
        assertTrue(viewModel.state.value.confirmPasswordError != null)
        assertFalse(viewModel.state.value.canSubmit)
        viewModel.confirmPasswordField.type("Secret#12")
        assertTrue(viewModel.state.value.canSubmit)

        viewModel.submit()

        assertEquals(listOf(ScriptedAccountPasswordRepository.Reset("g-1", "Secret#12", "Secret#12")), server.resets)
        assertTrue(viewModel.state.value.isDone)
        assertFalse(viewModel.state.value.canSubmit)
        assertEquals(1, changes.version.value)
    }

    @Test
    fun `Continue on empty fields shows both fields' messages and sends nothing`() = runTest {
        val viewModel = EmployeePasswordViewModel("g-1", "Omar", server, changes, messenger)

        viewModel.showAllErrors()

        assertEquals(R.string.error_password_required, viewModel.state.value.newPasswordError)
        assertEquals(R.string.error_confirm_password_required, viewModel.state.value.confirmPasswordError)
        assertTrue(server.resets.isEmpty())
    }

    @Test
    fun `a refusal shows the server's text and lets the user try again`() = runTest {
        server.failure = httpFailure(400, "Password was used before")
        val viewModel = EmployeePasswordViewModel("g-1", "", server, changes, messenger)
        val shown = record(messenger)

        viewModel.newPasswordField.type("Secret#12")
        viewModel.confirmPasswordField.type("Secret#12")
        viewModel.submit()

        assertEquals(MessageKind.ERROR, shown.single().kind)
        assertFalse(viewModel.state.value.isDone)
        assertTrue(viewModel.state.value.canSubmit)
        assertEquals(0, changes.version.value)
    }
}
