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

private func makeRepository(_ routes: [String: HTTPResponse]) throws -> (LiveRoleRepository, StubTransport) {
    let (client, transport, _) = try Fixture.client(
        tokens: RepositoryFixture.tokens,
        handler: RepositoryFixture.server(routes)
    )
    return (LiveRoleRepository(client: client), transport)
}

private let ok = #"{"message":"Done.","data":null}"#

@Suite("Roles and staff accounts: what is sent and read")
struct RoleRepositoryTests {
    @Test("the role list always asks with isPermission, sends the search and the status, and reads rows leniently")
    func roleList() async throws {
        let (repository, transport) = try makeRepository([
            "/api/role/list": try Fixture.encrypted(
                #"{"data":[{"_id":"r-1","roleName":"Dispatch","status":1},{"_id":"r-2","roleName":"Audit","status":"2"},{"roleName":"No id"}],"meta":{"total":2}}"#
            ),
        ])

        let page = try await repository.roles(CompanyRoleQuery(search: "disp", status: 2), page: 2, limit: 10)

        #expect(try transport.onlyRequest().queryItems == ["isPermission": "true", "page": "2", "limit": "10", "search": "disp", "status": "2"])
        #expect(page.roles.map(\.id) == ["r-1", "r-2"])
        #expect(page.roles[0].isActiveStatus && !page.roles[1].isActiveStatus)
        #expect(page.total == 2)
    }

    @Test("an empty search is left out")
    func emptySearch() async throws {
        let (repository, transport) = try makeRepository(["/api/role/list": try Fixture.encrypted(#"{"data":[]}"#)])

        _ = try await repository.roles(CompanyRoleQuery(search: ""), page: 1, limit: 10)

        #expect(try transport.onlyRequest().queryItems == ["isPermission": "true", "page": "1", "limit": "10"])
    }

    @Test("a role's details are its permission ids; a missing role has none")
    func details() async throws {
        let (repository, transport) = try makeRepository([
            "/api/role/details": try Fixture.encrypted(
                #"{"data":{"hasSubAdmin":true,"allPermission":{"_id":"r-1","roleName":"Dispatch","status":1,"permissions":[{"_id":"p-1","permissionName":"employee_list"},{"_id":"p-2"},{"permissionName":"no id"}]}}}"#
            ),
        ])

        let details = try await repository.roleDetails(id: "r-1")

        #expect(try transport.onlyRequest().queryItems == ["id": "r-1"])
        #expect(details.permissionIDs == ["p-1", "p-2"])
        #expect(details.roleName == "Dispatch")

        let missing = try JSONDecoder().decode(CompanyRoleDetails.self, from: Data(#"{"hasSubAdmin":true,"allPermission":[]}"#.utf8))
        #expect(missing.permissionIDs.isEmpty)
    }

    @Test("the catalogue keeps each module's order and puts the modules in the order of their oldest permission")
    func catalogue() async throws {
        let (repository, _) = try makeRepository([
            "/api/permission/list": try Fixture.encrypted("""
            {"data":{
             "Site":[{"_id":"65a000000000000000000003","showName":"Site list","permissionName":"site_list"},
                     {"_id":"65a000000000000000000004","showName":"Add site","permissionName":"site_add"}],
             "Employee":[{"_id":"65a000000000000000000002","showName":"Employee list"},
                         {"_id":"65a000000000000000000001","permissionName":"employee_add"}],
             "Empty":[],
             "Leave":[{"_id":"65a000000000000000000009","showName":"Leave list"}]
            }}
            """),
        ])

        let catalog = try await repository.permissionCatalog()

        #expect(catalog.groups.map(\.name) == ["Employee", "Site", "Leave"])
        #expect(catalog.groups[0].permissions.map(\.id) == ["65a000000000000000000002", "65a000000000000000000001"])
        // A permission without a shown name falls back to its key.
        #expect(catalog.groups[0].permissions[1].showName == "employee_add")
        #expect(catalog.allIDs.count == 5)
    }

    @Test("adding and changing a role send its name and permission ids; the switch and delete name it")
    func roleWrites() async throws {
        let (repository, transport) = try makeRepository([
            "/api/role/add": try Fixture.encrypted(ok),
            "/api/role/edit": try Fixture.encrypted(ok),
            "/api/role/update-status": try Fixture.encrypted(ok),
            "/api/role/delete": try Fixture.encrypted(ok),
        ])

        try await repository.createRole(name: "Dispatch", permissionIDs: ["p-1", "p-2"])
        try await repository.updateRole(id: "r-1", name: "Dispatch 2", permissionIDs: ["p-1"])
        try await repository.toggleRoleStatus(id: "r-1")
        try await repository.deleteRole(id: "r-1")

        let sent = transport.requests
        #expect(sent.map(\.httpMethod) == ["POST", "PUT", "PUT", "DELETE"])
        #expect(try Fixture.decryptedBody(of: sent[0]) == ["roleName": "Dispatch", "permissionIds": ["p-1", "p-2"]])
        #expect(try Fixture.decryptedBody(of: sent[1]) == ["roleId": "r-1", "roleName": "Dispatch 2", "permissionIds": ["p-1"]])
        #expect(sent[2].queryItems == ["id": "r-1"])
        #expect(sent[3].queryItems == ["id": "r-1"])
    }

    @Test("the staff list sends the search and isActive, and reads the role populated or as an id")
    func staffList() async throws {
        let (repository, transport) = try makeRepository([
            "/api/role/get-sub-admin": try Fixture.encrypted("""
            {"data":[
             {"_id":"u-1","name":"Mona","email":"mona@example.com","mobile":"+965 55512345","isActive":1,"roleId":{"_id":"r-1","roleName":"Dispatch"}},
             {"_id":"u-2","name":"Ali","isActive":2,"roleId":"r-2"},
             {"_id":"u-3","name":"Sami"}
            ],"meta":{"total":3}}
            """),
        ])

        let page = try await repository.staff(StaffQuery(search: "mona", activeStatus: 1), page: 1, limit: 10)

        #expect(try transport.onlyRequest().queryItems == ["page": "1", "limit": "10", "search": "mona", "isActive": "1"])
        #expect(page.members.map(\.id) == ["u-1", "u-2", "u-3"])
        #expect(page.members[0].roleID == "r-1" && page.members[0].roleName == "Dispatch")
        #expect(page.members[1].roleID == "r-2" && page.members[1].roleName == nil)
        #expect(page.members[2].roleID == nil)
        #expect(page.members[0].isActiveStatus && !page.members[1].isActiveStatus)
    }

    @Test("a new account sends its password; a change sends the id and never a password")
    func staffWrites() async throws {
        let (repository, transport) = try makeRepository([
            "/api/role/add-sub-admin": try Fixture.encrypted(ok),
            "/api/role/update-sub-admin": try Fixture.encrypted(ok),
            "/api/role/delete-sub-admin": try Fixture.encrypted(ok),
            "/api/role/update-sub-admin-status": try Fixture.encrypted(ok),
        ])
        let draft = StaffDraft(name: "Mona", email: "mona@example.com", mobile: "+965 55512345", password: "Secret@123", roleID: "r-1")

        try await repository.createStaff(draft)
        try await repository.updateStaff(id: "u-1", draft)
        try await repository.deleteStaff(id: "u-1")
        try await repository.toggleStaffStatus(id: "u-1")

        let sent = transport.requests
        #expect(sent.map(\.httpMethod) == ["POST", "PUT", "DELETE", "PATCH"])
        #expect(try Fixture.decryptedBody(of: sent[0]) == [
            "name": "Mona", "email": "mona@example.com", "mobile": "+965 55512345", "password": "Secret@123", "roleId": "r-1",
        ])
        #expect(try Fixture.decryptedBody(of: sent[1]) == [
            "id": "u-1", "name": "Mona", "email": "mona@example.com", "mobile": "+965 55512345", "roleId": "r-1",
        ])
        #expect(sent[2].queryItems == ["id": "u-1"])
        #expect(sent[3].queryItems == ["id": "u-1"])
    }
}
