import Foundation
import MahamCore
@testable import MahamFeatures

final class StubIncidentReportRepository: IncidentReportRepository, @unchecked Sendable {
    struct ListRequest: Sendable, Equatable {
        let query: IncidentReportQuery
        let page: Int
    }

    let listRequests = Locked<[ListRequest]>([])
    let pages = Locked<[Int: Result<IncidentReportPage, APIError>]>([:])
    let detailRequests = Locked<[String]>([])
    let detailOutcome = Locked<Result<IncidentReport, APIError>>(.success(IncidentSample.report()))
    let exports = Locked<[IncidentReportQuery]>([])
    let typesOutcome = Locked<Result<[IncidentType], APIError>>(.success(IncidentSample.types))
    let added = Locked<[IncidentReportDraft]>([])
    let updated = Locked<[IncidentReportDraft]>([])
    let saveOutcome = Locked<Result<Void, APIError>>(.success(()))
    let deleted = Locked<[String]>([])
    let companyResponses = Locked<[IncidentResponseDraft]>([])
    let siteResponses = Locked<[IncidentResponseDraft]>([])
    let assignments = Locked<[IncidentAssignmentDraft]>([])
    let historyOutcome = Locked<Result<[IncidentAssignmentRecord], APIError>>(.success([]))
    let rolesOutcome = Locked<Result<[AssignableRole], APIError>>(.success(IncidentSample.roles))
    let memberRequests = Locked<[String]>([])
    let membersOutcome = Locked<Result<[RoleMember], APIError>>(.success(ComplaintSample.members))
    let siteCalls = Locked(0)

    func reports(_ query: IncidentReportQuery, page: Int, limit: Int) async throws -> IncidentReportPage {
        listRequests.update { $0.append(ListRequest(query: query, page: page)) }
        return try pages.get()[page]?.get() ?? IncidentReportPage()
    }

    func report(id: String) async throws -> IncidentReport {
        detailRequests.update { $0.append(id) }
        return try detailOutcome.get().get()
    }

    func exportReports(_ query: IncidentReportQuery, format: AttendanceExportFormat) async throws -> Data {
        exports.update { $0.append(query) }
        return Data("file".utf8)
    }

    func activeTypes() async throws -> [IncidentType] {
        try typesOutcome.get().get()
    }

    func addReport(_ draft: IncidentReportDraft) async throws {
        added.update { $0.append(draft) }
        try saveOutcome.get().get()
    }

    func updateReport(_ draft: IncidentReportDraft) async throws {
        updated.update { $0.append(draft) }
        try saveOutcome.get().get()
    }

    func deleteReport(id: String) async throws {
        deleted.update { $0.append(id) }
        try saveOutcome.get().get()
    }

    func addCompanyResponse(_ draft: IncidentResponseDraft) async throws {
        companyResponses.update { $0.append(draft) }
        try saveOutcome.get().get()
    }

    func addSiteResponse(_ draft: IncidentResponseDraft) async throws {
        siteResponses.update { $0.append(draft) }
        try saveOutcome.get().get()
    }

    func assign(_ draft: IncidentAssignmentDraft) async throws {
        assignments.update { $0.append(draft) }
        try saveOutcome.get().get()
    }

    func assignmentHistory(reportID: String) async throws -> [IncidentAssignmentRecord] {
        try historyOutcome.get().get()
    }

    func roles() async throws -> [AssignableRole] {
        try rolesOutcome.get().get()
    }

    func members(roleID: String) async throws -> [RoleMember] {
        memberRequests.update { $0.append(roleID) }
        return try membersOutcome.get().get()
    }

    func activeSites() async throws -> [SiteOption] {
        siteCalls.update { $0 += 1 }
        return RecordSample.sites
    }
}

enum IncidentSample {
    static let types = [
        IncidentType(id: "t-1", titles: ["en": "Fire", "ar": "حريق"]),
        IncidentType(id: "t-2", titles: ["en": "Theft"]),
    ]

    static let roles = [
        AssignableRole(id: "r-1", roleName: "Supervisors", roleCode: "SUP"),
        AssignableRole(id: "r-2", roleName: "Clerks", hasIncidentPermission: false),
    ]

    static func report(
        _ id: String = "ir-1",
        status: String? = "pending",
        siteStatus: String? = "pending",
        createdByType: Int? = 5,
        companyResponses: [IncidentResponseEntry] = [],
        siteResponses: [IncidentResponseEntry] = [],
        assignType: Int? = nil,
        assignedUserIDs: [String] = [],
        assignedRoleID: String? = nil,
        documents: [TaskDocument] = []
    ) -> IncidentReport {
        IncidentReport(
            id: id,
            incidentType: types[0],
            subject: "Fire alarm",
            description: "Alarm went off at night",
            incidentDate: HomeSample.date("2023-11-14T01:00:00Z"),
            status: status,
            siteStatus: siteStatus,
            createdAt: HomeSample.date("2023-11-14T06:30:00Z"),
            documents: documents,
            address: Address(fullAddress: "Gulf Road"),
            location: GeoPoint(longitude: 47.9776, latitude: 29.3763),
            site: IncidentParty(id: "s-1", name: "Tower A"),
            employee: IncidentParty(id: "g-1", name: "Sara"),
            siteResponses: siteResponses,
            companyResponses: companyResponses,
            assignType: assignType,
            createdByType: createdByType,
            assignedUserIDs: assignedUserIDs,
            assignedRoleID: assignedRoleID
        )
    }

    static func answer(_ action: String?, response: String? = nil, at time: String? = nil) -> IncidentResponseEntry {
        IncidentResponseEntry(action: action, response: response, createdAt: time.map(HomeSample.date))
    }
}

/// A signed-in session with the incident report models and what they talk to.
@MainActor
struct IncidentHarness {
    let menu: MenuHarness
    let reports = StubIncidentReportRepository()
    let directory = StubDirectoryRepository()
    let uploads = StubUploadRepository()
    let files = StubExportFileStore()
    let location = FakeLocation()
    let addresses = FakeAddresses()
    let changes = IncidentReportChangeLog()
    let time = TestTime()

    init(_ accountType: AccountType, permissions: [PermissionKey] = [], roleID: String? = nil) async {
        var user = HomeSample.user(accountType)
        user.roleID = roleID
        menu = await MenuHarness(user: user, permissions: PermissionSet(permissions))
    }

    var session: SessionStore { menu.session }
    var navigation: NavigationState { menu.navigation }
    var pushed: [Route] { menu.pushed }

    func list(initialSite: SiteOption? = nil) -> IncidentReportListModel {
        IncidentReportListModel(
            session: session,
            navigation: navigation,
            messages: menu.messages,
            reports: reports,
            directory: directory,
            counts: menu.counts,
            changes: changes,
            initialSite: initialSite,
            files: files,
            timekeeper: time.running
        )
    }

    func details(id: String = "ir-1", initial: IncidentReport? = nil) -> IncidentReportDetailsModel {
        IncidentReportDetailsModel(
            reportID: id,
            initial: initial,
            session: session,
            messages: menu.messages,
            reports: reports,
            changes: changes,
            configuration: nil,
            timekeeper: time.running
        )
    }

    func form(_ report: IncidentReport? = nil) -> IncidentReportFormModel {
        IncidentReportFormModel(
            report: report,
            session: session,
            navigation: navigation,
            messages: menu.messages,
            reports: reports,
            directory: directory,
            uploads: uploads,
            location: location,
            addresses: addresses,
            changes: changes,
            timekeeper: time.running
        )
    }

    func response(_ report: IncidentReport) -> IncidentResponseModel {
        IncidentResponseModel(report: report, session: session, messages: menu.messages, reports: reports, uploads: uploads)
    }

    func assign(_ report: IncidentReport) -> IncidentAssignModel {
        IncidentAssignModel(report: report, messages: menu.messages, reports: reports)
    }

    func history(_ report: IncidentReport) -> IncidentHistoryModel {
        IncidentHistoryModel(report: report, session: session, reports: reports, timekeeper: time.running)
    }
}
