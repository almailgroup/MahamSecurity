import Foundation
import MahamCore

// What the attendance flow needs from the device. The app target implements each protocol
// with the system framework; the tests play them.

/// Whether the user lets the app use a part of the device, in the three states that
/// decide what the app does next.
public enum DevicePermission: Sendable, Hashable {
    /// The user was never asked; asking shows the system's question.
    case notAsked
    /// The user said no, or the device does not allow it. Only Settings can change it.
    case refused
    case granted
}

/// A point on the map.
public struct DevicePosition: Sendable, Hashable {
    public var latitude: Double
    public var longitude: Double
    /// The radius in metres the position is good to, when the device reports one.
    public var accuracy: Double?

    public init(latitude: Double, longitude: Double, accuracy: Double? = nil) {
        self.latitude = latitude
        self.longitude = longitude
        self.accuracy = accuracy
    }
}

/// How exact a position has to be. The better one takes longer to get.
public enum LocationPrecision: Sendable, Hashable {
    /// Within about ten metres.
    case high
    /// Within about a hundred metres.
    case medium
}

/// The device's position.
@MainActor
public protocol LocationService: AnyObject {
    /// False when location is switched off for the whole device.
    func servicesEnabled() async -> Bool
    func permission() async -> DevicePermission
    /// Shows the system's question when the user was never asked, and returns the answer.
    func requestPermission() async -> DevicePermission
    /// One position of the wanted precision. Throws when none arrives within `timeout`.
    func currentPosition(precision: LocationPrecision, timeout: Duration) async throws -> DevicePosition
    /// The last position the device knew, however old. Nil when it knows none.
    func lastKnownPosition() async -> DevicePosition?
}

/// The parts of the address found for a position, as the system names them.
public struct PlaceAddress: Sendable, Hashable {
    public var name: String
    public var street: String
    public var subLocality: String
    public var locality: String
    public var administrativeArea: String
    public var postalCode: String
    /// The country's name in the phone's language.
    public var country: String
    /// The country's two-letter ISO code, `KW`, which does not change with the language;
    /// empty when unknown.
    public var countryCode: String

    public init(
        name: String = "",
        street: String = "",
        subLocality: String = "",
        locality: String = "",
        administrativeArea: String = "",
        postalCode: String = "",
        country: String = "",
        countryCode: String = ""
    ) {
        self.name = name
        self.street = street
        self.subLocality = subLocality
        self.locality = locality
        self.administrativeArea = administrativeArea
        self.postalCode = postalCode
        self.country = country
        self.countryCode = countryCode
    }

    /// The country's English name, as the server's country list names it: found by the ISO
    /// code, since the system names the country in the phone's language.
    public var englishCountryName: String {
        Country.country(isoCode: countryCode)?.englishName ?? country
    }

    /// The address in one line: every part that is known, in the Flutter app's order.
    public var fullAddress: String {
        [name, street, subLocality, locality, administrativeArea, postalCode, country]
            .filter { !$0.isEmpty }
            .joined(separator: ", ")
    }
}

/// Finds the address of a position.
public protocol AddressLookup: Sendable {
    /// Nil when no address could be found, for whatever reason.
    func address(at position: DevicePosition) async -> PlaceAddress?
}

/// The user's consent to the camera.
@MainActor
public protocol CameraAccess: AnyObject {
    func status() async -> DevicePermission
    /// Shows the system's question when the user was never asked, and returns the answer.
    func request() async -> DevicePermission
}

/// The back camera reading QR codes. The screen that shows its picture owns it.
@MainActor
public protocol CodeScanner: AnyObject {
    /// Starts the camera and reports the text of every code it reads until paused or
    /// stopped. Throws when the device has no usable camera.
    func start(onCode: @escaping @MainActor (String) -> Void) async throws
    /// Keeps the camera but reports nothing more.
    func pause()
    /// Switches the camera and the light off.
    func stop()
    func setTorch(_ isOn: Bool)
}

/// The front camera taking one photo. The screen that shows its picture owns it.
@MainActor
public protocol SelfieCamera: AnyObject {
    /// Starts the preview. Throws when the device has no usable camera.
    func start() async throws
    /// Takes the photo and returns it as JPEG data.
    func capturePhoto() async throws -> Data
    func stop()
}

/// What the server stores about the device a punch was made on.
@MainActor
public protocol DeviceDescription: AnyObject {
    /// The name the user gave the device.
    var name: String { get }
    /// The kind of device, for example "iPhone".
    var model: String { get }
}

/// Opens this app's page in the system's Settings.
@MainActor
public protocol AppSettingsOpener: AnyObject {
    func openAppSettings()
}

/// Told to the user when a permission the next step needs is missing. The only way on is
/// through Settings.
public struct PermissionAlert: Identifiable, Hashable, Sendable {
    public enum Subject: Sendable, Hashable {
        case location
        case camera
    }

    public let subject: Subject
    /// False when the user was asked just now and did not answer with yes or no.
    public let isPermanent: Bool

    public init(subject: Subject, isPermanent: Bool) {
        self.subject = subject
        self.isPermanent = isPermanent
    }

    public var id: String { "\(subject)-\(isPermanent)" }

    public var title: LKey { .permissionDeniedModalTitle }

    /// Takes one argument: the text of `permissionName`.
    public var message: LKey {
        isPermanent ? .permissionPermanentlyDeniedDescription : .permissionDeniedDescription
    }

    public var permissionName: LKey {
        switch subject {
        case .location: return .location
        case .camera: return .cameraPermissionLabel
        }
    }

    public var actionTitle: LKey { .openSettingsButtonLabel }

    /// Asks when the user was never asked, as the Flutter app's permission delegates do.
    /// Returns nil when the app may go on, otherwise what to tell the user.
    @MainActor
    static func check(
        _ subject: Subject,
        status: () async -> DevicePermission,
        request: () async -> DevicePermission
    ) async -> PermissionAlert? {
        var permission = await status()
        if permission == .notAsked {
            permission = await request()
        }
        switch permission {
        case .granted: return nil
        case .notAsked: return PermissionAlert(subject: subject, isPermanent: false)
        case .refused: return PermissionAlert(subject: subject, isPermanent: true)
        }
    }
}
