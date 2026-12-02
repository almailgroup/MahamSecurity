import Foundation
import Testing
@testable import MahamCore

#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

private extension URLRequest {
    var queryItems: [String: String] {
        guard let url, let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems else {
            return [:]
        }
        return Dictionary(items.map { ($0.name, $0.value ?? "") }, uniquingKeysWith: { first, _ in first })
    }
}

private func makeClient(_ routes: [String: HTTPResponse]) throws -> (APIClient, StubTransport) {
    let (client, transport, _) = try Fixture.client(
        tokens: RepositoryFixture.tokens,
        handler: RepositoryFixture.server(routes)
    )
    return (client, transport)
}

@Suite("Support tickets: repository")
struct SupportTicketRepositoryTests {
    @Test("a list asks with its filters and reads each ticket's assignment")
    func list() async throws {
        let body = """
        {"data":[{"ticketId":"t-1","userId":"u-5","userType":5,"subject":"gate broken","message":"The gate",
          "mediaMessage":["support/a.jpg"],"status":1,"msgType":2,"ticketNo":1733000000000,"reviewStatus":2,
          "assignType":4,"assignToRoleId":"r-1","assignToUserIds":["m-1"],"assignmentNotes":"urgent",
          "createdAt":"2026-12-01T06:00:00.000Z","assignToRoleData":{"roleName":"Ops"},
          "assignToSiteSupervisorData":{"name":"Omar"},"assignedTo":"Ops",
          "userData":{"_id":"u-5","name":"Fahad","profileImage":"profile/f.jpg","userType":5},"canApprove":true}],
         "meta":{"total":11,"page":1,"limit":10}}
        """
        let (client, transport) = try makeClient(["/api/support/list-ticket": try Fixture.encrypted(body)])

        let page = try await LiveSupportTicketRepository(client: client).tickets(
            SupportTicketListQuery(userType: "5", search: "gate", status: .pending, reviewStatus: .escalated, listScope: "assigned"),
            page: 2,
            limit: 10
        )

        #expect(try transport.onlyRequest().queryItems == [
            "page": "2", "limit": "10", "userType": "5", "search": "gate", "status": "1", "reviewStatus": "2",
            "listScope": "assigned",
        ])
        #expect(page.total == 11)
        let ticket = try #require(page.tickets.first)
        #expect(ticket.id == "t-1")
        #expect(ticket.ticketNo == "1733000000000")
        #expect(ticket.ticketStatus == .pending)
        #expect(ticket.review == .escalated)
        #expect(ticket.creatorType == .guard)
        #expect(ticket.assignToUserIDs == ["m-1"])
        #expect(ticket.assignToRoleData?.roleName == "Ops")
        #expect(ticket.userData == SupportPerson(name: "Fahad", profileImage: "profile/f.jpg", userType: 5))
        #expect(ticket.canApprove)
    }

    @Test("the admin list asks for the company's own tickets, without paging when exported")
    func export() async throws {
        let (client, transport) = try makeClient([
            "/api/support/export-ticket": HTTPResponse(statusCode: 200, body: Data("xlsx".utf8)),
        ])

        let data = try await LiveSupportTicketRepository(client: client)
            .exportTickets(SupportTicketListQuery(userType: "3,4", status: .closed), format: .excel)

        #expect(data == Data("xlsx".utf8))
        #expect(try transport.onlyRequest().queryItems == ["status": "0", "userType": "3,4", "exportType": "1"])
    }

    @Test("a new ticket sends its role, empty when there is none, and the Flutter message type")
    func create() async throws {
        let (client, transport) = try makeClient([
            "/api/support/create-ticket": try Fixture.encrypted(#"{"message":"Ticket created"}"#),
        ])

        try await LiveSupportTicketRepository(client: client).createTicket(SupportTicketDraft(
            subject: "Gate broken",
            message: "The main gate does not close.",
            mediaMessage: ["support/a.jpg"],
            assignToRoleID: "r-1"
        ))

        #expect(try Fixture.decryptedBody(of: transport.onlyRequest()) == [
            "subject": "Gate broken",
            "msgType": 2,
            "message": "The main gate does not close.",
            "mediaMessage": ["support/a.jpg"],
            "assignToRoleId": "r-1",
        ])
    }

    @Test("a message leaves out an empty text, and a close names the ticket")
    func messageAndClose() async throws {
        let (client, transport) = try makeClient([
            "/api/support/send-message": try Fixture.encrypted(#"{"message":"sent"}"#),
            "/api/support/close-ticket": try Fixture.encrypted(#"{"message":"closed"}"#),
        ])
        let repository = LiveSupportTicketRepository(client: client)

        try await repository.sendMessage(SupportMessageDraft(ticketID: "t-1", type: .image, mediaMessage: ["support/a.jpg"]))
        try await repository.closeTicket(id: "t-1")

        let requests = transport.requests
        #expect(try Fixture.decryptedBody(of: requests[0]) == [
            "ticketId": "t-1", "msgType": 2, "mediaMessage": ["support/a.jpg"],
        ])
        #expect(requests[1].httpMethod == "DELETE")
        #expect(requests[1].queryItems == ["ticketId": "t-1"])
    }

    @Test("an approval sends the notes always, the assignee and the members only when chosen")
    func approve() async throws {
        let (client, transport) = try makeClient([
            "/api/support/approve-ticket": try Fixture.encrypted(#"{"message":"ok"}"#),
            "/api/support/assign-ticket": try Fixture.encrypted(#"{"message":"ok"}"#),
        ])
        let repository = LiveSupportTicketRepository(client: client)

        try await repository.approve(SupportTicketAssignment(ticketID: "t-1", assignType: .role, assignTo: "r-1", notes: "", memberIDs: ["m-1"]))
        try await repository.assign(SupportTicketAssignment(ticketID: "t-2", assignType: .siteManagement, assignTo: "", notes: "site"))

        let requests = transport.requests
        #expect(requests[0].url?.path == "/api/support/approve-ticket")
        #expect(try Fixture.decryptedBody(of: requests[0]) == [
            "ticketId": "t-1", "assignType": 4, "assignmentNotes": "", "assignTo": "r-1", "assignToUserIds": ["m-1"],
        ])
        #expect(requests[1].url?.path == "/api/support/assign-ticket")
        #expect(try Fixture.decryptedBody(of: requests[1]) == ["ticketId": "t-2", "assignType": 6, "assignmentNotes": "site"])
    }

    @Test("roles, members and sites are asked for the support module and the ticket")
    func options() async throws {
        let (client, transport) = try makeClient([
            "/api/common/roles-list": try Fixture.encrypted(#"{"data":[{"_id":"r-1","roleName":"Ops","hasSupportPermission":false},{"_id":"r-2","roleName":"HR"}]}"#),
            "/api/common/role-users": try Fixture.encrypted(#"{"data":[{"_id":"m-1","name":"Mona"}]}"#),
            "/api/common/guard-default-site": try Fixture.encrypted(#"{"data":{"_id":"s-1","name":"Tower","supervisors":[{"_id":"v-1","name":"Omar"}]}}"#),
        ])
        let repository = LiveSupportTicketRepository(client: client)

        let roles = try await repository.roles()
        let members = try await repository.members(roleID: "r-1")
        let sites = try await repository.siteOptions(ticketID: "t-1")

        let requests = transport.requests
        #expect(requests[0].queryItems == ["module": "support"])
        #expect(requests[1].queryItems == ["roleId": "r-1", "module": "support"])
        #expect(requests[2].queryItems == ["ticketId": "t-1"])
        #expect(roles.map(\.hasSupportPermission) == [false, true])
        #expect(members.map(\.name) == ["Mona"])
        #expect(sites.sites.map(\.id) == ["s-1"])
        #expect(sites.supervisors.map(\.name) == ["Omar"])
    }

    @Test("a conversation's page and the history are read with their senders")
    func messagesAndHistory() async throws {
        let (client, transport) = try makeClient([
            "/api/support/chat-list": try Fixture.encrypted("""
            {"data":[{"_id":"c-1","ticketId":"t-1","message":"Hello","mediaMessage":[],"msgType":1,
              "createdAt":"2026-12-01T06:00:00.000Z","userData":{"name":"Fahad","userType":5}}],"meta":{"total":1}}
            """),
            "/api/support/escalation-history": try Fixture.encrypted("""
            {"data":[{"action":"APPROVED","actionBy":{"name":"Acme"},"actionAssign":{"name":"Ops","type":"role"},
              "createdAt":"2026-12-01T07:00:00.000Z"}]}
            """),
        ])
        let repository = LiveSupportTicketRepository(client: client)

        let page = try await repository.messages(ticketID: "t-1", page: 1, limit: 50)
        let history = try await repository.history(ticketID: "t-1")

        #expect(transport.requests[0].queryItems == ["ticketId": "t-1", "page": "1", "limit": "50"])
        #expect(page.messages.first?.id == "c-1")
        #expect(page.messages.first?.sender?.userType == 5)
        #expect(transport.requests[1].queryItems == ["ticketId": "t-1"])
        #expect(history.first?.actionAssign == SupportAssignee(name: "Ops", type: "role"))
    }

    @Test("stored files no longer needed are removed together, each once")
    func deleteUploads() async throws {
        let (client, transport) = try makeClient([
            "/api/upload/delete-s3-file": try Fixture.encrypted(#"{"message":"deleted"}"#),
        ])

        try await LiveUploadRepository(client: client).delete(keys: ["chat/a.jpg", " chat/a.jpg ", "", "chat/thumbnail/a.webp"])
        try await LiveUploadRepository(client: client).delete(keys: [" "])

        #expect(try Fixture.decryptedBody(of: transport.onlyRequest()) == ["fileKey": ["chat/a.jpg", "chat/thumbnail/a.webp"]])
    }
}

@Suite("Chat: models")
struct ChatModelsTests {
    @Test("a message reads its data, its reply, and its flags only when they are true")
    func message() throws {
        let value: JSONValue = [
            "_id": "m-1", "from": "u-1", "to": "u-2", "commonId": "c-1", "fromName": "Sara",
            "fromProfileImage": "undefined", "isDeleted": 1, "canEdit": false,
            "createdAt": "2026-12-01T06:00:00.000Z", "editAt": "2026-12-01T06:05:00.000Z",
            "messageData": [
                "msg": "Look", "msgType": "5",
                "media": [["media": "chat/a.jpg", "name": "a.jpg"], ["media": "", "name": "empty"]],
                "latitude": "29.3", "longitude": 47.9,
            ],
            "replyMsgId": "m-0",
            "replyMsg": ["_id": "m-0", "from": "u-2", "messageData": ["msg": "Hi", "msgType": 1]],
        ]

        let message = try #require(value.decoded(as: ChatMessage.self))

        #expect(message.commonID == "c-1")
        #expect(message.fromProfileImage == nil)
        #expect(message.isDeleted == false)
        #expect(message.canEdit == false)
        #expect(message.type == .multiple)
        #expect(message.media == [ChatMediaItem(media: "chat/a.jpg", name: "a.jpg")])
        #expect(message.latitude == 29.3)
        #expect(message.editedAt != nil)
        #expect(message.reply == ChatReplyPreview(id: "m-0", from: "u-2", text: "Hi", type: .text))
        #expect(ChatMessageType(serverValue: 42) == .text)
    }

    @Test("an inbox row tells a group by its type, its group or its id, and knows when it has a message")
    func thread() throws {
        let directValue: JSONValue = [
            "commonId": "c-1", "unreadCount": "3", "isStopped": true,
            "peer": ["_id": "u-2", "name": "Ali", "userType": 8],
            "lastMessage": ["_id": "m-1", "messageData": ["msg": "  "]],
        ]
        let groupValue: JSONValue = [
            "commonId": "group_1",
            "group": ["_id": "g-1", "name": "Night shift", "memberIds": ["u-1", "u-2", ""], "createdBy": "u-1"],
            "lastMessage": ["_id": "m-2", "messageData": ["msg": "", "msgType": 7]],
        ]
        let direct = try #require(directValue.decoded(as: ChatThread.self))
        let group = try #require(groupValue.decoded(as: ChatThread.self))

        #expect(direct.conversationType == "direct")
        #expect(direct.unreadCount == 3)
        #expect(direct.isStopped)
        #expect(!direct.isGroup)
        #expect(!direct.hasMessage)
        #expect(group.isGroup)
        #expect(group.group?.memberCount == 2)
        #expect(group.hasMessage)
        #expect(ChatThread(commonID: "group_9").isGroup)
    }

    @Test("a file is sent without a thumbnail member when it has none, with an empty caption")
    func mediaPayload() {
        #expect(ChatMediaItem(media: "chat/a.pdf", name: "a.pdf").payload == ["media": "chat/a.pdf", "name": "a.pdf", "caption": ""])
        #expect(ChatMediaItem(media: "chat/v.mp4", name: "v.mp4", thumbnail: "chat/thumbnail/v.webp").payload
            == ["media": "chat/v.mp4", "name": "v.mp4", "caption": "", "thumbnail": "chat/thumbnail/v.webp"])
    }
}
