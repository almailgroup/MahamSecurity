package solutions.maham.feature

import androidx.compose.foundation.layout.Column
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTextInput
import androidx.lifecycle.viewmodel.compose.viewModel
import kotlin.time.Instant
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.chat.ChatHub
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.AssignableRole
import solutions.maham.core.model.SupportMessage
import solutions.maham.core.model.SupportPerson
import solutions.maham.core.model.SupportTicket
import solutions.maham.core.model.User
import solutions.maham.core.navigation.MainDestination
import solutions.maham.core.navigation.MainNavigationState
import solutions.maham.core.realtime.ChatEvents
import solutions.maham.core.session.SessionManager
import solutions.maham.core.support.CreateSupportTicketBody
import solutions.maham.core.support.SupportListArgs
import solutions.maham.core.support.SupportTicketUpdates
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageEffect
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.feature.chat.ChatFeature
import solutions.maham.feature.chat.ChatViewModel
import solutions.maham.feature.chat.ChatViewModels
import solutions.maham.feature.support.SupportConversationViewModel
import solutions.maham.feature.support.SupportFeature
import solutions.maham.feature.support.SupportMenuViewModel
import solutions.maham.feature.support.SupportTicketAssignViewModel
import solutions.maham.feature.support.SupportTicketFormViewModel
import solutions.maham.feature.support.SupportTicketListViewModel
import solutions.maham.feature.support.SupportViewModels
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.ChatRoute
import solutions.maham.navigation.FeatureRegistry
import solutions.maham.navigation.SignedInNavHost
import solutions.maham.navigation.SupportTicketConversationRoute
import solutions.maham.navigation.SupportTicketsRoute
import solutions.maham.testing.FakeDeviceLocator
import solutions.maham.testing.FakeExportFileStore
import solutions.maham.testing.FakeImageShrinker
import solutions.maham.testing.FakeSocketClient
import solutions.maham.testing.ScreenTest
import solutions.maham.testing.ScriptedSupportTicketRepository
import solutions.maham.testing.ScriptedUploadRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.pendingCountsOf
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls
import solutions.maham.testing.testUser

/**
 * Contact support and the chat as the app wires them: the real features in the real signed-in
 * navigation, on a real session. Only the server, the socket and Hilt are replaced.
 */
class ChatSupportFlowTest : ScreenTest() {

    private val time = TestTime(Instant.parse("2026-12-02T10:00:00Z"))
    private val messenger = AppMessenger()
    private val server = ScriptedSupportTicketRepository()
    private val updates = SupportTicketUpdates()
    private val socket = FakeSocketClient()
    private val hub = ChatHub(socket)
    private val background = CoroutineScope(SupervisorJob() + Dispatchers.Unconfined)
    private lateinit var sessionManager: SessionManager

    @After
    fun stopHub() {
        background.cancel()
    }

    private val supportViewModels = object : SupportViewModels {
        @Composable
        override fun menu() = viewModel { SupportMenuViewModel(sessionManager, pendingCountsOf(sessionManager)) }

        @Composable
        override fun list(args: SupportListArgs) = viewModel(key = "list-$args") {
            SupportTicketListViewModel(args, server, updates, pendingCountsOf(sessionManager), sessionManager, time, messenger, FakeExportFileStore())
        }

        @Composable
        override fun form() = viewModel {
            SupportTicketFormViewModel(sessionManager, server, ScriptedUploadRepository(), updates, pendingCountsOf(sessionManager), messenger)
        }

        @Composable
        override fun conversation(route: SupportTicketConversationRoute) = viewModel {
            SupportConversationViewModel(
                route, sessionManager, server, ScriptedUploadRepository(), updates, pendingCountsOf(sessionManager), socket, testMediaUrls, time, messenger,
            )
        }

        @Composable
        override fun assign(ticketId: String) = viewModel {
            SupportTicketAssignViewModel(ticketId, server, updates, pendingCountsOf(sessionManager), messenger)
        }
    }

    private val chatViewModels = object : ChatViewModels {
        @Composable
        override fun chat(route: ChatRoute) = viewModel {
            ChatViewModel(
                route.commonId, route.senderId, sessionManager, hub, ScriptedUploadRepository(), FakeImageShrinker(), time, FakeDeviceLocator(),
                testMediaUrls, messenger, background,
            )
        }
    }

    private val features by lazy {
        FeatureRegistry.of(
            listOf(
                // Stands in for Settings, the profile menu and the notifications: the ways the app reaches these screens.
                AppFeature { app ->
                    app.tab(MainDestination.HOME) { navigator ->
                        Column {
                            TextButton(onClick = { navigator.open(SupportTicketsRoute) }) { Text("to support") }
                            TextButton(onClick = { navigator.open(ChatRoute()) }) { Text("to chat") }
                        }
                    }
                },
                AppFeature { app -> SupportFeature(sessionManager, messenger).register(app, supportViewModels) },
                AppFeature { app -> ChatFeature(messenger).register(app, chatViewModels) },
            ),
        )
    }

    private fun open(user: User) {
        sessionManager = runBlocking { signedInSession(user) }
        background.launch { hub.run() }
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
    fun `a guard writes a ticket for a role from the empty list, and the list loads again`() {
        server.roles = listOf(AssignableRole(id = "r-1", roleName = "Ops"), AssignableRole(id = "r-2", roleName = "HR"))
        open(testUser(AccountType.GUARD))

        tap("to support")
        compose.onNodeWithText(string(R.string.no_tickets_created_yet)).assertIsDisplayed()
        compose.onNode(hasContentDescription(string(R.string.create_new_ticket)) and hasClickAction()).performClick()

        compose.onAllNodes(hasSetTextAction())[0].performTextInput("Broken gate")
        compose.onAllNodes(hasSetTextAction())[1].performTextInput("The north gate does not close.")
        compose.onNodeWithText(string(R.string.assign_to)).performClick()
        tap("Ops")
        tap(string(R.string.submit))

        compose.waitForIdle()
        assertEquals(listOf(CreateSupportTicketBody("Broken gate", 2, "The north gate does not close.", emptyList(), "r-1")), server.created)
        compose.onNodeWithText(string(R.string.support_ticket)).assertIsDisplayed()
        assertEquals(2, server.queries.size)
    }

    @Test
    fun `with one role the ticket form shows it as chosen, with no picker, and sends the ticket to it`() {
        server.roles = listOf(AssignableRole(id = "r-1", roleName = "Ops"))
        open(testUser(AccountType.GUARD))

        tap("to support")
        compose.onNode(hasContentDescription(string(R.string.create_new_ticket)) and hasClickAction()).performClick()

        compose.onNodeWithText("Ops", substring = true).assertIsDisplayed().assert(hasClickAction().not())
        compose.onAllNodes(hasSetTextAction())[0].performTextInput("Broken gate")
        compose.onAllNodes(hasSetTextAction())[1].performTextInput("The north gate does not close.")
        tap(string(R.string.submit))

        compose.waitForIdle()
        assertEquals(listOf(CreateSupportTicketBody("Broken gate", 2, "The north gate does not close.", emptyList(), "r-1")), server.created)
    }

    @Test
    fun `the company opens its employees' tickets from the support menu and reads an approved one`() {
        server.rows = listOf(
            SupportTicket(ticketId = "t-1", userType = AccountType.GUARD.value, subject = "Broken gate", status = 1, reviewStatus = 1),
        )
        server.messages = listOf(SupportMessage(id = "m-1", ticketId = "t-1", message = "The gate is broken", userData = SupportPerson(userType = 5)))
        open(testUser(AccountType.COMPANY))

        tap("to support")
        compose.onNodeWithText(string(R.string.admin)).assertIsDisplayed()
        tap(string(R.string.employee))
        tap("Broken gate")

        compose.onNodeWithText("The gate is broken").assertIsDisplayed()
        compose.onNodeWithText(string(R.string.ticket_approved_view_only)).assertIsDisplayed()
    }

    @Test
    fun `the chat opens on the inbox and lists a conversation the server sends`() {
        open(testUser(AccountType.GUARD))
        socket.connect()

        tap("to chat")
        compose.waitForIdle()
        assertEquals("the inbox is asked for on connect and when the chat opens", 2, socket.sentWithPayload.count { it.first == ChatEvents.GET_INBOX })
        socket.receive(
            ChatEvents.INBOX,
            """{"data":[{"commonId":"user-5_u-2","peer":{"_id":"u-2","name":"Omar Hassan","userType":8},
                "lastMessage":{"_id":"m-1","from":"u-2","messageData":{"msg":"See you at the gate"},"createdAt":"2026-12-02T09:00:00Z"}}],
                "meta":{"page":1,"limit":20,"total":1}}""",
        )

        compose.onNodeWithText("Omar Hassan").assertIsDisplayed()
        compose.onNodeWithText("See you at the gate", substring = true).assertIsDisplayed()
    }
}
