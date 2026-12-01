import Foundation

/// The complete lists a filter or a form offers to choose from. The module screens of
/// sites and employees page through the same endpoints with their own repositories.
public protocol DirectoryRepository: Sendable {
    /// `GET /site/site-list?isPermission=true` without paging: every site the user may see.
    func sites() async throws -> [SiteOption]

    /// `GET /gaurd/guard-list?isPermission=true` without paging: every employee the user
    /// may see.
    func employees() async throws -> [EmployeeOption]
}

public struct LiveDirectoryRepository: DirectoryRepository {
    private let client: APIClient

    public init(client: APIClient) {
        self.client = client
    }

    public func sites() async throws -> [SiteOption] {
        let request = APIRequest.get("/site/site-list", query: ["isPermission": true])
        return try await client.send(request, as: LossyList<SiteOption>.self).data.elements
    }

    public func employees() async throws -> [EmployeeOption] {
        // The path's spelling is the server's.
        let request = APIRequest.get("/gaurd/guard-list", query: ["isPermission": true])
        return try await client.send(request, as: LossyList<EmployeeOption>.self).data.elements
    }
}
