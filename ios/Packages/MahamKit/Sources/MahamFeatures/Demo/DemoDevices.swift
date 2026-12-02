#if DEBUG
import Foundation
import MahamCore

// Stand-ins for the parts of the device a demo run must not use: the socket, push
// notifications, the permission questions and the GPS. They answer at once, the same way
// every time, so a screenshot run needs no taps on system dialogs.

/// The socket of a demo run. It never connects. When the app asks it to, it reports the
/// number for the notification bell, which the real server sends over the socket.
@MainActor
public final class DemoRealtimeSocket: RealtimeSocket {
    public var onConnect: (@MainActor () -> Void)?

    private let unreadCount: Int
    private var handlers: [String: @MainActor (JSONValue) -> Void] = [:]

    public init(unreadCount: Int) {
        self.unreadCount = unreadCount
    }

    /// Never connected, so nothing is ever emitted.
    public var isConnected: Bool { false }

    public func connect(authorization: String) {
        handlers[RealtimeEvent.notificationCount]?(["count": .int(unreadCount)])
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
