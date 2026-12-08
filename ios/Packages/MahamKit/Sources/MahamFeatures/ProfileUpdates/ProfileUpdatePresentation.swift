import Foundation
import Observation
import MahamCore

/// How one reviewer's step of a profile update request stands.
public enum ProfileUpdateStepStatus: Sendable, Hashable {
    case pending
    case approved
    case rejected
    case escalated

    /// The company's step. No value, or one the app does not know, reads as pending.
    public static func company(_ value: Int?) -> ProfileUpdateStepStatus {
        switch value {
        case ProfileUpdateRequest.approvedStatus: return .approved
        case ProfileUpdateRequest.rejectedStatus: return .rejected
        default: return .pending
        }
    }

    /// The site's step. No value reads as pending; one the app does not know as approved,
    /// as in the Flutter app.
    public static func site(_ value: Int?) -> ProfileUpdateStepStatus {
        switch value {
        case nil, ProfileUpdateRequest.pendingStatus: return .pending
        case ProfileUpdateRequest.rejectedStatus: return .rejected
        case ProfileUpdateRequest.escalatedStatus: return .escalated
        default: return .approved
        }
    }

    public var title: LKey {
        switch self {
        case .pending: return .pending
        case .approved: return .approved
        case .rejected: return .rejected
        case .escalated: return .escalated
        }
    }
}

/// What a request's card shows.
public struct ProfileUpdateCard: Sendable, Hashable {
    /// A dash when the server names nobody.
    public let name: String
    /// The stored path of the employee's picture, when there is one.
    public let imagePath: String?
    public let siteName: String
    public let siteStatus: ProfileUpdateStepStatus
    public let companyStatus: ProfileUpdateStepStatus

    public init(request: ProfileUpdateRequest) {
        name = ProfileUpdateText.filled(request.employee?.name) ?? "—"
        imagePath = ProfileUpdateText.filled(request.employee?.profileImage)
        siteName = ProfileUpdateText.filled(request.site?.name) ?? "—"
        siteStatus = .site(request.siteStatus)
        companyStatus = .company(request.companyStatus)
    }
}

/// One requested change as the details show it: a picture shows the current and the new
/// picture, anything else the current and the new value.
public struct ProfileUpdateChangeRow: Sendable, Hashable, Identifiable {
    public let id: String
    public let title: DisplayText
    public let isPicture: Bool
    public let current: DisplayText
    public let requested: DisplayText
    public let currentPicture: URL?
    public let requestedPicture: URL?

    init(change: ProfileUpdateChange, index: Int, clock: CompanyClock, configuration: AppConfiguration?) {
        id = "\(index)-\(change.field)"
        title = ProfileUpdateText.fieldTitle(change.field)
        isPicture = ProfileUpdateText.isPicture(change)
        current = ProfileUpdateText.value(change.currentValue, field: change.field, clock: clock)
        requested = ProfileUpdateText.value(change.requestedValue, field: change.field, clock: clock)
        currentPicture = isPicture ? ProfileUpdateText.pictureURL(change.currentValue, configuration: configuration) : nil
        requestedPicture = isPicture ? ProfileUpdateText.pictureURL(change.requestedValue, configuration: configuration) : nil
    }
}

/// How the fields and values of a request read.
enum ProfileUpdateText {
    static func filled(_ text: String?) -> String? {
        guard let trimmed = text?.trimmingCharacters(in: .whitespacesAndNewlines), !trimmed.isEmpty else { return nil }
        return trimmed
    }

    /// The translated name of a field the app knows.
    static func fieldKey(_ field: String) -> LKey? {
        switch field {
        case "name": return .fullName
        case "email": return .emailAddress
        case "mobile": return .phoneNumber
        case "gender": return .gender
        case "dateOfBirth": return .dateOfBirth
        case "height": return .height
        case "weight": return .weight
        case "nationality": return .nationalityLabel
        case "civilId": return .civilId
        case "civilIdExpiryDate": return .civilIdExpiryDateLabel
        case "passportNumber": return .passportNumber
        case "passportExpiryDate": return .passportExpiryDate
        case "drivingLicence": return .drivingLicenceNumber
        case "drivingLicenceExpiryDate": return .drivingLicenceExpiryDate
        case "qualification": return .qualification
        case "experience": return .experience
        case "presentAddress": return .presentAddressLabel
        case "permanentAddress": return .permanentAddress
        default: return nil
        }
    }

    /// A field's name: translated where the app knows it, else the server's name in words
    /// (`profileImage` becomes "Profile Image"), as the Flutter screen writes every field.
    static func fieldTitle(_ field: String) -> DisplayText {
        if let key = fieldKey(field) { return .key(key) }
        guard !field.isEmpty else { return .verbatim("—") }
        var words: [String] = []
        var current = ""
        for character in field {
            if character.isUppercase, !current.isEmpty {
                words.append(current)
                current = ""
            }
            current.append(character)
        }
        if !current.isEmpty { words.append(current) }
        let title = words.map { $0.prefix(1).uppercased() + $0.dropFirst() }.joined(separator: " ")
        return .verbatim(title)
    }

    /// A value: a dash for nothing, a moment as its day in the company's zone, a gender by
    /// its translated name, a mobile number kept left to right, anything else as sent.
    static func value(_ text: String?, field: String, clock: CompanyClock) -> DisplayText {
        guard let text, !text.isEmpty, text != "—" else { return .verbatim("—") }
        if field == "mobile" {
            return .verbatim(DirectionalText.leftToRight(text))
        }
        if field == "gender" {
            switch text.lowercased() {
            case "male": return .key(.male)
            case "female": return .key(.female)
            case "other": return .key(.other)
            default: return .verbatim(text)
            }
        }
        if text.contains("T"), let date = moment(text) {
            return .verbatim(clock.text(date, pattern: "dd MMM yyyy"))
        }
        return .verbatim(text)
    }

    /// An ISO 8601 moment with or without its milliseconds.
    static func moment(_ text: String) -> Date? {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        if let date = try? Date.ISO8601FormatStyle(includingFractionalSeconds: true).parse(trimmed) {
            return date
        }
        return try? Date.ISO8601FormatStyle().parse(trimmed)
    }

    /// A field holds a picture when its name says so or a value is an address.
    static func isPicture(_ change: ProfileUpdateChange) -> Bool {
        let name = change.field.lowercased()
        if name.contains("image") || name.contains("photo") || name.contains("profile") { return true }
        return [change.currentValue, change.requestedValue].contains { value in
            let text = value?.lowercased() ?? ""
            return text.hasPrefix("http://") || text.hasPrefix("https://")
        }
    }

    static func pictureURL(_ reference: String?, configuration: AppConfiguration?) -> URL? {
        guard let reference = filled(reference) else { return nil }
        if reference.lowercased().hasPrefix("http") { return URL(string: reference) }
        return configuration?.mediaURL(forPath: reference)
    }
}

/// Tells the request list that a request was answered on its details, so that the list
/// loads again when the user comes back.
@MainActor
@Observable
public final class ProfileUpdateChangeLog {
    public private(set) var revision = 0

    public init() {}

    public func recordChange() {
        revision += 1
    }
}

/// Who may read and answer profile update requests. Only a Company role is checked against
/// its permission keys.
public enum ProfileUpdateAccess {
    public static func canView(_ access: AccessControl) -> Bool {
        access.allows(.profileUpdateRequestList)
    }

    public static func canManage(_ access: AccessControl) -> Bool {
        access.allows(.profileUpdateRequestManage)
    }
}
