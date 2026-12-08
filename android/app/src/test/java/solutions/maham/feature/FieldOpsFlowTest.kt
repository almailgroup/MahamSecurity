package solutions.maham.feature

import android.os.Looper
import androidx.compose.foundation.layout.Column
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.remember
import androidx.compose.ui.hapticfeedback.HapticFeedback
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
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
import java.time.Duration
import kotlin.time.Duration.Companion.minutes
import kotlin.time.Instant
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.runBlocking
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.robolectric.Shadows.shadowOf
import solutions.maham.R
import solutions.maham.core.attendance.PunchGate
import solutions.maham.core.location.DevicePlace
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.PeerPerson
import solutions.maham.core.model.PeerVerification
import solutions.maham.core.model.PersonSummary
import solutions.maham.core.model.SelfieExistingAction
import solutions.maham.core.model.SelfieReminderActions
import solutions.maham.core.model.SelfieReminderPerson
import solutions.maham.core.model.SelfieRequest
import solutions.maham.core.model.SelfieShiftContext
import solutions.maham.core.model.SosHistoryEntry
import solutions.maham.core.model.SosReply
import solutions.maham.core.navigation.MainDestination
import solutions.maham.core.navigation.MainNavigationState
import solutions.maham.core.peer.PeerVerificationRecords
import solutions.maham.core.selfie.SelfieReminderRecords
import solutions.maham.core.session.SessionManager
import solutions.maham.core.storage.InMemoryPreferenceStore
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageEffect
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.feature.peer.AssignPeerVerificationViewModel
import solutions.maham.feature.peer.AssignedPeerVerificationsViewModel
import solutions.maham.feature.peer.PeerVerificationCaptureViewModel
import solutions.maham.feature.peer.PeerVerificationDetailsViewModel
import solutions.maham.feature.peer.PeerVerificationFeature
import solutions.maham.feature.peer.PeerVerificationListViewModel
import solutions.maham.feature.peer.PeerVerificationViewModels
import solutions.maham.feature.selfie.SelfieRequestDetailsViewModel
import solutions.maham.feature.selfie.SelfieRequestViewModels
import solutions.maham.feature.selfie.SelfieRequestsFeature
import solutions.maham.feature.selfie.SelfieRequestsViewModel
import solutions.maham.feature.sos.SosAlertDetailsViewModel
import solutions.maham.feature.sos.SosAlerter
import solutions.maham.feature.sos.SosFeature
import solutions.maham.feature.sos.SosHistoryViewModel
import solutions.maham.feature.sos.SosViewModel
import solutions.maham.feature.sos.SosViewModels
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.AssignPeerVerificationRoute
import solutions.maham.navigation.FeatureRegistry
import solutions.maham.navigation.MissedSelfieActionsRoute
import solutions.maham.navigation.PeerVerificationsRoute
import solutions.maham.navigation.SignedInNavHost
import solutions.maham.navigation.SosAlertDetailsRoute
import solutions.maham.navigation.SosAlertHistoryRoute
import solutions.maham.navigation.SosRoute
import solutions.maham.testing.FakeDeviceLocator
import solutions.maham.testing.FakeExportFileStore
import solutions.maham.testing.FakeShakeSensor
import solutions.maham.testing.FakeSystemSettings
import solutions.maham.testing.ScreenTest
import solutions.maham.testing.ScriptedDashboardRepository
import solutions.maham.testing.ScriptedHomeRepository
import solutions.maham.testing.ScriptedLookupRepository
import solutions.maham.testing.ScriptedPeerVerificationRepository
import solutions.maham.testing.ScriptedSelfieReminderRepository
import solutions.maham.testing.ScriptedSosRepository
import solutions.maham.testing.ScriptedTaskRepository
import solutions.maham.testing.ScriptedUploadRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.pendingCountsOf
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls
import solutions.maham.testing.testUser

/**
 * The SOS, peer verification and selfie request screens as the app wires them: the real
 * features in the real signed-in navigation, on a real session. Only the server, the phone's
 * sensors and Hilt are replaced.
 */
class FieldOpsFlowTest : ScreenTest() {

    private val time = TestTime(Instant.parse("2026-12-02T10:00:00Z"))
    private val messenger = AppMessenger()
    private val sos = ScriptedSosRepository()
    private val peers = ScriptedPeerVerificationRepository()
    private val selfies = ScriptedSelfieReminderRepository()
    private val peerRecords = PeerVerificationRecords()
    private val selfieRecords = SelfieReminderRecords()
    private val locator = FakeDeviceLocator(place = DevicePlace(29.37, 47.98, null))
    private val alerterScope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private lateinit var sessionManager: SessionManager
    private lateinit var alerter: SosAlerter
    private val felt = mutableListOf<HapticFeedbackType>()
    private val haptics = object : HapticFeedback {
        override fun performHapticFeedback(hapticFeedbackType: HapticFeedbackType) {
            felt += hapticFeedbackType
        }
    }

    @After
    fun tearDown() {
        alerterScope.coroutineContext[kotlinx.coroutines.Job]?.cancel()
    }

    private val sosViewModels = object : SosViewModels {
        @Composable
        override fun sos() = viewModel { SosViewModel(alerter, sessionManager, ScriptedHomeRepository(), locator, messenger, time, PunchGate()) }

        @Composable
        override fun history() = viewModel { SosHistoryViewModel(sos, sessionManager, time, testMediaUrls, messenger, FakeExportFileStore()) }

        @Composable
        override fun details(route: SosAlertDetailsRoute) = viewModel {
            SosAlertDetailsViewModel(route, sos, sessionManager, testMediaUrls, messenger, time)
        }
    }

    private val peerViewModels = object : PeerVerificationViewModels {
        @Composable override fun list() = viewModel { PeerVerificationListViewModel(peers, peerRecords, sessionManager, time) }

        @Composable override fun assigned() = viewModel { AssignedPeerVerificationsViewModel(peers, peerRecords, sessionManager) }

        @Composable
        override fun details(peerVerificationId: String) = viewModel {
            PeerVerificationDetailsViewModel(peerVerificationId, peers, peerRecords, sessionManager, testMediaUrls, messenger)
        }

        @Composable
        override fun assign(route: AssignPeerVerificationRoute) = viewModel { AssignPeerVerificationViewModel(route, peers, peerRecords, messenger) }

        @Composable
        override fun capture(peerVerificationId: String) = viewModel {
            PeerVerificationCaptureViewModel(peerVerificationId, peers, ScriptedUploadRepository(), peerRecords, locator, messenger, sessionManager)
        }
    }

    private val selfieViewModels = object : SelfieRequestViewModels {
        @Composable
        override fun list(route: MissedSelfieActionsRoute) = viewModel {
            SelfieRequestsViewModel(
                route,
                selfies, ScriptedLookupRepository(), ScriptedTaskRepository(), selfieRecords, sessionManager,
                pendingCountsOf(sessionManager, ScriptedDashboardRepository()), time, testMediaUrls, messenger, FakeExportFileStore(),
            )
        }

        @Composable
        override fun details(requestId: String) = viewModel {
            SelfieRequestDetailsViewModel(
                requestId, selfies, selfieRecords, sessionManager, pendingCountsOf(sessionManager, ScriptedDashboardRepository()), testMediaUrls, messenger,
            )
        }
    }

    private val features by lazy {
        FeatureRegistry.of(
            listOf(
                // Stands in for the profile menu, Home and the notifications: the ways the app reaches these screens.
                AppFeature { app ->
                    app.tab(MainDestination.HOME) { navigator ->
                        Column {
                            TextButton(onClick = { navigator.open(SosRoute) }) { Text("to sos") }
                            TextButton(onClick = { navigator.open(SosAlertHistoryRoute) }) { Text("to sos history") }
                            TextButton(onClick = { navigator.open(SosAlertDetailsRoute("sos-1")) }) { Text("to sos alert") }
                            TextButton(onClick = { navigator.open(PeerVerificationsRoute) }) { Text("to peer verification") }
                            TextButton(onClick = { navigator.open(MissedSelfieActionsRoute()) }) { Text("to selfie requests") }
                        }
                    }
                },
                AppFeature { app -> SosFeature(alerter, messenger).register(app, sosViewModels) },
                AppFeature { app -> PeerVerificationFeature(sessionManager, messenger).register(app, peerViewModels) },
                AppFeature { app -> SelfieRequestsFeature().register(app, selfieViewModels) },
            ),
        )
    }

    private fun open(type: AccountType) {
        sessionManager = runBlocking { signedInSession(testUser(type).copy(attendanceTimezone = "Asia/Kuwait")) }
        alerter = SosAlerter(sos, locator, InMemoryPreferenceStore(), sessionManager, FakeShakeSensor(), messenger, FakeSystemSettings(), time, alerterScope)
        val navigation = MainNavigationState(MainDestination.forAccountType(type), MainDestination.HOME)
        compose.setContent {
            CompositionLocalProvider(LocalHapticFeedback provides haptics) {
                MahamTheme {
                    val messages = remember { SnackbarHostState() }
                    MessageEffect(messenger.messages, messages)
                    SignedInNavHost(navigation = navigation, features = features, onSelectTab = { false }, onBackOnShell = {}, messages = messages)
                }
            }
        }
    }

    private fun tap(text: String) = compose.onNode(hasText(text) and hasClickAction()).performClick()

    private fun tapInList(text: String) {
        compose.onNode(hasScrollToNodeAction()).performScrollToNode(hasText(text) and hasClickAction())
        compose.onNode(hasText(text) and hasClickAction()).performSemanticsAction(SemanticsActions.OnClick)
    }

    @Test
    fun `a site supervisor opens the SOS screen, and its history from there`() {
        open(AccountType.SITE_SUPERVISOR)

        tap("to sos")
        compose.onNodeWithText(string(R.string.emergency)).assertIsDisplayed()
        compose.onNode(hasContentDescription(string(R.string.sos)) and hasClickAction()).performClick()
        compose.onNodeWithText(string(R.string.note_please_tap_on_sos_button_to_cancel_emergency_alert)).assertIsDisplayed()

        compose.onNode(hasContentDescription(string(R.string.sos_alert_history_title))).performClick()
        compose.onNodeWithText(string(R.string.sos_alert_history_empty_title)).assertIsDisplayed()
    }

    @Test
    fun `the SOS screen says what the button does, and the countdown is shown and felt each second`() {
        open(AccountType.SITE_SUPERVISOR)

        tap("to sos")
        compose.onNodeWithText(string(R.string.sos_instructions)).performScrollTo().assertIsDisplayed()
        compose.onNode(hasContentDescription(string(R.string.sos)) and hasClickAction()).performClick()

        compose.onNodeWithText("5").assertIsDisplayed()
        compose.runOnIdle { assertEquals(listOf(HapticFeedbackType.SegmentTick), felt) }
    }

    @Test
    fun `a sent alert is said on the SOS screen and felt, until the screen is left`() {
        open(AccountType.SITE_SUPERVISOR)
        tap("to sos")
        compose.onNode(hasContentDescription(string(R.string.sos)) and hasClickAction()).performClick()

        repeat(6) {
            shadowOf(Looper.getMainLooper()).idleFor(Duration.ofSeconds(1))
            compose.waitForIdle()
        }

        compose.onNodeWithText(string(R.string.sos_alert_desc)).assertIsDisplayed()
        assertEquals(1, sos.sent.size)
        compose.runOnIdle { assertEquals(HapticFeedbackType.Confirm, felt.last()) }

        compose.onNode(hasContentDescription(string(R.string.sos_alert_history_title))).performClick()
        pressBack()
        compose.onNodeWithText(string(R.string.sos_alert_desc)).assertDoesNotExist()
    }

    @Test
    fun `the company reads the history and replies to an alert`() {
        sos.history = listOf(
            SosHistoryEntry(id = "sos-1", message = "Fire at the north gate", createdAt = time.now - 5.minutes, sender = PersonSummary(id = "g-1", name = "Omar", userType = 5)),
        )
        sos.alert = {
            SosHistoryEntry(
                id = it,
                message = "Fire at the north gate",
                createdAt = time.now - 5.minutes,
                sender = PersonSummary(id = "g-1", name = "Omar", userType = 5),
                responses = listOf(SosReply(message = "Coming", user = PersonSummary(name = "Bilal", userType = 8))),
            )
        }
        open(AccountType.COMPANY)

        tap("to sos history")
        compose.onNodeWithText(string(R.string.today)).assertIsDisplayed()
        tapInList("\"Fire at the north gate\"")

        compose.onNodeWithText(string(R.string.sos_alert_details_title)).assertIsDisplayed()
        compose.onNodeWithText("Coming").performScrollTo().assertIsDisplayed()
        tap(string(R.string.reply))
        compose.onNodeWithText(string(R.string.sos_alert_details_reply_hint)).assertIsDisplayed()
    }

    @Test
    fun `a guard answers the checks assigned to them`() {
        peers.mine = listOf(PeerVerification(id = "pv-1", status = 0, guard = PeerPerson(id = "g-2", name = "Omar"), site = PeerPerson(id = "s-1", name = "North")))
        open(AccountType.GUARD)

        tap("to peer verification")
        tapInList("Omar")

        compose.onNodeWithText(string(R.string.peer_verification_capture_hint)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.peer_verification_take_photo)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.peer_verification_submit_note)).assertIsDisplayed()
    }

    @Test
    fun `the company opens a failed check and may close it or assign it again`() {
        peers.rows = listOf(
            PeerVerification(
                id = "pv-1",
                status = 2,
                failureReason = 1,
                guard = PeerPerson(id = "g-2", name = "Omar"),
                assignedBy = PeerPerson(id = "u-1", name = "Aisha", userType = 3),
            ),
        )
        open(AccountType.COMPANY)

        tap("to peer verification")
        compose.onNodeWithText(string(R.string.peer_verification_reason_deadline)).assertIsDisplayed()
        tapInList("Omar")

        compose.onNodeWithText(string(R.string.view_details)).assertIsDisplayed()
        tap(string(R.string.assign_peer_verification_again))
        compose.onAllNodesWithText(string(R.string.assign_peer_verification_again)).onFirst().assertIsDisplayed()
        assertEquals("colleagues(g-2, pv-1, null)", peers.calls.last())
    }

    @Test
    fun `the company reviews a missed request and opens one of its details`() {
        selfies.rows = {
            listOf(
                SelfieRequest(
                    id = "r-1",
                    status = 4,
                    siteStatus = 2,
                    companyStatus = 1,
                    guard = SelfieReminderPerson(id = "g-2", name = "Omar"),
                    site = SelfieReminderPerson(id = "s-1", name = "North"),
                ),
            )
        }
        selfies.actions = {
            SelfieReminderActions(shiftContext = SelfieShiftContext(displayableExistingActions = listOf(SelfieExistingAction(requestNumber = 1, type = 3, companyStatus = 2))))
        }
        open(AccountType.COMPANY)

        tap("to selfie requests")
        compose.onNodeWithText(string(R.string.missed_selfie_actions)).assertIsDisplayed()
        tapInList(string(R.string.approve))
        compose.onNodeWithText("${string(R.string.selfie_reminder_reason_label)} *").assertIsDisplayed()
        tap(string(R.string.cancel))

        tapInList("Omar")
        compose.onNodeWithText(string(R.string.selfie_reminder_details)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.attendance_approval_existing_actions_found)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.selfie_existing_action_missed_selfie)).performScrollTo().assertIsDisplayed()
        assertTrue("actions(r-1)" in selfies.calls)
    }
}
