package solutions.maham.feature

import androidx.compose.foundation.layout.Column
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.hasAnyAncestor
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasScrollToNodeAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onFirst
import androidx.compose.ui.test.onLast
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performScrollToNode
import androidx.compose.ui.test.performSemanticsAction
import androidx.lifecycle.viewmodel.compose.viewModel
import kotlin.time.Instant
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.delivery.DeliveryRecords
import solutions.maham.core.delivery.DeliveryStatus
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.AttendancePunch
import solutions.maham.core.model.DailyAttendance
import solutions.maham.core.model.Delivery
import solutions.maham.core.model.DeliveryActivity
import solutions.maham.core.model.DeliveryDocument
import solutions.maham.core.model.DeliveryPerson
import solutions.maham.core.model.DeliveryType
import solutions.maham.core.model.LocalizedText
import solutions.maham.core.model.RunningSchedule
import solutions.maham.core.model.ScheduleSite
import solutions.maham.core.model.Visitor
import solutions.maham.core.model.VisitorFile
import solutions.maham.core.model.VisitorHistory
import solutions.maham.core.model.VisitorPerson
import solutions.maham.core.model.VisitorScan
import solutions.maham.core.model.VisitorVehicle
import solutions.maham.core.navigation.MainDestination
import solutions.maham.core.navigation.MainNavigationState
import solutions.maham.core.network.ApiConfig
import solutions.maham.core.session.SessionManager
import solutions.maham.core.visitor.VisitorRecords
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageEffect
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.feature.deliveries.DeliveriesFeature
import solutions.maham.feature.deliveries.DeliveryDetailsViewModel
import solutions.maham.feature.deliveries.DeliveryListViewModel
import solutions.maham.feature.deliveries.DeliveryTypesViewModel
import solutions.maham.feature.deliveries.DeliveryViewModels
import solutions.maham.feature.visitors.VisitorDetailsRoute
import solutions.maham.feature.visitors.VisitorDetailsViewModel
import solutions.maham.feature.visitors.VisitorFormRoute
import solutions.maham.feature.visitors.VisitorFormViewModel
import solutions.maham.feature.visitors.VisitorListViewModel
import solutions.maham.feature.visitors.VisitorScanViewModel
import solutions.maham.feature.visitors.VisitorViewModels
import solutions.maham.feature.visitors.VisitorsFeature
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.DeliveryDetailsRoute
import solutions.maham.navigation.DeliveryRoute
import solutions.maham.navigation.DeliveryTypesRoute
import solutions.maham.navigation.FeatureRegistry
import solutions.maham.navigation.SignedInNavHost
import solutions.maham.navigation.VisitorLogRoute
import solutions.maham.testing.FakeAttendanceCameras
import solutions.maham.testing.FakeCameraPermission
import solutions.maham.testing.FakeExportFileStore
import solutions.maham.testing.FakePlateTextReader
import solutions.maham.testing.ScreenTest
import solutions.maham.testing.ScriptedDeliveryRepository
import solutions.maham.testing.ScriptedHomeRepository
import solutions.maham.testing.ScriptedLookupRepository
import solutions.maham.testing.ScriptedUploadRepository
import solutions.maham.testing.ScriptedVisitorRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls
import solutions.maham.testing.testUser

/**
 * The visitor and delivery screens as the app wires them: the real features in the real
 * signed-in navigation, on a real session. Only the server, the camera and Hilt are replaced.
 */
class VisitorDeliveryFlowTest : ScreenTest() {

    private val time = TestTime(Instant.parse("2026-12-02T10:00:00Z"))
    private val messenger = AppMessenger()
    private val visitors = ScriptedVisitorRepository()
    private val deliveries = ScriptedDeliveryRepository()
    private val home = ScriptedHomeRepository()
    private val visitorRecords = VisitorRecords()
    private val deliveryRecords = DeliveryRecords()
    private val config = ApiConfig("https://maham.solutions/api", "key", "iv", "key", "iv")
    private lateinit var sessionManager: SessionManager

    private val visitorViewModels = object : VisitorViewModels {
        @Composable
        override fun list(route: VisitorLogRoute) = viewModel {
            VisitorListViewModel(route, visitors, ScriptedLookupRepository(), home, visitorRecords, sessionManager, time, messenger, FakeExportFileStore())
        }

        @Composable
        override fun details(route: VisitorDetailsRoute) = viewModel {
            VisitorDetailsViewModel(route.visitorId, visitors, visitorRecords, sessionManager, testMediaUrls, config, time, messenger)
        }

        @Composable
        override fun form(route: VisitorFormRoute) = viewModel {
            VisitorFormViewModel(route, visitors, ScriptedUploadRepository(), visitorRecords, FakePlateTextReader(), sessionManager, time, testMediaUrls, messenger)
        }

        @Composable
        override fun scan() = viewModel { VisitorScanViewModel(visitors, visitorRecords, FakeCameraPermission(), messenger) }
    }

    private val deliveryViewModels = object : DeliveryViewModels {
        @Composable
        override fun list() = viewModel {
            DeliveryListViewModel(deliveries, ScriptedLookupRepository(), ScriptedUploadRepository(), deliveryRecords, sessionManager, time, messenger)
        }

        @Composable
        override fun details(route: DeliveryDetailsRoute) = viewModel {
            DeliveryDetailsViewModel(route.deliveryId, deliveries, ScriptedUploadRepository(), deliveryRecords, sessionManager, testMediaUrls, time, messenger)
        }

        @Composable
        override fun types() = viewModel { DeliveryTypesViewModel(deliveries, sessionManager, messenger) }
    }

    private val features by lazy {
        FeatureRegistry.of(
            listOf(
                // Stands in for the profile menu, Home and the notifications: the ways the app reaches these screens.
                AppFeature { app ->
                    app.tab(MainDestination.HOME) { navigator ->
                        Column {
                            TextButton(onClick = { navigator.open(VisitorLogRoute()) }) { Text("to visitors") }
                            TextButton(onClick = { navigator.open(DeliveryRoute) }) { Text("to deliveries") }
                            TextButton(onClick = { navigator.open(DeliveryDetailsRoute("d-1")) }) { Text("to delivery d-1") }
                            TextButton(onClick = { navigator.open(DeliveryTypesRoute) }) { Text("to delivery types") }
                        }
                    }
                },
                AppFeature { app -> VisitorsFeature(messenger, FakeAttendanceCameras()).register(app, visitorViewModels) },
                AppFeature { app -> DeliveriesFeature(messenger).register(app, deliveryViewModels) },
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

    private val sara = Visitor(
        id = "v-1",
        name = "Sara Ali",
        mobile = "+965 55512345",
        checkIn = Instant.parse("2026-12-02T06:00:00Z"),
        purpose = 2,
        civilId = "123456789012",
        visitorPassId = "VS-261202-1A2B3C",
        guard = VisitorPerson(id = "g-1", name = "Omar"),
        site = VisitorPerson(id = "s-1", name = "North Gate"),
        civilIdImages = listOf(VisitorFile(fileUrl = "document/civil.jpg")),
        vehicles = listOf(VisitorVehicle("AB12", "document/car.jpg", "img-1")),
    )

    @Test
    fun `a guard opens a visitor with its pass and scans, and changes it`() {
        visitors.rows = listOf(sara)
        visitors.history = { VisitorHistory(sara, listOf(VisitorScan(id = "h-1", location = "Lobby", scannedByName = "Ali"))) }
        open(AccountType.GUARD)

        tap("to visitors")
        compose.onNodeWithText(string(R.string.visitor_purpose_meeting)).assertIsDisplayed()
        tapInList("Sara Ali")

        compose.onNodeWithText(string(R.string.visitor_entry_title)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.duty_information)).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("AB12").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText(string(R.string.visitor_pass_qr_title)).performScrollTo().performClick()
        compose.onNodeWithText(string(R.string.visitor_pass_qr_scan_desc)).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Lobby").performScrollTo().assertIsDisplayed()

        compose.onNode(hasContentDescription(string(R.string.edit)) and hasClickAction()).performClick()
        compose.onNodeWithText(string(R.string.update_visitor_entry)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.has_vehicle_label)).performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `Check-out on a visitor's card saves at once, and the visitor shows as left`() {
        var stored = sara
        visitors.rows = listOf(sara)
        visitors.history = { VisitorHistory(stored, emptyList()) }
        open(AccountType.GUARD)

        tap("to visitors")
        compose.onNodeWithText("Sara Ali").assertIsDisplayed()
        stored = sara.copy(checkOut = Instant.parse("2026-12-02T10:00:00Z"))
        visitors.rows = listOf(stored)
        tapInList(string(R.string.attendance_check_out))

        compose.waitUntil { visitors.updated.isNotEmpty() }
        assertEquals("2026-12-02T13:00:00.000", visitors.updated.single().checkOut)
        assertEquals("123456789012", visitors.updated.single().civilId)
        assertEquals(listOf("document/civil.jpg"), visitors.updated.single().civilIdImages?.map { it.fileUrl })
        // The chip says the visitor left, and the card's button is gone.
        compose.onNodeWithText(string(R.string.checkout).uppercase()).assertIsDisplayed()
        compose.onNode(hasText(string(R.string.attendance_check_out)) and hasClickAction() and hasAnyAncestor(hasClickAction())).assertDoesNotExist()
    }

    @Test
    fun `Check-out on a visitor whose civil ID has no page opens the form, which says what is missing`() {
        val incomplete = sara.copy(civilIdImages = emptyList())
        visitors.rows = listOf(incomplete)
        visitors.history = { VisitorHistory(incomplete, emptyList()) }
        open(AccountType.GUARD)

        tap("to visitors")
        compose.onNodeWithText("Sara Ali").assertIsDisplayed()
        tapInList(string(R.string.attendance_check_out))

        compose.onNodeWithText(string(R.string.update_visitor_entry)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.civil_id_document_image_required)).performScrollTo().assertIsDisplayed()
        assertTrue(visitors.updated.isEmpty())
    }

    @Test
    fun `Check-out on the details of a visitor without a usable passport opens the form`() {
        val incomplete = sara.copy(civilId = null, civilIdImages = emptyList(), passportNumber = "A12")
        visitors.rows = listOf(incomplete)
        visitors.history = { VisitorHistory(incomplete, emptyList()) }
        open(AccountType.GUARD)

        tap("to visitors")
        tapInList("Sara Ali")
        compose.onNodeWithText(string(R.string.visitor_entry_title)).assertIsDisplayed()
        tap(string(R.string.attendance_check_out))

        compose.onNodeWithText(string(R.string.update_visitor_entry)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.civil_id_or_passport_required_error)).performScrollTo().assertIsDisplayed()
        assertTrue(visitors.updated.isEmpty())
    }

    @Test
    fun `a checked-in guard adds a visitor, and the form says what is missing`() {
        home.runningScheduleAnswer = { RunningSchedule(id = "sch-1", site = ScheduleSite(id = "s-1")) }
        home.attendanceAnswer = { listOf(DailyAttendance(id = "a-1", attendances = listOf(AttendancePunch(id = "p-1", checkIn = Instant.parse("2026-12-02T05:00:00Z"))))) }
        open(AccountType.GUARD)

        tap("to visitors")
        // The empty list names nothing but itself; its one add button stays at the foot of the screen.
        compose.onNodeWithText(string(R.string.no_visitor_found)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.show_visitor_list_desc)).assertDoesNotExist()
        compose.onNode(hasContentDescription(string(R.string.add_visitor_entry)) and hasClickAction()).performClick()

        compose.onAllNodesWithText(string(R.string.add_visitor_entry)).onFirst().assertIsDisplayed()
        compose.onNodeWithText(string(R.string.mobile_or_email_required_error)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.civil_id_or_passport_required_error)).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText(string(R.string.purpose_of_visit)).performScrollTo().performClick()
        compose.onNodeWithText(string(R.string.visitor_purpose_maintenance)).assertIsDisplayed()
    }

    @Test
    fun `the company reads the log and filters it`() {
        visitors.rows = listOf(sara)
        open(AccountType.COMPANY)

        tap("to visitors")
        compose.onNodeWithText("Sara Ali").assertIsDisplayed()
        compose.onNode(hasContentDescription(string(R.string.filter)) and hasClickAction()).performClick()
        compose.onNodeWithText(string(R.string.select_site)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.select_employee)).assertIsDisplayed()
    }

    @Test
    fun `a guard reports a parcel and accepts a waiting one`() {
        deliveries.types = listOf(DeliveryType(id = "t-1", title = LocalizedText(mapOf("en" to "Food"))))
        val waiting = Delivery(
            id = "d-1",
            origin = 2,
            status = DeliveryStatus.WAITING_FOR_GUARD.value,
            deliveryType = deliveries.types.single(),
            comment = "Lunch for room 4",
            site = DeliveryPerson("s-1", "North Gate"),
            activities = listOf(
                DeliveryActivity(action = 1, comment = "Lunch for room 4", actor = DeliveryPerson("s-1", "North Gate"), createdAt = Instant.parse("2026-12-02T08:00:00Z")),
                DeliveryActivity(action = 3, documents = listOf(DeliveryDocument(name = "slip.pdf", fileUrl = "document/slip.pdf"))),
            ),
        )
        deliveries.rows = listOf(waiting)
        open(AccountType.GUARD)

        tap("to deliveries")
        compose.onNodeWithText("Lunch for room 4").assertIsDisplayed()
        tap(string(R.string.delivery_report))
        compose.onNodeWithText(string(R.string.delivery_proof_required)).assertIsDisplayed()
        tap(string(R.string.delivery_save))
        compose.onNodeWithText(string(R.string.delivery_comment_required)).performScrollTo().assertIsDisplayed()
        tap(string(R.string.cancel))

        tapInList("Lunch for room 4")
        compose.onNodeWithText(string(R.string.delivery_details)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.delivery_accept_hint)).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText(string(R.string.delivery_action_reminded)).performScrollTo().assertIsDisplayed()
        tap(string(R.string.delivery_accept))
        compose.onNodeWithText(string(R.string.delivery_optional_comment)).assertIsDisplayed()
        compose.onAllNodesWithText(string(R.string.delivery_accept)).onLast().performClick()
        compose.waitForIdle()
        assertTrue(deliveries.calls.any { it.startsWith("accept(d-1") })
    }

    @Test
    fun `the company reads a delivery and manages the types`() {
        deliveries.rows = listOf(Delivery(id = "d-1", status = DeliveryStatus.RECEIVED.value))
        deliveries.types = listOf(DeliveryType(id = "t-1", title = LocalizedText(mapOf("en" to "Food"))))
        open(AccountType.COMPANY)

        tap("to delivery d-1")
        compose.onNodeWithText(string(R.string.delivery_view_only)).performScrollTo().assertIsDisplayed()
        pressBack()

        tap("to delivery types")
        compose.onNodeWithText("Food").assertIsDisplayed()
        compose.onNode(hasContentDescription(string(R.string.delivery_add_type)) and hasClickAction()).performClick()
        compose.onNodeWithText("AR *").assertIsDisplayed()
        tap(string(R.string.submit))
        compose.onNodeWithText(string(R.string.delivery_type_name_required, "English")).assertIsDisplayed()
    }
}
