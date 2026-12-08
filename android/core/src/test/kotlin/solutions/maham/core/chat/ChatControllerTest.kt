package solutions.maham.core.chat

import java.io.File
import java.io.IOException
import kotlin.time.Duration.Companion.minutes
import kotlin.time.Instant
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.runTest
import kotlinx.serialization.json.JsonObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.model.AccountType
import solutions.maham.core.realtime.ChatEvents
import solutions.maham.core.realtime.FakeSocketClient
import solutions.maham.core.realtime.json
import solutions.maham.core.repository.StoredFile
import solutions.maham.core.repository.UploadRepository
import solutions.maham.core.task.LocalFile

@OptIn(ExperimentalCoroutinesApi::class)
class ChatControllerTest {

    private class Slot : ChatTextSlot {
        override var text: String = ""
    }

    private class FakeUploads : UploadRepository {
        val stored = mutableListOf<Pair<String, String>>()
        val deleted = mutableListOf<String>()
        var failure: Exception? = null

        override suspend fun uploadImage(file: File, contentType: String, folder: String): String {
            failure?.let { throw it }
            stored += file.path to folder
            return "$folder/${file.name}"
        }

        override suspend fun uploadFile(file: File, contentType: String, folder: String): String = error("not used")

        override suspend fun uploadWithThumbnail(file: File, contentType: String, folder: String): StoredFile {
            failure?.let { throw it }
            stored += file.path to folder
            return StoredFile("$folder/${file.name}", "$folder/thumbnail/${file.nameWithoutExtension}.webp")
        }

        override suspend fun delete(keys: List<String>) {
            deleted += keys
        }
    }

    private val socket = FakeSocketClient()
    private val hub = ChatHub(socket)
    private val uploads = FakeUploads()
    private val now = Instant.parse("2026-12-01T10:00:00Z")
    private val composer = Slot()
    private val groupName = Slot()
    private val groupDescription = Slot()
    private val notices = mutableListOf<ChatNotice>()

    private fun TestScope.controller(
        viewer: ChatViewer = ChatViewer("me", AccountType.COMPANY),
        shrinker: ImageShrinker = ImageShrinker { _, _ -> null },
    ): ChatController {
        backgroundScope.launch { hub.run() }
        val chat = ChatController(backgroundScope, backgroundScope, hub, uploads, shrinker, { now }, viewer, composer, groupName, groupDescription)
        backgroundScope.launch { chat.notices.collect { notices += it } }
        return chat
    }

    private fun sent(event: String): List<JsonObject> = socket.sentWithPayload.filter { it.first == event }.map { it.second }

    private fun receive(event: String, payload: String) = socket.receive(event, payload)

    private val inbox = """
        {"data":[
          {"commonId":"me_u-2","conversationType":"direct","unreadCount":2,"peer":{"_id":"u-2","name":"Omar","userType":5},
           "lastMessage":{"_id":"m-1","from":"u-2","messageData":{"msg":"Hi","msgType":1},"createdAt":"2026-12-01T09:00:00Z"}},
          {"commonId":"me_u-3","peer":{"_id":"u-3","name":"Lina"}},
          {"commonId":"group_g-1","group":{"_id":"g-1","name":"Night shift","createdBy":"me","commonId":"group_g-1"}},
          {"commonId":""}
        ],"meta":{"page":1,"limit":20,"total":45}}
    """

    /** Connects, loads the inbox and opens the conversation with Omar. */
    private fun TestScope.openOmar(): ChatController {
        val chat = controller()
        chat.start()
        socket.connect()
        receive(ChatEvents.INBOX, inbox)
        chat.openThread(chat.state.value.threads.first { it.key == "me_u-2" })
        receive(
            ChatEvents.MESSAGES,
            """{"conversation":{"commonId":"me_u-2","isStopped":false},
                "data":[{"_id":"m-1","from":"u-2","messageData":{"msg":"Hi","msgType":1},"createdAt":"2026-12-01T09:00:00Z"},
                        {"_id":"m-2","from":"me","messageData":{"msg":"On my way","msgType":1},"createdAt":"2026-12-01T09:55:00Z"},
                        {"_id":"m-3","from":"me","isDeleted":true}],
                "meta":{"editWindowMinutes":10}}""",
        )
        socket.sentWithPayload.clear()
        return chat
    }

    @Test
    fun `the inbox lists groups and the conversations that have a message, the latest first`() = runTest(UnconfinedTestDispatcher()) {
        val chat = controller()
        chat.start()
        socket.connect()

        assertEquals(json("""{"page":1,"limit":20}"""), sent(ChatEvents.GET_INBOX).single())
        receive(ChatEvents.INBOX, inbox)

        val state = chat.state.value
        assertEquals(ChatLoad.READY, state.inboxStatus)
        assertEquals("a row without an id is dropped", 3, state.threads.size)
        assertEquals(listOf("me_u-2", "group_g-1"), state.visibleThreads().map { it.key })
        assertTrue("20 of 45 rows are loaded", state.inboxHasMore)
        assertEquals(2, state.unreadTotal)

        chat.loadMoreInbox()
        assertEquals(json("""{"page":2,"limit":20}"""), sent(ChatEvents.GET_INBOX).last())
    }

    @Test
    fun `an inbox emptied by a chip or a search offers Clear, and the Groups chip alone does not`() {
        assertFalse(ChatState().inboxOffersClear)
        assertTrue(ChatState(filter = ChatInboxFilter.UNREAD).inboxOffersClear)
        assertTrue(ChatState(inboxQuery = "gate").inboxOffersClear)
        assertFalse("blank text searches nothing", ChatState(inboxQuery = "  ").inboxOffersClear)
        assertFalse(ChatState(filter = ChatInboxFilter.GROUPS).inboxOffersClear)
        assertTrue(ChatState(filter = ChatInboxFilter.GROUPS, inboxQuery = "gate").inboxOffersClear)
    }

    @Test
    fun `opening a conversation joins its room, asks for its messages and marks them read`() = runTest(UnconfinedTestDispatcher()) {
        val chat = controller()
        chat.start()
        socket.connect()
        receive(ChatEvents.INBOX, inbox)

        chat.openThread(chat.state.value.threads.first { it.key == "me_u-2" })

        assertEquals(json("""{"commonId":"me_u-2"}"""), sent(ChatEvents.JOIN).single())
        assertEquals(json("""{"commonId":"me_u-2","page":1,"limit":50}"""), sent(ChatEvents.GET_MESSAGES).single())
        assertEquals(json("""{"commonId":"me_u-2"}"""), sent(ChatEvents.READ).single())
        assertEquals(0, chat.state.value.threads.first { it.key == "me_u-2" }.unread)

        receive(ChatEvents.MESSAGES, """{"conversation":{"commonId":"other"},"data":[{"_id":"x"}]}""")
        assertTrue("another conversation's messages are ignored", chat.state.value.messages.isEmpty())
    }

    @Test
    fun `a conversation opened from a push before the socket is up asks for its messages once it connects`() = runTest(UnconfinedTestDispatcher()) {
        val chat = controller()

        chat.start(commonId = "me_u-2", senderId = "u-2")

        val state = chat.state.value
        assertEquals(ChatPane.THREAD, state.pane)
        assertEquals("me_u-2", state.activeCommonId)
        assertEquals("u-2", state.activePeer?.key)
        assertTrue("nothing goes out while the socket is down", socket.sentWithPayload.isEmpty())

        socket.connect()

        assertEquals(json("""{"commonId":"me_u-2","page":1,"limit":50}"""), sent(ChatEvents.GET_MESSAGES).single())

        receive(ChatEvents.MESSAGES, """{"conversation":{"commonId":"me_u-2"},"data":[{"_id":"m-1","messageData":{"msg":"Hi"}}]}""")
        socket.disconnect()
        socket.sentWithPayload.clear()
        socket.connect()

        assertEquals("a reconnect only joins the room again", json("""{"commonId":"me_u-2"}"""), sent(ChatEvents.JOIN).single())
        assertTrue(sent(ChatEvents.GET_MESSAGES).isEmpty())
    }

    @Test
    fun `a text is sent to the peer, shown at once, and replaced by the server's copy`() = runTest(UnconfinedTestDispatcher()) {
        val chat = openOmar()
        assertEquals("a deleted message is not shown", listOf("m-1", "m-2"), chat.state.value.messages.map { it.key })

        composer.text = "  Hello there "
        chat.send()

        assertEquals(
            json("""{"to":"u-2","commonId":"me_u-2","messageData":{"msg":"Hello there","msgType":1,"media":[]}}"""),
            sent(ChatEvents.SEND).single(),
        )
        assertEquals("", composer.text)
        val local = chat.state.value.messages.last()
        assertTrue(local.isLocal)
        assertEquals("Hello there", local.text)

        receive(
            ChatEvents.MESSAGE,
            """{"_id":"m-9","from":"me","to":"u-2","commonId":"me_u-2","messageData":{"msg":"Hello there","msgType":1},"createdAt":"2026-12-01T10:00:01Z"}""",
        )

        assertEquals(listOf("m-1", "m-2", "m-9"), chat.state.value.messages.map { it.key })
        assertTrue("the writer's own message needs no read receipt", sent(ChatEvents.READ).isEmpty())
    }

    @Test
    fun `a reply goes as its own event with the quoted message`() = runTest(UnconfinedTestDispatcher()) {
        val chat = openOmar()
        chat.beginReply(chat.state.value.messages.first())

        composer.text = "Yes"
        chat.send()

        assertEquals(
            json("""{"to":"u-2","commonId":"me_u-2","messageData":{"msg":"Yes","msgType":1,"media":[]},"replyMsgId":"m-1"}"""),
            sent(ChatEvents.REPLY).single(),
        )
        assertTrue(sent(ChatEvents.SEND).isEmpty())
        assertNull(chat.state.value.replyTo)
    }

    @Test
    fun `a message of another writer in the open conversation is marked read`() = runTest(UnconfinedTestDispatcher()) {
        val chat = openOmar()

        receive(ChatEvents.MESSAGE, """{"_id":"m-10","from":"u-2","to":"me","commonId":"me_u-2","messageData":{"msg":"Thanks"}}""")
        receive(ChatEvents.MESSAGE, """{"_id":"m-11","from":"u-7","to":"me","commonId":"me_u-7","messageData":{"msg":"Elsewhere"}}""")

        assertEquals(listOf("m-1", "m-2", "m-10"), chat.state.value.messages.map { it.key })
        assertEquals(json("""{"commonId":"me_u-2"}"""), sent(ChatEvents.READ).single())
    }

    @Test
    fun `photos are stored with their thumbnails and go with the text in one message`() = runTest(UnconfinedTestDispatcher()) {
        val chat = openOmar()

        chat.addPicked(
            listOf(LocalFile("/cache/a.jpg", "a.jpg", "image/jpeg", 1_000), LocalFile("/cache/b.png", "b.png", "image/png", 2_000)),
            ChatPickSource.PHOTOS,
        )

        assertEquals(listOf("/cache/a.jpg" to "chat", "/cache/b.png" to "chat"), uploads.stored)
        assertFalse(chat.state.value.uploading)
        assertEquals(3, chat.state.value.remainingFiles)

        composer.text = "See these"
        chat.send()

        assertEquals(
            json(
                """{"to":"u-2","commonId":"me_u-2","messageData":{"msg":"See these","msgType":5,"media":[
                     {"media":"chat/a.jpg","name":"a.jpg","thumbnail":"chat/thumbnail/a.webp","caption":""},
                     {"media":"chat/b.png","name":"b.png","thumbnail":"chat/thumbnail/b.webp","caption":""}]}}""",
            ),
            sent(ChatEvents.SEND).single(),
        )
        assertTrue(chat.state.value.pendingMedia.isEmpty())
    }

    @Test
    fun `one file is sent as the message type of its kind`() = runTest(UnconfinedTestDispatcher()) {
        val chat = openOmar()

        chat.addPicked(listOf(LocalFile("/cache/r.pdf", "r.pdf", "application/pdf", 10)), ChatPickSource.PDF)
        chat.send()

        val message = sent(ChatEvents.SEND).single()["messageData"] as JsonObject
        assertEquals(json("8"), message["msgType"])
        assertEquals(json("\"\""), message["msg"])
    }

    @Test
    fun `picked files are checked before anything is stored`() = runTest(UnconfinedTestDispatcher()) {
        val chat = openOmar()

        chat.addPicked(listOf(LocalFile("/cache/a.jpg", "a.jpg", "image/jpeg", 10)), ChatPickSource.PDF)
        chat.addPicked(listOf(LocalFile("/cache/a.pdf", "a.pdf", "application/pdf", 10)), ChatPickSource.DOCUMENT)
        chat.addPicked(List(6) { LocalFile("/cache/$it.jpg", "$it.jpg", "image/jpeg", 10) }, ChatPickSource.PHOTOS)
        chat.addPicked(listOf(LocalFile("/cache/a.zip", "a.zip", "application/zip", 10)), ChatPickSource.DOCUMENT)
        chat.addPicked(listOf(LocalFile("/cache/v.mp4", "v.mp4", "video/mp4", 31 * ChatLimits.MB)), ChatPickSource.VIDEOS)
        chat.addPicked(listOf(LocalFile("/cache/z", "z", "", 10)), ChatPickSource.VIDEOS)

        assertEquals(
            listOf(ChatNotice.InvalidPdf, ChatNotice.InvalidDocument, ChatNotice.MaxFiles, ChatNotice.InvalidDocument, ChatNotice.TooLarge(30)),
            notices,
        )
        assertEquals("a file of no known kind from the video picker is taken as a video", listOf("/cache/z" to "chat"), uploads.stored)
    }

    @Test
    fun `a picture over its limit is shrunk first, and refused when it cannot be`() = runTest(UnconfinedTestDispatcher()) {
        val big = LocalFile("/cache/big.jpg", "big.jpg", "image/jpeg", 6 * ChatLimits.MB)
        val shrunk = LocalFile("/cache/picked/big.jpg", "big.jpg", "image/jpeg", ChatLimits.MB)
        val shrinking = mutableListOf<Long>()
        val chat = controller(
            shrinker = ImageShrinker { file, maxBytes ->
                shrinking += maxBytes
                if (file.path == big.path) shrunk else null
            },
        )
        chat.start(commonId = "me_u-2", senderId = "u-2")

        chat.addPicked(listOf(big), ChatPickSource.PHOTOS)
        chat.addPicked(listOf(big.copy(path = "/cache/odd.jpg")), ChatPickSource.PHOTOS)

        assertEquals(listOf(5 * ChatLimits.MB, 5 * ChatLimits.MB), shrinking)
        assertEquals(listOf("/cache/picked/big.jpg" to "chat"), uploads.stored)
        assertEquals(listOf<ChatNotice>(ChatNotice.TooLarge(5)), notices)
    }

    @Test
    fun `a failed upload says so and keeps nothing`() = runTest(UnconfinedTestDispatcher()) {
        val chat = openOmar()
        uploads.failure = IOException("offline")

        chat.addPicked(listOf(LocalFile("/cache/a.jpg", "a.jpg", "image/jpeg", 10)), ChatPickSource.PHOTOS)

        assertEquals(listOf<ChatNotice>(ChatNotice.UploadFailed), notices)
        assertTrue(chat.state.value.pendingMedia.isEmpty())
        assertFalse(chat.state.value.uploading)
    }

    @Test
    fun `files taken out of a message, or left when the chat closes, are removed from storage`() = runTest(UnconfinedTestDispatcher()) {
        val chat = openOmar()
        chat.addPicked(
            listOf(LocalFile("/cache/a.jpg", "a.jpg", "image/jpeg", 10), LocalFile("/cache/b.jpg", "b.jpg", "image/jpeg", 10)),
            ChatPickSource.PHOTOS,
        )

        chat.removePending(0)
        assertEquals(listOf("chat/a.jpg", "chat/thumbnail/a.webp"), uploads.deleted)

        chat.close()
        assertEquals(listOf("chat/a.jpg", "chat/thumbnail/a.webp", "chat/b.jpg", "chat/thumbnail/b.webp"), uploads.deleted)
        assertEquals(json("""{"commonId":"me_u-2"}"""), sent(ChatEvents.LEAVE).single())
    }

    @Test
    fun `a place is sent with its coordinates and its address as the text`() = runTest(UnconfinedTestDispatcher()) {
        val chat = openOmar()

        chat.shareLocation(ChatPendingLocation(21.5, 39.25, "Gate 3, Jeddah", accuracyMeters = 12.0))

        assertEquals(
            json("""{"to":"u-2","commonId":"me_u-2","messageData":{"msg":"Gate 3, Jeddah","msgType":6,"media":[],"latitude":21.5,"longitude":39.25}}"""),
            sent(ChatEvents.SEND).single(),
        )
        assertNull(chat.state.value.pendingLocation)
    }

    @Test
    fun `a text is changed within the server's edit window only`() = runTest(UnconfinedTestDispatcher()) {
        val chat = openOmar()
        val mine = chat.state.value.messages.first { it.key == "m-2" }
        val theirs = chat.state.value.messages.first { it.key == "m-1" }
        assertEquals(10, chat.state.value.editWindowMinutes)

        chat.beginEdit(theirs)
        assertNull(chat.state.value.editingId)

        chat.beginEdit(mine)
        assertEquals("On my way", composer.text)
        composer.text = "Running late"
        chat.send()

        assertEquals(json("""{"messageId":"m-2","msg":"Running late"}"""), sent(ChatEvents.EDIT).single())
        assertNull(chat.state.value.editingId)
        assertFalse(
            "five minutes past the window",
            chat.canEdit(mine.copy(createdAt = now - 15.minutes)),
        )
    }

    @Test
    fun `a refused message is taken back and the server's reason is shown`() = runTest(UnconfinedTestDispatcher()) {
        val chat = openOmar()
        composer.text = "Hello"
        chat.send()

        receive(ChatEvents.ERROR, """{"event":"chatSend","message":"You cannot message this user"}""")

        assertTrue(chat.state.value.messages.none { it.isLocal })
        assertEquals(listOf<ChatNotice>(ChatNotice.Server("You cannot message this user")), notices)
    }

    @Test
    fun `a stopped conversation takes no message until it resumes`() = runTest(UnconfinedTestDispatcher()) {
        val chat = openOmar()

        receive(ChatEvents.CONVERSATION_STOPPED, """{"commonId":"me_u-2","stopReason":"USER_DEACTIVATED"}""")
        composer.text = "Hello"
        chat.send()

        assertTrue(chat.state.value.isStopped)
        assertEquals("USER_DEACTIVATED", chat.state.value.stopReason)
        assertFalse(chat.state.value.canAttach)
        assertTrue(sent(ChatEvents.SEND).isEmpty())

        receive(ChatEvents.CONVERSATION_RESUMED, """{"commonId":"me_u-2"}""")
        assertFalse(chat.state.value.isStopped)
    }

    @Test
    fun `a new conversation gets its id from its first message`() = runTest(UnconfinedTestDispatcher()) {
        val chat = controller()
        chat.start()
        socket.connect()
        chat.openNewChat()
        assertEquals(json("""{"page":1,"limit":20}"""), sent(ChatEvents.GET_CONTACTS).single())
        receive(ChatEvents.CONTACTS, """{"data":[{"_id":"u-5","name":"Nour","userType":5},{"name":"no id"}],"meta":{"total":1}}""")
        val nour = chat.state.value.contacts.single()

        chat.startWithContact(nour)
        composer.text = "Hello"
        chat.send()

        assertEquals(json("""{"to":"u-5","messageData":{"msg":"Hello","msgType":1,"media":[]}}"""), sent(ChatEvents.SEND).single())
        assertNull(chat.state.value.activeCommonId)

        receive(ChatEvents.MESSAGE, """{"_id":"m-20","from":"me","to":"u-5","commonId":"me_u-5","messageData":{"msg":"Hello","msgType":1}}""")

        assertEquals("me_u-5", chat.state.value.activeCommonId)
        assertEquals(json("""{"commonId":"me_u-5","page":1,"limit":50}"""), sent(ChatEvents.GET_MESSAGES).single())
        assertEquals(listOf("m-20"), chat.state.value.messages.map { it.key })
    }

    @Test
    fun `back steps out of the conversation, then lets the screen close`() = runTest(UnconfinedTestDispatcher()) {
        val chat = openOmar()

        assertTrue(chat.back())
        assertEquals(ChatPane.INBOX, chat.state.value.pane)
        assertEquals(json("""{"commonId":"me_u-2"}"""), sent(ChatEvents.LEAVE).single())

        assertFalse(chat.back())
    }

    @Test
    fun `a group needs a name of 3 characters and a member`() = runTest(UnconfinedTestDispatcher()) {
        val chat = controller()
        chat.start()
        socket.connect()
        chat.openCreateGroup()

        groupName.text = "ab"
        chat.submitCreateGroup()

        assertEquals(ChatGroupError.NAME_MIN, chat.state.value.groupNameError)
        assertEquals(ChatGroupError.MIN_MEMBERS, chat.state.value.groupMembersError)
        assertTrue(sent(ChatEvents.CREATE_GROUP).isEmpty())
    }

    @Test
    fun `the creator of a group returns to the inbox, other members stay where they are`() = runTest(UnconfinedTestDispatcher()) {
        val chat = openOmar()

        receive(ChatEvents.GROUP_CREATED, """{"group":{"_id":"g-2","name":"Day","createdBy":"boss"}}""")
        assertEquals("a member is not pulled out of the conversation", ChatPane.THREAD, chat.state.value.pane)
        assertTrue(notices.isEmpty())

        chat.back()
        chat.openCreateGroup()
        assertEquals(json("""{"page":1,"limit":50}"""), sent(ChatEvents.GET_GROUP_ELIGIBLE_CONTACTS).single())
        receive(ChatEvents.GROUP_ELIGIBLE_CONTACTS, """{"search":"","data":[{"_id":"u-2","name":"Omar"},{"_id":"me","name":"Me"}],"meta":{"total":2}}""")
        assertEquals(listOf("u-2"), chat.state.value.visibleEligibleContacts(chat.myId).map { it.key })
        chat.toggleMember("u-2")
        groupName.text = " Night team "
        chat.submitCreateGroup()

        assertEquals(json("""{"name":"Night team","memberIds":["u-2"]}"""), sent(ChatEvents.CREATE_GROUP).single())
        assertTrue(chat.state.value.submittingGroup)

        receive(ChatEvents.GROUP_CREATED, """{"group":{"_id":"g-3","name":"Night team","createdBy":"me"}}""")

        assertEquals(ChatPane.INBOX, chat.state.value.pane)
        assertFalse(chat.state.value.submittingGroup)
        assertEquals("", groupName.text)
        assertEquals(listOf<ChatNotice>(ChatNotice.GroupCreated), notices)
    }

    @Test
    fun `a guard cannot create a group`() = runTest(UnconfinedTestDispatcher()) {
        val chat = controller(viewer = ChatViewer("me", AccountType.GUARD))
        chat.start()

        chat.openCreateGroup()

        assertFalse(chat.canCreateGroup)
        assertEquals(ChatPane.INBOX, chat.state.value.pane)
    }

    @Test
    fun `a group's new picture is stored in the profile folder before the group is saved`() = runTest(UnconfinedTestDispatcher()) {
        val chat = controller()
        chat.start()
        socket.connect()
        receive(ChatEvents.INBOX, inbox)
        chat.openThread(chat.state.value.threads.first { it.key == "group_g-1" })
        assertTrue(chat.state.value.isGroupAdmin)

        chat.openEditGroup()
        assertEquals("Night shift", groupName.text)
        chat.chooseGroupImage(LocalFile("/cache/g.jpg", "g.jpg", "image/jpeg", 10))
        groupDescription.text = "Gate team"
        chat.submitEditGroup()

        assertEquals(listOf("/cache/g.jpg" to "profile"), uploads.stored)
        assertEquals(
            json("""{"commonId":"group_g-1","name":"Night shift","description":"Gate team","image":"profile/g.jpg"}"""),
            sent(ChatEvents.UPDATE_GROUP).single(),
        )

        receive(ChatEvents.GROUP_UPDATED, """{"saved":true,"commonId":"group_g-1","group":{"_id":"g-1","name":"Night shift","image":"profile/g.jpg","createdBy":"me"}}""")

        assertEquals(ChatPane.THREAD, chat.state.value.pane)
        assertEquals("profile/g.jpg", chat.state.value.activeGroup?.image)
        assertEquals(listOf<ChatNotice>(ChatNotice.GroupUpdated), notices)
    }

    @Test
    fun `a member removed from the open group is taken back to the inbox`() = runTest(UnconfinedTestDispatcher()) {
        val chat = controller()
        chat.start()
        socket.connect()
        receive(ChatEvents.INBOX, inbox)
        chat.openThread(chat.state.value.threads.first { it.key == "group_g-1" })

        receive(ChatEvents.GROUP_REMOVED, """{"commonId":"group_g-1","left":true}""")

        assertEquals(ChatPane.INBOX, chat.state.value.pane)
        assertTrue(chat.state.value.threads.none { it.key == "group_g-1" })
        assertEquals(listOf<ChatNotice>(ChatNotice.GroupLeft), notices)
    }
}
