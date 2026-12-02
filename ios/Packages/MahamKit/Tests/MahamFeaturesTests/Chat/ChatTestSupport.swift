import Foundation
import MahamCore
@testable import MahamFeatures

/// Makes a picture smaller by a set amount, or not at all.
struct StubImageShrinker: ChatImageShrinking {
    var result: Data?

    func shrink(_ data: Data, toFit maxBytes: Int) async -> Data? {
        result
    }
}

/// A signed-in user with the socket, the chat hub and a chat screen's model.
@MainActor
struct ChatHarness {
    let menu: MenuHarness
    let socket = FakeSocket()
    let realtime: RealtimeSession
    let hub: ChatHub
    let uploads = StubUploadRepository()
    let time = TestTime()

    init(accountType: AccountType) async {
        menu = await MenuHarness.signedIn(as: accountType)
        realtime = RealtimeSession(
            socket: socket,
            session: menu.session,
            tokenStore: menu.base.tokenStore,
            unread: UnreadNotifications(),
            counts: menu.counts
        )
        hub = ChatHub(realtime: realtime, session: menu.session)
        socket.isConnected = true
    }

    var myID: String { menu.session.user?.id ?? "" }

    /// A model whose waits never end by themselves, unless `timekeeper` says otherwise.
    func model(
        initial: ChatOpenArguments? = nil,
        shrinker: StubImageShrinker = StubImageShrinker(),
        timekeeper: Timekeeper? = nil
    ) -> ChatModel {
        ChatModel(
            initial: initial,
            hub: hub,
            session: menu.session,
            messages: menu.messages,
            uploads: uploads,
            shrinker: shrinker,
            configuration: nil,
            clock: CompanyClock(timeZoneName: "UTC", now: { [time] in time.now }),
            timekeeper: timekeeper ?? time.frozen
        )
    }

    /// The search pause passes at once; the twelve-second waits for an answer never end.
    var searchOnly: Timekeeper {
        Timekeeper(now: { [time] in time.now }, sleep: { duration in
            if duration < .seconds(1) {
                await Task.yield()
            } else {
                try await Task.sleep(for: .seconds(86_400))
            }
        })
    }

    func deliver(_ event: ChatServerEvent, _ payload: JSONValue) {
        socket.deliver(event.rawValue, payload)
    }

    func payloads(_ event: String) -> [JSONValue] {
        socket.payloads(of: event)
    }

    var notice: DisplayText? { menu.messages.current?.text }
}

enum ChatSample {
    static func contact(_ id: String, name: String, type: AccountType, email: String? = nil) -> JSONValue {
        var object: [String: JSONValue] = ["_id": .string(id), "name": .string(name), "userType": .int(type.serverValue ?? 0)]
        if let email { object["email"] = .string(email) }
        return .object(object)
    }

    static func message(
        _ id: String,
        from: String,
        to: String = "",
        commonID: String = "c-1",
        text: String = "Hello",
        type: Int = 1,
        createdAt: String = "2023-11-14T22:00:00.000Z",
        extra: [String: JSONValue] = [:]
    ) -> JSONValue {
        var object: [String: JSONValue] = [
            "_id": .string(id), "from": .string(from), "to": .string(to), "commonId": .string(commonID),
            "createdAt": .string(createdAt),
            "messageData": ["msg": .string(text), "msgType": .int(type)],
        ]
        for (key, value) in extra { object[key] = value }
        return .object(object)
    }

    static func directThread(
        _ commonID: String,
        peer: JSONValue,
        last: JSONValue? = nil,
        unread: Int = 0,
        extra: [String: JSONValue] = [:]
    ) -> JSONValue {
        var object: [String: JSONValue] = [
            "commonId": .string(commonID), "conversationType": "direct", "unreadCount": .int(unread), "peer": peer,
        ]
        if let last { object["lastMessage"] = last }
        for (key, value) in extra { object[key] = value }
        return .object(object)
    }

    static func groupThread(_ commonID: String, name: String, createdBy: String, last: JSONValue? = nil) -> JSONValue {
        var object: [String: JSONValue] = [
            "commonId": .string(commonID),
            "conversationType": "group",
            "group": ["_id": .string("id-" + commonID), "name": .string(name), "createdBy": .string(createdBy), "commonId": .string(commonID), "memberCount": 3],
        ]
        if let last { object["lastMessage"] = last }
        return .object(object)
    }

    static func inbox(_ rows: [JSONValue], page: Int = 1, total: Int? = nil, unreadTotal: Int? = nil) -> JSONValue {
        var meta: [String: JSONValue] = ["page": .int(page), "limit": 20, "total": .int(total ?? rows.count)]
        if let unreadTotal { meta["unreadTotal"] = .int(unreadTotal) }
        return ["data": .array(rows), "meta": .object(meta)]
    }

    static func image(_ name: String = "photo.jpg", bytes: Int = 10) -> PickedFile {
        PickedFile(fileName: name, contentType: "image/jpeg", data: Data(repeating: 1, count: bytes))
    }
}
