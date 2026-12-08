package solutions.maham.feature.chat

import androidx.compose.runtime.snapshots.Snapshot
import kotlin.time.Instant
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.chat.ChatHub
import solutions.maham.core.chat.ChatInboxFilter
import solutions.maham.core.chat.ChatPane
import solutions.maham.core.chat.ChatPendingLocation
import solutions.maham.core.chat.ChatPickSource
import solutions.maham.core.location.DevicePlace
import solutions.maham.core.location.PlaceAddress
import solutions.maham.core.model.AccountType
import solutions.maham.core.realtime.ChatEvents
import solutions.maham.core.task.LocalFile
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.record
import solutions.maham.feature.auth.type
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.testing.FakeDeviceLocator
import solutions.maham.testing.FakeImageShrinker
import solutions.maham.testing.FakeSocketClient
import solutions.maham.testing.ScriptedUploadRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls
import solutions.maham.testing.testUser

@OptIn(ExperimentalCoroutinesApi::class)
class ChatViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val socket = FakeSocketClient()
    private val hub = ChatHub(socket)
    private val uploads = ScriptedUploadRepository().apply {
        answer = { "chat/a.jpg" }
        thumbnailOf = { "chat/thumbnail/a.webp" }
    }
    private val locator = FakeDeviceLocator()
    private val messenger = AppMessenger()

    private var hubRunning = false

    private suspend fun TestScope.viewModel(commonId: String? = null, senderId: String? = null, type: AccountType = AccountType.GUARD): ChatViewModel {
        if (!hubRunning) {
            hubRunning = true
            backgroundScope.launch { hub.run() }
        }
        return ChatViewModel(
            commonId,
            senderId,
            signedInSession(testUser(type)),
            hub,
            uploads,
            FakeImageShrinker(),
            TestTime(Instant.parse("2026-12-02T10:00:00Z")),
            locator,
            testMediaUrls,
            messenger,
            backgroundScope,
        )
    }

    private fun sent(event: String): List<JsonObject> = socket.sentWithPayload.filter { it.first == event }.map { it.second }

    private fun json(text: String) = Json.parseToJsonElement(text)

    @Test
    fun `a chat push opens its conversation, which asks for its messages once the socket is up`() = runTest {
        val viewModel = viewModel(commonId = "user-5_u-2", senderId = "u-2")

        assertEquals(ChatPane.THREAD, viewModel.state.value.chat.pane)
        assertEquals("u-2", viewModel.state.value.chat.activePeer?.key)

        socket.connect()

        assertEquals(json("""{"commonId":"user-5_u-2","page":1,"limit":50}"""), sent(ChatEvents.GET_MESSAGES).single())
        assertTrue("back leaves the conversation for the inbox", viewModel.back())
        assertEquals(ChatPane.INBOX, viewModel.state.value.chat.pane)
        assertFalse(viewModel.back())
    }

    @Test
    fun `Clear on an inbox that nothing matches shows every conversation and closes the search`() = runTest {
        val viewModel = viewModel()
        viewModel.controller.setFilter(ChatInboxFilter.UNREAD)
        viewModel.toggleInboxSearch()
        viewModel.inboxSearch.type("nobody")
        runCurrent()
        assertTrue(viewModel.state.value.chat.inboxOffersClear)

        viewModel.clearInboxFilterAndSearch()
        Snapshot.sendApplyNotifications()
        runCurrent()

        assertEquals(ChatInboxFilter.ALL, viewModel.state.value.chat.filter)
        assertEquals("", viewModel.state.value.chat.inboxQuery)
        assertFalse(viewModel.state.value.searchingInbox)
        assertFalse(viewModel.state.value.chat.inboxOffersClear)
    }

    @Test
    fun `a place is asked for with the permission first and is sent with its address`() = runTest {
        locator.permission = false
        val viewModel = viewModel(commonId = "user-5_u-2", senderId = "u-2")
        socket.connect()

        viewModel.chooseLocation()
        assertEquals(ChatEvent.AskLocationPermission, viewModel.events.first())

        locator.permission = true
        locator.place = DevicePlace(29.37, 47.98, PlaceAddress("Gate 3, Kuwait City", "", "", "", "", ""), accuracyMeters = 8.0)
        viewModel.onLocationPermission(granted = true)
        val found = ChatLocationSheet.Found(ChatPendingLocation(29.37, 47.98, "Gate 3, Kuwait City", 8.0))
        assertEquals(found, viewModel.state.value.location)

        viewModel.shareLocation(found.location)

        assertNull(viewModel.state.value.location)
        assertEquals(
            json("""{"to":"u-2","commonId":"user-5_u-2","messageData":{"msg":"Gate 3, Kuwait City","msgType":6,"media":[],"latitude":29.37,"longitude":47.98}}"""),
            sent(ChatEvents.SEND).single(),
        )
    }

    @Test
    fun `a refused location permission says the place is unavailable`() = runTest {
        val viewModel = viewModel(commonId = "user-5_u-2", senderId = "u-2")

        viewModel.onLocationPermission(granted = false)

        assertEquals(ChatLocationSheet.Unavailable, viewModel.state.value.location)
    }

    @Test
    fun `a photo is stored in the chat folder and the chat's notices reach the messenger`() = runTest {
        val shown = record(messenger)
        val viewModel = viewModel(commonId = "user-5_u-2", senderId = "u-2")
        socket.connect()

        viewModel.onPicked(listOf(LocalFile("/cache/a.jpg", "a.jpg", "image/jpeg", 10)), ChatPickSource.PHOTOS)
        viewModel.onPicked(listOf(LocalFile("/cache/a.jpg", "a.jpg", "image/jpeg", 10)), ChatPickSource.PDF)
        viewModel.composer.type("Gate")
        viewModel.controller.send()

        assertEquals(listOf("chat"), uploads.uploads.map { it.folder })
        assertEquals(uiText(R.string.chat_invalid_pdf), shown.single().text)
        assertEquals(MessageKind.ERROR, shown.single().kind)
        val message = sent(ChatEvents.SEND).single()["messageData"]
        assertEquals(
            json("""{"msg":"Gate","msgType":2,"media":[{"media":"chat/a.jpg","name":"a.jpg","thumbnail":"chat/thumbnail/a.webp","caption":""}]}"""),
            message,
        )
    }

    @Test
    fun `a guard gets no button for a new group, the company does`() = runTest {
        val guard = viewModel()
        assertFalse(guard.state.value.canCreateGroup)

        val company = viewModel(type = AccountType.COMPANY)
        assertTrue(company.state.value.canCreateGroup)
    }
}
