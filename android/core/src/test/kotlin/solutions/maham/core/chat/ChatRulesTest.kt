package solutions.maham.core.chat

import kotlin.time.Duration.Companion.minutes
import kotlin.time.Instant
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.model.AccountType
import solutions.maham.core.network.ApiJson

class ChatRulesTest {

    private fun thread(json: String): ChatThread = ApiJson.decodeFromString(ChatThread.serializer(), json)

    private fun message(json: String): ChatMessage = ApiJson.decodeFromString(ChatMessage.serializer(), json)

    @Test
    fun `an inbox row is read leniently, and a group is known by its type, its record or its id`() {
        val row = thread(
            """{"commonId":"group_g-1","unreadCount":"3","isStopped":"false","peer":"odd",
               "lastMessage":{"_id":"m-1","messageData":{"msg":"Hi","msgType":"1","media":[{"media":"chat/a.jpg"},{"media":""}]},"createdAt":"2026-12-01T10:00:00Z"}}""",
        )

        assertTrue(row.isGroup)
        assertEquals(3, row.unread)
        assertFalse(row.stopped)
        assertNull(row.peer)
        assertEquals("an attachment without a key is left out", listOf("chat/a.jpg"), row.lastMessage!!.media.map { it.key })
        assertTrue(thread("""{"commonId":"x","conversationType":"group"}""").isGroup)
        assertTrue(thread("""{"commonId":"x","group":{"_id":"g"}}""").isGroup)
        assertFalse(thread("""{"commonId":"a_b"}""").isGroup)
    }

    @Test
    fun `Send has something to send once there are words, files or a place, and an edit needs words`() {
        val empty = ChatState()
        assertFalse(empty.hasMessageToSend(""))
        assertFalse("spaces are not a message", empty.hasMessageToSend("   "))
        assertTrue(empty.hasMessageToSend("On my way"))

        val file = PendingChatMedia(localPath = "/tmp/a.jpg", name = "a.jpg", kind = ChatAttachmentKind.IMAGE)
        assertTrue(empty.copy(pendingMedia = listOf(file)).hasMessageToSend(""))
        assertTrue(empty.copy(pendingLocation = ChatPendingLocation(29.37, 47.98, "Gate 2")).hasMessageToSend(""))

        val editing = empty.copy(editingId = "m-1")
        assertFalse(editing.hasMessageToSend(" "))
        assertTrue(editing.hasMessageToSend("Corrected"))
    }

    @Test
    fun `an attachment's kind comes from its media type first, then from its name`() {
        assertEquals(ChatAttachmentKind.IMAGE, ChatAttachmentKind.detect("scan", "image/heic"))
        assertEquals(ChatAttachmentKind.PDF, ChatAttachmentKind.detect("a.bin", "application/pdf"))
        assertEquals(ChatAttachmentKind.DOCUMENT, ChatAttachmentKind.detect("a.DOCX", "application/octet-stream"))
        assertEquals(ChatAttachmentKind.VIDEO, ChatAttachmentKind.detect("clip.mov", null))
        assertEquals(ChatAttachmentKind.AUDIO, ChatAttachmentKind.detect("note.m4a", ""))
        assertNull(ChatAttachmentKind.detect("archive.zip", "application/zip"))
        assertEquals(5L, ChatAttachmentKind.IMAGE.maxMegabytes)
        assertEquals(30L, ChatAttachmentKind.VIDEO.maxMegabytes)
    }

    @Test
    fun `a stored file is shown by its message type, else by its name`() {
        assertEquals(ChatMediaKind.PDF, ChatMediaKind.of(ChatMediaItem(media = "chat/x", name = "Report.pdf"), ChatMessageType.MULTIPLE))
        assertEquals(ChatMediaKind.IMAGE, ChatMediaKind.of(ChatMediaItem(media = "chat/x.png?sig=1"), ChatMessageType.MULTIPLE))
        assertEquals(ChatMediaKind.VIDEO, ChatMediaKind.of(ChatMediaItem(media = "chat/x"), ChatMessageType.VIDEO))
        assertEquals(ChatMediaKind.DOCUMENT, ChatMediaKind.of(ChatMediaItem(media = "chat/a.doc"), ChatMessageType.IMAGE))
        assertEquals(ChatMediaKind.OTHER, ChatMediaKind.of(ChatMediaItem(media = "chat/x.bin"), ChatMessageType.MULTIPLE))
    }

    @Test
    fun `the thumbnail of a photo or a video sits in the thumbnail folder as a webp`() {
        assertEquals("chat/thumbnail/a.webp", chatThumbnailKey("chat/a.JPG"))
        assertEquals("/profile/thumbnail/b.webp", chatThumbnailKey("/profile/b.mp4?x=1"))
        assertNull(chatThumbnailKey("chat/a.pdf"))
        assertNull("a thumbnail has none of its own", chatThumbnailKey("chat/thumbnail/a.webp"))
    }

    @Test
    fun `a place is read from its coordinates, or from the maps link of an older message`() {
        val link = parseChatLocation("https://maps.google.com/?q=24.7136,46.6753 King Fahd Road")!!
        assertEquals(24.7136, link.latitude, 0.0)
        assertEquals(46.6753, link.longitude, 0.0)
        assertEquals("King Fahd Road", link.address)
        assertNull(parseChatLocation("no place here"))

        val located = message("""{"_id":"m","messageData":{"msg":"Gate 3","msgType":6,"latitude":"21.5","longitude":39.2}}""").location()!!
        assertEquals(ChatLocationText(21.5, 39.2, "Gate 3"), located)
        val photo = message("""{"_id":"m","messageData":{"msg":"https://maps.google.com/?q=1,2 x","msgType":2}}""")
        assertNull("only a text or a place message is about a place", photo.location())
    }

    @Test
    fun `a stopped conversation names why, from the viewer's side`() {
        assertEquals(ChatStopNotice.GUARD_SELF, ChatStopNotice.of(null, AccountType.GUARD))
        assertEquals(ChatStopNotice.GUARD, ChatStopNotice.of("GUARD_SITE_CHANGED", AccountType.SITE_SUPERVISOR))
        assertEquals(ChatStopNotice.SUPERVISOR_SELF, ChatStopNotice.of("SITE_SUPERVISOR_UNASSIGNED", AccountType.SITE_SUPERVISOR))
        assertEquals(ChatStopNotice.SUPERVISOR, ChatStopNotice.of("SITE_SUPERVISOR_UNASSIGNED", AccountType.GUARD))
        assertEquals(ChatStopNotice.DEACTIVATED, ChatStopNotice.of("USER_DEACTIVATED", AccountType.GUARD))
        assertEquals(ChatStopNotice.DELETED, ChatStopNotice.of("USER_DELETED", AccountType.COMPANY))
    }

    @Test
    fun `a group notice names the viewer as You, and a missing name too`() {
        val event = ChatSystemEvent(kind = "member_added", actorId = "me", actorName = "Sara", targetIds = listOf("u-2", "u-3"), targetNames = listOf("Omar", " "))

        assertEquals(
            ChatSystemLine.Added(ChatName.You, listOf(ChatName.Person("Omar"), ChatName.You)),
            ChatSystemLine.of(event, "fallback", "me"),
        )
        assertEquals(
            ChatSystemLine.Removed(ChatName.Person("Sara"), ChatName.You),
            ChatSystemLine.of(ChatSystemEvent(kind = "member_removed", actorId = "a", actorName = "Sara", targetIds = listOf("me"), targetNames = listOf("Me")), "", "me"),
        )
        assertEquals(ChatSystemLine.Left(ChatName.Person("Ali")), ChatSystemLine.of(ChatSystemEvent(kind = "member_left", actorName = "Ali"), "", "me"))
        assertEquals(ChatSystemLine.Plain("Group created"), ChatSystemLine.of(null, "Group created", "me"))
    }

    @Test
    fun `an inbox row previews its last message, a label for an attachment, or why it stopped`() {
        fun preview(json: String, viewer: AccountType = AccountType.COMPANY) = ChatPreview.of(thread(json), viewer, "me")

        assertEquals(ChatPreview.Text("Hello"), preview("""{"commonId":"a","lastMessage":{"messageData":{"msg":" Hello "}}}"""))
        assertEquals(
            ChatPreview.Label(ChatContentLabel.PHOTO),
            preview("""{"commonId":"a","lastMessage":{"messageData":{"msg":"","msgType":2,"media":[{"media":"chat/a.jpg"}]}}}"""),
        )
        assertEquals(
            ChatPreview.Label(ChatContentLabel.MEDIA),
            preview("""{"commonId":"a","lastMessage":{"messageData":{"msgType":5,"media":[{"media":"a"},{"media":"b"}]}}}"""),
        )
        assertEquals(
            ChatPreview.Text("Gate 3"),
            preview("""{"commonId":"a","lastMessage":{"messageData":{"msg":"https://maps.google.com/?q=1,2 Gate 3","msgType":6}}}"""),
        )
        assertEquals(
            ChatPreview.Stopped(ChatStopNotice.GUARD_SELF),
            preview("""{"commonId":"a","isStopped":true,"lastMessage":{"messageData":{"msg":"x"}}}""", AccountType.GUARD),
        )
        assertEquals(ChatPreview.Text("group about"), preview("""{"commonId":"group_1","group":{"description":"group about"}}"""))
        assertEquals(ChatPreview.None, preview("""{"commonId":"a"}"""))
    }

    @Test
    fun `a reply quotes the text, else names the attachment`() {
        assertEquals(ChatReplyLabel.None, ChatReplyLabel.of(null))
        assertEquals(ChatReplyLabel.Text("Hi"), ChatReplyLabel.of(ChatReplyPreview(messageData = ChatMessageData(msg = "Hi"))))
        assertEquals(
            ChatReplyLabel.Text("Report.pdf"),
            ChatReplyLabel.of(ChatReplyPreview(messageData = ChatMessageData(msgType = 8, media = listOf(ChatMediaItem(media = "chat/x.pdf", name = "Report.pdf"))))),
        )
        assertEquals(
            ChatReplyLabel.Label(ChatContentLabel.VIDEO),
            ChatReplyLabel.of(ChatReplyPreview(messageData = ChatMessageData(msgType = 3, media = listOf(ChatMediaItem(media = "chat/x"))))),
        )
        assertEquals(ChatReplyLabel.Label(ChatContentLabel.LOCATION), ChatReplyLabel.of(ChatReplyPreview(messageData = ChatMessageData(msgType = 6))))
    }

    @Test
    fun `a guard and a site supervisor get no chips for the platform accounts`() {
        assertFalse(ChatInboxFilter.ADMIN in ChatInboxFilter.shownTo(AccountType.GUARD))
        assertFalse(ChatInboxFilter.SUB_ADMIN in ChatInboxFilter.shownTo(AccountType.SITE_SUPERVISOR))
        assertEquals(ChatInboxFilter.entries, ChatInboxFilter.shownTo(AccountType.COMPANY))

        val unreadGuard = thread("""{"commonId":"a","unreadCount":1,"peer":{"_id":"u","userType":5}}""")
        assertTrue(ChatInboxFilter.UNREAD.matches(unreadGuard))
        assertTrue(ChatInboxFilter.EMPLOYEE.matches(unreadGuard))
        assertFalse(ChatInboxFilter.GROUPS.matches(unreadGuard))
    }

    @Test
    fun `contacts come in sections by account type, unknown types left out`() {
        val contacts = listOf(
            ChatContact(id = "1", userType = AccountType.COMPANY.value),
            ChatContact(id = "2", userType = AccountType.GUARD.value),
            ChatContact(id = "3", userType = 99),
            ChatContact(id = "4", userType = AccountType.GUARD.value),
        )

        val sections = chatContactSections(contacts)

        assertEquals(listOf(AccountType.GUARD, AccountType.COMPANY), sections.map { it.first })
        assertEquals(listOf("2", "4"), sections.first().second.map { it.key })
    }

    @Test
    fun `only the accounts the server allows create groups, and a group's name takes 3 to 100 characters`() {
        assertFalse(canCreateChatGroup(AccountType.GUARD))
        assertTrue(canCreateChatGroup(AccountType.SITE_SUPERVISOR))
        assertTrue(canCreateChatGroup(AccountType.COMPANY_ROLE))
        assertEquals(ChatGroupError.NAME_REQUIRED, chatGroupNameError(""))
        assertEquals(ChatGroupError.NAME_MIN, chatGroupNameError("ab"))
        assertEquals(ChatGroupError.NAME_MAX, chatGroupNameError("a".repeat(101)))
        assertNull(chatGroupNameError("abc"))
    }

    @Test
    fun `a text can be changed by its writer within the edit window of a running conversation`() {
        val sent = Instant.parse("2026-12-01T10:00:00Z")
        val text = ChatMessage(id = "m", from = "me", messageData = ChatMessageData(msg = "hi", msgType = 1), createdAt = sent)

        assertTrue(ChatState.canEdit(text, "me", isStopped = false, editWindowMinutes = 15, now = sent + 15.minutes))
        assertFalse(ChatState.canEdit(text, "me", isStopped = false, editWindowMinutes = 15, now = sent + 16.minutes))
        assertFalse("not the writer", ChatState.canEdit(text, "you", isStopped = false, editWindowMinutes = 15, now = sent))
        assertFalse("stopped", ChatState.canEdit(text, "me", isStopped = true, editWindowMinutes = 15, now = sent))
        assertFalse("the server said no", ChatState.canEdit(text.copy(canEdit = false), "me", isStopped = false, editWindowMinutes = 15, now = sent))
        assertFalse(
            "not a text",
            ChatState.canEdit(text.copy(messageData = ChatMessageData(msgType = 2)), "me", isStopped = false, editWindowMinutes = 15, now = sent),
        )
    }

    @Test
    fun `an attachment is sent under its own name, else the stored one, else one for its kind`() {
        assertEquals("a.jpg", PendingChatMedia("/cache/a.jpg", "dir/a.jpg", ChatAttachmentKind.IMAGE).sentName)
        assertEquals("b.pdf", PendingChatMedia("/cache/x", " ", ChatAttachmentKind.PDF, uploadedKey = "chat/b.pdf").sentName)
        assertEquals("file.mp4", PendingChatMedia("/cache/x", "", ChatAttachmentKind.VIDEO).sentName)
    }
}
