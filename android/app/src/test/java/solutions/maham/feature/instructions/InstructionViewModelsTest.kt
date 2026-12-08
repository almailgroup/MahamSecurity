package solutions.maham.feature.instructions

import androidx.compose.runtime.snapshots.Snapshot
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.text.input.TextFieldValue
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
import solutions.maham.core.employee.EmployeeSite
import solutions.maham.core.instruction.Instruction
import solutions.maham.core.instruction.InstructionAction
import solutions.maham.core.instruction.InstructionChanges
import solutions.maham.core.instruction.InstructionDraft
import solutions.maham.core.instruction.InstructionQuery
import solutions.maham.core.instruction.InstructionSite
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Permission
import solutions.maham.core.model.User
import solutions.maham.core.shifting.ShiftingPrerequisite
import solutions.maham.core.task.TaskTextError
import solutions.maham.designsystem.component.SEARCH_DELAY
import solutions.maham.designsystem.message.AppMessage
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.record
import solutions.maham.feature.auth.type
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.testing.ScriptedEmployeeRepository
import solutions.maham.testing.ScriptedInstructionRepository
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testUser

private val company: User = testUser(AccountType.COMPANY).copy(attendanceTimezone = "Asia/Kuwait")
private val role: User = company.copy(accountType = AccountType.COMPANY_ROLE)
private val supervisor: User = company.copy(accountType = AccountType.SITE_SUPERVISOR)

private val gate = InstructionSite(id = "s-1", name = "North Gate", isActive = 1)
private val visitors = Instruction(id = "i-1", title = "Visitors", description = "<p>Check <strong>every</strong> visitor badge</p>", site = gate)
private val closed = Instruction(id = "i-2", title = "Night", description = "<p>Lock the side door</p>", site = gate.copy(isActive = 2))

private val siteOptions = listOf(EmployeeSite(id = "s-1", name = "North Gate", isActive = 1), EmployeeSite(id = "s-2", name = "Harbour", isActive = 2))

@OptIn(ExperimentalCoroutinesApi::class)
class InstructionListViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedInstructionRepository().apply { rows = { listOf(visitors, closed) } }
    private val employees = ScriptedEmployeeRepository().apply { sites = { siteOptions } }
    private val changes = InstructionChanges()
    private val messenger = AppMessenger()

    private suspend fun viewModel(user: User = company, vararg permissions: Permission) =
        InstructionListViewModel(server, employees, changes, signedInSession(user, *permissions), messenger)

    @Test
    fun `the company searches and filters by site, and edits only an active site's instruction`() = runTest {
        val viewModel = viewModel()

        var state = viewModel.state.value
        assertEquals(listOf(visitors, closed), state.list.items)
        assertTrue(state.canAdd && state.showsFilter)
        assertEquals(InstructionAction.entries, state.actions(visitors))
        assertEquals(listOf(InstructionAction.DELETE), state.actions(closed))

        viewModel.search.type(" VISITORS ")
        advanceTimeBy(SEARCH_DELAY)
        runCurrent()
        assertEquals(InstructionQuery(search = "visitors"), server.queries.last())

        viewModel.openFilter()
        assertEquals(siteOptions, viewModel.state.value.filterSheet?.sites)
        viewModel.chooseSite(siteOptions[0])
        viewModel.applyFilter()
        assertEquals(InstructionQuery(search = "visitors", siteId = "s-1"), server.queries.last())
        state = viewModel.state.value
        assertTrue(state.isFilterApplied)

        viewModel.clearFilter()
        assertEquals(InstructionQuery(search = "visitors"), server.queries.last())

        viewModel.act(visitors, InstructionAction.EDIT)
        assertEquals(InstructionListEvent.OpenForm(visitors), viewModel.events.first())
    }

    @Test
    fun `a site supervisor reads their sites' instructions without a filter`() = runTest {
        val viewModel = viewModel(supervisor)

        val state = viewModel.state.value
        assertTrue(state.canView)
        assertFalse(state.canAdd || state.showsFilter)
        assertTrue(state.actions(visitors).isEmpty())
        viewModel.openFilter()
        assertNull(viewModel.state.value.filterSheet)
        assertEquals(InstructionQuery(), server.queries.last())
    }

    @Test
    fun `deleting asks first and drops the row`() = runTest {
        val viewModel = viewModel(role, Permission.INSTRUCTION_LIST, Permission.INSTRUCTION_DELETE)
        val shown = record(messenger)

        assertEquals(listOf(InstructionAction.DELETE), viewModel.state.value.actions(visitors))
        viewModel.act(visitors, InstructionAction.DELETE)
        assertEquals(visitors, viewModel.state.value.deleting)
        viewModel.confirmDelete()
        assertEquals("delete(i-1)", server.calls.last())
        assertEquals(listOf("i-2"), viewModel.state.value.list.items.map { it.id })
        assertEquals(listOf(AppMessage(uiText(R.string.instruction_deleted_successfully), MessageKind.SUCCESS)), shown)

        changes.markChanged()
        assertEquals("a saved instruction reloads the list", listOf(visitors, closed), viewModel.state.value.list.items)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class InstructionFormViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedInstructionRepository()
    private val employees = ScriptedEmployeeRepository().apply { sites = { siteOptions } }
    private val changes = InstructionChanges()
    private val messenger = AppMessenger()

    private suspend fun viewModel(edited: Instruction? = null, user: User = company, vararg permissions: Permission) =
        InstructionFormViewModel(edited, server, employees, changes, signedInSession(user, *permissions), messenger)

    private fun InstructionFormViewModel.write(text: String) {
        description.onValueChange(TextFieldValue(text, TextRange(text.length)))
        Snapshot.sendApplyNotifications()
    }

    @Test
    fun `a new instruction needs an active site, a title and ten characters of text`() = runTest {
        val viewModel = viewModel()
        val shown = record(messenger)

        assertEquals(listOf(siteOptions[0]), viewModel.state.value.activeSites)
        assertFalse(viewModel.state.value.canSave)
        assertNull("no error before the user types", viewModel.state.value.titleError)

        viewModel.chooseSite(siteOptions[1])
        assertNull(viewModel.state.value.siteId)
        viewModel.chooseSite(siteOptions[0])
        viewModel.title.type("1")
        assertEquals(TaskTextError.TOO_SHORT, viewModel.state.value.titleError)
        viewModel.title.type("12")
        assertEquals(TaskTextError.NO_LETTER, viewModel.state.value.titleError)
        viewModel.title.type(" Gate rules ")
        assertNull(viewModel.state.value.titleError)
        viewModel.write("Too short")
        assertEquals(TaskTextError.TOO_SHORT, viewModel.state.value.descriptionError)
        viewModel.write("x".repeat(501))
        assertEquals(TaskTextError.TOO_LONG, viewModel.state.value.descriptionError)
        viewModel.write("Check every badge")
        assertTrue(viewModel.state.value.canSave)

        viewModel.save()
        assertEquals(listOf(InstructionDraft("s-1", "Gate rules", "<p>Check every badge</p>")), server.created)
        assertEquals(InstructionFormEvent.Saved, viewModel.events.first())
        assertEquals(1, changes.version.value)
        assertEquals(listOf(AppMessage(uiText(R.string.instruction_created_successfully), MessageKind.SUCCESS)), shown)
    }

    @Test
    fun `a tap on Create before anything is filled in asks for the site and both texts, and sends nothing`() = runTest {
        val viewModel = viewModel()
        assertFalse(viewModel.state.value.siteMissing)

        viewModel.showAllErrors()

        val state = viewModel.state.value
        assertTrue(state.siteMissing)
        assertEquals(TaskTextError.REQUIRED, state.titleError)
        assertEquals(TaskTextError.REQUIRED, state.descriptionError)
        viewModel.save()
        assertTrue(server.created.isEmpty())
        viewModel.chooseSite(siteOptions[0])
        assertFalse(viewModel.state.value.siteMissing)
    }

    @Test
    fun `an edit keeps its site, and an untouched text goes back as it came`() = runTest {
        val viewModel = viewModel(visitors)

        val state = viewModel.state.value
        assertTrue(state.isEditing && state.canSave)
        assertEquals("North Gate", state.siteTitle)
        viewModel.openSites()
        assertFalse(viewModel.state.value.choosingSite)

        viewModel.title.type("Visitor badges")
        viewModel.save()
        assertEquals(listOf("i-1" to InstructionDraft("s-1", "Visitor badges", "<p>Check <strong>every</strong> visitor badge</p>")), server.updated)
    }

    @Test
    fun `the form says what is missing, and a role needs the key of its form`() = runTest {
        employees.sites = { listOf(siteOptions[1]) }
        assertEquals(ShiftingPrerequisite.ADD_SITE, viewModel().state.value.missing)

        employees.sites = { siteOptions }
        val editing = viewModel(closed.copy(site = closed.site?.copy(id = "s-2")))
        assertEquals(ShiftingPrerequisite.INACTIVE_SITE, editing.state.value.missing)
        assertFalse(editing.state.value.canSave)

        assertFalse(viewModel(null, role, Permission.INSTRUCTION_LIST).state.value.canUse)
        assertTrue(viewModel(null, role, Permission.INSTRUCTION_ADD).state.value.canUse)
    }
}
