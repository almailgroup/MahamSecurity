import Foundation
import Observation
import MahamCore

/// The chat events the server sends (`backend/src/socket/chatHandler.ts`).
public enum ChatServerEvent: String, Sendable, CaseIterable {
    case inbox = "chatInbox"
    case inboxUpdated = "chatInboxUpdated"
    case contacts = "chatContacts"
    case messages = "chatMessages"
    case message = "chatMessage"
    case messageEdited = "chatMessageEdited"
    case messageDeleted = "chatMessageDeleted"
    case readDone = "chatReadDone"
    case cleared = "chatCleared"
    case conversationDeleted = "chatConversationDeleted"
    case conversationStopped = "chatConversationStopped"
    case conversationResumed = "chatConversationResumed"
    case groupCreated = "chatGroupCreated"
    case groupUpdated = "chatGroupUpdated"
    case groupDeleted = "chatGroupDeleted"
    case groupRemoved = "chatGroupRemoved"
    case groupMembers = "chatGroupMembers"
    case groupMembersUpdated = "chatGroupMembersUpdated"
    case groupEligibleContacts = "chatGroupEligibleContacts"
    /// The answer to a request the server refused: `{ event, error, message }`.
    case error = "chatError"

    /// The events after which the inbox is asked for again, as the Flutter chat bus does,
    /// so that the unread count stays right while no chat screen is open.
    var refreshesInbox: Bool {
        switch self {
        case .message, .inboxUpdated, .conversationStopped, .conversationResumed, .readDone, .cleared,
             .conversationDeleted, .groupCreated, .groupUpdated, .groupDeleted, .groupRemoved, .groupMembersUpdated:
            return true
        case .inbox, .contacts, .messages, .messageEdited, .messageDeleted, .groupMembers, .groupEligibleContacts, .error:
            return false
        }
    }
}

/// The chat requests the app sends.
public enum ChatClientEvent {
    public static let getInbox = "chatGetInbox"
    public static let getContacts = "chatGetContacts"
    public static let join = "joinChat"
    public static let leave = "leaveChat"
    public static let getMessages = "chatGetMessages"
    public static let read = "chatRead"
    public static let send = "chatSend"
    public static let reply = "chatReply"
    public static let edit = "chatEdit"
    public static let deleteMessage = "chatDeleteMessage"
    public static let clear = "chatClear"
    public static let deleteConversation = "chatDeleteConversation"
    public static let getGroupEligibleContacts = "chatGroupEligibleContacts"
    public static let createGroup = "chatCreateGroup"
    public static let getGroupMembers = "chatGetGroupMembers"
    public static let updateGroup = "chatUpdateGroup"
    public static let addGroupMembers = "chatAddGroupMembers"
    public static let removeGroupMember = "chatRemoveGroupMember"
    public static let leaveGroup = "chatLeaveGroup"
    public static let deleteGroup = "chatDeleteGroup"
}

/// The app's one listener for chat events (Flutter `ChatSocketBus`). It lives as long as
/// the app, so the unread count on the profile menu's Chat row stays current while no chat
/// screen is open, and it hands every event to the chat screen that is open.
@MainActor
@Observable
public final class ChatHub {
    /// The inbox's page size when the hub asks for it on its own.
    public static let inboxRefreshLimit = 20

    /// Unread messages across every conversation, for the Chat row's badge.
    public private(set) var unreadCount = 0

    @ObservationIgnored private let realtime: RealtimeSession
    @ObservationIgnored private var listeners: [UUID: @MainActor (ChatServerEvent, JSONValue) -> Void] = [:]
    @ObservationIgnored private var connectObservers: [UUID: @MainActor () -> Void] = [:]
    @ObservationIgnored private var screens: [OpenChatScreen] = []

    public init(realtime: RealtimeSession, session: SessionStore) {
        self.realtime = realtime
        for event in ChatServerEvent.allCases {
            realtime.on(event.rawValue) { [weak self] payload in
                self?.received(event, payload: payload)
            }
        }
        realtime.whenConnected { [weak self] in
            guard let self else { return }
            self.refreshInbox()
            for observer in self.connectObservers.values { observer() }
        }
        session.onStateChange { [weak self] state in
            guard state != .signedIn else { return }
            self?.unreadCount = 0
        }
    }

    public var isConnected: Bool { realtime.isConnected }

    /// Sends a chat request. Members that are nil are left out: the server's validation
    /// refuses `null`, as the Flutter bus notes.
    public func emit(_ event: String, _ payload: [String: JSONValue?] = [:]) {
        var object: [String: JSONValue] = [:]
        for (key, value) in payload {
            if let value, !value.isNull { object[key] = value }
        }
        realtime.emit(event, payload: .object(object))
    }

    /// Asks for the first page of the inbox, whose answer also carries the unread count.
    public func refreshInbox() {
        emit(ChatClientEvent.getInbox, ["page": .int(1), "limit": .int(Self.inboxRefreshLimit)])
    }

    /// Connects when there is no connection, for a chat screen that is opened or returns
    /// to the front.
    public func ensureConnected() async {
        await realtime.connect()
    }

    // MARK: Listeners

    /// Hands every chat event to `handler` until `removeListener` is called with the
    /// returned token.
    @discardableResult
    public func addListener(_ handler: @escaping @MainActor (ChatServerEvent, JSONValue) -> Void) -> UUID {
        let token = UUID()
        listeners[token] = handler
        return token
    }

    /// Runs `observer` every time a connection is made, after the inbox was asked for.
    @discardableResult
    public func addConnectObserver(_ observer: @escaping @MainActor () -> Void) -> UUID {
        let token = UUID()
        connectObservers[token] = observer
        return token
    }

    public func removeListener(_ token: UUID) {
        listeners[token] = nil
        connectObservers[token] = nil
    }

    // MARK: The open chat screen

    /// A chat screen started: a conversation from a notification may be handed to it.
    func addScreen(_ model: ChatModel) {
        screens.removeAll { $0.model == nil || $0.model === model }
        screens.append(OpenChatScreen(model: model))
    }

    /// The chat screen was taken off the stack.
    func removeScreen(_ model: ChatModel) {
        screens.removeAll { $0.model == nil || $0.model === model }
    }

    /// Opens a conversation on the chat screen that is open, which leaves the conversation
    /// it showed, as the one Android chat controller does. False, and nothing done, when no
    /// chat screen or more than one is open: which one is shown is then not known here.
    public func openOnScreen(_ arguments: ChatOpenArguments) -> Bool {
        screens.removeAll { $0.model == nil }
        let live = screens.compactMap { $0.model }.filter { $0.takesConversations }
        guard live.count == 1, let screen = live.first else { return false }
        screen.openConversation(arguments)
        return true
    }

    // MARK: Events

    private func received(_ event: ChatServerEvent, payload: JSONValue) {
        if event == .inbox {
            publishUnread(payload)
        }
        for listener in listeners.values {
            listener(event, payload)
        }
        if event.refreshesInbox {
            refreshInbox()
        }
    }

    /// The inbox's `meta.unreadTotal`, or else the sum of its rows' counts.
    private func publishUnread(_ payload: JSONValue) {
        if let total = payload["meta"]?["unreadTotal"] {
            unreadCount = max(0, ChatPayload.integer(total) ?? 0)
            return
        }
        guard let rows = payload["data"]?.arrayValue else { return }
        unreadCount = rows.reduce(0) { sum, row in sum + max(0, ChatPayload.integer(row["unreadCount"]) ?? 0) }
    }
}

/// Reading the loose members of chat payloads the way the Flutter chat does.
enum ChatPayload {
    /// `int.tryParse('$value')`: a whole number sent as a number or as text.
    static func integer(_ value: JSONValue?) -> Int? {
        switch value {
        case .int(let number): return number
        case .double(let number): return Int(exactly: number)
        case .string(let text): return Int(text.trimmingCharacters(in: .whitespaces))
        default: return nil
        }
    }

    /// `value?.toString()`: text, or a number written as text.
    static func text(_ value: JSONValue?) -> String? {
        switch value {
        case .string(let text): return text
        case .int(let number): return String(number)
        case .double(let number): return String(number)
        case .bool(let flag): return flag ? "true" : "false"
        default: return nil
        }
    }

    /// `map[key] == true`.
    static func isTrue(_ value: JSONValue?) -> Bool {
        value?.boolValue == true
    }

    static func list<Value: Decodable & Sendable>(of type: Value.Type, _ value: JSONValue?) -> [Value] {
        value?.decoded(as: LossyList<Value>.self)?.elements ?? []
    }

    static func object<Value: Decodable>(_ type: Value.Type, _ value: JSONValue?) -> Value? {
        guard let value, value.objectValue != nil else { return nil }
        return value.decoded(as: type)
    }
}

/// A chat screen's model, held weakly: the screen owns it.
private struct OpenChatScreen {
    weak var model: ChatModel?
}
