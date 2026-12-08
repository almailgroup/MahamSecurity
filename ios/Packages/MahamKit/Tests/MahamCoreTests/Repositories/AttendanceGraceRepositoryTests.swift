import Foundation
import Testing
@testable import MahamCore

#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

private extension URLRequest {
    var queryItems: [String: String] {
        guard let url, let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems else {
            return [:]
        }
        return Dictionary(items.map { ($0.name, $0.value ?? "") }, uniquingKeysWith: { first, _ in first })
    }
}

private func makeRepository(_ routes: [String: HTTPResponse]) throws -> (LiveAttendanceGraceRepository, StubTransport) {
    let (client, transport, _) = try Fixture.client(
        tokens: RepositoryFixture.tokens,
        handler: RepositoryFixture.server(routes)
    )
    return (LiveAttendanceGraceRepository(client: client), transport)
}

private let ok = #"{"message":"Done.","data":null}"#

/// `getGraceConfigs` for two sites: one site populated, one rule with the site as an id,
/// and a row without id.
private let siteRules = """
{"data":[
 {"_id":"g-1","scopeType":"SITE","lateCheckInTime":10,"earlyCheckOutTime":"5","siteManagmentId":{"_id":"s-1","name":"Tower A"}},
 {"_id":"g-2","scopeType":"SITE","lateCheckInTime":0,"earlyCheckOutTime":20,"siteManagmentId":"s-2"},
 {"scopeType":"SITE"}
],"meta":{"total":2,"page":1,"limit":2}}
"""

/// `getAllGuardGroups`: one group with a rule and two members, one with neither.
private let groupRows = """
{"data":[
 {"_id":"gr-1","name":"Night Team","description":"Gate shift","memberCount":2,"guardIds":["u-1",{"_id":"u-2"}],
  "graceConfig":{"_id":"g-9","scopeType":"GROUP","lateCheckInTime":12,"earlyCheckOutTime":8,"guardGroupId":"gr-1"}},
 {"_id":"gr-2","name":"Day Team","graceConfig":null}
],"meta":{"total":7,"page":2,"limit":10}}
"""

@Suite("Attendance grace: what is sent and read")
struct AttendanceGraceRepositoryTests {
    @Test("the company default sends the workforce and reads the minutes; a missing rule reads as the fallback")
    func baseline() async throws {
        let (repository, transport) = try makeRepository([
            "/api/grace-config/baseline": try Fixture.encrypted(
                #"{"data":{"configId":"g-0","lateCheckInTime":7,"earlyCheckOutTime":3,"sourceType":"COMPANY","assigneeUserType":8}}"#
            ),
        ])

        let baseline = try await repository.baseline(workforce: .siteSupervisors)

        #expect(try transport.onlyRequest().queryItems == ["assigneeUserType": "8"])
        #expect(baseline == CompanyGraceBaseline(configID: "g-0", lateCheckInTime: 7, earlyCheckOutTime: 3, sourceType: "COMPANY"))

        let (fallback, _) = try makeRepository([
            "/api/grace-config/baseline": try Fixture.encrypted(#"{"data":{"configId":null,"sourceType":"DEFAULT"}}"#),
        ])
        let missing = try await fallback.baseline(workforce: .employees)
        #expect(missing.configID == nil)
        #expect(missing.lateCheckInTime == 15 && missing.earlyCheckOutTime == 15)
        #expect(missing.sourceType == "DEFAULT")
    }

    @Test("site rules send the page's sites, one per rule, and read populated and plain site ids")
    func siteConfigs() async throws {
        let (repository, transport) = try makeRepository(["/api/grace-config": try Fixture.encrypted(siteRules)])

        let rules = try await repository.siteConfigs(siteIDs: ["s-1", "s-2"], workforce: .employees)

        #expect(try transport.onlyRequest().queryItems == ["siteManagmentIds": "s-1,s-2", "limit": "2", "assigneeUserType": "5"])
        #expect(rules.map(\.id) == ["g-1", "g-2"])
        #expect(rules.map(\.siteID) == ["s-1", "s-2"])
        #expect(rules[0].scope == .site && rules[0].lateCheckInTime == 10 && rules[0].earlyCheckOutTime == 5)
    }

    @Test("personal rules send the people and read populated person ids")
    func personConfigs() async throws {
        let (repository, transport) = try makeRepository([
            "/api/grace-config": try Fixture.encrypted(
                #"{"data":[{"_id":"g-3","scopeType":"GUARD","lateCheckInTime":30,"earlyCheckOutTime":0,"guardId":{"_id":"u-1","name":"Huda"}}]}"#
            ),
        ])

        let rules = try await repository.personConfigs(personIDs: ["u-1"], workforce: .siteSupervisors)

        #expect(try transport.onlyRequest().queryItems == ["guardIds": "u-1", "limit": "1", "assigneeUserType": "8"])
        #expect(rules == [GraceConfig(id: "g-3", scope: .person, lateCheckInTime: 30, earlyCheckOutTime: 0, personID: "u-1")])
    }

    @Test("a new rule sends its scope, minutes, workforce and only its own target")
    func create() async throws {
        let (repository, transport) = try makeRepository(["/api/grace-config": try Fixture.encrypted(ok, status: 201)])

        try await repository.createConfig(GraceConfigDraft(scope: .company, lateCheckInTime: 15, earlyCheckOutTime: 10, workforce: .employees))
        try await repository.createConfig(
            GraceConfigDraft(scope: .site, lateCheckInTime: 5, earlyCheckOutTime: 0, workforce: .siteSupervisors, targetID: "s-1")
        )
        try await repository.createConfig(GraceConfigDraft(scope: .group, lateCheckInTime: 1, earlyCheckOutTime: 2, workforce: .employees, targetID: "gr-1"))
        try await repository.createConfig(GraceConfigDraft(scope: .person, lateCheckInTime: 240, earlyCheckOutTime: 0, workforce: .employees, targetID: "u-1"))

        let sent = transport.requests
        #expect(sent.map(\.httpMethod) == ["POST", "POST", "POST", "POST"])
        #expect(try Fixture.decryptedBody(of: sent[0]) == [
            "scopeType": "COMPANY", "lateCheckInTime": 15, "earlyCheckOutTime": 10, "assigneeUserType": 5,
        ])
        #expect(try Fixture.decryptedBody(of: sent[1]) == [
            "scopeType": "SITE", "lateCheckInTime": 5, "earlyCheckOutTime": 0, "assigneeUserType": 8, "siteManagmentId": "s-1",
        ])
        #expect(try Fixture.decryptedBody(of: sent[2]) == [
            "scopeType": "GROUP", "lateCheckInTime": 1, "earlyCheckOutTime": 2, "assigneeUserType": 5, "guardGroupId": "gr-1",
        ])
        #expect(try Fixture.decryptedBody(of: sent[3]) == [
            "scopeType": "GUARD", "lateCheckInTime": 240, "earlyCheckOutTime": 0, "assigneeUserType": 5, "guardId": "u-1",
        ])
    }

    @Test("changing and removing a rule send its id in the path")
    func updateAndDelete() async throws {
        let (repository, transport) = try makeRepository(["/api/grace-config/g-1": try Fixture.encrypted(ok)])

        try await repository.updateConfig(id: "g-1", lateCheckInTime: 20, earlyCheckOutTime: 4)
        try await repository.deleteConfig(id: "g-1")

        let sent = transport.requests
        #expect(sent.map(\.httpMethod) == ["PUT", "DELETE"])
        #expect(try Fixture.decryptedBody(of: sent[0]) == ["lateCheckInTime": 20, "earlyCheckOutTime": 4])
    }

    @Test("an id cannot change the path")
    func pathSegment() async throws {
        let (repository, transport) = try makeRepository([:])

        await #expect(throws: (any Error).self) {
            try await repository.deleteConfig(id: "../g-1")
        }

        let path = try #require(try transport.onlyRequest().url?.absoluteString)
        #expect(path.hasSuffix("/api/grace-config/%2E%2E%2Fg%2D1"))
    }

    @Test("the preview reads the minutes and where they come from")
    func preview() async throws {
        let (repository, transport) = try makeRepository([
            "/api/grace-config/resolve/u-1": try Fixture.encrypted("""
            {"data":{"lateCheckInTime":12,"earlyCheckOutTime":8,"sourceType":"GROUP","sourceId":"gr-1","inherited":true,
             "sourceName":"Group: Night Team","guardName":"Huda","siteName":"Tower A","groupName":"Night Team","siteSource":"SCHEDULE"}}
            """),
        ])

        let preview = try await repository.preview(personID: "u-1")

        #expect(try transport.onlyRequest().httpMethod == "GET")
        #expect(preview == GracePreview(
            lateCheckInTime: 12, earlyCheckOutTime: 8, sourceType: "GROUP", sourceID: "gr-1", inherited: true,
            sourceName: "Group: Night Team", personName: "Huda", siteName: "Tower A", groupName: "Night Team", siteSource: "SCHEDULE"
        ))
    }

    @Test("the group list sends the page, the workforce and a search, and reads members and rules")
    func groups() async throws {
        let (repository, transport) = try makeRepository(["/api/guard-groups": try Fixture.encrypted(groupRows)])

        let page = try await repository.groups(page: 2, limit: 10, search: "night", workforce: .employees)
        _ = try await repository.groups(page: 1, limit: 10, search: "", workforce: .siteSupervisors)

        let sent = transport.requests
        #expect(sent[0].queryItems == ["page": "2", "limit": "10", "search": "night", "assigneeUserType": "5"])
        #expect(sent[1].queryItems == ["page": "1", "limit": "10", "assigneeUserType": "8"])
        #expect(page.total == 7)
        #expect(page.groups.map(\.id) == ["gr-1", "gr-2"])
        let first = page.groups[0]
        #expect(first.name == "Night Team" && first.description == "Gate shift" && first.memberCount == 2)
        #expect(first.memberIDs == ["u-1", "u-2"])
        #expect(first.graceConfig == GraceConfig(id: "g-9", scope: .group, lateCheckInTime: 12, earlyCheckOutTime: 8, groupID: "gr-1"))
        #expect(page.groups[1].graceConfig == nil && page.groups[1].memberIDs.isEmpty)
    }

    @Test("a group's details read populated members and members sent as ids")
    func group() async throws {
        let (repository, _) = try makeRepository([
            "/api/guard-groups/gr-1": try Fixture.encrypted("""
            {"data":{"_id":"gr-1","name":"Night Team","memberCount":2,"graceConfig":null,
             "members":[{"_id":"u-1","name":"Huda","email":"huda@example.com","guardNumber":"7"},"u-2",{"name":"No id"}]}}
            """),
        ])

        let detail = try await repository.group(id: "gr-1")

        #expect(detail.group.id == "gr-1" && detail.group.name == "Night Team")
        #expect(detail.members == [
            GraceGroupMember(id: "u-1", name: "Huda", email: "huda@example.com", number: "7"),
            GraceGroupMember(id: "u-2"),
        ])
    }

    @Test("the assignments read who is in which group")
    func assignments() async throws {
        let (repository, _) = try makeRepository([
            "/api/guard-groups/assignments": try Fixture.encrypted(
                #"{"data":[{"guardId":"u-1","groupId":"gr-1","groupName":"Night Team"},{"guardId":"u-2","groupId":"gr-2"}]}"#
            ),
        ])

        let assignments = try await repository.assignments()

        #expect(assignments == [
            GraceGroupAssignment(personID: "u-1", groupID: "gr-1", groupName: "Night Team"),
            GraceGroupAssignment(personID: "u-2", groupID: "gr-2", groupName: ""),
        ])
    }

    @Test("group changes send the name, the description, the workforce and the whole member list")
    func groupWrites() async throws {
        let (repository, transport) = try makeRepository([
            "/api/guard-groups": try Fixture.encrypted(ok, status: 201),
            "/api/guard-groups/gr-1": try Fixture.encrypted(ok),
            "/api/guard-groups/gr-1/members": try Fixture.encrypted(ok),
        ])

        try await repository.createGroup(name: "Night Team", description: "", workforce: .siteSupervisors)
        try await repository.updateGroup(id: "gr-1", name: "Night", description: "Gate")
        try await repository.updateMembers(groupID: "gr-1", personIDs: ["u-1", "u-2"])
        try await repository.updateMembers(groupID: "gr-1", personIDs: [])
        try await repository.deleteGroup(id: "gr-1")

        let sent = transport.requests
        #expect(sent.map(\.httpMethod) == ["POST", "PUT", "PUT", "PUT", "DELETE"])
        #expect(sent.map { $0.url?.path ?? "" } == [
            "/api/guard-groups", "/api/guard-groups/gr-1", "/api/guard-groups/gr-1/members", "/api/guard-groups/gr-1/members", "/api/guard-groups/gr-1",
        ])
        #expect(try Fixture.decryptedBody(of: sent[0]) == ["name": "Night Team", "description": "", "assigneeUserType": 8])
        #expect(try Fixture.decryptedBody(of: sent[1]) == ["name": "Night", "description": "Gate"])
        #expect(try Fixture.decryptedBody(of: sent[2]) == ["guardIds": ["u-1", "u-2"]])
        #expect(try Fixture.decryptedBody(of: sent[3]) == ["guardIds": []])
    }
}
