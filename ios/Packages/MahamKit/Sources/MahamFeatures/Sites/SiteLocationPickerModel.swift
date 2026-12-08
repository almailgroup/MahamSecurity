import Foundation
import Observation
import MahamCore

/// A place a search found.
public struct PlaceSuggestion: Sendable, Hashable, Identifiable {
    public let id: String
    public let title: String
    public let subtitle: String
    public let latitude: Double
    public let longitude: Double

    public init(id: String, title: String, subtitle: String, latitude: Double, longitude: Double) {
        self.id = id
        self.title = title
        self.subtitle = subtitle
        self.latitude = latitude
        self.longitude = longitude
    }

    public var position: DevicePosition {
        DevicePosition(latitude: latitude, longitude: longitude)
    }

    /// The suggestion in one line, as the search field shows the chosen one.
    public var fullText: String {
        subtitle.isEmpty ? title : title + ", " + subtitle
    }
}

/// Finds places by name.
public protocol PlaceSearch: Sendable {
    /// The places whose name or address matches `text`, the nearest to `position` first
    /// when one is given.
    func places(matching text: String, near position: DevicePosition?) async throws -> [PlaceSuggestion]
}

/// The map a site's position is chosen on (Flutter `LocationProviderView`): it opens on the
/// site's position, or on the device's; a tap or a search result moves the pin, and the
/// pin's address is looked up. A line of details can be put before the address.
@MainActor
@Observable
public final class SiteLocationPickerModel {
    public enum Phase: Sendable, Hashable {
        /// Waiting for the device's position.
        case locating
        case ready
    }

    /// The most the details line takes.
    public static let detailsLimit = 100
    static let timeout: Duration = .seconds(15)

    public private(set) var phase: Phase = .locating
    public private(set) var pin: DevicePosition?
    /// The pin's address; the coordinates when none was found.
    public private(set) var address = ""
    public private(set) var isFindingAddress = false
    /// Where the map should look: set when it opens and when a search result is chosen,
    /// not when the user taps, so the map does not jump under the finger.
    public private(set) var cameraTarget: DevicePosition?
    public private(set) var suggestions: [PlaceSuggestion] = []
    public private(set) var isSearching = false
    /// The search found nothing for the last text.
    public private(set) var searchFoundNothing = false
    /// "Use my location" is waiting for the device's position.
    public private(set) var isLocating = false
    /// "Use my location" found no position: no permission, location services off, or no fix.
    public private(set) var isLocationUnavailable = false

    private var storedDetails = ""
    /// The English name of the pin's country, which the form may fill its country with.
    private var foundCountry = ""

    @ObservationIgnored private var hasStarted = false
    @ObservationIgnored private var addressGeneration = 0
    @ObservationIgnored private var searchGeneration = 0
    @ObservationIgnored private let initial: SiteLocationChoice?
    @ObservationIgnored private let location: any LocationService
    @ObservationIgnored private let addresses: any AddressLookup
    @ObservationIgnored private let search: any PlaceSearch
    @ObservationIgnored private let sleep: @Sendable (Duration) async throws -> Void

    /// - Parameter initial: the position the site has, which the map opens on.
    public init(
        initial: SiteLocationChoice?,
        location: any LocationService,
        addresses: any AddressLookup,
        search: any PlaceSearch,
        sleep: @escaping @Sendable (Duration) async throws -> Void = { try await Task.sleep(for: $0) }
    ) {
        self.initial = initial
        self.location = location
        self.addresses = addresses
        self.search = search
        self.sleep = sleep
    }

    // MARK: Opening

    public func start() async {
        guard !hasStarted else { return }
        hasStarted = true
        if let initial {
            pin = initial.position
            cameraTarget = initial.position
            address = initial.fullAddress
            foundCountry = initial.country
            phase = .ready
            if initial.fullAddress.isEmpty {
                await lookUpAddress(of: initial.position)
            }
            return
        }
        // The Flutter picker puts the pin on the device's position at once.
        if let position = await devicePosition() {
            pin = position
            cameraTarget = position
            phase = .ready
            await lookUpAddress(of: position)
        } else {
            phase = .ready
        }
    }

    private func devicePosition() async -> DevicePosition? {
        var permission = await location.permission()
        if permission == .notAsked {
            permission = await location.requestPermission()
        }
        guard permission == .granted, await location.servicesEnabled() else { return nil }
        if let position = try? await location.currentPosition(precision: .high, timeout: Self.timeout) {
            return position
        }
        return await location.lastKnownPosition()
    }

    // MARK: The pin

    /// "Use my location": the pin and the map move to the device's position, asking for
    /// the permission first when it was never asked.
    public func useMyLocation() async {
        guard hasStarted, !isLocating else { return }
        isLocating = true
        let position = await devicePosition()
        isLocating = false
        guard let position else {
            isLocationUnavailable = true
            return
        }
        isLocationUnavailable = false
        pin = position
        cameraTarget = position
        await lookUpAddress(of: position)
    }

    /// A tap on the map.
    public func place(at position: DevicePosition) async {
        pin = position
        await lookUpAddress(of: position)
    }

    /// A search result.
    public func choose(_ suggestion: PlaceSuggestion) async {
        suggestions = []
        searchFoundNothing = false
        searchGeneration += 1
        pin = suggestion.position
        cameraTarget = suggestion.position
        await lookUpAddress(of: suggestion.position, fallback: suggestion.fullText)
    }

    /// Finds the pin's address; a pin moved again in the meantime drops the answer.
    private func lookUpAddress(of position: DevicePosition, fallback: String? = nil) async {
        addressGeneration += 1
        let current = addressGeneration
        isFindingAddress = true
        let place = await addresses.address(at: position)
        let found = place?.fullAddress ?? ""
        guard current == addressGeneration else { return }
        isFindingAddress = false
        foundCountry = place?.englishCountryName ?? ""
        if !found.isEmpty {
            address = found
        } else if let fallback, !fallback.isEmpty {
            address = fallback
        } else {
            address = Self.coordinatesText(position)
        }
    }

    /// `29.37590, 47.97740`, for a pin whose address the system does not know.
    public nonisolated static func coordinatesText(_ position: DevicePosition) -> String {
        String(format: "%.5f, %.5f", locale: Locale(identifier: "en_US_POSIX"), position.latitude, position.longitude)
    }

    // MARK: Search

    /// Searches once the user has stopped typing, as the Flutter field does.
    public func searchPlaces(_ text: String) async {
        searchGeneration += 1
        let current = searchGeneration
        let query = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !query.isEmpty else {
            suggestions = []
            searchFoundNothing = false
            isSearching = false
            return
        }
        do {
            try await sleep(ListSearch.pause)
        } catch {
            return
        }
        guard current == searchGeneration else { return }
        isSearching = true
        let found = (try? await search.places(matching: query, near: pin)) ?? []
        guard current == searchGeneration else { return }
        isSearching = false
        suggestions = found
        searchFoundNothing = found.isEmpty
    }

    // MARK: Details and saving

    /// Extra words put before the address, such as a building or a gate.
    public var details: String {
        get { storedDetails }
        set { storedDetails = String(newValue.prefix(Self.detailsLimit)) }
    }

    /// The first part of the address, shown above it.
    public var addressTitle: String {
        address.split(separator: ",").first.map { String($0).trimmingCharacters(in: .whitespaces) } ?? ""
    }

    public var canSave: Bool {
        pin != nil && !isFindingAddress && !address.isEmpty
    }

    /// What the form takes: the details, when given, go before the address.
    public var choice: SiteLocationChoice? {
        guard canSave, let pin else { return nil }
        let details = storedDetails.trimmingCharacters(in: .whitespacesAndNewlines)
        let fullAddress = details.isEmpty ? address : details + ", " + address
        return SiteLocationChoice(fullAddress: fullAddress, latitude: pin.latitude, longitude: pin.longitude, country: foundCountry)
    }
}
