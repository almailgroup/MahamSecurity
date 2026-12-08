import Contacts
import CoreLocation
import Foundation
import MahamFeatures

/// The device's position, from Core Location.
///
/// The app asks for the position only while it is in use (check-in, check-out), so it
/// asks for the "while using the app" permission.
@MainActor
final class SystemLocationService: LocationService {
    private struct PositionRequest {
        let id: UUID
        let continuation: CheckedContinuation<DevicePosition, any Error>
    }

    private struct NoPosition: Error {}

    private let manager: CLLocationManager = CLLocationManager()
    private let delegate: LocationDelegate = LocationDelegate()
    private var permissionWaiters: [CheckedContinuation<DevicePermission, Never>] = []
    private var positionRequests: [PositionRequest] = []

    init() {
        manager.delegate = delegate
        delegate.onAuthorization = { [weak self] (status: CLAuthorizationStatus) in
            Task { @MainActor in
                self?.authorizationChanged(to: status)
            }
        }
        delegate.onPosition = { [weak self] (position: DevicePosition?) in
            Task { @MainActor in
                self?.finishPositionRequests(with: position)
            }
        }
    }

    func servicesEnabled() async -> Bool {
        // The system warns when this is asked on the main thread: it can block.
        let check: Task<Bool, Never> = Task.detached {
            CLLocationManager.locationServicesEnabled()
        }
        return await check.value
    }

    func permission() async -> DevicePermission {
        Self.permission(for: manager.authorizationStatus)
    }

    func requestPermission() async -> DevicePermission {
        let current: DevicePermission = Self.permission(for: manager.authorizationStatus)
        guard current == .notAsked else { return current }
        return await withCheckedContinuation { (continuation: CheckedContinuation<DevicePermission, Never>) in
            permissionWaiters.append(continuation)
            manager.requestWhenInUseAuthorization()
        }
    }

    func currentPosition(precision: LocationPrecision, timeout: Duration) async throws -> DevicePosition {
        switch precision {
        case .high: manager.desiredAccuracy = kCLLocationAccuracyNearestTenMeters
        case .medium: manager.desiredAccuracy = kCLLocationAccuracyHundredMeters
        }
        let id: UUID = UUID()
        return try await withCheckedThrowingContinuation { (continuation: CheckedContinuation<DevicePosition, any Error>) in
            positionRequests.append(PositionRequest(id: id, continuation: continuation))
            manager.requestLocation()
            Task { @MainActor [weak self] in
                try? await Task.sleep(for: timeout)
                self?.timeOutPositionRequest(id)
            }
        }
    }

    func lastKnownPosition() async -> DevicePosition? {
        guard let coordinate: CLLocationCoordinate2D = manager.location?.coordinate else { return nil }
        return DevicePosition(latitude: coordinate.latitude, longitude: coordinate.longitude)
    }

    private func authorizationChanged(to status: CLAuthorizationStatus) {
        let permission: DevicePermission = Self.permission(for: status)
        // Still unanswered: the system's question is on screen.
        guard permission != .notAsked else { return }
        let waiters: [CheckedContinuation<DevicePermission, Never>] = permissionWaiters
        permissionWaiters = []
        for waiter in waiters {
            waiter.resume(returning: permission)
        }
    }

    /// One answer serves every caller that is waiting: they all asked where the device is.
    private func finishPositionRequests(with position: DevicePosition?) {
        let requests: [PositionRequest] = positionRequests
        positionRequests = []
        for request in requests {
            if let position {
                request.continuation.resume(returning: position)
            } else {
                request.continuation.resume(throwing: NoPosition())
            }
        }
    }

    private func timeOutPositionRequest(_ id: UUID) {
        guard let index: Int = positionRequests.firstIndex(where: { $0.id == id }) else { return }
        let request: PositionRequest = positionRequests.remove(at: index)
        if positionRequests.isEmpty {
            manager.stopUpdatingLocation()
        }
        request.continuation.resume(throwing: NoPosition())
    }

    private static func permission(for status: CLAuthorizationStatus) -> DevicePermission {
        switch status {
        case .notDetermined: return .notAsked
        case .authorizedAlways, .authorizedWhenInUse: return .granted
        case .denied, .restricted: return .refused
        @unknown default: return .refused
        }
    }
}

/// Receives Core Location's callbacks, which arrive on the main thread, and passes on
/// plain values.
private final class LocationDelegate: NSObject, CLLocationManagerDelegate {
    var onAuthorization: ((CLAuthorizationStatus) -> Void)?
    var onPosition: ((DevicePosition?) -> Void)?

    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        onAuthorization?(manager.authorizationStatus)
    }

    func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard let location: CLLocation = locations.last else { return }
        let coordinate: CLLocationCoordinate2D = location.coordinate
        let accuracy: Double? = location.horizontalAccuracy >= 0 ? location.horizontalAccuracy : nil
        onPosition?(DevicePosition(latitude: coordinate.latitude, longitude: coordinate.longitude, accuracy: accuracy))
    }

    func locationManager(_ manager: CLLocationManager, didFailWithError error: any Error) {
        onPosition?(nil)
    }
}

/// The address of a position, from Apple's geocoder, in the Flutter app's parts.
struct SystemAddressLookup: AddressLookup {
    func address(at position: DevicePosition) async -> PlaceAddress? {
        let geocoder: CLGeocoder = CLGeocoder()
        let location: CLLocation = CLLocation(latitude: position.latitude, longitude: position.longitude)
        let placemarks: [CLPlacemark]
        do {
            placemarks = try await geocoder.reverseGeocodeLocation(location)
        } catch {
            return nil
        }
        guard let placemark: CLPlacemark = placemarks.first else { return nil }
        let postalAddress: CNPostalAddress? = placemark.postalAddress
        return PlaceAddress(
            name: placemark.name ?? "",
            street: postalAddress?.street ?? "",
            subLocality: placemark.subLocality ?? "",
            locality: placemark.locality ?? "",
            administrativeArea: placemark.administrativeArea ?? "",
            postalCode: placemark.postalCode ?? "",
            country: placemark.country ?? "",
            countryCode: placemark.isoCountryCode ?? ""
        )
    }
}
