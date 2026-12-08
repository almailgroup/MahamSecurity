import Foundation
import MahamCore
@testable import MahamFeatures

/// Plays the grace rules and the groups, and records every change.
final class StubAttendanceGraceRepository: AttendanceGraceRepository, @unchecked Sendable {
    enum Call: Sendable, Equatable {
        case create(GraceConfigDraft)
        case update(id: String, late: Int, early: Int)
        case delete(String)
        case createGroup(name: String, description: String, workforce: GraceWorkforce)
        case updateGroup(id: String, name: String, description: String)
        case deleteGroup(String)
        case members(groupID: String, personIDs: [String])
    }

    struct GroupQuery: Sendable, Equatable {
        let page: Int
        let search: String?
        let workforce: GraceWorkforce
    }

    let baselines = Locked<[GraceWorkforce: Result<CompanyGraceBaseline, APIError>]>([:])
    let baselineReads = Locked<[GraceWorkforce]>([])
    let rules = Locked<[GraceConfig]>([])
    let siteRuleReads = Locked<[[String]]>([])
    let personRuleReads = Locked<[[String]]>([])
    let groupPages = Locked<[Int: Result<GraceGroupPage, APIError>]>([:])
    let groupQueries = Locked<[GroupQuery]>([])
    let detail = Locked<Result<GraceGroupDetail, APIError>>(.failure(.noConnection))
    let assignmentList = Locked<Result<[GraceGroupAssignment], APIError>>(.success([]))
    let previewOutcome = Locked<Result<GracePreview, APIError>>(.failure(.noConnection))
    let previewReads = Locked<[String]>([])
    let calls = Locked<[Call]>([])
    let callOutcome = Locked<Result<Void, APIError>>(.success(()))

    func baseline(workforce: GraceWorkforce) async throws -> CompanyGraceBaseline {
        baselineReads.update { $0.append(workforce) }
        return try (baselines.get()[workforce] ?? .success(CompanyGraceBaseline())).get()
    }

    func siteConfigs(siteIDs: [String], workforce: GraceWorkforce) async throws -> [GraceConfig] {
        siteRuleReads.update { $0.append(siteIDs) }
        return rules.get().filter { $0.scope == .site && siteIDs.contains($0.siteID ?? "") }
    }

    func personConfigs(personIDs: [String], workforce: GraceWorkforce) async throws -> [GraceConfig] {
        personRuleReads.update { $0.append(personIDs) }
        return rules.get().filter { $0.scope == .person && personIDs.contains($0.personID ?? "") }
    }

    func createConfig(_ draft: GraceConfigDraft) async throws {
        try record(.create(draft))
    }

    func updateConfig(id: String, lateCheckInTime: Int, earlyCheckOutTime: Int) async throws {
        try record(.update(id: id, late: lateCheckInTime, early: earlyCheckOutTime))
    }

    func deleteConfig(id: String) async throws {
        try record(.delete(id))
    }

    func preview(personID: String) async throws -> GracePreview {
        previewReads.update { $0.append(personID) }
        return try previewOutcome.get().get()
    }

    func groups(page: Int, limit: Int, search: String?, workforce: GraceWorkforce) async throws -> GraceGroupPage {
        groupQueries.update { $0.append(GroupQuery(page: page, search: search, workforce: workforce)) }
        return try (groupPages.get()[page] ?? .success(GraceGroupPage())).get()
    }

    func group(id: String) async throws -> GraceGroupDetail {
        try detail.get().get()
    }

    func assignments() async throws -> [GraceGroupAssignment] {
        try assignmentList.get().get()
    }

    func createGroup(name: String, description: String, workforce: GraceWorkforce) async throws {
        try record(.createGroup(name: name, description: description, workforce: workforce))
    }

    func updateGroup(id: String, name: String, description: String) async throws {
        try record(.updateGroup(id: id, name: name, description: description))
    }

    func deleteGroup(id: String) async throws {
        try record(.deleteGroup(id))
    }

    func updateMembers(groupID: String, personIDs: [String]) async throws {
        try record(.members(groupID: groupID, personIDs: personIDs))
    }

    private func record(_ call: Call) throws {
        calls.update { $0.append(call) }
        try callOutcome.get().get()
    }
}

enum GraceSample {
    static let siteRule = GraceConfig(id: "g-2", scope: .site, lateCheckInTime: 5, earlyCheckOutTime: 0, siteID: "s-2")
    static let personRule = GraceConfig(id: "g-3", scope: .person, lateCheckInTime: 30, earlyCheckOutTime: 20, personID: "u-1")
    static let groupRule = GraceConfig(id: "g-9", scope: .group, lateCheckInTime: 12, earlyCheckOutTime: 8, groupID: "gr-1")

    static let savedBaseline = CompanyGraceBaseline(configID: "g-0", lateCheckInTime: 10, earlyCheckOutTime: 6, sourceType: "COMPANY")

    static let nightTeam = GraceGroup(
        id: "gr-1",
        name: "Night Team",
        description: " Gate shift ",
        memberCount: 2,
        memberIDs: ["u-1", "u-9"],
        graceConfig: groupRule
    )
    static let dayTeam = GraceGroup(id: "gr-2", name: "Day Team", description: "  ")

    static func site(_ id: String, _ name: String, email: String? = nil) -> Site {
        Site(id: id, name: name, email: email)
    }

    static func employee(_ id: String, _ name: String, number: String? = nil, email: String? = nil) -> Employee {
        Employee(id: id, name: name, email: email, details: GuardDetails(guardNumber: number))
    }

    static func supervisor(_ id: String, _ name: String) -> SiteSupervisor {
        SiteSupervisor(id: id, name: name, email: "\(id)@example.com", supervisorNumber: "SUP-\(id)")
    }
}

/// A signed-in user with the grace screen's repositories. Searches settle at once.
@MainActor
struct GraceHarness {
    let menu: MenuHarness
    let grace = StubAttendanceGraceRepository()
    let sites = StubSiteRepository()
    let employees = StubEmployeeRepository()
    let supervisors = StubSiteSupervisorRepository()

    init(_ accountType: AccountType = .company, permissions: [PermissionKey] = []) async {
        menu = await MenuHarness.signedIn(as: accountType, permissions: permissions)
    }

    /// A Company role that may read the rules but not change them.
    static func reader() async -> GraceHarness {
        await GraceHarness(.companyRole, permissions: [.graceSettingView])
    }

    func model() -> AttendanceGraceSettingsModel {
        AttendanceGraceSettingsModel(
            session: menu.session,
            messages: menu.messages,
            grace: grace,
            sites: sites,
            employees: employees,
            supervisors: supervisors,
            timekeeper: Timekeeper(now: { Date(timeIntervalSince1970: 1_780_000_000) }, sleep: { _ in })
        )
    }

    /// A started model.
    func started() async -> AttendanceGraceSettingsModel {
        let model = model()
        await model.start()
        return model
    }

    func showSites(_ sites: [Site]) {
        self.sites.pages.set([1: .success(SitePage(sites: sites, total: sites.count))])
    }

    func showEmployees(_ employees: [Employee]) {
        self.employees.pages.set([1: .success(EmployeePage(employees: employees, total: employees.count))])
    }

    func showGroups(_ groups: [GraceGroup]) {
        grace.groupPages.set([1: .success(GraceGroupPage(groups: groups, total: groups.count))])
    }
}
