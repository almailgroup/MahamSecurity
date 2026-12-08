import Foundation
import MahamCore

/// Why the device's position may not be read at all.
public enum LocationRefusal: Error, Sendable, Hashable {
    case permissionRefused
    case servicesDisabled
}

/// Gets the position for a punch the way the Flutter app does: a precise one within
/// fifteen seconds, else a rougher one within eight, else the last one the device knew.
@MainActor
struct DeviceLocator {
    static let preciseTimeout: Duration = .seconds(15)
    static let roughTimeout: Duration = .seconds(8)

    let service: any LocationService

    /// Nil when the device may be located but knows no position at all.
    func locate() async throws(LocationRefusal) -> DevicePosition? {
        var permission = await service.permission()
        if permission == .notAsked {
            permission = await service.requestPermission()
        }
        guard permission == .granted else { throw .permissionRefused }
        guard await service.servicesEnabled() else { throw .servicesDisabled }

        if let precise = try? await service.currentPosition(precision: .high, timeout: Self.preciseTimeout) {
            return precise
        }
        if let rough = try? await service.currentPosition(precision: .medium, timeout: Self.roughTimeout) {
            return rough
        }
        return await service.lastKnownPosition()
    }
}

extension DevicePosition {
    /// Metres to another position along the earth's surface, by the haversine formula on
    /// the sphere the Flutter app's location library uses.
    func distance(to other: DevicePosition) -> Double {
        let earthRadius = 6_378_137.0
        let latitudeDelta = (other.latitude - latitude) * .pi / 180
        let longitudeDelta = (other.longitude - longitude) * .pi / 180
        let a = sin(latitudeDelta / 2) * sin(latitudeDelta / 2)
            + cos(latitude * .pi / 180) * cos(other.latitude * .pi / 180)
            * sin(longitudeDelta / 2) * sin(longitudeDelta / 2)
        return earthRadius * 2 * asin(min(1, sqrt(a)))
    }
}

extension HomeModel {
    /// The Flutter app's own test before a selfie is stored: the distance to the site of
    /// today's first assignment against the running schedule's allowed radius, in
    /// kilometres. Without a site position there is nothing to test.
    func isWithinSiteRadius(_ position: DevicePosition) -> Bool {
        guard let site = shifts?.first?.site?.location else { return true }
        let radius = runningSchedule?.site?.allowedRadius ?? 0
        let metres = position.distance(to: DevicePosition(latitude: site.latitude, longitude: site.longitude))
        return metres / 1000 <= radius
    }
}

extension PunchLocation {
    /// A position with the address found for it. Without an address every part is empty.
    init(position: DevicePosition, address: PlaceAddress?) {
        self.init(
            longitude: position.longitude,
            latitude: position.latitude,
            fullAddress: address?.fullAddress ?? "",
            street: address?.street ?? "",
            city: address?.locality ?? "",
            state: address?.administrativeArea ?? "",
            country: address?.country ?? "",
            zipCode: address?.postalCode ?? ""
        )
    }

    var position: DevicePosition {
        DevicePosition(latitude: latitude, longitude: longitude)
    }
}
