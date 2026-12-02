import Foundation

/// Where a peer verification stands. The raw value is the server's `status`.
public enum PeerVerificationStatus: Int, Sendable, Hashable, CaseIterable {
    case pending = 0
    case verified = 1
    case failed = 2
    case closed = 3
}

/// Why a peer verification failed. The raw value is the server's `failureReason`.
public enum PeerVerificationFailure: Int, Sendable, Hashable {
    case deadline = 1
    case outsideSite = 2
    case checkedOut = 3
}

/// A person, a site or a user as the peer verification endpoints name them.
public struct PeerPerson: Sendable, Hashable, Decodable, Identifiable {
    public var id: String
    public var name: String?
    /// The account type of whoever assigned a check, for the "same side" close rule.
    public var accountType: AccountType?

    public init(id: String, name: String? = nil, accountType: AccountType? = nil) {
        self.id = id
        self.name = name
        self.accountType = accountType
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case name, userType
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = container.lenientID(.id) ?? ""
        name = container.lenientString(.name)?.trimmingCharacters(in: .whitespacesAndNewlines)
        accountType = container.lenientInt(.userType).map { AccountType(serverValue: $0) }
    }

    /// The Flutter model drops entries with neither an id nor a name.
    var isSomebody: Bool { !id.isEmpty || !(name ?? "").isEmpty }
}

/// One peer verification: a colleague is asked to confirm, with a photo or a note taken at
/// the site before a deadline, that an employee is really there.
public struct PeerVerification: Sendable, Hashable, Decodable, Identifiable {
    public var id: String
    public var status: PeerVerificationStatus
    public var failure: PeerVerificationFailure?
    /// The stored path of the colleague's photo.
    public var photoPath: String?
    public var submitNote: String?
    public var capturedAt: Date?
    public var deadlineAt: Date?
    public var createdAt: Date?
    public var reviewNote: String?
    /// The employee being verified.
    public var employee: PeerPerson?
    /// The colleague who answered.
    public var colleague: PeerPerson?
    public var assignedColleagues: [PeerPerson]
    public var site: PeerPerson?
    public var assignedBy: PeerPerson?

    public init(
        id: String,
        status: PeerVerificationStatus = .pending,
        failure: PeerVerificationFailure? = nil,
        photoPath: String? = nil,
        submitNote: String? = nil,
        capturedAt: Date? = nil,
        deadlineAt: Date? = nil,
        createdAt: Date? = nil,
        reviewNote: String? = nil,
        employee: PeerPerson? = nil,
        colleague: PeerPerson? = nil,
        assignedColleagues: [PeerPerson] = [],
        site: PeerPerson? = nil,
        assignedBy: PeerPerson? = nil
    ) {
        self.id = id
        self.status = status
        self.failure = failure
        self.photoPath = photoPath
        self.submitNote = submitNote
        self.capturedAt = capturedAt
        self.deadlineAt = deadlineAt
        self.createdAt = createdAt
        self.reviewNote = reviewNote
        self.employee = employee
        self.colleague = colleague
        self.assignedColleagues = assignedColleagues
        self.site = site
        self.assignedBy = assignedBy
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case status, failureReason, photoUrl, submitNote, capturedAt, deadlineAt, createdAt, reviewNote
        case guardPerson = "guard"
        case colleague, assignedColleagues, site, assignedBy
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        guard let id = container.lenientID(.id)?.trimmingCharacters(in: .whitespacesAndNewlines), !id.isEmpty else {
            throw DecodingError.dataCorruptedError(
                forKey: .id,
                in: container,
                debugDescription: "A peer verification needs an id."
            )
        }
        self.id = id
        // A missing or unknown status reads as pending, as in the Flutter model.
        status = container.lenientInt(.status).flatMap(PeerVerificationStatus.init(rawValue:)) ?? .pending
        failure = container.lenientInt(.failureReason).flatMap(PeerVerificationFailure.init(rawValue:))
        photoPath = Self.text(container.lenientString(.photoUrl))
        submitNote = Self.text(container.lenientString(.submitNote))
        capturedAt = container.lenientDate(.capturedAt)
        deadlineAt = container.lenientDate(.deadlineAt)
        createdAt = container.lenientDate(.createdAt)
        reviewNote = Self.text(container.lenientString(.reviewNote))
        employee = container.lenient(PeerPerson.self, .guardPerson).flatMap(Self.somebody)
        colleague = container.lenient(PeerPerson.self, .colleague).flatMap(Self.somebody)
        assignedColleagues = container.lenientList(of: PeerPerson.self, .assignedColleagues).filter(\.isSomebody)
        site = container.lenient(PeerPerson.self, .site).flatMap(Self.somebody)
        assignedBy = container.lenient(PeerPerson.self, .assignedBy).flatMap(Self.somebody)
    }

    /// The colleague who answered, or else every colleague asked, comma separated.
    public var colleagueNames: String {
        if let name = colleague?.name, !name.isEmpty { return name }
        return assignedColleagues.compactMap(\.name).filter { !$0.isEmpty }.joined(separator: ", ")
    }

    private static func text(_ value: String?) -> String? {
        guard let trimmed = value?.trimmingCharacters(in: .whitespacesAndNewlines), !trimmed.isEmpty, trimmed != "null" else {
            return nil
        }
        return trimmed
    }

    private static func somebody(_ person: PeerPerson) -> PeerPerson? {
        person.isSomebody ? person : nil
    }
}

/// The colleagues who may confirm an employee, and the site the server found for them.
public struct PeerColleagueLookup: Sendable, Hashable, Decodable {
    public var siteID: String?
    public var colleagues: [PeerPerson]

    public init(siteID: String? = nil, colleagues: [PeerPerson] = []) {
        self.siteID = siteID
        self.colleagues = colleagues
    }

    private enum CodingKeys: String, CodingKey {
        case siteId, colleagues
    }

    public init(from decoder: any Decoder) throws {
        guard let container = try? decoder.container(keyedBy: CodingKeys.self) else {
            siteID = nil
            colleagues = []
            return
        }
        siteID = container.lenientID(.siteId)
        colleagues = container.lenientList(of: PeerPerson.self, .colleagues).filter(\.isSomebody)
    }
}

/// The filters of the reviewers' peer verification list.
public struct PeerVerificationQuery: Sendable, Hashable {
    public var search: String?
    public var status: PeerVerificationStatus?
    public var siteID: String?
    /// Calendar days, `yyyy-MM-dd`.
    public var fromDate: String?
    public var toDate: String?

    public init(
        search: String? = nil,
        status: PeerVerificationStatus? = nil,
        siteID: String? = nil,
        fromDate: String? = nil,
        toDate: String? = nil
    ) {
        self.search = search
        self.status = status
        self.siteID = siteID
        self.fromDate = fromDate
        self.toDate = toDate
    }

    func parameters(page: Int, limit: Int) -> QueryParameters {
        var query: QueryParameters = ["page": page, "limit": limit]
        query.set("search", Self.filled(search))
        query.set("siteId", Self.filled(siteID))
        query.set("status", status?.rawValue)
        query.set("fromDate", Self.filled(fromDate))
        query.set("toDate", Self.filled(toDate))
        return query
    }

    private static func filled(_ text: String?) -> String? {
        guard let text, !text.isEmpty else { return nil }
        return text
    }
}

/// One page of the reviewers' list.
public struct PeerVerificationPage: Sendable, Hashable {
    public var records: [PeerVerification]
    /// The size of the whole list (`meta.total`).
    public var total: Int?

    public init(records: [PeerVerification] = [], total: Int? = nil) {
        self.records = records
        self.total = total
    }
}
