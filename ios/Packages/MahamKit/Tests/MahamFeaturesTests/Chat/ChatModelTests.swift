import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

@Suite("Chat: the hub")
@MainActor
struct ChatHubTests {
    @Test("every chat event of the server has a handler, and the inbox is asked for on each connection")
    func registers() async {
        let harness = await ChatHarness(accountType: .guard)

        #expect(Set(ChatServerEvent.allCases.map(\.rawValue)).isSubset(of: harness.socket.handledEvents))
        harness.socket.establish()
        #expect(harness.payloads(ChatClientEvent.getInbox) == [["page": 1, "limit": 20]])
    }

    @Test("the unread count comes from the inbox's total, or from its rows")
    func unread() async {
        let harness = await ChatHarness(accountType: .guard)

        harness.deliver(.inbox, ChatSample.inbox([], unreadTotal: 7))
        #expect(harness.hub.unreadCount == 7)
        harness.deliver(.inbox, ["data": [["commonId": "a", "unreadCount": 2], ["commonId": "b", "unreadCount": "3"]]])
        #expect(harness.hub.unreadCount == 5)
    }

    @Test("a new message or a change to a conversation asks for the inbox again; a page of messages does not")
    func refreshes() async {
        let harness = await ChatHarness(accountType: .guard)

        harness.deliver(.message, ChatSample.message("m-1", from: "u-2"))
        harness.deliver(.groupRemoved, ["commonId": "group_1"])
        harness.deliver(.messages, ["data": []])

        #expect(harness.payloads(ChatClientEvent.getInbox).count == 2)
    }

    @Test("signing out clears the count, and a request leaves out what is not there")
    func signOutAndEmit() async throws {
        let harness = await ChatHarness(accountType: .guard)
        harness.deliver(.inbox, ChatSample.inbox([], unreadTotal: 4))

        harness.hub.emit(ChatClientEvent.getContacts, ["search": nil, "page": .int(1)])
        await harness.menu.session.forceSignOut()

        #expect(harness.payloads(ChatClientEvent.getContacts) == [["page": 1]])
        #expect(harness.hub.unreadCount == 0)
    }

    @Test("the profile menu's Chat row shows the unread count")
    func menuBadge() async {
        let harness = await ChatHarness(accountType: .guard)
        let menu = ProfileMenuModel(
            session: harness.menu.session,
            navigation: harness.menu.navigation,
            counts: harness.menu.counts,
            users: harness.menu.users,
            messages: harness.menu.messages,
            unreadChats: { [hub = harness.hub] in hub.unreadCount }
        )

        harness.deliver(.inbox, ChatSample.inbox([], unreadTotal: 120))

        #expect(menu.entries.first { $0.id == "chat" }?.badge == 120)
    }
}

@Suite("Chat: the screen's place on the stack")
@MainActor
struct ChatStackTests {
    @Test("a chat covered by another screen or tab is still on its stack; one taken off is not")
    func onStack() {
        let navigation = NavigationState()
        navigation.start(for: .guard)
        navigation.push(.chat)
        navigation.push(.notifications)
        navigation.select(.setting)

        #expect(navigation.isOnStack(.chat))
        navigation.select(.home)
        navigation.popToRoot()
        #expect(!navigation.isOnStack(.chat))
    }

    @Test("two conversations opened in a row: the chat screen stays and leaves only the first")
    func secondNotification() async {
        let harness = await ChatHarness(accountType: .guard)
        let navigation = NavigationState()
        navigation.start(for: .guard)
        navigation.handConversations(to: harness.hub)
        let first = Route.chatConversation(ChatOpenArguments(commonID: "c-1", senderID: "u-1"))
        navigation.open(first, in: .home)
        let model = harness.model(initial: ChatOpenArguments(commonID: "c-1", senderID: "u-1"))
        await model.start()

        navigation.open(.chatConversation(ChatOpenArguments(commonID: "c-2", senderID: "u-2")), in: .home)

        #expect(navigation.path(for: .home) == [first])
        #expect(model.activeCommonID == "c-2")
        #expect(model.activePeer?.id == "u-2")
        #expect(harness.payloads(ChatClientEvent.leave) == [["commonId": "c-1"]])
        #expect(harness.payloads(ChatClientEvent.join) == [["commonId": "c-1"], ["commonId": "c-2"]])

        // The same notification again, after the user moved on to another conversation.
        model.openConversation(ChatOpenArguments(commonID: "c-3"))
        navigation.open(first, in: .home)
        #expect(model.activeCommonID == "c-1")
        #expect(harness.payloads(ChatClientEvent.leave) == [["commonId": "c-1"], ["commonId": "c-2"], ["commonId": "c-3"]])
    }

    @Test("a chat on another tab is shown with nothing above it, and only one chat screen stays")
    func chatOnAnotherTab() async {
        let harness = await ChatHarness(accountType: .guard)
        let navigation = NavigationState()
        navigation.start(for: .guard)
        navigation.handConversations(to: harness.hub)
        navigation.select(.setting)
        navigation.push(.profileMenu)
        navigation.push(.chat)
        navigation.push(.notifications)
        navigation.select(.home)
        let model = harness.model()
        await model.start()

        navigation.open(.chatConversation(ChatOpenArguments(commonID: "c-2")), in: .home)

        #expect(navigation.selection == .setting)
        #expect(navigation.path(for: .setting) == [.profileMenu, .chat])
        #expect(navigation.path(for: .home).isEmpty)
        #expect(model.pane == .thread)
        #expect(model.activeCommonID == "c-2")
        #expect(harness.payloads(ChatClientEvent.leave).isEmpty)
    }

    @Test("without an open chat screen, or once it closed, the conversation opens on a new screen")
    func noOpenChat() async {
        let harness = await ChatHarness(accountType: .guard)
        let navigation = NavigationState()
        navigation.start(for: .guard)
        navigation.handConversations(to: harness.hub)
        let second = Route.chatConversation(ChatOpenArguments(commonID: "c-2"))

        navigation.open(second, in: .home)
        #expect(navigation.path(for: .home) == [second])

        let model = harness.model(initial: ChatOpenArguments(commonID: "c-2"))
        await model.start()
        model.close()
        navigation.select(.setting)
        let third = Route.chatConversation(ChatOpenArguments(commonID: "c-3"))
        navigation.open(third, in: .home)
        #expect(navigation.selection == .home)
        #expect(navigation.path(for: .home) == [third])
        #expect(model.activeCommonID == "c-2")
    }
}

@Suite("Chat: inbox and contacts")
@MainActor
struct ChatInboxTests {
    @Test("the inbox is asked for, shown newest first, and filtered as the Flutter chips do")
    func inbox() async {
        let harness = await ChatHarness(accountType: .company)
        let model = harness.model()
        await model.start()

        #expect(harness.payloads(ChatClientEvent.getInbox).last == ["page": 1, "limit": 20])
        #expect(model.inboxStatus == .loading)

        harness.deliver(.inbox, ChatSample.inbox([
            ChatSample.directThread("c-1", peer: ChatSample.contact("g-1", name: "Fahad", type: .guard),
                                    last: ChatSample.message("m-1", from: "g-1", createdAt: "2023-11-14T20:00:00.000Z"), unread: 2),
            ChatSample.directThread("c-2", peer: ChatSample.contact("s-1", name: "Omar", type: .siteSupervisor),
                                    last: ChatSample.message("m-2", from: "s-1", text: "Shift", createdAt: "2023-11-14T21:00:00.000Z")),
            ChatSample.directThread("c-3", peer: ChatSample.contact("s-2", name: "Lina", type: .siteSupervisor)),
            ChatSample.groupThread("group_1", name: "Night", createdBy: "x"),
        ]))

        #expect(model.inboxStatus == .ready)
        #expect(model.visibleThreads().map(\.commonID) == ["c-2", "c-1", "group_1"])
        model.setFilter(.unread)
        #expect(model.visibleThreads().map(\.commonID) == ["c-1"])
        model.setFilter(.groups)
        #expect(model.visibleThreads().map(\.commonID) == ["group_1"])
        model.setFilter(.supervisor)
        #expect(model.visibleThreads().map(\.commonID) == ["c-2"])
        model.setFilter(.all)
        model.setInboxQuery(" fah ")
        #expect(model.visibleThreads().map(\.commonID) == ["c-1"])
        #expect(model.unreadBadge == "2")
        #expect(model.inboxFilters.contains(.admin))
    }

    @Test("guards and site supervisors do not see the admin filters, and only managers start groups")
    func filtersAndGroups() async {
        let guardModel = await ChatHarness(accountType: .guard).model()
        let supervisorModel = await ChatHarness(accountType: .siteSupervisor).model()

        #expect(!guardModel.inboxFilters.contains(.admin))
        #expect(!guardModel.inboxFilters.contains(.subAdmin))
        #expect(!guardModel.canCreateGroup)
        #expect(supervisorModel.canCreateGroup)
    }

    @Test("without an answer in twelve seconds the inbox shows its error")
    func timeout() async {
        let harness = await ChatHarness(accountType: .guard)
        let model = harness.model(timekeeper: harness.time.running)

        await model.start()

        #expect(await eventually { model.inboxStatus == .error })
    }

    @Test("the contacts are searched after a pause, older answers are dropped, and people in a conversation are left out")
    func contacts() async {
        let harness = await ChatHarness(accountType: .company)
        let model = harness.model(timekeeper: harness.searchOnly)
        await model.start()
        harness.deliver(.inbox, ChatSample.inbox([
            ChatSample.directThread("c-1", peer: ChatSample.contact("g-1", name: "Fahad", type: .guard), last: ChatSample.message("m-1", from: "g-1")),
            ChatSample.directThread("c-2", peer: ChatSample.contact("g-9", name: "Quiet", type: .guard)),
        ]))

        model.openNewChat()
        #expect(model.pane == .contacts)
        #expect(harness.payloads(ChatClientEvent.getContacts).last == ["page": 1, "limit": 20])
        model.contactSearchChanged("  ali ")
        #expect(await eventually { harness.payloads(ChatClientEvent.getContacts).count == 2 })
        #expect(harness.payloads(ChatClientEvent.getContacts).last == ["search": "ali", "page": 1, "limit": 20])

        // The answer to the first request is stale.
        harness.deliver(.contacts, ["data": [ChatSample.contact("x", name: "Stale", type: .guard)]])
        #expect(model.contacts.isEmpty)
        harness.deliver(.contacts, ["data": [
            ChatSample.contact("g-1", name: "Fahad", type: .guard),
            ChatSample.contact("r-1", name: "Rana", type: .companyRole),
            ChatSample.contact("a-1", name: "Ali", type: .guard),
        ], "meta": ["total": 3, "limit": 20]])

        #expect(model.contactsStatus == .ready)
        // The peer of a conversation without messages is offered too, when the search finds them.
        #expect(model.visibleContacts().map(\.id) == ["r-1", "a-1"])
        #expect(ChatModel.sections(of: model.visibleContacts()).map(\.type) == [.guard, .companyRole])
        model.back()
        #expect(model.pane == .inbox)
    }
}

@Suite("Chat: conversations")
@MainActor
struct ChatConversationTests {
    private func openDirect(_ harness: ChatHarness, _ model: ChatModel) async {
        await model.start()
        harness.deliver(.inbox, ChatSample.inbox([
            ChatSample.directThread("c-1", peer: ChatSample.contact("u-2", name: "Ali", type: .guard),
                                    last: ChatSample.message("m-0", from: "u-2"), unread: 3),
        ]))
        model.openThread(model.threads[0])
    }

    @Test("opening a conversation joins it, asks for its messages and marks it read")
    func open() async {
        let harness = await ChatHarness(accountType: .company)
        let model = harness.model()

        await openDirect(harness, model)

        #expect(model.pane == .thread)
        #expect(model.threads[0].unreadCount == 0)
        #expect(harness.payloads(ChatClientEvent.join) == [["commonId": "c-1"]])
        #expect(harness.payloads(ChatClientEvent.getMessages) == [["commonId": "c-1", "page": 1, "limit": 50]])
        #expect(harness.payloads(ChatClientEvent.read) == [["commonId": "c-1"]])

        harness.deliver(.messages, [
            "data": [ChatSample.message("m-1", from: "u-2"), ChatSample.message("m-2", from: harness.myID, extra: ["isDeleted": true])],
            "meta": ["editWindowMinutes": 30],
            "conversation": ["commonId": "c-1", "isStopped": true, "stopReason": "USER_DEACTIVATED"],
        ])

        #expect(model.messages.map(\.id) == ["m-1"])
        #expect(model.editWindowMinutes == 30)
        #expect(model.stoppedText == .chatStopDeactivated)
        #expect(model.threads[0].isStopped)
    }

    @Test("a notification opens its conversation with the sender as the peer")
    func initial() async {
        let harness = await ChatHarness(accountType: .guard)
        let model = harness.model(initial: ChatOpenArguments(commonID: "c-7", senderID: "u-3"))

        await model.start()

        #expect(model.pane == .thread)
        #expect(model.activeCommonID == "c-7")
        #expect(model.activePeer?.id == "u-3")
        #expect(harness.payloads(ChatClientEvent.getMessages).first == ["commonId": "c-7", "page": 1, "limit": 50])
    }

    @Test("a conversation opened before the socket was up asks for its messages once it connects")
    func connectsLater() async {
        let harness = await ChatHarness(accountType: .guard)
        harness.socket.isConnected = false
        let model = harness.model(initial: ChatOpenArguments(commonID: "c-7"))
        await model.start()
        #expect(harness.payloads(ChatClientEvent.getMessages).isEmpty)

        harness.socket.establish()

        #expect(harness.payloads(ChatClientEvent.getMessages) == [["commonId": "c-7", "page": 1, "limit": 50]])
        #expect(harness.payloads(ChatClientEvent.getInbox) == [["page": 1, "limit": 20]])
    }

    @Test("a first message to a contact has no conversation yet; the server's copy opens it")
    func firstMessage() async {
        let harness = await ChatHarness(accountType: .company)
        let model = harness.model()
        await model.start()
        model.openNewChat()

        model.startWithContact(ChatContact(id: "u-5", name: "Mona", userType: 5))
        model.messageText = "  Hello there  "
        model.send()

        #expect(harness.payloads(ChatClientEvent.send) == [[
            "to": "u-5",
            "messageData": ["msg": "Hello there", "msgType": 1, "media": []],
        ]])
        #expect(model.messages.first?.id.hasPrefix("local-") == true)
        #expect(model.messageText.isEmpty)

        harness.deliver(.message, ChatSample.message("m-9", from: harness.myID, to: "u-5", commonID: "c-new", text: "Hello there"))

        #expect(model.activeCommonID == "c-new")
        #expect(model.messages.map(\.id) == ["m-9"])
        #expect(model.threads.first?.commonID == "c-new")
        #expect(harness.payloads(ChatClientEvent.getMessages).last == ["commonId": "c-new", "page": 1, "limit": 50])
    }

    @Test("a reply names the message and uses the reply event; a refused send takes the message back")
    func replyAndRefusal() async {
        let harness = await ChatHarness(accountType: .company)
        let model = harness.model()
        await openDirect(harness, model)
        harness.deliver(.messages, ["data": [ChatSample.message("m-1", from: "u-2")], "conversation": ["commonId": "c-1"]])

        model.beginReply(model.messages[0])
        model.messageText = "Yes"
        model.send()

        #expect(harness.payloads(ChatClientEvent.reply) == [[
            "to": "u-2", "commonId": "c-1", "replyMsgId": "m-1",
            "messageData": ["msg": "Yes", "msgType": 1, "media": []],
        ]])
        #expect(model.replyTo == nil)

        harness.deliver(.error, ["event": "chatReply", "error": "chat.error", "message": "Something went wrong with chat."])

        #expect(model.messages.map(\.id) == ["m-1"])
        #expect(harness.notice == .verbatim("Something went wrong with chat."))
    }

    @Test("own text messages can be edited within the window; the edit is sent as such")
    func edit() async {
        let harness = await ChatHarness(accountType: .company)
        let model = harness.model()
        await openDirect(harness, model)
        let now = harness.time.now
        let recent = ChatMessage(id: "m-1", from: harness.myID, text: "Helo", type: .text, createdAt: now.addingTimeInterval(-60))
        let old = ChatMessage(id: "m-2", from: harness.myID, text: "Old", type: .text, createdAt: now.addingTimeInterval(-16 * 60))
        let theirs = ChatMessage(id: "m-3", from: "u-2", text: "Hi", type: .text, createdAt: now)
        let photo = ChatMessage(id: "m-4", from: harness.myID, type: .image, createdAt: now)

        #expect(model.canEdit(recent))
        #expect(!model.canEdit(old))
        #expect(!model.canEdit(theirs))
        #expect(!model.canEdit(photo))
        #expect(model.actions(for: recent) == [.reply, .edit, .delete])
        #expect(model.actions(for: theirs) == [.reply])

        model.beginEdit(recent)
        #expect(model.messageText == "Helo")
        model.messageText = "Hello"
        model.send()

        #expect(harness.payloads(ChatClientEvent.edit) == [["messageId": "m-1", "msg": "Hello"]])
        #expect(model.editingID == nil)
    }

    @Test("a message longer than 2000 characters is refused")
    func tooLong() async {
        let harness = await ChatHarness(accountType: .company)
        let model = harness.model()
        await openDirect(harness, model)

        model.messageText = String(repeating: "a", count: 2001)
        model.send()

        #expect(harness.payloads(ChatClientEvent.send).isEmpty)
        #expect(harness.notice == .key(.chatMessageTooLong))
    }

    @Test("files are checked, stored in the chat folder and sent together as one message")
    func files() async {
        let harness = await ChatHarness(accountType: .company)
        let model = harness.model()
        await openDirect(harness, model)
        harness.uploads.outcome.set(.success(UploadedFile(key: "chat/a.jpg", thumbnailKey: "chat/thumbnail/a.webp")))

        await model.attach([PickedFile(fileName: "notes.txt", contentType: "text/plain", data: Data())], from: .pdf)
        #expect(harness.notice == .key(.chatInvalidPdf))
        await model.attach([ChatSample.image(bytes: 6 * 1024 * 1024)], from: .photos)
        #expect(harness.notice == .key(.chatFileTooLarge, ["5"]))
        #expect(harness.uploads.requests.get().isEmpty)

        await model.attach([ChatSample.image(), ChatSample.image("b.jpg")], from: .photos)
        #expect(model.pendingMedia.count == 2)
        #expect(harness.uploads.requests.get().map(\.folder) == ["chat", "chat"])
        await model.attach((0..<4).map { ChatSample.image("x\($0).jpg") }, from: .photos)
        #expect(harness.notice == .key(.chatMaxFiles))

        model.send()

        let media: JSONValue = ["media": "chat/a.jpg", "name": "photo.jpg", "thumbnail": "chat/thumbnail/a.webp", "caption": ""]
        let media2: JSONValue = ["media": "chat/a.jpg", "name": "b.jpg", "thumbnail": "chat/thumbnail/a.webp", "caption": ""]
        #expect(harness.payloads(ChatClientEvent.send).last == [
            "to": "u-2", "commonId": "c-1",
            "messageData": ["msg": "", "msgType": 5, "media": [media, media2]],
        ])
        #expect(model.pendingMedia.isEmpty)
    }

    @Test("a large picture is made smaller before it is stored")
    func shrinks() async {
        let harness = await ChatHarness(accountType: .company)
        let model = harness.model(shrinker: StubImageShrinker(result: Data(repeating: 2, count: 100)))
        await openDirect(harness, model)

        await model.attach([ChatSample.image("big.png", bytes: 6 * 1024 * 1024)], from: .camera)

        #expect(harness.uploads.requests.get().first?.data.count == 100)
        #expect(harness.uploads.requests.get().first?.fileName == "big.jpg")
        #expect(model.pendingMedia.first?.kind == .image)
    }

    @Test("a file taken out, and files left when the chat closes, are removed from storage")
    func unsent() async {
        let harness = await ChatHarness(accountType: .company)
        let model = harness.model()
        await openDirect(harness, model)
        harness.uploads.outcome.set(.success(UploadedFile(key: "chat/a.pdf")))
        await model.attach([PickedFile(fileName: "a.pdf", contentType: "application/pdf", data: Data([1]))], from: .pdf)
        await model.attach([PickedFile(fileName: "b.pdf", contentType: "application/pdf", data: Data([1]))], from: .pdf)

        model.removePending(id: model.pendingMedia[0].id)
        model.close()

        #expect(await eventually { harness.uploads.deletions.get().count == 2 })
        #expect(harness.uploads.deletions.get() == [["chat/a.pdf"], ["chat/a.pdf"]])
        #expect(harness.payloads(ChatClientEvent.leave) == [["commonId": "c-1"]])
    }

    @Test("a shared position is sent with its coordinates and its address as the text")
    func location() async {
        let harness = await ChatHarness(accountType: .company)
        let model = harness.model()
        await openDirect(harness, model)

        model.shareLocation(ChatPendingLocation(latitude: 29.375, longitude: 47.98, address: "Kuwait City", accuracy: 5))

        #expect(harness.payloads(ChatClientEvent.send).last == [
            "to": "u-2", "commonId": "c-1",
            "messageData": ["msg": "Kuwait City", "msgType": 6, "media": [], "latitude": 29.375, "longitude": 47.98],
        ])
        #expect(model.pendingLocation == nil)
    }

    @Test("a stopped conversation refuses files and replies; a resumed one takes them again")
    func stopped() async {
        let harness = await ChatHarness(accountType: .guard)
        let model = harness.model()
        await openDirect(harness, model)

        harness.deliver(.conversationStopped, ["commonId": "c-1"])
        #expect(model.isStopped)
        #expect(model.stoppedText == .chatStopGuardSelf)
        #expect(!model.mayPick(from: .photos))
        #expect(!model.canReply)

        harness.deliver(.conversationResumed, ["commonId": "c-1"])
        #expect(!model.isStopped)
        #expect(model.mayPick(from: .photos))
    }

    @Test("a quoted message is shown and marked; a missing one is reported")
    func focus() async {
        let harness = await ChatHarness(accountType: .company)
        let model = harness.model()
        await openDirect(harness, model)
        harness.deliver(.messages, ["data": [ChatSample.message("m-1", from: "u-2")], "conversation": ["commonId": "c-1"]])

        model.focusMessage("m-1")
        #expect(model.highlightedMessageID == "m-1")
        #expect(model.scrollRequest.messageID == "m-1")
        model.focusMessage("gone")
        #expect(harness.notice == .key(.chatOriginalUnavailable))
    }

    @Test("deleting a conversation returns to the inbox; an edit, a deletion and a clearing from the server show at once")
    func serverChanges() async {
        let harness = await ChatHarness(accountType: .company)
        let model = harness.model()
        await openDirect(harness, model)
        harness.deliver(.messages, ["data": [ChatSample.message("m-1", from: "u-2"), ChatSample.message("m-2", from: "u-2")], "conversation": ["commonId": "c-1"]])

        harness.deliver(.messageEdited, ChatSample.message("m-1", from: "u-2", text: "Changed"))
        harness.deliver(.messageDeleted, ChatSample.message("m-2", from: "u-2"))
        #expect(model.messages.map(\.text) == ["Changed"])
        harness.deliver(.cleared, ["commonId": "c-1"])
        #expect(model.messages.isEmpty)

        model.deleteConversation()
        #expect(harness.payloads(ChatClientEvent.deleteConversation) == [["commonId": "c-1"]])
        #expect(model.pane == .inbox)
        #expect(model.threads.isEmpty)
    }

    @Test("a group conversation shows the sender above the first of their messages, and system lines")
    func groupItems() async {
        let harness = await ChatHarness(accountType: .company)
        let model = harness.model()
        await model.start()
        harness.deliver(.inbox, ChatSample.inbox([ChatSample.groupThread("group_1", name: "Night", createdBy: harness.myID)]))
        model.openThread(model.threads[0])
        harness.deliver(.messages, ["data": [
            ChatSample.message("m-1", from: "u-2", commonID: "group_1", createdAt: "2023-11-14T20:00:00.000Z", extra: ["fromName": "Ali"]),
            ChatSample.message("m-2", from: "u-2", commonID: "group_1", createdAt: "2023-11-14T20:01:00.000Z", extra: ["fromName": "Ali"]),
            ChatSample.message("m-3", from: "u-2", commonID: "group_1", text: "", type: 7, createdAt: "2023-11-14T20:02:00.000Z", extra: [
                "messageData": ["msg": "", "msgType": 7, "systemEvent": ["kind": "member_added", "actorId": "u-2", "actorName": "Ali", "targetIds": [.string(harness.myID)], "targetNames": ["Sara"]]],
            ]),
        ], "conversation": ["commonId": "group_1", "conversationType": "group", "isGroupAdmin": true]])

        let items = model.conversationItems(you: "You")

        #expect(model.isGroupAdmin)
        #expect(items.count == 4)
        #expect(items[0] == .day(id: items[0].id, text: .key(.today)))
        guard case .message(let first) = items[1], case .message(let second) = items[2] else {
            Issue.record("expected two bubbles")
            return
        }
        #expect(first.senderName == "Ali")
        #expect(second.senderName == nil)
        #expect(items[3] == .system(id: "m-3", text: .key(.chatSystemMemberAdded, ["Ali", "You"])))
    }
}

@Suite("Chat: groups")
@MainActor
struct ChatGroupTests {
    @Test("a new group needs a name of 3 to 100 characters and a member, and is created over the socket")
    func create() async {
        let harness = await ChatHarness(accountType: .siteSupervisor)
        let model = harness.model()
        await model.start()

        model.openCreateGroup()
        #expect(model.pane == .createGroup)
        #expect(harness.payloads(ChatClientEvent.getGroupEligibleContacts) == [["page": 1, "limit": 50]])
        model.submitCreateGroup()
        #expect(model.groupNameError == .nameRequired)
        #expect(model.groupMembersError == .noMembers)
        #expect(model.groupCheck.firstInvalidField == .name)
        model.groupName = "ab"
        model.submitCreateGroup()
        #expect(model.groupNameError == .nameTooShort)

        model.groupName = " Night shift "
        model.toggleMember("u-2")
        model.submitCreateGroup()

        #expect(model.isSubmittingGroup)
        #expect(harness.payloads(ChatClientEvent.createGroup) == [["name": "Night shift", "memberIds": ["u-2"]]])

        harness.deliver(.groupCreated, ["commonId": "group_9"])
        #expect(model.pane == .inbox)
        #expect(harness.notice == .key(.chatGroupCreated))
    }

    @Test("a group someone else created leaves a member where they are; its creator goes to the inbox")
    func groupCreatedElsewhere() async {
        let harness = await ChatHarness(accountType: .guard)
        let model = harness.model()
        await model.start()
        harness.deliver(.inbox, ChatSample.inbox([ChatSample.groupThread("group_1", name: "Night", createdBy: "u-9")]))
        model.openThread(model.threads[0])
        let inboxRequests = harness.payloads(ChatClientEvent.getInbox).count

        harness.deliver(.groupCreated, ["commonId": "group_9", "group": ["_id": "id-group_9", "name": "Day", "createdBy": "u-9"]])

        #expect(model.pane == .thread)
        #expect(model.activeCommonID == "group_1")
        #expect(harness.notice == nil)
        #expect(harness.payloads(ChatClientEvent.getInbox).count == inboxRequests + 1)
        #expect(harness.payloads(ChatClientEvent.leave).isEmpty)

        harness.deliver(.groupCreated, ["commonId": "group_8", "group": ["_id": "id-group_8", "name": "Eve", "createdBy": .string(harness.myID)]])

        #expect(model.pane == .inbox)
        #expect(harness.notice == .key(.chatGroupCreated))
    }

    @Test("the group's details name the admin; only the admin removes others, others leave")
    func members() async {
        let harness = await ChatHarness(accountType: .company)
        let model = harness.model()
        await model.start()
        harness.deliver(.inbox, ChatSample.inbox([ChatSample.groupThread("group_1", name: "Night", createdBy: harness.myID)]))
        model.openThread(model.threads[0])

        model.openGroupMembers()
        #expect(harness.payloads(ChatClientEvent.getGroupMembers) == [["commonId": "group_1"]])
        harness.deliver(.groupMembers, [
            "commonId": "group_1",
            "members": [ChatSample.contact(harness.myID, name: "Me", type: .company), ChatSample.contact("u-2", name: "Ali", type: .guard)],
        ])

        #expect(model.groupMembersStatus == .ready)
        #expect(model.memberRole(model.groupMembers[0]) == ChatMemberRole(isMe: true, isAdmin: true, canRemove: false, opensChat: false))
        #expect(model.memberRole(model.groupMembers[1]) == ChatMemberRole(isMe: false, isAdmin: false, canRemove: true, opensChat: true))

        model.removeGroupMember("u-2")
        model.leaveGroup()
        #expect(harness.payloads(ChatClientEvent.removeGroupMember) == [["commonId": "group_1", "memberId": "u-2"]])
        #expect(harness.payloads(ChatClientEvent.leaveGroup).isEmpty)

        // A conversation opened from the member list returns there.
        model.startWithContact(model.groupMembers[1])
        #expect(model.pane == .thread)
        model.back()
        #expect(model.pane == .groupMembers)
        #expect(model.activeCommonID == "group_1")
    }

    @Test("adding members sends them and returns to the details when the server confirms")
    func addMembers() async {
        let harness = await ChatHarness(accountType: .company)
        let model = harness.model()
        await model.start()
        harness.deliver(.inbox, ChatSample.inbox([ChatSample.groupThread("group_1", name: "Night", createdBy: harness.myID)]))
        model.openThread(model.threads[0])
        model.openGroupMembers()

        model.openAddMembers()
        #expect(model.groupCheck.incompleteTap == nil)
        model.submitAddMembers()
        #expect(model.groupMembersError == .noMembers)
        #expect(model.groupCheck.firstInvalidField == .members)
        model.toggleMember("u-4")
        model.submitAddMembers()
        #expect(harness.payloads(ChatClientEvent.addGroupMembers) == [["commonId": "group_1", "memberIds": ["u-4"]]])

        harness.deliver(.groupMembersUpdated, ["commonId": "group_1"])
        #expect(model.pane == .groupMembers)
        #expect(harness.payloads(ChatClientEvent.getGroupMembers).count == 2)
    }

    @Test("an edit stores a new picture in the profile folder, and removes the old one once saved")
    func edit() async {
        let harness = await ChatHarness(accountType: .company)
        let model = harness.model()
        await model.start()
        var row = ChatSample.groupThread("group_1", name: "Night", createdBy: harness.myID)
        if case .object(var object) = row, case .object(var group) = object["group"] {
            group["image"] = "profile/old.jpg"
            object["group"] = .object(group)
            row = .object(object)
        }
        harness.deliver(.inbox, ChatSample.inbox([row]))
        model.openThread(model.threads[0])
        harness.uploads.outcome.set(.success(UploadedFile(key: "profile/new.jpg")))

        model.openEditGroup()
        #expect(model.groupName == "Night")
        model.setGroupImage(ChatSample.image())
        model.groupName = "Night team"
        await model.submitEditGroup()

        #expect(harness.uploads.requests.get().map(\.folder) == ["profile"])
        #expect(harness.payloads(ChatClientEvent.updateGroup) == [[
            "commonId": "group_1", "name": "Night team", "description": "", "image": "profile/new.jpg",
        ]])

        harness.deliver(.groupUpdated, ["commonId": "group_1", "saved": true, "group": ["_id": "id-group_1", "name": "Night team", "image": "profile/new.jpg", "createdBy": .string(harness.myID)]])

        #expect(model.pane == .thread)
        #expect(model.activeGroup?.name == "Night team")
        #expect(await eventually { harness.uploads.deletions.get() == [["profile/old.jpg", "profile/thumbnail/old.webp"]] })
    }

    @Test("leaving a group closes it and says so")
    func removed() async {
        let harness = await ChatHarness(accountType: .guard)
        let model = harness.model()
        await model.start()
        harness.deliver(.inbox, ChatSample.inbox([ChatSample.groupThread("group_1", name: "Night", createdBy: "u-9")]))
        model.openThread(model.threads[0])

        model.leaveGroup()
        harness.deliver(.groupRemoved, ["commonId": "group_1", "left": true])

        #expect(harness.payloads(ChatClientEvent.leaveGroup) == [["commonId": "group_1"]])
        #expect(model.pane == .inbox)
        #expect(model.threads.isEmpty)
        #expect(harness.notice == .key(.chatGroupLeft))
    }
}

@Suite("Chat: texts")
struct ChatFormatTests {
    private let clock = CompanyClock(timeZoneName: "UTC", now: { Date(timeIntervalSince1970: 1_700_000_000) })

    @Test("a system message names the viewer as You")
    func systemText() {
        let removed = ChatSystemEvent(kind: "member_removed", actorID: "me", actorName: "Sara", targetIDs: ["u-2"], targetNames: ["Ali"])
        let left = ChatSystemEvent(kind: "member_left", actorID: "u-2", actorName: " ")

        #expect(ChatFormat.systemEventText(removed, fallback: "", myID: "me", you: "You") == .key(.chatSystemMemberRemoved, ["You", "Ali"]))
        #expect(ChatFormat.systemEventText(left, fallback: "", myID: "me", you: "You") == .key(.chatSystemMemberLeft, ["You"]))
        #expect(ChatFormat.systemEventText(nil, fallback: "raw", myID: "me", you: "You") == .verbatim("raw"))
    }

    @Test("a closed conversation's reason is told from the viewer's side")
    func stopped() {
        #expect(ChatFormat.stoppedMessage(stopReason: nil, viewer: .guard) == .chatStopGuardSelf)
        #expect(ChatFormat.stoppedMessage(stopReason: nil, viewer: .company) == .chatStopGuard)
        #expect(ChatFormat.stoppedMessage(stopReason: "SITE_SUPERVISOR_UNASSIGNED", viewer: .siteSupervisor) == .chatStopSupervisorSelf)
        #expect(ChatFormat.stoppedMessage(stopReason: "USER_DELETED", viewer: .guard) == .chatStopDeleted)
    }

    @Test("an inbox row's preview falls back to the kind of file, the address, or the peer's email")
    func previews() {
        let peer = ChatContact(id: "u-2", name: "Ali", email: "ali@example.com", userType: 5)
        func preview(_ last: ChatMessage?) -> DisplayText {
            ChatFormat.threadPreview(ChatThread(commonID: "c", peer: peer, lastMessage: last), viewer: .company, myID: "me", you: "You")
        }

        #expect(preview(ChatMessage(id: "1", from: "u-2", type: .pdf)) == .key(.chatPdf))
        #expect(preview(ChatMessage(id: "1", from: "u-2", text: "https://maps.google.com/?q=29.3,47.9\nKuwait", type: .text)) == .verbatim("Kuwait"))
        #expect(preview(ChatMessage(id: "1", from: "u-2", type: .location)) == .key(.location))
        #expect(preview(nil) == .verbatim("ali@example.com"))
        #expect(ChatFormat.threadPreview(ChatThread(commonID: "c", isStopped: true), viewer: .guard, myID: "me", you: "You") == .key(.chatStopGuardSelf))
    }

    @Test("times read as the clock today, Yesterday, the day this year, or the full date")
    func times() {
        let now = Date(timeIntervalSince1970: 1_700_000_000)
        #expect(ChatFormat.timeLabel(now.addingTimeInterval(-3600), clock: clock) == .verbatim("9:13 PM"))
        #expect(ChatFormat.timeLabel(now.addingTimeInterval(-86_400), clock: clock) == .key(.yesterday))
        #expect(ChatFormat.timeLabel(now.addingTimeInterval(-10 * 86_400), clock: clock) == .verbatim("Nov 4"))
        #expect(ChatFormat.timeLabel(now.addingTimeInterval(-400 * 86_400), clock: clock) == .verbatim("Oct 10, 2022"))
        #expect(ChatFormat.dateChip(now.addingTimeInterval(-10 * 86_400), clock: clock) == .verbatim("Nov 4, 2023"))
    }

    @Test("a position link is read with its address")
    func locations() {
        #expect(ChatLocationText.parse("https://maps.google.com/?q=-29.5,47.25\n Block 3 ")
            == ChatLocationText(latitude: -29.5, longitude: 47.25, address: "Block 3"))
        #expect(ChatLocationText.parse("no link here") == nil)
        #expect(ChatLocationText.parse("https://maps.google.com/?q=29,abc") == nil)
    }

    @Test("a file's kind comes from the message type and the name, and a video has a small copy")
    func media() {
        #expect(ChatMediaKind.of(ChatMediaItem(media: "chat/a.pdf", name: ""), type: .multiple) == .pdf)
        #expect(ChatMediaKind.of(ChatMediaItem(media: "chat/v", name: "clip.MOV"), type: .multiple) == .video)
        #expect(ChatMediaKind.of(ChatMediaItem(media: "chat/x", name: "x"), type: .image) == .image)
        #expect(ChatMediaKind.of(ChatMediaItem(media: "chat/r.docx", name: "report.docx"), type: .image) == .document)
        #expect(ChatMedia.thumbnailPath(for: "/chat/2026/v.mp4") == "/chat/2026/thumbnail/v.webp")
        #expect(ChatMedia.thumbnailPath(for: "https://bucket.s3.amazonaws.com/chat/a.jpg?x=1") == "https://bucket.s3.amazonaws.com/chat/thumbnail/a.webp?x=1")
        #expect(ChatMedia.thumbnailPath(for: "chat/thumbnail/a.webp") == nil)
        #expect(ChatMedia.thumbnailPath(for: "chat/a.pdf") == nil)
    }

    @Test("a shared position opens in Maps, named by its address")
    func mapsLink() {
        #expect(ChatLocationText.mapsURL(latitude: 29.375, longitude: 47.98, name: " Kuwait City ")?.absoluteString
            == "https://maps.apple.com/?ll=29.375,47.98&q=Kuwait%20City")
        #expect(ChatLocationText.mapsURL(latitude: 1, longitude: 2, name: "")?.absoluteString == "https://maps.apple.com/?ll=1.0,2.0")
    }

    @Test("a reply quotes the text, or names the kind of file")
    func replies() {
        #expect(ChatFormat.replyLabel(ChatReplyPreview(text: " ok ")) == .verbatim("ok"))
        #expect(ChatFormat.replyLabel(ChatReplyPreview(type: .pdf, media: [ChatMediaItem(media: "chat/a.pdf", name: "a.pdf")])) == .verbatim("a.pdf"))
        #expect(ChatFormat.replyLabel(ChatReplyPreview(type: .video, media: [ChatMediaItem(media: "chat/v.mp4", name: "")])) == .key(.chatVideo))
        #expect(ChatFormat.replyLabel(ChatReplyPreview()) == nil)
    }
}
