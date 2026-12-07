import Foundation

/// The company's sites (site management accounts) and their check-in QR codes. A Company
/// role needs `site_list` for every call, and the key of the action on top.
public protocol SiteRepository: Sendable {
    /// `GET /site/site-list?isPermission=true`: one page of sites, newest first.
    func sites(_ query: SiteQuery, page: Int, limit: Int) async throws -> SitePage

    /// `POST /site/add-site`. Refused when the company's package has no room left.
    func createSite(_ draft: SiteDraft) async throws

    /// `PUT /site/update-site`.
    func updateSite(id: String, _ draft: SiteDraft) async throws

    /// `DELETE /site/delete-site`. Refused while the site has active schedules or employees.
    func deleteSite(id: String) async throws

    /// `PATCH /site/site-status`: the server switches the site on or off.
    func toggleSiteStatus(id: String) async throws

    /// `GET /site/get-site?isPermission=true`: the QR fields of the site's record. The key
    /// is missing for staff without `site_qr`.
    func qrCode(siteID: String) async throws -> SiteQRCode

    /// `POST /site/regenerate-qr`: a new key, which makes the printed code useless at once.
    /// A Company role needs `site_qr`.
    func regenerateQRCode(siteID: String) async throws -> SiteQRCode
}

public struct LiveSiteRepository: SiteRepository {
    private let client: APIClient

    public init(client: APIClient) {
        self.client = client
    }

    public func sites(_ query: SiteQuery, page: Int, limit: Int) async throws -> SitePage {
        let request = APIRequest.get("/site/site-list", query: query.parameters(page: page, limit: limit))
        let response = try await client.send(request, as: LossyList<Site>.self)
        return SitePage(sites: response.data.elements, total: response.total)
    }

    public func createSite(_ draft: SiteDraft) async throws {
        try await client.perform(APIRequest(.post, "/site/add-site", body: .json(draft.body(siteID: nil))))
    }

    public func updateSite(id: String, _ draft: SiteDraft) async throws {
        try await client.perform(APIRequest(.put, "/site/update-site", body: .json(draft.body(siteID: id))))
    }

    public func deleteSite(id: String) async throws {
        try await client.perform(APIRequest(.delete, "/site/delete-site", query: ["siteId": id]))
    }

    public func toggleSiteStatus(id: String) async throws {
        try await client.perform(APIRequest(.patch, "/site/site-status", query: ["siteId": id]))
    }

    public func qrCode(siteID: String) async throws -> SiteQRCode {
        let request = APIRequest.get("/site/get-site", query: ["siteId": siteID, "isPermission": "true"])
        let site = try await client.send(request, as: Site.self).data
        return SiteQRCode(key: site.qrKey, generatedAt: site.qrGeneratedAt)
    }

    public func regenerateQRCode(siteID: String) async throws -> SiteQRCode {
        let request = APIRequest(.post, "/site/regenerate-qr", body: .json(["siteId": .string(siteID)]))
        return try await client.send(request, as: SiteQRCode.self).data
    }
}
