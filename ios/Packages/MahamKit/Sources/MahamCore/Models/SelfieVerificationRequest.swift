import Foundation

/// The selfie a notification asks for during a shift, as the server takes it: for the open
/// visit (`POST /attendance/selfie-verification`, from a guard or a site supervisor), or in
/// answer to a selfie reminder (`POST /selfie-reminders/upload`, from a guard), where a
/// reason may stand in for the photo.
public struct SelfieVerificationRequest: Sendable, Hashable {
    public enum Target: Sendable, Hashable {
        /// The open visit the selfie confirms.
        case attendance(id: String)
        /// The reminder being answered.
        case reminder(id: String)
    }

    public var target: Target
    /// The stored path of the selfie. Nil only for a reminder answered with a reason alone.
    public var imagePath: String?
    /// Where the device was when the selfie was sent. Nil only for a reminder answered with
    /// a reason alone, for which the server reads no position.
    public var position: GeoPoint?
    /// Why no selfie can be taken now, or what a warning asks for besides it. Only a
    /// reminder carries one.
    public var reason: String?

    public init(target: Target, imagePath: String? = nil, position: GeoPoint? = nil, reason: String? = nil) {
        self.target = target
        self.imagePath = imagePath
        self.position = position
        self.reason = reason
    }

    public var path: String {
        switch target {
        case .attendance: return "/attendance/selfie-verification"
        case .reminder: return "/selfie-reminders/upload"
        }
    }

    /// The request body. A blank path or reason is left out, as the Flutter app leaves it
    /// out, because the reminder's validator counts an empty text as given.
    public var body: JSONValue {
        let image = Self.filled(imagePath)
        var members: [String: JSONValue] = [:]
        switch target {
        case .attendance(let id):
            members["attendanceId"] = .string(id)
            members["selfieImage"] = .string(image ?? "")
            if let position {
                members["latitude"] = .double(position.latitude)
                members["longitude"] = .double(position.longitude)
            }
        case .reminder(let id):
            members["selfieReminderId"] = .string(id)
            if let image {
                members["selfieImage"] = .string(image)
            }
            if let position {
                // GeoJSON order.
                members["coordinates"] = .array([.double(position.longitude), .double(position.latitude)])
            }
            if let reason = Self.filled(reason) {
                members["reason"] = .string(reason)
            }
        }
        return .object(members)
    }

    private static func filled(_ text: String?) -> String? {
        guard let trimmed = text?.trimmingCharacters(in: .whitespacesAndNewlines), !trimmed.isEmpty else {
            return nil
        }
        return trimmed
    }
}
