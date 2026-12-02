import Foundation
import Observation
import MahamCore

/// The screen that finds the device's position to send it in a chat (Flutter
/// `ChatLocationPicker`): the permission, one precise position within fifteen seconds,
/// and its address.
@MainActor
@Observable
public final class ChatLocationModel {
    public enum Phase: Sendable, Hashable {
        case locating
        case found(ChatPendingLocation)
        /// No permission, location switched off, or no position in time.
        case unavailable
    }

    static let timeout: Duration = .seconds(15)

    public private(set) var phase: Phase = .locating

    @ObservationIgnored private let location: any LocationService
    @ObservationIgnored private let addresses: any AddressLookup
    @ObservationIgnored private var hasStarted = false

    public init(location: any LocationService, addresses: any AddressLookup) {
        self.location = location
        self.addresses = addresses
    }

    public func start() async {
        guard !hasStarted else { return }
        hasStarted = true
        var permission = await location.permission()
        if permission == .notAsked {
            permission = await location.requestPermission()
        }
        guard permission == .granted, await location.servicesEnabled() else {
            phase = .unavailable
            return
        }
        guard let position = try? await location.currentPosition(precision: .high, timeout: Self.timeout) else {
            phase = .unavailable
            return
        }
        let address = await addresses.address(at: position)?.fullAddress ?? ""
        phase = .found(ChatPendingLocation(
            latitude: position.latitude,
            longitude: position.longitude,
            address: address,
            accuracy: position.accuracy
        ))
    }

    /// "Accurate to 12.50 meters", when the device reported how exact the position is.
    public var accuracyText: DisplayText? {
        guard case .found(let found) = phase else { return nil }
        return .key(.chatAccurateTo, [String(format: "%.2f", found.accuracy ?? 0)])
    }
}
