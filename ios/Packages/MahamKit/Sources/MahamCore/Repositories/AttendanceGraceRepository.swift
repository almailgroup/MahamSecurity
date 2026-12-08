import Foundation

/// "Attendance Grace Settings": the grace rules of the company, its sites, its groups and
/// single people, and the groups themselves. A Company role needs `grace_setting_view` to
/// read and `grace_setting_update` to change anything; the group reads also accept
/// `guard_list`.
public protocol AttendanceGraceRepository: Sendable {
    /// `GET /grace-config/baseline?assigneeUserType=`.
    func baseline(workforce: GraceWorkforce) async throws -> CompanyGraceBaseline

    /// `GET /grace-config?siteManagmentIds=a,b&limit=n&assigneeUserType=`: the site rules
    /// of the given sites.
    func siteConfigs(siteIDs: [String], workforce: GraceWorkforce) async throws -> [GraceConfig]

    /// `GET /grace-config?guardIds=a,b&limit=n&assigneeUserType=`: the personal rules of the
    /// given employees or site supervisors.
    func personConfigs(personIDs: [String], workforce: GraceWorkforce) async throws -> [GraceConfig]

    /// `POST /grace-config`. The server answers 409 when the target already has a rule.
    func createConfig(_ draft: GraceConfigDraft) async throws

    /// `PUT /grace-config/:id` with both minutes.
    func updateConfig(id: String, lateCheckInTime: Int, earlyCheckOutTime: Int) async throws

    /// `DELETE /grace-config/:id`. The company default cannot be deleted.
    func deleteConfig(id: String) async throws

    /// `GET /grace-config/resolve/:guardId`.
    func preview(personID: String) async throws -> GracePreview

    /// `GET /guard-groups?page=&limit=&assigneeUserType=&search=`, newest first.
    func groups(page: Int, limit: Int, search: String?, workforce: GraceWorkforce) async throws -> GraceGroupPage

    /// `GET /guard-groups/:id`.
    func group(id: String) async throws -> GraceGroupDetail

    /// `GET /guard-groups/assignments`: every person who is in a group, of both workforces.
    func assignments() async throws -> [GraceGroupAssignment]

    /// `POST /guard-groups`. The server answers 409 when the workforce has a group of that
    /// name.
    func createGroup(name: String, description: String, workforce: GraceWorkforce) async throws

    /// `PUT /guard-groups/:id`.
    func updateGroup(id: String, name: String, description: String) async throws

    /// `DELETE /guard-groups/:id`, which also deletes the group's rule.
    func deleteGroup(id: String) async throws

    /// `PUT /guard-groups/:id/members` with the whole new member list. The server answers
    /// 422 when someone is already in another group.
    func updateMembers(groupID: String, personIDs: [String]) async throws
}

public struct LiveAttendanceGraceRepository: AttendanceGraceRepository {
    private let client: APIClient

    public init(client: APIClient) {
        self.client = client
    }

    public func baseline(workforce: GraceWorkforce) async throws -> CompanyGraceBaseline {
        let request = APIRequest.get("/grace-config/baseline", query: ["assigneeUserType": workforce.rawValue])
        return try await client.send(request, as: CompanyGraceBaseline.self).data
    }

    public func siteConfigs(siteIDs: [String], workforce: GraceWorkforce) async throws -> [GraceConfig] {
        try await configs(idsKey: "siteManagmentIds", ids: siteIDs, workforce: workforce)
    }

    public func personConfigs(personIDs: [String], workforce: GraceWorkforce) async throws -> [GraceConfig] {
        try await configs(idsKey: "guardIds", ids: personIDs, workforce: workforce)
    }

    private func configs(idsKey: String, ids: [String], workforce: GraceWorkforce) async throws -> [GraceConfig] {
        var query: QueryParameters = [:]
        if !ids.isEmpty {
            query.set(idsKey, ids.joined(separator: ","))
        }
        query.set("limit", ids.count)
        query.set("assigneeUserType", workforce.rawValue)
        let response = try await client.send(.get("/grace-config", query: query), as: LossyList<GraceConfig>.self)
        return response.data.elements
    }

    public func createConfig(_ draft: GraceConfigDraft) async throws {
        try await client.perform(APIRequest(.post, "/grace-config", body: .json(draft.body)))
    }

    public func updateConfig(id: String, lateCheckInTime: Int, earlyCheckOutTime: Int) async throws {
        let body: JSONValue = .object([
            "lateCheckInTime": .int(lateCheckInTime),
            "earlyCheckOutTime": .int(earlyCheckOutTime),
        ])
        try await client.perform(APIRequest(.put, "/grace-config/\(Self.segment(id))", body: .json(body)))
    }

    public func deleteConfig(id: String) async throws {
        try await client.perform(APIRequest(.delete, "/grace-config/\(Self.segment(id))"))
    }

    public func preview(personID: String) async throws -> GracePreview {
        try await client.send(.get("/grace-config/resolve/\(Self.segment(personID))"), as: GracePreview.self).data
    }

    public func groups(page: Int, limit: Int, search: String?, workforce: GraceWorkforce) async throws -> GraceGroupPage {
        var query: QueryParameters = ["page": page, "limit": limit, "assigneeUserType": workforce.rawValue]
        if let search, !search.isEmpty {
            query.set("search", search)
        }
        let response = try await client.send(.get("/guard-groups", query: query), as: LossyList<GraceGroup>.self)
        return GraceGroupPage(groups: response.data.elements, total: response.total)
    }

    public func group(id: String) async throws -> GraceGroupDetail {
        try await client.send(.get("/guard-groups/\(Self.segment(id))"), as: GraceGroupDetail.self).data
    }

    public func assignments() async throws -> [GraceGroupAssignment] {
        try await client.send(.get("/guard-groups/assignments"), as: LossyList<GraceGroupAssignment>.self).data.elements
    }

    public func createGroup(name: String, description: String, workforce: GraceWorkforce) async throws {
        let body: JSONValue = .object([
            "name": .string(name),
            "description": .string(description),
            "assigneeUserType": .int(workforce.rawValue),
        ])
        try await client.perform(APIRequest(.post, "/guard-groups", body: .json(body)))
    }

    public func updateGroup(id: String, name: String, description: String) async throws {
        let body: JSONValue = .object(["name": .string(name), "description": .string(description)])
        try await client.perform(APIRequest(.put, "/guard-groups/\(Self.segment(id))", body: .json(body)))
    }

    public func deleteGroup(id: String) async throws {
        try await client.perform(APIRequest(.delete, "/guard-groups/\(Self.segment(id))"))
    }

    public func updateMembers(groupID: String, personIDs: [String]) async throws {
        let body: JSONValue = .object(["guardIds": .array(personIDs.map { .string($0) })])
        try await client.perform(APIRequest(.put, "/guard-groups/\(Self.segment(groupID))/members", body: .json(body)))
    }

    /// An id as one path segment: the server's ids are hexadecimal, and nothing in one may
    /// change the path.
    private static func segment(_ id: String) -> String {
        id.addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? id
    }
}
