package solutions.maham.feature.leave

import androidx.compose.foundation.layout.Column
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.hasAnyAncestor
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasScrollToNodeAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isDialog
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onFirst
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performScrollToNode
import androidx.compose.ui.test.performSemanticsAction
import androidx.lifecycle.viewmodel.compose.viewModel
import java.time.LocalDate
import kotlin.time.Instant
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.leave.LeaveDecision
import solutions.maham.core.leave.LeaveListScope
import solutions.maham.core.leave.LeaveRecords
import solutions.maham.core.leave.LeaveStepStatus
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.LeaveBalance
import solutions.maham.core.model.LeaveBalances
import solutions.maham.core.model.LeavePerson
import solutions.maham.core.model.User
import solutions.maham.core.navigation.MainDestination
import solutions.maham.core.navigation.MainNavigationState
import solutions.maham.core.session.SessionManager
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageEffect
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.FeatureRegistry
import solutions.maham.navigation.LeaveDetailsRoute
import solutions.maham.navigation.LeaveListRoute
import solutions.maham.navigation.SignedInNavHost
import solutions.maham.testing.FakeExportFileStore
import solutions.maham.testing.ScreenTest
import solutions.maham.testing.ScriptedLeaveRepository
import solutions.maham.testing.ScriptedLookupRepository
import solutions.maham.testing.ScriptedUploadRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.pendingCountsOf
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testLeave
import solutions.maham.testing.testMediaUrls

/**
 * The leave screens as the app wires them: the real feature in the real signed-in navigation, on
 * a real session. Only the server and Hilt are replaced.
 */
class LeaveFlowTest : ScreenTest() {

    private val time = TestTime(Instant.parse("2026-12-02T10:00:00Z"))
    private val today = LocalDate.of(2026, 12, 2)
    private val server = ScriptedLeaveRepository()
    private val records = LeaveRecords()
    private val messenger = AppMessenger()
    private lateinit var sessionManager: SessionManager
    private var navigation by mutableStateOf(MainNavigationState())

    private val viewModels = object : LeaveViewModels {
        @Composable
        override fun list(route: LeaveListRoute) = viewModel {
            LeaveListViewModel(route, server, records, sessionManager, pendingCountsOf(sessionManager), time, testMediaUrls, messenger, FakeExportFileStore())
        }

        @Composable
        override fun own(history: Boolean) = viewModel(key = "own-$history") {
            OwnLeaveViewModel(history, server, records, sessionManager, pendingCountsOf(sessionManager), time, messenger)
        }

        @Composable override fun balances() = viewModel { LeaveBalancesViewModel(server, records, sessionManager) }

        @Composable
        override fun details(route: LeaveDetailsRoute) = viewModel {
            LeaveDetailsViewModel(route, server, records, sessionManager, pendingCountsOf(sessionManager), time, testMediaUrls, messenger)
        }

        @Composable
        override fun form(route: LeaveFormRoute) = viewModel {
            LeaveFormViewModel(route, server, ScriptedLookupRepository(), ScriptedUploadRepository(), records, sessionManager, time, testMediaUrls, messenger)
        }
    }

    private val features by lazy {
        FeatureRegistry.of(
            listOf(
                // Stands in for the profile menu, Home and a notification: the ways the app reaches these screens.
                AppFeature { app ->
                    app.tab(MainDestination.HOME) { navigator ->
                        Column {
                            TextButton(onClick = { navigator.open(LeaveListRoute()) }) { Text("to leave") }
                            TextButton(onClick = { navigator.open(LeaveDetailsRoute("l-1")) }) { Text("to leave notification") }
                        }
                    }
                },
                AppFeature { app -> LeaveFeature(sessionManager, messenger).register(app, viewModels) },
            ),
        )
    }

    private fun open(type: AccountType) {
        val user: User = leaveUser(type)
        sessionManager = runBlocking { signedInSession(user) }
        navigation = MainNavigationState(MainDestination.forAccountType(type), MainDestination.HOME)
        compose.setContent {
            MahamTheme {
                val messages = remember { SnackbarHostState() }
                MessageEffect(messenger.messages, messages)
                SignedInNavHost(navigation = navigation, features = features, onSelectTab = { false }, onBackOnShell = {}, messages = messages)
            }
        }
    }

    private fun tap(text: String) = compose.onNode(hasText(text) and hasClickAction()).performClick()

    // A row of a list may be below the fold, or under the floating button on the small test
    // screen: the list scrolls to it, and the button's own action is run.
    private fun tapInList(text: String) {
        compose.onNode(hasScrollToNodeAction()).performScrollToNode(hasText(text) and hasClickAction())
        compose.onNode(hasText(text) and hasClickAction()).performSemanticsAction(SemanticsActions.OnClick)
    }

    @Test
    fun `a guard applies from their leave screen and opens a pending request`() {
        server.leaves = { listOf(testLeave("l-1", today.plusDays(3))) }
        open(AccountType.GUARD)

        tap("to leave")
        compose.onNodeWithText(string(R.string.leave_balances)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.pending_leave_list)).assertIsDisplayed()
        server.details = { testLeave(it, today.plusDays(3)) }
        tapInList(string(R.string.view_info))

        compose.onNodeWithText(string(R.string.leave_request)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.cancel_leave)).assertIsDisplayed()
        pressBack()

        tap(string(R.string.apply_leave))
        compose.onNodeWithText(string(R.string.note_to_approver)).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText(string(R.string.apply)).assertIsDisplayed()
    }

    @Test
    fun `a guard's leave screen shows the days left of each type above Apply Leave`() {
        server.balances = { LeaveBalances(leaveBalances = listOf(LeaveBalance(companyLeaveTypeId = "t-1", leaveName = "Annual", remaining = 12.0))) }
        open(AccountType.GUARD)

        tap("to leave")

        val line = compose.onNodeWithText("${string(R.string.available)}: 12 ${string(R.string.days)}")
        line.assertIsDisplayed()
        compose.onNodeWithText("Annual").assertIsDisplayed()
        val apply = compose.onNodeWithText(string(R.string.apply_leave)).fetchSemanticsNode().positionInRoot.y
        assertTrue(line.fetchSemanticsNode().positionInRoot.y < apply)
    }

    @Test
    fun `the company approves from its list after confirming`() {
        server.leaves = { listOf(testLeave("l-1", today.plusDays(3), site = LeaveStepStatus.APPROVED)) }
        open(AccountType.COMPANY)

        tap("to leave")
        compose.onNodeWithText(string(R.string.leave_list)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.site_supervisors)).assertIsDisplayed()
        tapInList(string(R.string.approve))
        compose.onNodeWithText(string(R.string.approve_desc)).assertIsDisplayed()
        compose.onNode(hasText(string(R.string.approve)) and hasClickAction() and hasAnyAncestor(isDialog())).performClick()
        compose.waitForIdle()

        assertEquals(LeaveDecision.APPROVE, server.decisions.single().second)
    }

    @Test
    fun `a site supervisor has the employees' leave and their own`() {
        server.leaves = { query ->
            if (query.scope == LeaveListScope.SITE) listOf(testLeave("l-1", today.plusDays(3))) else emptyList()
        }
        open(AccountType.SITE_SUPERVISOR)

        tap("to leave")
        compose.onNodeWithText("Omar").assertIsDisplayed()
        tap("${string(R.string.site_supervisor)} ${string(R.string.leave)}")

        compose.onNodeWithText(string(R.string.apply_leave)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.no_pending_leave_found)).assertIsDisplayed()
    }

    @Test
    fun `a notification opens the leave it names`() {
        server.details = { testLeave(it, today.plusDays(3), subject = LeavePerson(id = "g-1", name = "Omar Khalid", email = "omar@example.com")) }
        open(AccountType.COMPANY)

        tap("to leave notification")

        compose.onNodeWithText(string(R.string.leave_request)).assertIsDisplayed()
        compose.onAllNodesWithText("Omar Khalid").onFirst().assertIsDisplayed()
        assertTrue("leave(l-1)" in server.calls)
    }
}
