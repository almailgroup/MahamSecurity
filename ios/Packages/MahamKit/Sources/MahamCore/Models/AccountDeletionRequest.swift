import Foundation

/// A request to delete an account, as the people who review it see it
/// (`GET /user/account-delete-request-list`). An employee's request is reviewed by the
/// site supervisor first and then by the company; other requests by the company alone.
public struct AccountDeletionRequest: Sendable, Hashable, Decodable {
    /// 1 pending, 2 approved, 3 rejected, 4 escalated.
    public static let pendingStatus = 1
    public static let approvedStatus = 2
    public static let rejectedStatus = 3

    public var id: String?
    public var userID: String?
    public var name: String?
    /// The account type of whoever asked, as the server's `userType`. Older requests of
    /// employees have none.
    public var requesterType: Int?
    public var siteID: String?
    public var siteName: String?
    public var status: Int?
    public var companyStatus: Int?
    public var siteStatus: Int?
    public var companyRejectReason: String?
    public var siteRejectReason: String?
    /// Why the requester wants the account deleted.
    public var reason: String?
    public var createdAt: Date?

    public init(
        id: String? = nil,
        userID: String? = nil,
        name: String? = nil,
        requesterType: Int? = nil,
        siteID: String? = nil,
        siteName: String? = nil,
        status: Int? = nil,
        companyStatus: Int? = nil,
        siteStatus: Int? = nil,
        companyRejectReason: String? = nil,
        siteRejectReason: String? = nil,
        reason: String? = nil,
        createdAt: Date? = nil
    ) {
        self.id = id
        self.userID = userID
        self.name = name
        self.requesterType = requesterType
        self.siteID = siteID
        self.siteName = siteName
        self.status = status
        self.companyStatus = companyStatus
        self.siteStatus = siteStatus
        self.companyRejectReason = companyRejectReason
        self.siteRejectReason = siteRejectReason
        self.reason = reason
        self.createdAt = createdAt
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case userId, name, requesterUserType, siteId, siteName, status, companyStatus, siteStatus
        case companyRejectReason, siteRejectReason, accountDeleteReason, createdAt
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        self.init(
            id: container.lenientID(.id),
            userID: container.lenientID(.userId),
            name: container.lenientString(.name),
            requesterType: container.lenientInt(.requesterUserType),
            siteID: container.lenientID(.siteId),
            siteName: container.lenientString(.siteName),
            status: container.lenientInt(.status),
            companyStatus: container.lenientInt(.companyStatus),
            siteStatus: container.lenientInt(.siteStatus),
            companyRejectReason: container.lenientString(.companyRejectReason),
            siteRejectReason: container.lenientString(.siteRejectReason),
            reason: container.lenientString(.accountDeleteReason),
            createdAt: container.lenientDate(.createdAt)
        )
    }
}

/// One page of requests, with the size of the whole list (`meta.total`).
public struct AccountDeletionPage: Sendable, Hashable {
    public var requests: [AccountDeletionRequest]
    public var total: Int?

    public init(requests: [AccountDeletionRequest] = [], total: Int? = nil) {
        self.requests = requests
        self.total = total
    }
}

/// Which requests a list asks for.
public struct AccountDeletionQuery: Sendable, Hashable {
    public var search: String?
    /// The kind of requester the company's menu opened the list for; nil for all.
    public var requesterType: AccountType?

    public init(search: String? = nil, requesterType: AccountType? = nil) {
        self.search = search
        self.requesterType = requesterType
    }

    func parameters(page: Int, limit: Int) -> QueryParameters {
        var parameters: QueryParameters = ["page": page, "limit": limit]
        if let search, !search.isEmpty {
            parameters.set("search", search)
        }
        parameters.set("requesterUserType", requesterType?.serverValue)
        return parameters
    }
}

/// The answer to a request.
public enum AccountDeletionDecision: Sendable, Hashable {
    case approve
    case reject(reason: String)

    func body(requestID: String) -> JSONValue {
        switch self {
        case .approve:
            return .object(["requestId": .string(requestID), "status": .int(AccountDeletionRequest.approvedStatus)])
        case .reject(let reason):
            return .object([
                "requestId": .string(requestID),
                "status": .int(AccountDeletionRequest.rejectedStatus),
                "rejectReason": .string(reason),
            ])
        }
    }
}
