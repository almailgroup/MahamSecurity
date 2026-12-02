import Foundation

/// The company's news and announcements: the ones it writes and the ones written for the
/// signed-in user.
public protocol BulletinRepository: Sendable {
    /// One page of a list, newest first.
    func bulletins(_ kind: BulletinKind, query: BulletinListQuery, page: Int, limit: Int) async throws -> BulletinPage

    /// `GET /role/role-templates`: the roles an item for the company's staff can name.
    func bulletinRoles() async throws -> [PolicyRole]

    /// Creates the item, or updates it when the draft has an id.
    func saveBulletin(_ kind: BulletinKind, draft: BulletinDraft) async throws

    func deleteBulletin(_ kind: BulletinKind, id: String) async throws

    /// An active item becomes inactive and the other way round.
    func toggleBulletinStatus(_ kind: BulletinKind, id: String) async throws
}

public struct LiveBulletinRepository: BulletinRepository {
    private let client: APIClient

    public init(client: APIClient) {
        self.client = client
    }

    public func bulletins(_ kind: BulletinKind, query: BulletinListQuery, page: Int, limit: Int) async throws -> BulletinPage {
        let request = APIRequest.get(kind.listPath, query: query.parameters(page: page, limit: limit))
        let response = try await client.send(request, as: LossyList<Bulletin>.self)
        return BulletinPage(bulletins: response.data.elements, total: response.total)
    }

    public func bulletinRoles() async throws -> [PolicyRole] {
        let roles = try await client.send(.get("/role/role-templates"), as: LossyList<PolicyRole>.self).data.elements
        return roles.filter { !$0.id.isEmpty }
    }

    public func saveBulletin(_ kind: BulletinKind, draft: BulletinDraft) async throws {
        try await client.perform(APIRequest(.post, kind.savePath, body: .json(draft.body)))
    }

    public func deleteBulletin(_ kind: BulletinKind, id: String) async throws {
        try await client.perform(APIRequest(.delete, kind.deletePath, query: [kind.idParameter: id]))
    }

    public func toggleBulletinStatus(_ kind: BulletinKind, id: String) async throws {
        try await client.perform(APIRequest(.patch, kind.statusPath, query: [kind.idParameter: id]))
    }
}
