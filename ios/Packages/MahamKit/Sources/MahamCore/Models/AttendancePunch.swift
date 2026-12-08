import Foundation

/// Where a person stood when they punched: the position, and the address found for it.
/// A part the lookup did not give is an empty string.
public struct PunchLocation: Sendable, Hashable {
    public var longitude: Double
    public var latitude: Double
    public var fullAddress: String
    public var street: String
    public var city: String
    public var state: String
    public var country: String
    public var zipCode: String

    public init(
        longitude: Double,
        latitude: Double,
        fullAddress: String = "",
        street: String = "",
        city: String = "",
        state: String = "",
        country: String = "",
        zipCode: String = ""
    ) {
        self.longitude = longitude
        self.latitude = latitude
        self.fullAddress = fullAddress
        self.street = street
        self.city = city
        self.state = state
        self.country = country
        self.zipCode = zipCode
    }
}

/// One check-in or check-out as the server takes it.
public struct AttendancePunch: Sendable, Hashable {
    public enum Target: Sendable, Hashable {
        /// Starts a visit on a schedule.
        case checkIn(schedulingID: String)
        /// Ends the open visit.
        case checkOut(attendanceID: String)
    }

    public var target: Target
    /// The device's name and model, stored with the visit.
    public var deviceInfo: String
    /// The position the server tests against the site's allowed radius, with its address.
    public var location: PunchLocation
    /// The text of the scanned site code.
    public var qrKey: String?
    /// The stored path of the selfie. Guards and site supervisors both send one; the
    /// server requires it of a guard and stores a supervisor's without a face match.
    public var imagePath: String?
    /// The position at the moment of sending. The server reads `coordinates`; these two
    /// are sent because the Flutter app sends them.
    public var latitude: Double?
    public var longitude: Double?

    public init(
        target: Target,
        deviceInfo: String,
        location: PunchLocation,
        qrKey: String? = nil,
        imagePath: String? = nil,
        latitude: Double? = nil,
        longitude: Double? = nil
    ) {
        self.target = target
        self.deviceInfo = deviceInfo
        self.location = location
        self.qrKey = qrKey
        self.imagePath = imagePath
        self.latitude = latitude
        self.longitude = longitude
    }

    public var path: String {
        switch target {
        case .checkIn: return "/attendance/check-in"
        case .checkOut: return "/attendance/check-out"
        }
    }

    /// The request body. A text that is missing or blank is left out, not sent empty: the
    /// server's validator refuses an empty address part but accepts a missing one.
    public var body: JSONValue {
        var members: [String: JSONValue] = [:]
        func setText(_ name: String, _ value: String?) {
            guard let value, !value.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { return }
            members[name] = .string(value)
        }

        switch target {
        case .checkIn(let schedulingID):
            setText("schedulingId", schedulingID)
            setText("checkInImage", imagePath)
        case .checkOut(let attendanceID):
            setText("attendanceId", attendanceID)
            setText("checkOutImage", imagePath)
        }
        setText("deviceInfo", deviceInfo)
        setText("address", location.fullAddress)
        setText("city", location.city)
        setText("state", location.state)
        setText("country", location.country)
        setText("street", location.street)
        setText("zipcode", location.zipCode)
        setText("qrKey", qrKey)
        if let latitude { members["latitude"] = .double(latitude) }
        if let longitude { members["longitude"] = .double(longitude) }
        // GeoJSON order.
        members["coordinates"] = .array([.double(location.longitude), .double(location.latitude)])
        return .object(members)
    }
}

/// The server's answer to a punch.
public struct PunchReceipt: Sendable, Hashable {
    /// The visit that was started or ended.
    public var attendanceID: String?
    /// The server's sentence about it, in the user's language. It differs when the punch
    /// was late or early and now waits for approval.
    public var message: String?

    public init(attendanceID: String? = nil, message: String? = nil) {
        self.attendanceID = attendanceID
        self.message = message
    }
}

/// A file stored by the upload service.
public struct UploadedFile: Sendable, Hashable {
    /// The stored path, which is what other requests carry to refer to the file.
    public var key: String
    /// The stored path of the small copy made for lists, when one could be made.
    public var thumbnailKey: String?

    public init(key: String, thumbnailKey: String? = nil) {
        self.key = key
        self.thumbnailKey = thumbnailKey
    }
}
