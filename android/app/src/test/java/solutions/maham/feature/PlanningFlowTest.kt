package solutions.maham.feature

import androidx.compose.foundation.layout.Column
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasScrollToNodeAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onFirst
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollToNode
import androidx.compose.ui.test.performSemanticsAction
import androidx.lifecycle.viewmodel.compose.viewModel
import kotlin.time.Instant
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.employee.EmployeeSite
import solutions.maham.core.instruction.Instruction
import solutions.maham.core.instruction.InstructionChanges
import solutions.maham.core.instruction.InstructionSite
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.EmployeeAvailability
import solutions.maham.core.model.EmployeeOption
import solutions.maham.core.navigation.MainDestination
import solutions.maham.core.navigation.MainNavigationState
import solutions.maham.core.repository.Workforce
import solutions.maham.core.scheduling.CompanySchedule
import solutions.maham.core.scheduling.CompanyScheduleQuery
import solutions.maham.core.scheduling.ScheduleChanges
import solutions.maham.core.scheduling.ScheduleParty
import solutions.maham.core.scheduling.ScheduleShift
import solutions.maham.core.session.SessionManager
import solutions.maham.core.shifting.Shifting
import solutions.maham.core.shifting.ShiftingChanges
import solutions.maham.core.shifting.ShiftingQuery
import solutions.maham.core.shifting.ShiftingSite
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageEffect
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.feature.availability.AvailabilityFeature
import solutions.maham.feature.availability.AvailabilityViewModel
import solutions.maham.feature.availability.AvailabilityViewModels
import solutions.maham.feature.instructions.InstructionFeature
import solutions.maham.feature.instructions.InstructionFormViewModel
import solutions.maham.feature.instructions.InstructionListViewModel
import solutions.maham.feature.instructions.InstructionViewModels
import solutions.maham.feature.scheduling.PeriodChangeStart
import solutions.maham.feature.scheduling.PeriodChangeViewModel
import solutions.maham.feature.scheduling.ScheduleFeature
import solutions.maham.feature.scheduling.ScheduleFormViewModel
import solutions.maham.feature.scheduling.ScheduleListViewModel
import solutions.maham.feature.scheduling.ScheduleViewModels
import solutions.maham.feature.shifting.ShiftingFeature
import solutions.maham.feature.shifting.ShiftingFormViewModel
import solutions.maham.feature.shifting.ShiftingListViewModel
import solutions.maham.feature.shifting.ShiftingViewModels
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.EmployeeAvailabilityRoute
import solutions.maham.navigation.FeatureRegistry
import solutions.maham.navigation.InstructionListRoute
import solutions.maham.navigation.ScheduleListRoute
import solutions.maham.navigation.SignedInNavHost
import solutions.maham.navigation.SiteScheduleListRoute
import solutions.maham.navigation.SiteShiftingListRoute
import solutions.maham.testing.ScreenTest
import solutions.maham.testing.ScriptedCompanyScheduleRepository
import solutions.maham.testing.ScriptedEmployeeRepository
import solutions.maham.testing.ScriptedInstructionRepository
import solutions.maham.testing.ScriptedLookupRepository
import solutions.maham.testing.ScriptedShiftingRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testUser

/**
 * Scheduling, shifts, instructions and availability as the app wires them: the real features
 * in the real signed-in navigation, on a real session. Only the server and Hilt are replaced.
 */
class PlanningFlowTest : ScreenTest() {

    private val time = TestTime(Instant.parse("2026-12-08T07:00:00Z"))
    private val messenger = AppMessenger()
    private val gate = ShiftingSite(id = "s-1", name = "North Gate", isActive = 1, isDeleted = 0)
    private val schedule = CompanySchedule(
        id = "sc-1",
        shiftId = "sh-1",
        assigneeId = "g-1",
        assigneeUserType = 5,
        siteManagementId = "s-1",
        fromDate = Instant.parse("2026-12-10T00:00:00Z"),
        toDate = Instant.parse("2026-12-20T00:00:00Z"),
        isCancel = 1,
        guard = ScheduleParty(name = "Sara Haddad", isActive = 1, isDeleted = 0),
        site = ScheduleParty(name = "North Gate", isActive = 1, isDeleted = 0),
        shift = ScheduleShift(shiftName = "Morning", startTime = "08:00", endTime = "16:00", isActive = 1, isDeleted = 0),
    )
    private val schedules = ScriptedCompanyScheduleRepository().apply {
        rows = { listOf(schedule) }
        people = { listOf(EmployeeAvailability(guardId = "g-1", guardName = "Sara Haddad", status = "free")) }
    }
    private val shiftings = ScriptedShiftingRepository().apply {
        val morning = Shifting(id = "sh-1", shiftName = "Morning", startTime = "08:00", endTime = "16:00", isActive = 1, siteManagementId = "s-1", site = gate)
        rows = { listOf(morning) }
        siteShifts = { listOf(morning) }
    }
    private val instructions = ScriptedInstructionRepository().apply {
        rows = { listOf(Instruction(id = "i-1", title = "Hand over the keys", description = "<p>At the gate</p>", site = InstructionSite(id = "s-1", name = "North Gate"))) }
    }
    private val employees = ScriptedEmployeeRepository().apply { sites = { listOf(EmployeeSite(id = "s-1", name = "North Gate", isActive = 1)) } }
    private val lookups = ScriptedLookupRepository(employees = listOf(EmployeeOption(id = "g-1", name = "Sara Haddad", assignedSiteId = "s-1", isActive = 1)))
    private val scheduleChanges = ScheduleChanges()
    private lateinit var sessionManager: SessionManager

    private val scheduleViewModels = object : ScheduleViewModels {
        @Composable
        override fun list(siteId: String?, siteName: String?) = viewModel {
            ScheduleListViewModel(siteId, siteName, schedules, employees, lookups, scheduleChanges, sessionManager, time, messenger)
        }

        @Composable
        override fun form(edited: CompanySchedule?) = viewModel {
            ScheduleFormViewModel(edited, schedules, employees, lookups, shiftings, instructions, scheduleChanges, sessionManager, time, messenger)
        }

        @Composable
        override fun periodChange(start: PeriodChangeStart) = viewModel {
            PeriodChangeViewModel(start, schedules, employees, lookups, shiftings, scheduleChanges, sessionManager, time, messenger)
        }
    }

    private val shiftingViewModels = object : ShiftingViewModels {
        @Composable
        override fun list(siteId: String?, siteName: String?) = viewModel {
            ShiftingListViewModel(siteId, siteName, shiftings, employees, ShiftingChanges(), sessionManager, messenger)
        }

        @Composable
        override fun form(edited: Shifting?) = viewModel { ShiftingFormViewModel(edited, shiftings, employees, ShiftingChanges(), sessionManager, messenger) }
    }

    private val instructionViewModels = object : InstructionViewModels {
        @Composable
        override fun list() = viewModel { InstructionListViewModel(instructions, employees, InstructionChanges(), sessionManager, messenger) }

        @Composable
        override fun form(edited: Instruction?) = viewModel { InstructionFormViewModel(edited, instructions, employees, InstructionChanges(), sessionManager, messenger) }
    }

    private val availabilityViewModels = object : AvailabilityViewModels {
        @Composable
        override fun availability(siteSupervisors: Boolean) = viewModel { AvailabilityViewModel(siteSupervisors, schedules, sessionManager) }
    }

    private val features by lazy {
        FeatureRegistry.of(
            listOf(
                // Stands in for the profile menu, Home and a site's details: the ways the app reaches these screens.
                AppFeature { app ->
                    app.tab(MainDestination.HOME) { navigator ->
                        Column {
                            TextButton(onClick = { navigator.open(ScheduleListRoute) }) { Text("to schedules") }
                            TextButton(onClick = { navigator.open(SiteScheduleListRoute("s-1", "North Gate")) }) { Text("to site schedules") }
                            TextButton(onClick = { navigator.open(SiteShiftingListRoute("s-1", "North Gate")) }) { Text("to site shifts") }
                            TextButton(onClick = { navigator.open(InstructionListRoute) }) { Text("to instructions") }
                            TextButton(onClick = { navigator.open(EmployeeAvailabilityRoute()) }) { Text("to availability") }
                        }
                    }
                },
                AppFeature { app -> ScheduleFeature().register(app, scheduleViewModels) },
                AppFeature { app -> ShiftingFeature().register(app, shiftingViewModels) },
                AppFeature { app -> InstructionFeature().register(app, instructionViewModels) },
                AppFeature { app -> AvailabilityFeature().register(app, availabilityViewModels) },
            ),
        )
    }

    private fun open(type: AccountType = AccountType.COMPANY) {
        sessionManager = runBlocking { signedInSession(testUser(type).copy(attendanceTimezone = "Asia/Kuwait")) }
        val navigation = MainNavigationState(MainDestination.forAccountType(type), MainDestination.HOME)
        compose.setContent {
            MahamTheme {
                val messages = remember { SnackbarHostState() }
                MessageEffect(messenger.messages, messages)
                SignedInNavHost(navigation = navigation, features = features, onSelectTab = { false }, onBackOnShell = {}, messages = messages)
            }
        }
    }

    private fun tap(text: String) = compose.onNode(hasText(text) and hasClickAction()).performClick()

    private fun tapInList(text: String) {
        compose.onNode(hasScrollToNodeAction()).performScrollToNode(hasText(text) and hasClickAction())
        compose.onNode(hasText(text) and hasClickAction()).performSemanticsAction(SemanticsActions.OnClick)
    }

    @Test
    fun `the company opens a schedule from the list and the form shows it`() {
        open()

        tap("to schedules")
        compose.onNodeWithText(string(R.string.schedule_list)).assertIsDisplayed()
        compose.onAllNodesWithText("Sara Haddad").onFirst().assertIsDisplayed()
        tapInList(string(R.string.edit))

        compose.onNodeWithText(string(R.string.update_schedule)).assertIsDisplayed()
        compose.onAllNodesWithText("Sara Haddad").onFirst().assertIsDisplayed()
        pressBack()
        compose.onNodeWithText(string(R.string.schedule_list)).assertIsDisplayed()
    }

    @Test
    fun `change period opens from the list, for the tab's people`() {
        open()

        tap("to schedules")
        // The button over the list; each card has one of its own below it.
        compose.onAllNodes(hasText(string(R.string.change_period)) and hasClickAction()).onFirst().performClick()
        compose.onNodeWithText(string(R.string.sites_management)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.submit)).assertIsDisplayed()
    }

    @Test
    fun `a site's schedules and shifts open on that site`() {
        open()

        tap("to site schedules")
        compose.onAllNodesWithText("North Gate").onFirst().assertIsDisplayed()
        assertEquals(CompanyScheduleQuery(siteId = "s-1", workforce = Workforce.EMPLOYEES), schedules.queries.last())
        pressBack()

        tap("to site shifts")
        compose.onAllNodesWithText("Morning").onFirst().assertIsDisplayed()
        assertEquals(ShiftingQuery(siteId = "s-1"), shiftings.queries.last())
    }

    @Test
    fun `the instructions and the availability open from the menu`() {
        open()

        tap("to instructions")
        compose.onNodeWithText("Hand over the keys").assertIsDisplayed()
        pressBack()

        tap("to availability")
        compose.onNodeWithText(string(R.string.employee_availability)).assertIsDisplayed()
        compose.onNodeWithText("Sara Haddad").assertIsDisplayed()
    }
}
