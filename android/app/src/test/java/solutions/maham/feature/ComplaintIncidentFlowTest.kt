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
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasScrollToNodeAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onFirst
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performScrollToNode
import androidx.compose.ui.test.performSemanticsAction
import androidx.lifecycle.viewmodel.compose.viewModel
import kotlin.time.Instant
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.complaint.ComplaintRecords
import solutions.maham.core.incident.IncidentReportRecords
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.AssignableRole
import solutions.maham.core.model.Complaint
import solutions.maham.core.model.ComplaintActor
import solutions.maham.core.model.ComplaintHistoryEntry
import solutions.maham.core.model.ComplaintParty
import solutions.maham.core.model.ComplaintReviewStatus
import solutions.maham.core.model.ComplaintStatus
import solutions.maham.core.model.IncidentParty
import solutions.maham.core.model.IncidentReport
import solutions.maham.core.model.IncidentResponseEntry
import solutions.maham.core.model.IncidentType
import solutions.maham.core.model.LocalizedText
import solutions.maham.core.navigation.MainDestination
import solutions.maham.core.navigation.MainNavigationState
import solutions.maham.core.session.SessionManager
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageEffect
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.feature.complaints.ComplaintAssignRoute
import solutions.maham.feature.complaints.ComplaintAssignViewModel
import solutions.maham.feature.complaints.ComplaintDetailsViewModel
import solutions.maham.feature.complaints.ComplaintFormViewModel
import solutions.maham.feature.complaints.ComplaintListArgs
import solutions.maham.feature.complaints.ComplaintListViewModel
import solutions.maham.feature.complaints.ComplaintMenuViewModel
import solutions.maham.feature.complaints.ComplaintReplyViewModel
import solutions.maham.feature.complaints.ComplaintViewModels
import solutions.maham.feature.complaints.ComplaintsFeature
import solutions.maham.feature.incidents.IncidentAssignViewModel
import solutions.maham.feature.incidents.IncidentAssignmentHistoryViewModel
import solutions.maham.feature.incidents.IncidentReportDetailsViewModel
import solutions.maham.feature.incidents.IncidentReportFormViewModel
import solutions.maham.feature.incidents.IncidentReportListViewModel
import solutions.maham.feature.incidents.IncidentReportsFeature
import solutions.maham.feature.incidents.IncidentResponseViewModel
import solutions.maham.feature.incidents.IncidentViewModels
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.ComplaintDetailsRoute
import solutions.maham.navigation.ComplaintRoute
import solutions.maham.navigation.FeatureRegistry
import solutions.maham.navigation.IncidentReportDetailsRoute
import solutions.maham.navigation.IncidentReportsRoute
import solutions.maham.navigation.SignedInNavHost
import solutions.maham.testing.FakeDeviceLocator
import solutions.maham.testing.FakeExportFileStore
import solutions.maham.testing.ScreenTest
import solutions.maham.testing.ScriptedComplaintRepository
import solutions.maham.testing.ScriptedIncidentReportRepository
import solutions.maham.testing.ScriptedLookupRepository
import solutions.maham.testing.ScriptedUploadRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.pendingCountsOf
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls
import solutions.maham.testing.testUser

/**
 * The complaint and incident report screens as the app wires them: the real features in the
 * real signed-in navigation, on a real session. Only the server, the location and Hilt are
 * replaced.
 */
class ComplaintIncidentFlowTest : ScreenTest() {

    private val time = TestTime(Instant.parse("2026-12-02T10:00:00Z"))
    private val messenger = AppMessenger()
    private val complaints = ScriptedComplaintRepository()
    private val incidents = ScriptedIncidentReportRepository()
    private val complaintRecords = ComplaintRecords()
    private val incidentRecords = IncidentReportRecords()
    private lateinit var sessionManager: SessionManager

    private val complaintViewModels = object : ComplaintViewModels {
        @Composable
        override fun menu() = viewModel { ComplaintMenuViewModel(sessionManager, pendingCountsOf(sessionManager)) }

        @Composable
        override fun list(args: ComplaintListArgs) = viewModel {
            ComplaintListViewModel(
                args,
                complaints,
                ScriptedLookupRepository(),
                complaintRecords,
                pendingCountsOf(sessionManager),
                sessionManager,
                time,
                testMediaUrls,
                messenger,
                FakeExportFileStore(),
            )
        }

        @Composable
        override fun details(complaintId: String) = viewModel {
            ComplaintDetailsViewModel(complaintId, complaints, complaintRecords, sessionManager, testMediaUrls)
        }

        @Composable
        override fun form(complaintId: String?) = viewModel {
            ComplaintFormViewModel(complaintId, complaints, ScriptedUploadRepository(), complaintRecords, pendingCountsOf(sessionManager), testMediaUrls, messenger)
        }

        @Composable
        override fun reply(complaintId: String) = viewModel {
            ComplaintReplyViewModel(
                complaintId,
                complaints,
                ScriptedUploadRepository(),
                complaintRecords,
                pendingCountsOf(sessionManager),
                sessionManager,
                testMediaUrls,
                messenger,
            )
        }

        @Composable
        override fun assign(route: ComplaintAssignRoute) = viewModel {
            ComplaintAssignViewModel(route.complaintId, route.reassign, complaints, complaintRecords, pendingCountsOf(sessionManager), messenger)
        }
    }

    private val incidentViewModels = object : IncidentViewModels {
        @Composable
        override fun list(route: IncidentReportsRoute) = viewModel {
            IncidentReportListViewModel(
                route,
                incidents,
                ScriptedLookupRepository(),
                incidentRecords,
                pendingCountsOf(sessionManager),
                sessionManager,
                time,
                messenger,
                FakeExportFileStore(),
            )
        }

        @Composable
        override fun details(reportId: String) = viewModel {
            IncidentReportDetailsViewModel(reportId, incidents, incidentRecords, sessionManager, testMediaUrls, time)
        }

        @Composable
        override fun form(reportId: String?) = viewModel {
            IncidentReportFormViewModel(
                reportId,
                incidents,
                ScriptedLookupRepository(),
                ScriptedUploadRepository(),
                incidentRecords,
                pendingCountsOf(sessionManager),
                FakeDeviceLocator(),
                sessionManager,
                time,
                testMediaUrls,
                messenger,
            )
        }

        @Composable
        override fun response(reportId: String) = viewModel {
            IncidentResponseViewModel(reportId, incidents, ScriptedUploadRepository(), incidentRecords, pendingCountsOf(sessionManager), sessionManager, testMediaUrls, messenger)
        }

        @Composable
        override fun assign(reportId: String) = viewModel {
            IncidentAssignViewModel(reportId, incidents, incidentRecords, pendingCountsOf(sessionManager), messenger)
        }

        @Composable
        override fun history(reportId: String) = viewModel { IncidentAssignmentHistoryViewModel(reportId, incidents, sessionManager, time) }
    }

    private val features by lazy {
        FeatureRegistry.of(
            listOf(
                // Stands in for the profile menu, Home and the notifications: the ways the app reaches these screens.
                AppFeature { app ->
                    app.tab(MainDestination.HOME) { navigator ->
                        Column {
                            TextButton(onClick = { navigator.open(ComplaintRoute()) }) { Text("to complaints") }
                            TextButton(onClick = { navigator.open(ComplaintDetailsRoute("c-1")) }) { Text("to complaint c-1") }
                            TextButton(onClick = { navigator.open(IncidentReportsRoute()) }) { Text("to incidents") }
                            TextButton(onClick = { navigator.open(IncidentReportDetailsRoute("i-1")) }) { Text("to incident i-1") }
                        }
                    }
                },
                AppFeature { app -> ComplaintsFeature(sessionManager, messenger).register(app, complaintViewModels) },
                AppFeature { app -> IncidentReportsFeature(messenger).register(app, incidentViewModels) },
            ),
        )
    }

    private fun open(type: AccountType) {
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

    private val leak = Complaint(
        id = "c-1",
        subject = "Water leak",
        description = "The lobby floods",
        status = ComplaintStatus.PENDING,
        reviewStatus = ComplaintReviewStatus.PENDING_REVIEW,
        priority = 3,
        assignToRoleData = ComplaintParty(roleName = "Ops"),
        history = listOf(
            ComplaintHistoryEntry(
                action = "COMPLAINT_CREATED",
                actionBy = ComplaintActor(name = "Omar"),
                actionAssign = ComplaintActor(name = "Ops (Role)"),
                createdAt = Instant.parse("2026-12-01T08:00:00Z"),
            ),
        ),
    )

    private val fire = IncidentReport(
        id = "i-1",
        subject = "Fire alarm",
        description = "Smoke in the lobby",
        incidentType = IncidentType(id = "t-1", title = LocalizedText(mapOf("en" to "Fire"))),
        createdAt = Instant.parse("2026-12-01T08:00:00Z"),
        siteId = IncidentParty(id = "s-1", name = "North Gate"),
        guardId = IncidentParty(id = "g-1", name = "Omar"),
        companyResponse = listOf(IncidentResponseEntry(action = "underInvestigation", response = "Checking the cameras")),
    )

    @Test
    fun `a guard opens their complaint with its history, and writes a new one`() {
        complaints.rows = listOf(leak)
        complaints.roles = listOf(AssignableRole(id = "r-1", roleName = "Ops"))
        open(AccountType.GUARD)

        tap("to complaints")
        compose.onNodeWithText("The lobby floods").assertIsDisplayed()
        tapInList("Water leak")
        compose.onNodeWithText(string(R.string.complaint_details)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.complaint_history)).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText(string(R.string.complaint_was_submitted_and_assigned_to_action_assign_name_for_review, "Ops (Role)"))
            .performScrollTo()
            .assertIsDisplayed()
        pressBack()

        compose.onNode(hasContentDescription(string(R.string.complaints)) and hasClickAction()).performClick()
        compose.onNodeWithText(string(R.string.assign_to)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.task_priority_medium)).performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `the company opens its complaint lists from the menu`() {
        complaints.rows = listOf(leak.copy(canApprove = true))
        open(AccountType.COMPANY)

        tap("to complaints")
        compose.onNodeWithText(string(R.string.sites_management)).assertIsDisplayed()
        tap(string(R.string.employee))
        compose.onNodeWithText("Water leak").assertIsDisplayed()
        tapInList(string(R.string.approve))
        compose.onNodeWithText(string(R.string.approve_complaint)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.assignment_notes)).performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `a guard reads a report with the company's answer and changes it`() {
        incidents.rows = listOf(fire)
        open(AccountType.GUARD)

        tap("to incidents")
        compose.onNodeWithText("Fire alarm").assertIsDisplayed()
        // The card's buttons sit below the fold of a small phone, above the pinned add button.
        compose.onAllNodesWithText(string(R.string.view_details)).onFirst().performScrollTo().performClick()
        compose.onNodeWithText(string(R.string.incident_report_details)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.incident_report_company_response)).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Checking the cameras").performScrollTo().assertIsDisplayed()
        pressBack()

        compose.onNode(hasText(string(R.string.edit_report)) and hasClickAction()).performScrollTo().performClick()
        compose.onNodeWithText(string(R.string.update_incident_report)).assertIsDisplayed()
    }

    @Test
    fun `the company sees the tabs and assigns a report`() {
        incidents.rows = listOf(fire.copy(companyResponse = emptyList()))
        open(AccountType.COMPANY)

        tap("to incidents")
        compose.onNodeWithText(string(R.string.site_supervisor)).assertIsDisplayed()
        tap(string(R.string.employee))
        tapInList(string(R.string.assign))
        compose.onNodeWithText(string(R.string.assign_incident_report)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.incident_assign_type_hint)).assertIsDisplayed()
        compose.waitForIdle()
        assertTrue(incidents.calls.contains("roles"))
    }
}
