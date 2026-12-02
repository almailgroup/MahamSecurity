import Foundation

/// The complete lists a filter or a form offers to choose from. The module screens of
/// sites and employees page through the same endpoints with their own repositories.
public protocol DirectoryRepository: Sendable {
    /// `GET /site/site-list?isPermission=true` without paging: every site the user may see.
    func sites() async throws -> [SiteOption]

    /// `GET /gaurd/guard-list?isPermission=true` without paging: every employee the user
    /// may see.
    func employees() async throws -> [EmployeeOption]

    /// `GET /site-supervisor/list?isActive=1` without paging: every active site supervisor
    /// the user may see.
    func siteSupervisors() async throws -> [SiteSupervisorOption]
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

    public func siteSupervisors() async throws -> [SiteSupervisorOption] {
        // Page 0 is how the Flutter app asks for the whole list: the server pages only
        // when both numbers are set.
        let request = APIRequest.get("/site-supervisor/list", query: ["page": 0, "limit": 10, "isActive": 1])
        return try await client.send(request, as: LossyList<SiteSupervisorOption>.self).data.elements
    }
}
