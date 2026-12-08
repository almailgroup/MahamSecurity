import Foundation

/// Company assets and their categories: the lists, the catalogue changes, and giving
/// assets out, back and on.
public protocol AssetRepository: Sendable {
    /// `GET /assets/categories`: one page of categories.
    func categories(_ query: AssetCategoryQuery, page: Int, limit: Int) async throws -> AssetCategoryPage

    /// Every active category, read in pages of 200, for the asset form and the filter.
    func activeCategories() async throws -> [AssetCategory]

    /// `POST /assets/categories`.
    func createCategory(title: String) async throws

    /// `PUT /assets/categories`.
    func updateCategory(id: String, title: String) async throws

    /// `PATCH /assets/categories/status`: switches a category on or off.
    func toggleCategoryStatus(id: String) async throws

    /// `GET /assets`: one page of the assets the user may see.
    func assets(_ query: AssetQuery, page: Int, limit: Int) async throws -> AssetPage

    /// `GET /gaurd/assets`: one page of the assets a guard holds now.
    func heldAssets(search: String?, page: Int, limit: Int) async throws -> AssetPage

    /// `GET /assets/<id>`: one asset with its history.
    func asset(id: String) async throws -> Asset

    /// `POST /assets`.
    func createAsset(_ draft: AssetDraft) async throws

    /// `PUT /assets/<id>`.
    func updateAsset(id: String, _ draft: AssetDraft) async throws

    /// `PATCH /assets/<id>/status`: 1 switches the asset on, 2 off.
    func setAssetActive(id: String, isActive: Int) async throws

    /// `DELETE /assets/<id>`.
    func deleteAsset(id: String) async throws

    /// `POST /assets/assignments`.
    func assign(_ draft: AssetAssignmentDraft) async throws

    /// `POST /assets/<id>/return`. A guard says where the asset goes; the others do not.
    func returnAsset(id: String, destination: AssetReturnDestination?, notes: String?) async throws

    /// `POST /assets/<id>/reassign-guard`: one employee hands the asset to another.
    func handOver(id: String, fromEmployeeID: String, toEmployeeID: String, notes: String?) async throws

    /// `GET /assets/handover-guards`: the other active employees at a guard's site.
    func handoverEmployees() async throws -> [AssetRecipient]

    /// `GET /site/site-list?isPermission=true&isActive=1` without paging.
    func activeSites() async throws -> [SiteOption]

    /// `GET /site-supervisor/list`: the active site supervisors of one site.
    func activeSiteSupervisors(siteID: String) async throws -> [AssetRecipient]

    /// `GET /gaurd/guard-list?isPermission=true` without paging: the active employees,
    /// of one site when one is given.
    func activeEmployees(siteID: String?) async throws -> [AssetRecipient]
}

public struct LiveAssetRepository: AssetRepository {
    /// The Flutter app reads the active categories 200 at a time, at most 50 times.
    static let categoryPageSize = 200
    static let categoryPageLimit = 50

    private let client: APIClient

    public init(client: APIClient) {
        self.client = client
    }

    public func categories(_ query: AssetCategoryQuery, page: Int, limit: Int) async throws -> AssetCategoryPage {
        let request = APIRequest.get("/assets/categories", query: query.parameters(page: page, limit: limit))
        let response = try await client.send(request, as: LossyList<AssetCategory>.self)
        return AssetCategoryPage(categories: response.data.elements, total: response.total)
    }

    public func activeCategories() async throws -> [AssetCategory] {
        var categories: [AssetCategory] = []
        var seen: Set<String> = []
        for page in 1...Self.categoryPageLimit {
            let batch = try await self.categories(
                AssetCategoryQuery(activeStatus: 1),
                page: page,
                limit: Self.categoryPageSize
            ).categories
            for category in batch where seen.insert(category.id).inserted {
                categories.append(category)
            }
            if batch.count < Self.categoryPageSize { break }
        }
        return categories
    }

    public func createCategory(title: String) async throws {
        try await client.perform(APIRequest(.post, "/assets/categories", body: .json(["title": .string(title)])))
    }

    public func updateCategory(id: String, title: String) async throws {
        let body: JSONValue = ["_id": .string(id), "title": .string(title)]
        try await client.perform(APIRequest(.put, "/assets/categories", body: .json(body)))
    }

    public func toggleCategoryStatus(id: String) async throws {
        try await client.perform(APIRequest(.patch, "/assets/categories/status", query: ["categoryId": id]))
    }

    public func assets(_ query: AssetQuery, page: Int, limit: Int) async throws -> AssetPage {
        let request = APIRequest.get("/assets", query: query.parameters(page: page, limit: limit))
        let response = try await client.send(request, as: LossyList<Asset>.self)
        return AssetPage(assets: response.data.elements, total: response.total)
    }

    public func heldAssets(search: String?, page: Int, limit: Int) async throws -> AssetPage {
        var query: QueryParameters = ["page": page, "limit": limit]
        if let search, !search.isEmpty {
            query.set("search", search)
        }
        // The path's spelling is the server's.
        let response = try await client.send(.get("/gaurd/assets", query: query), as: LossyList<Asset>.self)
        return AssetPage(assets: response.data.elements, total: response.total)
    }

    public func asset(id: String) async throws -> Asset {
        try await client.send(.get("/assets/\(id)"), as: Asset.self).data
    }

    public func createAsset(_ draft: AssetDraft) async throws {
        try await client.perform(APIRequest(.post, "/assets", body: .json(draft.body)))
    }

    public func updateAsset(id: String, _ draft: AssetDraft) async throws {
        try await client.perform(APIRequest(.put, "/assets/\(id)", body: .json(draft.body)))
    }

    public func setAssetActive(id: String, isActive: Int) async throws {
        try await client.perform(APIRequest(.patch, "/assets/\(id)/status", body: .json(["isActive": .int(isActive)])))
    }

    public func deleteAsset(id: String) async throws {
        try await client.perform(APIRequest(.delete, "/assets/\(id)"))
    }

    public func assign(_ draft: AssetAssignmentDraft) async throws {
        try await client.perform(APIRequest(.post, "/assets/assignments", body: .json(draft.body)))
    }

    public func returnAsset(id: String, destination: AssetReturnDestination?, notes: String?) async throws {
        var body: [String: JSONValue] = [:]
        if let destination {
            body["returnTo"] = .string(destination.rawValue)
        }
        if let notes, !notes.isEmpty {
            body["notes"] = .string(notes)
        }
        try await client.perform(APIRequest(.post, "/assets/\(id)/return", body: .json(.object(body))))
    }

    public func handOver(id: String, fromEmployeeID: String, toEmployeeID: String, notes: String?) async throws {
        var body: [String: JSONValue] = ["fromGuardId": .string(fromEmployeeID), "toGuardId": .string(toEmployeeID)]
        if let notes, !notes.isEmpty {
            body["notes"] = .string(notes)
        }
        try await client.perform(APIRequest(.post, "/assets/\(id)/reassign-guard", body: .json(.object(body))))
    }

    public func handoverEmployees() async throws -> [AssetRecipient] {
        try await client.send(.get("/assets/handover-guards"), as: LossyList<AssetRecipient>.self).data.elements
    }

    public func activeSites() async throws -> [SiteOption] {
        let request = APIRequest.get("/site/site-list", query: ["isPermission": true, "isActive": 1])
        return try await client.send(request, as: LossyList<SiteOption>.self).data.elements
    }

    /// `isPermission` lets a role that may assign assets list the supervisors without
    /// `site_supervisor_list`, as the employee list below does.
    public func activeSiteSupervisors(siteID: String) async throws -> [AssetRecipient] {
        let request = APIRequest.get(
            "/site-supervisor/list",
            query: ["page": 1, "limit": 500, "isActive": 1, "siteId": siteID, "isPermission": true]
        )
        return try await client.send(request, as: LossyList<AssetRecipient>.self).data.elements
    }

    public func activeEmployees(siteID: String?) async throws -> [AssetRecipient] {
        var query: QueryParameters = ["isPermission": true, "isActive": 1]
        if let siteID, !siteID.isEmpty {
            query.set("siteId", siteID)
        }
        // Without page and limit the server sends the whole filtered list.
        let request = APIRequest.get("/gaurd/guard-list", query: query)
        return try await client.send(request, as: LossyList<AssetRecipient>.self).data.elements
    }
}
