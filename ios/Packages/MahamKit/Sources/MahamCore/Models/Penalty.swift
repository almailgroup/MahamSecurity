import Foundation

/// Where a penalty stands (`PenaltyStatus` on the server). A penalty without a status is
/// pending.
public enum PenaltyStatus: Int, Sendable, Hashable, CaseIterable {
    case pending = 1
    case approved = 2
    case rejected = 3
    case revoked = 4

    /// The word the server also reads in a status filter.
    public var serverToken: String {
        switch self {
        case .pending: return "PENDING"
        case .approved: return "APPROVED"
        case .rejected: return "REJECTED"
        case .revoked: return "REVOKED"
        }
    }
}

/// The two choices of a revoke that ends a day's final action: approve the attendance, or
/// keep the action before it. The server reads the same words for a penalty and for a
/// selfie request (`attendanceAction`).
public typealias PenaltyRevokeAttendance = SelfieRevokeAttendance

/// The person a penalty is raised against (`guardId`, populated).
public struct PenaltyPerson: Sendable, Hashable, Identifiable, Decodable {
    public var id: String
    public var name: String?
    public var email: String?
    public var mobile: String?
    public var profileImage: String?

    public init(id: String, name: String? = nil, email: String? = nil, mobile: String? = nil, profileImage: String? = nil) {
        self.id = id
        self.name = name
        self.email = email
        self.mobile = mobile
        self.profileImage = profileImage
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case name, email, mobile, profileImage
    }

    public init(from decoder: any Decoder) throws {
        if let text = try? FlexibleString(from: decoder) {
            self.init(id: text.value)
            return
        }
        let container = try decoder.container(keyedBy: CodingKeys.self)
        self.init(
            id: container.lenientID(.id) ?? "",
            name: container.lenientString(.name),
            email: container.lenientString(.email),
            mobile: container.lenientString(.mobile),
            profileImage: container.lenientString(.profileImage)
        )
    }

    /// "Name (email)", or whichever of the two there is, as the pickers show a person.
    public var label: String { DirectoryLabel.nameWithEmail(name: name, email: email) }
}

/// A money deduction raised against a guard or a site supervisor (`GET /penalties`,
/// `GET /penalties/<id>`).
public struct Penalty: Sendable, Hashable, Identifiable, Decodable {
    public var id: String
    public var person: PenaltyPerson?
    public var personName: String?
    public var site: PenaltyPerson?
    public var siteName: String?
    public var createdByName: String?
    public var actionByName: String?
    /// When the last decision was taken.
    public var actionAt: Date?
    /// The amount the penalty was raised with.
    public var amount: Double?
    /// The amount the company approved.
    public var companyAmount: Double?
    /// See `PenaltyStatus`.
    public var status: Int?
    public var comments: String?
    public var option: PenaltyOption?
    public var rejectReason: String?
    public var revokeReason: String?
    /// True when this approved penalty decides the day's attendance: a revoke then says
    /// what happens to the day.
    public var isDayFinalAttendanceAction: Bool?
    /// Whether another final action of the day was there before this one.
    public var hasPreviousDayFinalAction: Bool?
    public var previousDayFinalActionLabel: String?
    public var previousDayFinalRejectionActionType: Int?
    public var previousDayFinalPenaltyAmount: Double?
    public var createdAt: Date?
    /// The day the penalty counts for.
    public var date: Date?
    public var latitude: Double?
    public var longitude: Double?
    public var attachments: [TaskDocument]

    public init(
        id: String,
        person: PenaltyPerson? = nil,
        personName: String? = nil,
        site: PenaltyPerson? = nil,
        siteName: String? = nil,
        createdByName: String? = nil,
        actionByName: String? = nil,
        actionAt: Date? = nil,
        amount: Double? = nil,
        companyAmount: Double? = nil,
        status: Int? = nil,
        comments: String? = nil,
        option: PenaltyOption? = nil,
        rejectReason: String? = nil,
        revokeReason: String? = nil,
        isDayFinalAttendanceAction: Bool? = nil,
        hasPreviousDayFinalAction: Bool? = nil,
        previousDayFinalActionLabel: String? = nil,
        previousDayFinalRejectionActionType: Int? = nil,
        previousDayFinalPenaltyAmount: Double? = nil,
        createdAt: Date? = nil,
        date: Date? = nil,
        latitude: Double? = nil,
        longitude: Double? = nil,
        attachments: [TaskDocument] = []
    ) {
        self.id = id
        self.person = person
        self.personName = personName
        self.site = site
        self.siteName = siteName
        self.createdByName = createdByName
        self.actionByName = actionByName
        self.actionAt = actionAt
        self.amount = amount
        self.companyAmount = companyAmount
        self.status = status
        self.comments = comments
        self.option = option
        self.rejectReason = rejectReason
        self.revokeReason = revokeReason
        self.isDayFinalAttendanceAction = isDayFinalAttendanceAction
        self.hasPreviousDayFinalAction = hasPreviousDayFinalAction
        self.previousDayFinalActionLabel = previousDayFinalActionLabel
        self.previousDayFinalRejectionActionType = previousDayFinalRejectionActionType
        self.previousDayFinalPenaltyAmount = previousDayFinalPenaltyAmount
        self.createdAt = createdAt
        self.date = date
        self.latitude = latitude
        self.longitude = longitude
        self.attachments = attachments
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case person = "guardId"
        case personName = "guardName"
        case site = "siteManagementId"
        case siteName, createdBy, createdByName, actionBy, actionByName, actionAt
        case sitePenaltyAmount, companyPenaltyAmount, status, comments
        case penaltyOption, penaltyOptionId
        case rejectReason, revokeReason
        case isDayFinalAttendanceAction, hasPreviousDayFinalAction, previousDayFinalActionLabel
        case previousDayFinalRejectionActionType, previousDayFinalPenaltyAmount
        case createdAt, date, latitude, longitude, location, attachments
    }

    private struct Location: Decodable, Sendable {
        let coordinates: [Double]

        private enum CodingKeys: String, CodingKey {
            case coordinates
        }

        init(from decoder: any Decoder) throws {
            let container = try decoder.container(keyedBy: CodingKeys.self)
            coordinates = container.lenientList(of: FlexibleDouble.self, .coordinates).map(\.value)
        }
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        guard let id = container.lenientID(.id) else {
            throw DecodingError.dataCorruptedError(forKey: .id, in: container, debugDescription: "A penalty needs an id.")
        }
        self.id = id
        person = container.lenient(PenaltyPerson.self, .person)
        personName = container.lenientString(.personName)
        site = container.lenient(PenaltyPerson.self, .site)
        siteName = container.lenientString(.siteName)
        createdByName = container.lenientString(.createdByName)
            ?? container.lenient(PenaltyPerson.self, .createdBy)?.name
        actionByName = container.lenientString(.actionByName)
            ?? container.lenient(PenaltyPerson.self, .actionBy)?.name
        actionAt = container.lenientDate(.actionAt)
        amount = container.lenientDouble(.sitePenaltyAmount)
        companyAmount = container.lenientDouble(.companyPenaltyAmount)
        status = container.lenientInt(.status)
        comments = container.lenientString(.comments)
        // The populated option arrives as `penaltyOptionId`; `penaltyOption` is read first.
        option = container.lenient(PenaltyOption.self, .penaltyOption)
            ?? container.lenient(PenaltyOption.self, .penaltyOptionId)
        rejectReason = container.lenientString(.rejectReason)
        revokeReason = container.lenientString(.revokeReason)
        isDayFinalAttendanceAction = container.lenientBool(.isDayFinalAttendanceAction)
        hasPreviousDayFinalAction = container.lenientBool(.hasPreviousDayFinalAction)
        previousDayFinalActionLabel = container.lenientString(.previousDayFinalActionLabel)
        previousDayFinalRejectionActionType = container.lenientInt(.previousDayFinalRejectionActionType)
        previousDayFinalPenaltyAmount = container.lenientDouble(.previousDayFinalPenaltyAmount)
        createdAt = container.lenientDate(.createdAt)
        date = container.lenientDate(.date)
        // A stored point is `[longitude, latitude]`; top-level values win.
        let point = container.lenient(Location.self, .location)?.coordinates ?? []
        latitude = container.lenientDouble(.latitude) ?? (point.count > 1 ? point[1] : nil)
        longitude = container.lenientDouble(.longitude) ?? point.first
        attachments = container.lenientList(of: TaskDocument.self, .attachments)
    }

    public var penaltyStatus: PenaltyStatus {
        status.flatMap(PenaltyStatus.init(rawValue:)) ?? .pending
    }

    public var isPending: Bool { status == nil || status == PenaltyStatus.pending.rawValue }

    public var isApproved: Bool { status == PenaltyStatus.approved.rawValue }

    public var isRejected: Bool { status == PenaltyStatus.rejected.rawValue }

    public var isRevoked: Bool { status == PenaltyStatus.revoked.rawValue }

    /// The person's name, from the list's field or the populated person.
    public var displayPersonName: String {
        Self.first(personName, person?.name)
    }

    public var displaySiteName: String {
        Self.first(siteName, site?.name)
    }

    public var displayCreatedBy: String {
        Self.first(createdByName)
    }

    private static func first(_ texts: String?...) -> String {
        for text in texts {
            let trimmed = text?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
            if !trimmed.isEmpty { return trimmed }
        }
        return "\u{2014}"
    }
}

/// One page of penalties.
public struct PenaltyPage: Sendable, Hashable {
    public var penalties: [Penalty]
    public var total: Int?

    public init(penalties: [Penalty] = [], total: Int? = nil) {
        self.penalties = penalties
        self.total = total
    }
}

/// One page of penalty options.
public struct PenaltyOptionPage: Sendable, Hashable {
    public var options: [PenaltyOption]
    public var total: Int?

    public init(options: [PenaltyOption] = [], total: Int? = nil) {
        self.options = options
        self.total = total
    }
}

public extension PenaltyOption {
    var isActiveStatus: Bool { isActive == 1 }

    /// The catalogue's "Others" and the defaults the server seeded open read-only and
    /// cannot be switched off, as in the Flutter app.
    var isLocked: Bool {
        if isDefault { return true }
        let others: Set<String> = ["others", "अन्य", "أخرى", "دیگر"]
        let names = [name].compactMap { $0 } + Array(title.values.values)
        return names.contains { (value: String) in
            let trimmed = value.trimmingCharacters(in: .whitespacesAndNewlines)
            guard !trimmed.isEmpty else { return false }
            return others.contains(trimmed) || others.contains(trimmed.lowercased())
        }
    }

    /// The title in one language exactly as stored, without falling back to another.
    func storedTitle(languageCode: String) -> String {
        title.values[languageCode.lowercased()]?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
    }
}
