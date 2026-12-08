package solutions.maham.feature

import androidx.compose.foundation.layout.Column
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.layout.positionInRoot
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.lifecycle.viewmodel.compose.viewModel
import kotlin.time.Instant
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.employee.Employee
import solutions.maham.core.employee.EmployeeChanges
import solutions.maham.core.employee.EmployeeType
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.User
import solutions.maham.core.navigation.MainDestination
import solutions.maham.core.navigation.MainNavigationState
import solutions.maham.core.session.SessionManager
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageEffect
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.feature.employees.EmployeeDetailsViewModel
import solutions.maham.feature.employees.EmployeeFormRoute
import solutions.maham.feature.employees.EmployeeFormViewModel
import solutions.maham.feature.employees.EmployeeListViewModel
import solutions.maham.feature.employees.EmployeePasswordRoute
import solutions.maham.feature.employees.EmployeePasswordViewModel
import solutions.maham.feature.employees.EmployeeTypesViewModel
import solutions.maham.feature.employees.EmployeeViewModels
import solutions.maham.feature.employees.EmployeesFeature
import solutions.maham.feature.employees.requiredLabel
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.EmployeeDetailsRoute
import solutions.maham.navigation.EmployeeListRoute
import solutions.maham.navigation.EmployeeTypeListRoute
import solutions.maham.navigation.FeatureRegistry
import solutions.maham.navigation.SignedInNavHost
import solutions.maham.testing.FakeFaceDetector
import solutions.maham.testing.ScreenTest
import solutions.maham.testing.ScriptedAccountPasswordRepository
import solutions.maham.testing.ScriptedAccountRepository
import solutions.maham.testing.ScriptedEmployeeRepository
import solutions.maham.testing.ScriptedLeaveRepository
import solutions.maham.testing.ScriptedProfileRepository
import solutions.maham.testing.ScriptedSelfieReminderRepository
import solutions.maham.testing.ScriptedUploadRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls
import solutions.maham.testing.testUser

/**
 * The employee screens as the app wires them: the real feature in the real signed-in
 * navigation, on a real session. Only the server and Hilt are replaced.
 */
class EmployeesFlowTest : ScreenTest() {

    private val time = TestTime(Instant.parse("2026-12-07T08:00:00Z"))
    private val messenger = AppMessenger()
    private val changes = EmployeeChanges()
    private val server = ScriptedEmployeeRepository().apply {
        rows = { listOf(Employee(id = "g-1", name = "Omar Ali", isActive = 1)) }
        details = { id -> Employee(id = id, name = "Omar Ali", isActive = 1) }
        typeRows = listOf(EmployeeType(id = "t-1", title = "Night guard", isActive = 1))
    }
    private lateinit var sessionManager: SessionManager

    private val viewModels = object : EmployeeViewModels {
        @Composable
        override fun list(siteId: String?, siteName: String?) = viewModel(key = "list-$siteId") {
            EmployeeListViewModel(
                siteId, siteName, server, ScriptedSelfieReminderRepository(), ScriptedAccountRepository(), changes, sessionManager, messenger, testMediaUrls,
            )
        }

        @Composable
        override fun details(route: EmployeeDetailsRoute) = viewModel {
            EmployeeDetailsViewModel(route.employeeId, server, ScriptedLeaveRepository(), changes, sessionManager, messenger, testMediaUrls)
        }

        @Composable
        override fun form(route: EmployeeFormRoute) = viewModel {
            EmployeeFormViewModel(
                route.employeeId, server, ScriptedProfileRepository(), ScriptedUploadRepository(), FakeFaceDetector(), changes, sessionManager,
                messenger, testMediaUrls, time,
            )
        }

        @Composable
        override fun password(route: EmployeePasswordRoute) = viewModel {
            EmployeePasswordViewModel(route.userId, route.name, ScriptedAccountPasswordRepository(), changes, messenger)
        }

        @Composable
        override fun types() = viewModel { EmployeeTypesViewModel(server, sessionManager, messenger) }
    }

    private val features by lazy {
        FeatureRegistry.of(
            listOf(
                // Stands in for the profile menu and the dashboard: the ways the app reaches these screens.
                AppFeature { app ->
                    app.tab(MainDestination.HOME) { navigator ->
                        Column {
                            TextButton(onClick = { navigator.open(EmployeeListRoute) }) { Text("to employees") }
                            TextButton(onClick = { navigator.open(EmployeeTypeListRoute) }) { Text("to employee types") }
                        }
                    }
                },
                AppFeature { app -> EmployeesFeature(messenger).register(app, viewModels) },
            ),
        )
    }

    private fun open(user: User) {
        sessionManager = runBlocking { signedInSession(user) }
        val navigation = MainNavigationState(MainDestination.forAccountType(user.accountType), MainDestination.HOME)
        compose.setContent {
            MahamTheme {
                val messages = remember { SnackbarHostState() }
                MessageEffect(messenger.messages, messages)
                SignedInNavHost(navigation = navigation, features = features, onSelectTab = { false }, onBackOnShell = {}, messages = messages)
            }
        }
    }

    private fun tap(text: String) = compose.onNode(hasText(text) and hasClickAction()).performClick()

    @Test
    fun `the company opens an employee from the list, and the payroll history is not available yet`() {
        open(testUser(AccountType.COMPANY))

        tap("to employees")
        compose.onNodeWithText(string(R.string.employee_list_title)).assertIsDisplayed()
        compose.onNodeWithText("Omar Ali").performClick()

        compose.onNodeWithText(string(R.string.employee_details)).assertIsDisplayed()
        compose.waitForIdle()
        assertTrue("employee(g-1)" in server.calls)
        compose.onNode(hasText(string(R.string.payroll_history)) and hasClickAction()).performScrollTo().performClick()
        compose.onNodeWithText(string(R.string.feature_unavailable_title)).assertIsDisplayed()
    }

    @Test
    fun `the add button opens the new employee's form, and back returns to the list`() {
        open(testUser(AccountType.COMPANY))

        tap("to employees")
        tap(string(R.string.add_employee))

        compose.waitForIdle()
        assertTrue("the form reads its lists", "leavePolicies" in server.calls)
        compose.onNodeWithText(string(R.string.add_employee)).assertIsDisplayed()
        pressBack()
        compose.onNodeWithText(string(R.string.employee_list_title)).assertIsDisplayed()
    }

    @Test
    fun `the new employee's form asks for what is required first, and folds the rest under Optional`() {
        open(testUser(AccountType.COMPANY))

        tap("to employees")
        tap(string(R.string.add_employee))

        val joinDate = compose.onNodeWithText(requiredLabel(string(R.string.join_date))).performScrollTo()
        val optional = compose.onNode(hasText(string(R.string.optional)) and hasClickAction()).performScrollTo()
        assertTrue(optional.fetchSemanticsNode().positionInRoot.y > joinDate.fetchSemanticsNode().positionInRoot.y)
        compose.onNodeWithText(string(R.string.qualification)).assertDoesNotExist()
        compose.onNodeWithText(string(R.string.present_address_label)).assertDoesNotExist()

        optional.performClick()

        compose.onNodeWithText(string(R.string.present_address_label)).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText(string(R.string.qualification)).performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `the company lists its employee types`() {
        open(testUser(AccountType.COMPANY))

        tap("to employee types")

        compose.onNodeWithText("Night guard").assertIsDisplayed()
        assertEquals(1, server.typeQueries.size)
    }
}
