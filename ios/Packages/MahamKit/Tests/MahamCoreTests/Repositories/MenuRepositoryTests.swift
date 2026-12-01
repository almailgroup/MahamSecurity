import Foundation
import Testing
@testable import MahamCore

#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

@Suite("Dashboard summary")
struct DashboardSummaryTests {
    private func summary(_ json: String) throws -> DashboardSummary {
        try JSONDecoder().decode(DashboardSummary.self, from: Data(json.utf8))
    }

    @Test("the summary is one GET and every number is read under its own name")
    func request() async throws {
        let body = """
        {"data":{"onTime":4,"notIn":1,"late":2,"onLeave":0,"onDuty":5,"pendingApprovals":3,
        "pendingApprovalsSiteSupervisors":1,"pendingLeaveRequests":2,"pendingProfileRequests":"6",
        "pendingMissedSelfieActions":7,"pendingAdminSupportTickets":9}}
        """
        let (client, transport, _) = try Fixture.client(
            tokens: RepositoryFixture.tokens,
            handler: RepositoryFixture.server(["/api/dashboard/today-attendance-summary": try Fixture.encrypted(body)])
        )

        let summary = try await LiveDashboardRepository(client: client).summary()

        let request = try transport.onlyRequest()
        #expect(request.httpMethod == "GET")
        #expect(request.url?.path == "/api/dashboard/today-attendance-summary")
        #expect(request.url?.query == nil)
        #expect(request.bearer == "access-1")
        #expect(summary[.onTime] == 4)
        #expect(summary[.onLeave] == 0)
        #expect(summary[.pendingProfileRequests] == 6)
        #expect(summary[.pendingMissedSelfieActions] == 7)
        #expect(summary[.pendingAdminSupportTickets] == 9)
        #expect(summary[.pendingManualEntries] == nil)
        #expect(summary.pendingApprovalsCount == 4)
    }

    @Test("a refusal keeps its status")
    func refused() async throws {
        let (client, _, _) = try Fixture.client(
            tokens: RepositoryFixture.tokens,
            handler: RepositoryFixture.server([
                "/api/dashboard/today-attendance-summary": Fixture.plain(#"{"error":"Access denied."}"#, status: 406),
            ])
        )

        await #expect(throws: APIError.http(HTTPFailure(status: 406, message: "Access denied."))) {
            try await LiveDashboardRepository(client: client).summary()
        }
    }

    @Test("every field name is the server's member name")
    func fieldNames() {
        #expect(DashboardSummary.Field.allCases.count == 36)
        #expect(DashboardSummary.Field.pendingAccountDeleteRequestsSiteManagement.rawValue
            == "pendingAccountDeleteRequestsSiteManagement")
        #expect(DashboardSummary.Field.pendingPenaltyAttendanceApprovals.rawValue == "pendingPenaltyAttendanceApprovals")
    }

    @Test("an empty answer, nulls and unreadable members count as nothing")
    func lenient() throws {
        let empty = try summary("{}")
        #expect(empty == DashboardSummary())
        #expect(empty.pendingAttendanceMenuCount == 0)
        #expect(empty.pendingComplaintsMenuCount == 0)
        #expect(empty.pendingAccountDeleteRequestsMenuCount(includingCompanyRole: true) == nil)

        let odd = try summary(#"{"pendingApprovals":null,"pendingLeaveRequests":{"count":2},"pendingPenalties":"3"}"#)
        #expect(odd[.pendingApprovals] == nil)
        #expect(odd[.pendingLeaveRequests] == nil)
        #expect(odd[.pendingPenalties] == 3)
    }

    @Test("employees and site supervisors are counted together")
    func combinedCounts() {
        let summary = DashboardSummary([
            .pendingApprovals: 3, .pendingApprovalsSiteSupervisors: 1,
            .pendingLeaveRequests: 2, .pendingLeaveRequestsSiteSupervisors: 5,
            .pendingManualEntries: 4, .pendingManualEntriesSiteSupervisors: 2,
            .pendingPenalties: 1, .pendingPenaltiesSiteSupervisors: 1,
            .pendingPenaltyAttendanceApprovals: 10, .pendingPenaltyManualEntries: 20,
            .pendingSiteTasks: 6, .pendingEmployeeTasks: 7,
            .pendingSiteManagementIncidentReports: 1, .pendingSiteSupervisorIncidentReports: 2,
            .pendingGuardIncidentReports: 4,
        ])

        #expect(summary.pendingApprovalsCount == 4)
        #expect(summary.pendingLeaveRequestsCount == 7)
        #expect(summary.pendingManualEntriesCount == 6)
        #expect(summary.pendingAttendanceMenuCount == 10)
        #expect(summary.pendingPenaltiesCount == 2)
        #expect(summary.pendingPenaltiesMenuCount == 32)
        #expect(summary.pendingTasksMenuCount == 13)
        #expect(summary.pendingIncidentReportsMenuCount == 7)
        #expect(summary.pendingSupervisedIncidentReportsCount == 6)
    }

    @Test("complaints use the split site counts and fall back to the old single one")
    func complaints() {
        let split = DashboardSummary([
            .pendingEmployeeComplaints: 1, .pendingSiteComplaints: 50,
            .pendingSiteManagementComplaints: 2, .pendingSiteSupervisorComplaints: 3,
        ])
        #expect(split.pendingSiteManagementComplaintsCount == 2)
        #expect(split.pendingSiteSupervisorComplaintsCount == 3)
        #expect(split.pendingComplaintsMenuCount == 6)

        let supervisorsOnly = DashboardSummary([.pendingSiteComplaints: 50, .pendingSiteSupervisorComplaints: 3])
        #expect(supervisorsOnly.pendingSiteManagementComplaintsCount == 50)
        #expect(supervisorsOnly.pendingComplaintsMenuCount == 53)

        let old = DashboardSummary([.pendingEmployeeComplaints: 1, .pendingSiteComplaints: 4])
        #expect(old.pendingSiteManagementComplaintsCount == 4)
        #expect(old.pendingSiteSupervisorComplaintsCount == 0)
        #expect(old.pendingComplaintsMenuCount == 5)
    }

    @Test("support tickets use the split site counts and fall back to the old single one")
    func supportTickets() {
        let split = DashboardSummary([
            .pendingEmployeeSupportTickets: 1, .pendingSiteSupportTickets: 50,
            .pendingSiteManagementSupportTickets: 2, .pendingSiteSupervisorSupportTickets: 3,
        ])
        #expect(split.pendingSupportTicketsMenuCount == 6)

        let old = DashboardSummary([.pendingEmployeeSupportTickets: 1, .pendingSiteSupportTickets: 4])
        #expect(old.pendingSupportTicketsMenuCount == 5)
    }

    @Test("account deletion requests are summed per requester, without the staff for a staff member")
    func accountDeletionRequests() {
        let split = DashboardSummary([
            .pendingAccountDeleteRequests: 99,
            .pendingAccountDeleteRequestsEmployee: 1,
            .pendingAccountDeleteRequestsSiteManagement: 2,
            .pendingAccountDeleteRequestsSiteSupervisor: 4,
            .pendingAccountDeleteRequestsCompanyRole: 8,
        ])
        #expect(split.pendingAccountDeleteRequestsMenuCount(includingCompanyRole: true) == 15)
        #expect(split.pendingAccountDeleteRequestsMenuCount(includingCompanyRole: false) == 7)

        let unsplit = DashboardSummary([.pendingAccountDeleteRequests: 5])
        #expect(unsplit.pendingAccountDeleteRequestsMenuCount(includingCompanyRole: false) == 5)
    }
}

@Suite("Legal pages")
struct LegalRepositoryTests {
    @Test("the three pages have the server's type numbers")
    func types() {
        #expect(LegalDocumentType.allCases.map(\.rawValue) == [1, 2, 3])
        #expect(LegalDocumentType.allCases == [.privacyPolicy, .termsAndConditions, .endUserLicense])
    }

    @Test("a page is fetched by type and language", arguments: [
        (LegalDocumentType.privacyPolicy, "en"), (.termsAndConditions, "ar"), (.endUserLicense, "ur"),
    ])
    func request(type: LegalDocumentType, language: String) async throws {
        let body = #"{"message":"CMS retrieved.","data":{"description":"<p>Our terms</p>"}}"#
        let (client, transport, _) = try Fixture.client(
            tokens: RepositoryFixture.tokens,
            handler: RepositoryFixture.server(["/api/cms/get-cms": try Fixture.encrypted(body)])
        )

        let document = try await LiveLegalRepository(client: client).document(type, languageCode: language)

        let request = try transport.onlyRequest()
        #expect(request.httpMethod == "GET")
        #expect(request.url?.path == "/api/cms/get-cms")
        #expect(request.url?.query == "type=\(type.rawValue)&lang=\(language)")
        #expect(request.bearer == "access-1")
        #expect(document.description == "<p>Our terms</p>")
    }

    @Test("a page that was never written has no description", arguments: [
        #"{"data":{}}"#, #"{"data":{"description":""}}"#, #"{"data":{"description":null}}"#,
    ])
    func unwritten(body: String) async throws {
        let (client, _, _) = try Fixture.client(
            tokens: RepositoryFixture.tokens,
            handler: RepositoryFixture.server(["/api/cms/get-cms": try Fixture.encrypted(body)])
        )

        let document = try await LiveLegalRepository(client: client).document(.privacyPolicy, languageCode: "en")

        #expect((document.description ?? "").isEmpty)
    }

    @Test("a staff member without the permission is refused with the server's message")
    func refused() async throws {
        let (client, _, _) = try Fixture.client(
            tokens: RepositoryFixture.tokens,
            handler: RepositoryFixture.server([
                "/api/cms/get-cms": Fixture.plain(#"{"error":"No access to this module."}"#, status: 406),
            ])
        )

        await #expect(throws: APIError.http(HTTPFailure(status: 406, message: "No access to this module."))) {
            try await LiveLegalRepository(client: client).document(.privacyPolicy, languageCode: "en")
        }
    }
}

@Suite("Account settings calls")
struct AccountSettingsRepositoryTests {
    @Test("saving the language puts the code alone", arguments: ["en", "ar", "hi", "ur"])
    func saveLanguage(code: String) async throws {
        let (repository, transport) = try RepositoryFixture.userRepository(
            routes: ["/api/user/update-personal-profile": try Fixture.encrypted(#"{"message":"Profile updated."}"#)]
        )

        try await repository.saveLanguage(code)

        let request = try transport.onlyRequest()
        #expect(request.httpMethod == "PUT")
        #expect(request.url?.path == "/api/user/update-personal-profile")
        #expect(request.bearer == "access-1")
        #expect(try Fixture.decryptedBody(of: request) == ["language": .string(code)])
    }

    @Test("a staff member without the profile permissions is refused")
    func saveLanguageRefused() async throws {
        let (repository, _) = try RepositoryFixture.userRepository(
            routes: ["/api/user/update-personal-profile": Fixture.plain(#"{"error":"No access."}"#, status: 406)]
        )

        await #expect(throws: APIError.http(HTTPFailure(status: 406, message: "No access."))) {
            try await repository.saveLanguage("ar")
        }
    }

    @Test("asking for the account to be deleted posts an empty object")
    func requestAccountDeletion() async throws {
        let (repository, transport) = try RepositoryFixture.userRepository(
            routes: ["/api/user/account-delete-request": try Fixture.encrypted(#"{"message":"Request submitted."}"#)]
        )

        try await repository.requestAccountDeletion()

        let request = try transport.onlyRequest()
        #expect(request.httpMethod == "POST")
        #expect(request.url?.path == "/api/user/account-delete-request")
        #expect(request.bearer == "access-1")
        #expect(request.httpBody == Data("{}".utf8))
    }

    @Test("a refused deletion request keeps its status")
    func requestAccountDeletionRefused() async throws {
        let (repository, _) = try RepositoryFixture.userRepository(
            routes: ["/api/user/account-delete-request": Fixture.plain(#"{"error":"Already requested."}"#, status: 400)]
        )

        await #expect(throws: APIError.http(HTTPFailure(status: 400, message: "Already requested."))) {
            try await repository.requestAccountDeletion()
        }
    }
}
