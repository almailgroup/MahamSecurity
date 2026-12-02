import Foundation
import MahamCore
import MahamFeatures
import SocketIO

/// The app's live connection to the server, over Socket.IO.
///
/// The server reads the access token from the handshake's `authorization` header, without
/// `Bearer`. A header cannot be changed on an open connection, so a new token means a new
/// connection; the handlers are kept here and attached to whichever connection is current.
@MainActor
final class SocketIORealtimeSocket: RealtimeSocket {
    var onConnect: (@MainActor () -> Void)?

    private let url: URL
    private var manager: SocketManager?
    private var socket: SocketIOClient?
    private var authorization: String?
    private var handlers: [String: @MainActor (JSONValue) -> Void] = [:]

    init(url: URL) {
        self.url = url
    }

    var isConnected: Bool {
        socket?.status == .connected
    }

    func connect(authorization: String) {
        if let socket, self.authorization == authorization {
            if socket.status == .notConnected || socket.status == .disconnected {
                socket.connect()
            }
            return
        }
        disconnect()

        let manager: SocketManager = SocketManager(
            socketURL: url,
            config: [
                .forceWebsockets(true),
                .extraHeaders(["authorization": authorization]),
                .reconnects(true),
                .reconnectAttempts(1000),
                .reconnectWait(1),
                .forceNew(true),
            ]
        )
        let socket: SocketIOClient = manager.defaultSocket
        socket.on(clientEvent: .connect) { [weak self] (_: [Any], _: SocketAckEmitter) in
            Task { @MainActor in
                self?.onConnect?()
            }
        }
        for event in handlers.keys {
            attach(event, to: socket)
        }
        self.manager = manager
        self.socket = socket
        self.authorization = authorization
        socket.connect()
    }

    func disconnect() {
        socket?.removeAllHandlers()
        manager?.disconnect()
        socket = nil
        manager = nil
        authorization = nil
    }

    func on(_ event: String, handler: @escaping @MainActor (JSONValue) -> Void) {
        handlers[event] = handler
        if let socket {
            socket.off(event)
            attach(event, to: socket)
        }
    }

    func off(_ event: String) {
        handlers[event] = nil
        socket?.off(event)
    }

    func emit(_ event: String) {
        socket?.emit(event)
    }

    func emit(_ event: String, payload: JSONValue) {
        guard let socket, let object: NSDictionary = SocketPayload.object(from: payload) else { return }
        socket.emit(event, object)
    }

    private func attach(_ event: String, to socket: SocketIOClient) {
        socket.on(event) { [weak self] (items: [Any], _: SocketAckEmitter) in
            let payload: JSONValue = SocketPayload.value(of: items.first)
            Task { @MainActor in
                self?.handlers[event]?(payload)
            }
        }
    }
}

/// Turns what Socket.IO delivers into the app's JSON value.
enum SocketPayload {
    /// The first item of an event, which is where the server puts its payload. Anything
    /// that is not JSON (binary data, or no item at all) reads as `.null`.
    static func value(of item: Any?) -> JSONValue {
        guard let item else { return .null }
        // Wrapped in a list because a bare string or number is not a JSON document.
        let wrapped: [Any] = [item]
        guard JSONSerialization.isValidJSONObject(wrapped),
              let data = try? JSONSerialization.data(withJSONObject: wrapped),
              let decoded = try? JSONDecoder().decode([JSONValue].self, from: data),
              let value = decoded.first
        else { return .null }
        return value
    }

    /// The app's JSON object as Foundation values, which Socket.IO sends as JSON. Nil for
    /// anything but an object.
    static func object(from value: JSONValue) -> NSDictionary? {
        guard value.objectValue != nil,
              let data: Data = try? value.serialized(),
              let object: Any = try? JSONSerialization.jsonObject(with: data)
        else { return nil }
        return object as? NSDictionary
    }
}
