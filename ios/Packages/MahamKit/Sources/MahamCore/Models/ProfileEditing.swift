import Foundation

/// A country as the server lists it for a nationality (`GET /countries/list-countries`).
public struct NationalityOption: Sendable, Hashable, Identifiable, Decodable {
    public var id: String
    public var name: String?
    /// The nationality's name, for example "Kuwaiti".
    public var nationality: String?

    public init(id: String, name: String? = nil, nationality: String? = nil) {
        self.id = id
        self.name = name
        self.nationality = nationality
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case name, nationality
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = container.lenientID(.id) ?? ""
        name = container.lenientString(.name)
        nationality = container.lenientString(.nationality)
    }
}

/// Which credential is changed. The raw value is the server's `type`.
public enum CredentialKind: Int, Sendable, Hashable {
    case mobile = 1
    case email = 2
}

/// Which code of a credential change is checked. The raw value is the server's
/// `verifyType`.
public enum CredentialCodeStep: Int, Sendable, Hashable {
    /// The code sent to the current email address or mobile number.
    case current = 2
    /// The code sent to the new one.
    case new = 3
}

/// The fields of the user's own profile a save sends: changed in place
/// (`PUT /user/update-personal-profile`), or asked for by an employee
/// (`POST /profile-update-requests`). A field left nil is not sent.
public struct ProfileFields: Sendable, Hashable {
    public var profileImage: String?
    public var name: String?
    public var email: String?
    /// `+965 55512345`.
    public var mobile: String?
    /// The token of a verified email change.
    public var emailToken: String?
    /// The token of a verified mobile change.
    public var mobileToken: String?
    /// `male`, `female` or `other`.
    public var gender: String?
    /// `yyyy-MM-dd`, as are the other dates.
    public var dateOfBirth: String?
    public var height: String?
    public var weight: String?
    public var nationalityID: String?
    public var experience: Int?
    public var qualification: String?
    public var civilID: String?
    public var civilIDExpiryDate: String?
    public var passportNumber: String?
    public var passportExpiryDate: String?
    public var drivingLicence: String?
    public var drivingLicenceExpiryDate: String?

    public init() {}

    public var isEmpty: Bool { body == .object([:]) }

    var body: JSONValue {
        var object: [String: JSONValue] = [:]
        let texts: [(String, String?)] = [
            ("profileImage", profileImage), ("name", name), ("email", email), ("mobile", mobile),
            ("emailToken", emailToken), ("mobileToken", mobileToken), ("gender", gender),
            ("dateOfBirth", dateOfBirth), ("height", height), ("weight", weight), ("nationalityId", nationalityID),
            ("qualification", qualification), ("civilId", civilID), ("civilIdExpiryDate", civilIDExpiryDate),
            ("passportNumber", passportNumber), ("passportExpiryDate", passportExpiryDate),
            ("drivingLicence", drivingLicence), ("drivingLicenceExpiryDate", drivingLicenceExpiryDate),
        ]
        for (key, value) in texts {
            if let value { object[key] = .string(value) }
        }
        if let experience { object["experience"] = .int(experience) }
        return .object(object)
    }
}
