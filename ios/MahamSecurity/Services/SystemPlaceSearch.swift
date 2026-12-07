import CoreLocation
import MahamCore
import MahamFeatures
import MapKit

/// Finds places with Apple Maps' search. The Flutter app asks Google Places; Apple's
/// search needs no key and answers in the language of the device.
struct SystemPlaceSearch: PlaceSearch {
    /// How far around the pin the search looks first, in metres: about a city.
    static let nearbySpan: CLLocationDistance = 50_000

    func places(matching text: String, near position: DevicePosition?) async throws -> [PlaceSuggestion] {
        let request = MKLocalSearch.Request()
        request.naturalLanguageQuery = text
        request.resultTypes = [.address, .pointOfInterest]
        if let position {
            // A region only ranks what is near first; places elsewhere are still found.
            request.region = MKCoordinateRegion(
                center: CLLocationCoordinate2D(latitude: position.latitude, longitude: position.longitude),
                latitudinalMeters: Self.nearbySpan,
                longitudinalMeters: Self.nearbySpan
            )
        }
        let response: MKLocalSearch.Response
        do {
            response = try await MKLocalSearch(request: request).start()
        } catch let error as MKError where error.code == .placemarkNotFound {
            // Maps reports "nothing found" as an error; to the picker it is an empty answer.
            return []
        }
        return response.mapItems.enumerated().compactMap { (index: Int, item: MKMapItem) -> PlaceSuggestion? in
            Self.suggestion(from: item, index: index)
        }
    }

    private static func suggestion(from item: MKMapItem, index: Int) -> PlaceSuggestion? {
        let coordinate: CLLocationCoordinate2D = item.placemark.coordinate
        guard CLLocationCoordinate2DIsValid(coordinate) else { return nil }
        let address: String = item.placemark.title ?? ""
        let title: String = item.name ?? address
        guard !title.isEmpty else { return nil }
        return PlaceSuggestion(
            id: "\(index)-\(coordinate.latitude),\(coordinate.longitude)",
            title: title,
            // The address often repeats the name; it is left out then.
            subtitle: address == title ? "" : address,
            latitude: coordinate.latitude,
            longitude: coordinate.longitude
        )
    }
}
