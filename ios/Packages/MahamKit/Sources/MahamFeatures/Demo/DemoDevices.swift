#if DEBUG
import Foundation
import MahamCore

// Stand-ins for the parts of the device a demo run must not use: the socket, push
// notifications, the permission questions and the GPS. They answer at once, the same way
// every time, so a screenshot run needs no taps on system dialogs.

/// The socket of a demo run. It never connects. When the app asks it to, it reports what
/// the real server sends over the socket: the number for the notification bell and, when
/// given, the first page of the chat inbox.
@MainActor
public final class DemoRealtimeSocket: RealtimeSocket {
    public var onConnect: (@MainActor () -> Void)?

    private let unreadCount: Int
    private let chatInbox: JSONValue?
    private var handlers: [String: @MainActor (JSONValue) -> Void] = [:]

    public init(unreadCount: Int, chatInbox: JSONValue? = nil) {
        self.unreadCount = unreadCount
        self.chatInbox = chatInbox
    }

    /// The bell's number and the chat inbox of the scenario's account, placed around `now`.
    public convenience init(scenario: DemoScenario, now: Date = Date()) {
        let payloads = DemoPayloads(scenario: scenario, calendar: DemoCalendar(now: now))
        self.init(
            unreadCount: payloads.unreadCount(for: scenario.account),
            chatInbox: payloads.chatInbox(for: scenario.account)
        )
    }

    /// Never connected, so nothing is ever emitted.
    public var isConnected: Bool { false }

    public func connect(authorization: String) {
        handlers[RealtimeEvent.notificationCount]?(["count": .int(unreadCount)])
        // The chat screen's request for its inbox is never emitted, so the inbox comes
        // with every connection instead; the chat screen connects right after asking, and
        // would otherwise give up on the inbox after twelve seconds.
        if let chatInbox {
            handlers[ChatServerEvent.inbox.rawValue]?(chatInbox)
        }
    }

    public func disconnect() {}

    public func on(_ event: String, handler: @escaping @MainActor (JSONValue) -> Void) {
        handlers[event] = handler
    }

    public func off(_ event: String) {
        handlers[event] = nil
    }

    public func emit(_ event: String) {}

    public func emit(_ event: String, payload: JSONValue) {}
}

/// Never shows the notification permission question, and reports that alerts are off.
@MainActor
public final class DemoNotificationAuthorization: NotificationAuthorization {
    public init() {}

    public func requestAuthorization() async -> Bool { false }
}

/// A device without a push token, so no push registration is made.
public struct DemoDeviceIdentity: DeviceIdentityProvider {
    public init() {}

    public func deviceID() async -> String { "DEMO-DEVICE" }

    public func pushToken() async throws -> String? { nil }

    public func deletePushToken() async {}
}

/// Location allowed, and the device standing at the signed-in person's site.
@MainActor
public final class DemoLocationService: LocationService {
    private let position: DevicePosition

    public init(position: DevicePosition) {
        self.position = position
    }

    public func servicesEnabled() async -> Bool { true }

    public func permission() async -> DevicePermission { .granted }

    public func requestPermission() async -> DevicePermission { .granted }

    public func currentPosition(precision: LocationPrecision, timeout: Duration) async throws -> DevicePosition {
        position
    }

    public func lastKnownPosition() async -> DevicePosition? { position }
}

/// Finds the site's address for any position.
public struct DemoAddressLookup: AddressLookup {
    private let place: PlaceAddress

    public init(address: PlaceAddress) {
        self.place = address
    }

    public func address(at position: DevicePosition) async -> PlaceAddress? { place }
}
#endif
